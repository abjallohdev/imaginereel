-- Production workflow: project references, fuller stages, managers and teams, tasks by stage,
-- and project files. Run after 009-public-content.sql. Safe to run again.

/* ---------- stages: add pre-production and client review ---------- */

alter table public.projects drop constraint if exists projects_stage_check;
alter table public.projects add constraint projects_stage_check check (stage in
  ('lead', 'quote', 'booked', 'preproduction', 'production', 'post', 'review', 'delivered', 'paid', 'lost'));

/* ---------- reference, objectives, manager ---------- */

alter table public.projects add column if not exists reference text unique;
alter table public.projects add column if not exists objectives text check (char_length(objectives) <= 2000);
alter table public.projects add column if not exists manager_id uuid references public.crew (id) on delete set null;

-- The last number used in each year. Only the trigger below touches it.
create table if not exists public.project_counters (year int primary key, last int not null);
alter table public.project_counters enable row level security;
revoke all on public.project_counters from anon, authenticated;

create or replace function public.project_reference() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  y int := extract(year from coalesce(new.created_at, now()) at time zone 'utc');
  n int;
begin
  -- Once given, a reference never changes: it is on quotes, emails and drives.
  if tg_op = 'UPDATE' and old.reference is not null then
    new.reference := old.reference;
    return new;
  end if;
  insert into public.project_counters as c (year, last) values (y, 1)
    on conflict (year) do update set last = c.last + 1
    returning last into n;
  new.reference := 'IR-' || y || '-' || lpad(n::text, 3, '0');
  return new;
end $$;

drop trigger if exists projects_reference on public.projects;
create trigger projects_reference before insert or update on public.projects
  for each row execute function public.project_reference();

-- Number the projects that already exist, oldest first. (The trigger fills the value in.)
do $$
declare p record;
begin
  for p in select id from public.projects where reference is null order by created_at, id loop
    update public.projects set reference = null where id = p.id;
  end loop;
end $$;

/* ---------- tasks belong to a stage and an owner ---------- */

alter table public.tasks add column if not exists stage text check (stage in
  ('lead', 'quote', 'booked', 'preproduction', 'production', 'post', 'review', 'delivered'));
alter table public.tasks add column if not exists crew_id uuid references public.crew (id) on delete set null;

/* ---------- project team ---------- */

create table if not exists public.project_members (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  project_id uuid not null references public.projects (id) on delete cascade,
  crew_id    uuid not null references public.crew (id) on delete cascade,
  role       text check (char_length(role) <= 80),
  unique (project_id, crew_id)
);

/* ---------- project files: an uploaded file, or a link to one kept elsewhere ---------- */

create table if not exists public.project_files (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  project_id  uuid not null references public.projects (id) on delete cascade,
  stage       text check (stage in
              ('lead', 'quote', 'booked', 'preproduction', 'production', 'post', 'review', 'delivered')),
  title       text not null check (char_length(title) between 1 and 160),
  link        text check (char_length(link) <= 500 and link ~ '^https?://'),
  file_path   text check (char_length(file_path) <= 200),
  file_name   text check (char_length(file_name) <= 160),
  uploaded_by uuid default auth.uid(),
  check (num_nonnulls(link, file_path) = 1),
  -- A file is always filed under its own project, so it can't be pointed at another's.
  check (file_path is null or file_path like project_id::text || '/%')
);

/* ---------- access ---------- */

do $$
declare t text;
begin
  foreach t in array array['project_members', 'project_files'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists "admins manage" on public.%I', t);
    execute format('create policy "admins manage" on public.%I for all to authenticated
      using ((select public.is_admin())) with check ((select public.is_admin()))', t);
    execute format('drop policy if exists "members read" on public.%I', t);
    execute format('create policy "members read" on public.%I for select to authenticated
      using ((select public.is_member()))', t);
  end loop;
end $$;

-- Staff arrange the team, like they arrange tasks.
drop policy if exists "members add" on public.project_members;
create policy "members add" on public.project_members for insert to authenticated
  with check ((select public.is_member()));
drop policy if exists "members edit" on public.project_members;
create policy "members edit" on public.project_members for update to authenticated
  using ((select public.is_member())) with check ((select public.is_member()));
drop policy if exists "members remove" on public.project_members;
create policy "members remove" on public.project_members for delete to authenticated
  using ((select public.is_member()));

-- Staff add files and remove only their own.
drop policy if exists "members add" on public.project_files;
create policy "members add" on public.project_files for insert to authenticated
  with check ((select public.is_member()) and uploaded_by = (select auth.uid()));
drop policy if exists "members remove own" on public.project_files;
create policy "members remove own" on public.project_files for delete to authenticated
  using ((select public.is_member()) and uploaded_by = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('project-files', 'project-files', false, 4194304, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = false,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "project files read" on storage.objects;
create policy "project files read" on storage.objects for select to authenticated
  using (bucket_id = 'project-files' and (select public.is_member()));
drop policy if exists "project files add" on storage.objects;
create policy "project files add" on storage.objects for insert to authenticated
  with check (bucket_id = 'project-files' and exists (
    select 1 from public.projects p where p.id::text = split_part(storage.objects.name, '/', 1)));
drop policy if exists "project files remove" on storage.objects;
create policy "project files remove" on storage.objects for delete to authenticated
  using (bucket_id = 'project-files' and ((select public.is_admin()) or exists (
    select 1 from public.project_files f
    where f.file_path = storage.objects.name and f.uploaded_by = (select auth.uid()))));

/* ---------- activity log ---------- */

create or replace function public.log_activity() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  was jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  now_ jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  r jsonb := coalesce(now_, was);
  diff jsonb := '{}';
  private text[] := array['name', 'contact_person', 'email', 'phone', 'client_name', 'client_phone',
                          'client_email', 'message', 'notes', 'description', 'data', 'summary',
                          'items', 'business', 'billed_to', 'address', 'payment_instructions', 'terms',
                          'receipt_path', 'holder', 'note', 'return_note', 'party', 'reference', 'file_path', 'file_name',
                          'quote', 'author', 'role', 'client_credit', 'review_note', 'addons', 'budget',
                          'objectives', 'link'];
begin
  if tg_op = 'UPDATE' then
    select coalesce(jsonb_object_agg(e.key,
             case when e.key = any (private) then to_jsonb('changed'::text)
                  else jsonb_build_array(was -> e.key, e.value) end), '{}')
      into diff
      from jsonb_each(now_) e
      where e.value is distinct from was -> e.key and e.key not in ('updated_at', 'stage_changed_at');
    if diff = '{}'::jsonb then return null; end if;
  end if;

  insert into public.activity_log (actor_id, actor_email, action, area, record_id, label, changes)
  values (
    auth.uid(),
    (select u.email from auth.users u where u.id = auth.uid()),
    lower(tg_op),
    tg_table_name,
    coalesce(r ->> 'id', r ->> 'key', r ->> 'crew_id'),
    case tg_table_name
      when 'leads' then null
      when 'finance_entries' then concat_ws(' ', r ->> 'kind', r ->> 'currency', r ->> 'amount')
      when 'events' then concat_ws(' ', r ->> 'name', r ->> 'edition')
      when 'site_content' then r ->> 'key'
      when 'documents' then concat_ws(' ', r ->> 'kind', coalesce(r ->> 'number', 'draft'), r ->> 'currency', r ->> 'total')
      when 'crew_payouts' then concat_ws(' ', r ->> 'currency', r ->> 'amount')
      when 'crew_rates' then concat_ws(' ', r ->> 'currency', r ->> 'rate', r ->> 'unit')
      when 'billing_settings' then 'billing details'
      when 'equipment_loans' then (select e.name from public.equipment e where e.id = (r ->> 'equipment_id')::uuid)
      when 'maintenance' then (select e.name from public.equipment e where e.id = (r ->> 'equipment_id')::uuid)
      when 'crew_time_off' then (select c.name from public.crew c where c.id = (r ->> 'crew_id')::uuid)
      when 'project_members' then (select c.name from public.crew c where c.id = (r ->> 'crew_id')::uuid)
      when 'testimonials' then r ->> 'author'
      else coalesce(r ->> 'name', r ->> 'title', r ->> 'client_name', r ->> 'note')
    end,
    diff
  );
  return null;
end $$;

drop trigger if exists log_activity on public.project_members;
create trigger log_activity after insert or update or delete on public.project_members
  for each row execute function public.log_activity();
drop trigger if exists log_activity on public.project_files;
create trigger log_activity after insert or update or delete on public.project_files
  for each row execute function public.log_activity();
