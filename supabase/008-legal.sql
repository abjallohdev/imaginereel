-- Contracts, releases, permits, licences, NDAs and insurance certificates.
-- Run after 007-equipment.sql. Safe to run again.

create table if not exists public.agreements (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  type       text not null check (type in ('client_contract', 'crew_contract', 'talent_release', 'location_release',
                                           'location_permit', 'music_license', 'nda', 'insurance', 'other')),
  title      text not null check (char_length(title) between 1 and 160),
  party      text check (char_length(party) <= 160),
  client_id  uuid references public.clients (id) on delete restrict,
  crew_id    uuid references public.crew (id) on delete restrict,
  project_id uuid references public.projects (id) on delete restrict,
  status     text not null default 'needed' check (status in ('needed', 'draft', 'sent', 'signed', 'cancelled')),
  signed_on  date,
  starts_on  date,
  expires_on date,
  reference  text check (char_length(reference) <= 80),
  notes      text check (char_length(notes) <= 2000),
  file_path  text check (char_length(file_path) <= 200),
  file_name  text check (char_length(file_name) <= 160),
  check (status <> 'signed' or signed_on is not null),
  check (expires_on is null or starts_on is null or expires_on >= starts_on)
);
create index if not exists agreements_expiry_idx on public.agreements (expires_on) where status = 'signed';

/* ---------- access: staff handle on-set paperwork only ---------- */

alter table public.agreements enable row level security;
revoke all on public.agreements from anon, authenticated;
grant all on public.agreements to service_role;
grant select, insert, update, delete on public.agreements to authenticated;

drop policy if exists "admins manage" on public.agreements;
create policy "admins manage" on public.agreements for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "members read on-set" on public.agreements;
create policy "members read on-set" on public.agreements for select to authenticated
  using ((select public.is_member()) and type in ('talent_release', 'location_release', 'location_permit', 'music_license'));
drop policy if exists "members add on-set" on public.agreements;
create policy "members add on-set" on public.agreements for insert to authenticated
  with check ((select public.is_member()) and type in ('talent_release', 'location_release', 'location_permit', 'music_license'));
drop policy if exists "members edit on-set" on public.agreements;
create policy "members edit on-set" on public.agreements for update to authenticated
  using ((select public.is_member()) and type in ('talent_release', 'location_release', 'location_permit', 'music_license'))
  with check ((select public.is_member()) and type in ('talent_release', 'location_release', 'location_permit', 'music_license'));

/* ---------- signed copies: a private bucket, filed under the record's id ---------- */

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('agreements', 'agreements', false, 4194304, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = false,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Whoever may see the record may see and add its file. The subquery obeys the rules above.
drop policy if exists "agreement files read" on storage.objects;
create policy "agreement files read" on storage.objects for select to authenticated
  using (bucket_id = 'agreements' and exists (
    select 1 from public.agreements a where a.id::text = split_part(storage.objects.name, '/', 1)));
drop policy if exists "agreement files add" on storage.objects;
create policy "agreement files add" on storage.objects for insert to authenticated
  with check (bucket_id = 'agreements' and exists (
    select 1 from public.agreements a where a.id::text = split_part(storage.objects.name, '/', 1)));
drop policy if exists "agreement files remove" on storage.objects;
create policy "agreement files remove" on storage.objects for delete to authenticated
  using (bucket_id = 'agreements' and (select public.is_admin()));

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
                          'receipt_path', 'holder', 'note', 'return_note', 'party', 'reference', 'file_path', 'file_name'];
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
      else coalesce(r ->> 'name', r ->> 'title', r ->> 'client_name', r ->> 'note')
    end,
    diff
  );
  return null;
end $$;

drop trigger if exists log_activity on public.agreements;
create trigger log_activity after insert or update or delete on public.agreements
  for each row execute function public.log_activity();
