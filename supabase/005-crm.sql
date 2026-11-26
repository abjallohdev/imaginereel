-- Clients, project pipeline stages and an activity log.
-- Run after 003-studio.sql. Safe to run again.

/* ---------- clients ---------- */

create table if not exists public.clients (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  name           text not null check (char_length(name) between 1 and 120),
  contact_person text check (char_length(contact_person) <= 120),
  email          text check (char_length(email) <= 200),
  phone          text check (char_length(phone) <= 32),
  source         text not null default 'other'
                 check (source in ('website', 'referral', 'social_media', 'event', 'walk_in', 'repeat', 'other')),
  notes          text check (char_length(notes) <= 2000)
);

alter table public.bookings add column if not exists client_id uuid references public.clients (id) on delete set null;
alter table public.leads add column if not exists client_id uuid references public.clients (id) on delete set null;

/* ---------- pipeline ---------- */

-- First run only: add the columns and carry existing projects across.
do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'projects' and column_name = 'stage') then
    alter table public.projects
      add column client_id uuid references public.clients (id) on delete restrict,
      add column service text check (service in ('film', 'audio', 'photography', 'space_hire', 'other')),
      add column stage text not null default 'lead'
        check (stage in ('lead', 'quote', 'booked', 'production', 'post', 'delivered', 'paid', 'lost')),
      add column on_hold boolean not null default false,
      add column stage_changed_at timestamptz not null default now();

    update public.projects set
      stage = case status when 'planning' then 'lead' when 'active' then 'production'
                          when 'on_hold' then 'booked' when 'completed' then 'delivered' else 'lost' end,
      on_hold = (status = 'on_hold');

    -- Typed client names become client records. The old columns are left in place, unused.
    insert into public.clients (name)
      -- One record per name, however it was capitalised or spaced.
      select distinct on (lower(btrim(client_name))) btrim(client_name) from public.projects p
      where btrim(coalesce(client_name, '')) <> ''
        and not exists (select 1 from public.clients c where lower(c.name) = lower(btrim(p.client_name)))
      order by lower(btrim(client_name)), btrim(client_name) desc;
    update public.projects p set client_id =
      (select c.id from public.clients c where lower(c.name) = lower(btrim(p.client_name)) limit 1)
      where btrim(coalesce(p.client_name, '')) <> '';
  end if;
end $$;

create or replace function public.mark_stage_change() returns trigger
language plpgsql set search_path = ''
as $$ begin if new.stage is distinct from old.stage then new.stage_changed_at = now(); end if; return new; end $$;

drop trigger if exists projects_stage on public.projects;
create trigger projects_stage before update on public.projects
  for each row execute function public.mark_stage_change();

/* ---------- access to clients: like projects ---------- */

alter table public.clients enable row level security;
revoke all on public.clients from anon, authenticated;
grant all on public.clients to service_role;
grant select, insert, update, delete on public.clients to authenticated;

drop policy if exists "admins manage" on public.clients;
create policy "admins manage" on public.clients for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "members read" on public.clients;
create policy "members read" on public.clients for select to authenticated using ((select public.is_member()));
drop policy if exists "members add" on public.clients;
create policy "members add" on public.clients for insert to authenticated with check ((select public.is_member()));
drop policy if exists "members edit" on public.clients;
create policy "members edit" on public.clients for update to authenticated
  using ((select public.is_member())) with check ((select public.is_member()));

-- Admins link an enquiry to the client made from it.
grant update (client_id) on public.leads to authenticated;

/* ---------- activity log ---------- */

create table if not exists public.activity_log (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  actor_id    uuid,
  actor_email text,
  action      text not null,
  area        text not null,
  record_id   text,
  label       text,
  changes     jsonb not null default '{}'
);

create index if not exists activity_at_idx on public.activity_log (at desc);

alter table public.activity_log enable row level security;
revoke all on public.activity_log from anon, authenticated, service_role;
-- Only admins read it. Nobody can add to it except the trigger and the server, and nobody edits it.
grant select on public.activity_log to authenticated;
grant select, insert on public.activity_log to service_role;

drop policy if exists "admins read activity" on public.activity_log;
create policy "admins read activity" on public.activity_log for select to authenticated
  using ((select public.is_admin()));

create or replace function public.log_activity() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  was jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  now_ jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  r jsonb := coalesce(now_, was);
  diff jsonb := '{}';
  -- Personal details and long text: note that they changed, never copy the values into the log.
  private text[] := array['name', 'contact_person', 'email', 'phone', 'client_name', 'client_phone',
                          'client_email', 'message', 'notes', 'description', 'data', 'summary'];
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
    coalesce(r ->> 'id', r ->> 'key'),
    case tg_table_name
      -- An enquiry is a member of the public: keep no name, so deleting it really removes them.
      when 'leads' then null
      when 'finance_entries' then concat_ws(' ', r ->> 'kind', r ->> 'currency', r ->> 'amount')
      when 'events' then concat_ws(' ', r ->> 'name', r ->> 'edition')
      when 'site_content' then r ->> 'key'
      else coalesce(r ->> 'name', r ->> 'title', r ->> 'client_name', r ->> 'note')
    end,
    diff
  );
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['clients', 'projects', 'bookings', 'deliverables', 'tasks', 'rooms', 'crew',
                           'equipment', 'allocations', 'finance_entries', 'events', 'site_content'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists log_activity on public.%I', t);
      execute format('create trigger log_activity after insert or update or delete on public.%I
        for each row execute function public.log_activity()', t);
    end if;
  end loop;
end $$;

-- Enquiries arrive from the public, so only what staff do to them afterwards is logged.
drop trigger if exists log_activity on public.leads;
create trigger log_activity after update or delete on public.leads
  for each row execute function public.log_activity();
