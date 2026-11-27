-- Roles and permissions. Run after 010-production.sql. Safe to run again.
-- If you ever re-run an earlier file, run this one again afterwards.
--
-- The same table of who-may-change-what lives in src/lib/admin/permissions.ts.

/* ---------- the roles ---------- */

alter table public.admins drop constraint if exists admins_role_check;

-- Until now "admin" was the top level: those accounts become Super Admins (first run only).
update public.admins set role = 'super_admin'
  where role = 'admin' and not exists (select 1 from public.admins where role = 'super_admin');
-- "staff" did what a Project Manager does. Narrow people's roles afterwards, on the Staff page.
update public.admins set role = 'project_manager' where role = 'staff';

alter table public.admins add constraint admins_role_check check (role in
  ('super_admin', 'admin', 'project_manager', 'producer', 'photographer', 'editor',
   'finance', 'sales', 'equipment', 'content', 'viewer'));
-- A new row without a role must not become an administrator.
alter table public.admins alter column role set default 'viewer';

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins
      where user_id = (select auth.uid()) and role in ('super_admin', 'admin')) $$;

create or replace function public.can(area text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.admins a
    where a.user_id = (select auth.uid())
      and (a.role in ('super_admin', 'admin') or area = any (case a.role
        when 'project_manager' then array['projects', 'work', 'clients', 'bookings', 'schedule', 'equipment', 'paperwork', 'portfolio']
        when 'producer'        then array['projects', 'work', 'bookings', 'schedule', 'equipment', 'paperwork', 'portfolio']
        when 'photographer'    then array['work', 'equipment', 'paperwork', 'portfolio']
        when 'editor'          then array['work', 'portfolio']
        when 'finance'         then array['money']
        when 'sales'           then array['leads', 'clients', 'projects', 'bookings']
        when 'equipment'       then array['equipment', 'kit', 'schedule']
        when 'content'         then array['website', 'portfolio']
        else array[]::text[]
      end))
  )
$$;
revoke all on function public.can(text) from public, anon;
grant execute on function public.can(text) to authenticated;

/* ---------- everyday records: any member may read, only the right roles may change ---------- */

-- "Restrictive" rules narrow what the earlier "members add / edit / remove" rules allow.
do $$
declare pair text[];
begin
  foreach pair slice 1 in array array[
    ['projects', 'projects'], ['project_members', 'projects'],
    ['tasks', 'work'], ['deliverables', 'work'], ['project_files', 'work'],
    ['clients', 'clients'], ['bookings', 'bookings'],
    ['allocations', 'schedule'], ['crew_time_off', 'schedule'],
    ['equipment_loans', 'equipment'], ['maintenance', 'equipment'],
    ['agreements', 'paperwork'], ['portfolio_items', 'portfolio']
  ] loop
    execute format('drop policy if exists "role may add" on public.%I', pair[1]);
    execute format('drop policy if exists "role may edit" on public.%I', pair[1]);
    execute format('drop policy if exists "role may remove" on public.%I', pair[1]);
    execute format('create policy "role may add" on public.%I as restrictive for insert to authenticated
      with check ((select public.can(%L)))', pair[1], pair[2]);
    execute format('create policy "role may edit" on public.%I as restrictive for update to authenticated
      using ((select public.can(%L))) with check ((select public.can(%L)))', pair[1], pair[2], pair[2]);
    execute format('create policy "role may remove" on public.%I as restrictive for delete to authenticated
      using ((select public.can(%L)))', pair[1], pair[2]);
  end loop;
end $$;

-- The kit list was admins only; the Equipment Manager keeps it too (deleting stays with admins).
drop policy if exists "kit add" on public.equipment;
create policy "kit add" on public.equipment for insert to authenticated with check ((select public.can('kit')));
drop policy if exists "kit edit" on public.equipment;
create policy "kit edit" on public.equipment for update to authenticated
  using ((select public.can('kit'))) with check ((select public.can('kit')));

/* ---------- money, website and enquiries: opened to the role that does that job ---------- */

do $$
declare pair text[];
begin
  foreach pair slice 1 in array array[
    ['finance_entries', 'money'], ['documents', 'money'], ['crew_rates', 'money'],
    ['crew_payouts', 'money'], ['billing_settings', 'money'],
    ['events', 'website'], ['site_content', 'website'], ['services', 'website'],
    ['testimonials', 'website'], ['portfolio_items', 'website']
  ] loop
    execute format('drop policy if exists "role manages" on public.%I', pair[1]);
    execute format('create policy "role manages" on public.%I for all to authenticated
      using ((select public.can(%L))) with check ((select public.can(%L)))', pair[1], pair[2], pair[2]);
  end loop;
end $$;

-- Sales read and follow up enquiries. Deleting them stays with admins.
drop policy if exists "sales read leads" on public.leads;
create policy "sales read leads" on public.leads for select to authenticated using ((select public.can('leads')));
drop policy if exists "sales update leads" on public.leads;
create policy "sales update leads" on public.leads for update to authenticated
  using ((select public.can('leads'))) with check ((select public.can('leads')));

-- Publishing and "show first" belong to whoever runs the website.
create or replace function public.portfolio_guard() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then new.created_by := old.created_by; end if;
  if new.status = 'published' then
    if tg_op = 'UPDATE' and old.status = 'published' then
      new.published_at := old.published_at;
      new.published_by := old.published_by;
    else
      new.published_at := now();
      new.published_by := auth.uid();
    end if;
  else
    new.published_at := null;
    new.published_by := null;
  end if;
  if auth.uid() is not null and not public.can('website') then
    new.featured := case when tg_op = 'UPDATE' then old.featured else false end;
  end if;
  return new;
end $$;

/* ---------- files ---------- */

drop policy if exists "finance manages receipts" on storage.objects;
create policy "finance manages receipts" on storage.objects for all to authenticated
  using (bucket_id = 'receipts' and (select public.can('money')))
  with check (bucket_id = 'receipts' and (select public.can('money')));

drop policy if exists "website manages media" on storage.objects;
create policy "website manages media" on storage.objects for all to authenticated
  using (bucket_id in ('site-media', 'event-media', 'portfolio-media') and (select public.can('website')))
  with check (bucket_id in ('site-media', 'event-media', 'portfolio-media') and (select public.can('website')));

drop policy if exists "portfolio files add" on storage.objects;
create policy "portfolio files add" on storage.objects for insert to authenticated
  with check (bucket_id = 'portfolio-media' and (select public.can('portfolio')));

drop policy if exists "project files add" on storage.objects;
create policy "project files add" on storage.objects for insert to authenticated
  with check (bucket_id = 'project-files' and (select public.can('work')) and exists (
    select 1 from public.projects p where p.id::text = split_part(storage.objects.name, '/', 1)));
drop policy if exists "project files remove" on storage.objects;
create policy "project files remove" on storage.objects for delete to authenticated
  using (bucket_id = 'project-files' and ((select public.is_admin()) or ((select public.can('work')) and exists (
    select 1 from public.project_files f
    where f.file_path = storage.objects.name and f.uploaded_by = (select auth.uid())))));

drop policy if exists "agreement files add" on storage.objects;
create policy "agreement files add" on storage.objects for insert to authenticated
  with check (bucket_id = 'agreements' and (select public.can('paperwork')) and exists (
    select 1 from public.agreements a where a.id::text = split_part(storage.objects.name, '/', 1)));
