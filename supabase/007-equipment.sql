-- Equipment check-out and maintenance, insurance and hire dates, and crew time off.
-- Run after 006-billing.sql. Safe to run again.

alter table public.equipment add column if not exists insurer text check (char_length(insurer) <= 80);
alter table public.equipment add column if not exists policy_number text check (char_length(policy_number) <= 80);
alter table public.equipment add column if not exists insured_until date;
alter table public.equipment add column if not exists next_service_on date;
-- For kit you rent in from someone else.
alter table public.equipment add column if not exists hired_from text check (char_length(hired_from) <= 120);
alter table public.equipment add column if not exists hire_ends_on date;

/* ---------- who has what ---------- */

create table if not exists public.equipment_loans (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  equipment_id uuid not null references public.equipment (id) on delete restrict,
  -- One of: a crew member, or a typed name (a client renting it, say).
  crew_id      uuid references public.crew (id) on delete restrict,
  holder       text check (char_length(holder) <= 120),
  kind         text not null default 'checkout' check (kind in ('checkout', 'rental')),
  out_at       timestamptz not null,
  due_at       timestamptz not null,
  returned_at  timestamptz,
  return_note  text check (char_length(return_note) <= 500),
  project_id   uuid references public.projects (id) on delete set null,
  note         text check (char_length(note) <= 200),
  check (num_nonnulls(crew_id, holder) = 1),
  check (due_at > out_at),
  check (returned_at is null or returned_at >= out_at)
);
-- An item can only be in one pair of hands.
create unique index if not exists one_open_loan on public.equipment_loans (equipment_id) where returned_at is null;

create table if not exists public.maintenance (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  equipment_id  uuid not null references public.equipment (id) on delete restrict,
  kind          text not null check (kind in ('repair', 'service', 'inspection')),
  description   text not null check (char_length(description) between 1 and 500),
  started_on    date not null,
  expected_back date,
  finished_on   date,
  serviced_by   text check (char_length(serviced_by) <= 120),
  next_due      date,
  check (finished_on is null or finished_on >= started_on),
  check (expected_back is null or expected_back >= started_on)
);

create table if not exists public.crew_time_off (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  crew_id    uuid not null references public.crew (id) on delete cascade,
  starts_on  date not null,
  ends_on    date not null,
  reason     text not null default 'unavailable' check (reason in ('unavailable', 'leave', 'sick', 'other_job')),
  note       text check (char_length(note) <= 200),
  check (ends_on >= starts_on)
);

/* ---------- rules ---------- */

create or replace function public.guard_loan() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare item public.equipment;
begin
  if new.returned_at is null and (tg_op = 'INSERT' or old.returned_at is not null) then
    -- Lock the item so two people can't take it at the same moment.
    select * into item from public.equipment where id = new.equipment_id for update;
    if item.condition = 'maintenance' then raise exception 'That item is in repair.'; end if;
    if item.condition = 'retired' then raise exception 'That item has been retired.'; end if;
    if exists (select 1 from public.equipment_loans l
               where l.equipment_id = new.equipment_id and l.returned_at is null and l.id <> new.id)
    then raise exception 'That item is already checked out.'; end if;
  end if;
  return new;
end $$;
drop trigger if exists loans_guard on public.equipment_loans;
create trigger loans_guard before insert or update on public.equipment_loans
  for each row execute function public.guard_loan();

create or replace function public.guard_maintenance() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.finished_on is null and exists (
    select 1 from public.equipment_loans l where l.equipment_id = new.equipment_id and l.returned_at is null)
  then raise exception 'Check the item in before sending it for repair.'; end if;
  return new;
end $$;
drop trigger if exists maintenance_guard on public.maintenance;
create trigger maintenance_guard before insert or update on public.maintenance
  for each row execute function public.guard_maintenance();

-- The item's condition follows its open maintenance jobs, so staff never edit the gear list itself.
create or replace function public.sync_condition() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare item uuid := case when tg_op = 'DELETE' then old.equipment_id else new.equipment_id end;
begin
  update public.equipment e set condition =
    case when exists (select 1 from public.maintenance m where m.equipment_id = e.id and m.finished_on is null)
         then 'maintenance' else 'available' end
  where e.id = item and e.condition <> 'retired';
  if tg_op <> 'DELETE' and new.finished_on is not null and new.next_due is not null then
    update public.equipment set next_service_on = new.next_due where id = item;
  end if;
  return null;
end $$;
drop trigger if exists maintenance_sync on public.maintenance;
create trigger maintenance_sync after insert or update or delete on public.maintenance
  for each row execute function public.sync_condition();

-- No assigning someone on their days off, or kit that is retired or away for repair.
create or replace function public.guard_allocation() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.crew_id is not null and exists (
    select 1 from public.crew_time_off t where t.crew_id = new.crew_id
      and tstzrange(new.starts_at, new.ends_at)
          && tstzrange(t.starts_on::timestamp at time zone 'UTC', (t.ends_on + 1)::timestamp at time zone 'UTC'))
  then raise exception 'They are marked as not available then.'; end if;

  if new.equipment_id is not null then
    if exists (select 1 from public.equipment e where e.id = new.equipment_id and e.condition = 'retired')
    then raise exception 'That item has been retired.'; end if;
    -- A repair with no expected date blocks up to today.
    if exists (select 1 from public.maintenance m where m.equipment_id = new.equipment_id and m.finished_on is null
        and tstzrange(new.starts_at, new.ends_at)
            && tstzrange(m.started_on::timestamp at time zone 'UTC',
                         (greatest(coalesce(m.expected_back, current_date), m.started_on) + 1)::timestamp at time zone 'UTC'))
    then raise exception 'That item is in repair then.'; end if;
  end if;
  return new;
end $$;
drop trigger if exists allocations_guard on public.allocations;
create trigger allocations_guard before insert or update of crew_id, equipment_id, starts_at, ends_at on public.allocations
  for each row execute function public.guard_allocation();

create or replace function public.guard_time_off() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.allocations a where a.crew_id = new.crew_id
      and tstzrange(a.starts_at, a.ends_at)
          && tstzrange(new.starts_on::timestamp at time zone 'UTC', (new.ends_on + 1)::timestamp at time zone 'UTC'))
  then raise exception 'They are already assigned during those days. Move that work first.'; end if;
  return new;
end $$;
drop trigger if exists time_off_guard on public.crew_time_off;
create trigger time_off_guard before insert or update on public.crew_time_off
  for each row execute function public.guard_time_off();

/* ---------- access ---------- */

do $$
declare t text;
begin
  foreach t in array array['equipment_loans', 'maintenance', 'crew_time_off'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists "admins manage" on public.%I', t);
    execute format('drop policy if exists "members read" on public.%I', t);
    execute format('drop policy if exists "members add" on public.%I', t);
    execute format('drop policy if exists "members edit" on public.%I', t);
    execute format('drop policy if exists "members remove" on public.%I', t);
    execute format('create policy "admins manage" on public.%I for all to authenticated
      using ((select public.is_admin())) with check ((select public.is_admin()))', t);
    execute format('create policy "members read" on public.%I for select to authenticated using ((select public.is_member()))', t);
    execute format('create policy "members add" on public.%I for insert to authenticated with check ((select public.is_member()))', t);
    execute format('create policy "members edit" on public.%I for update to authenticated
      using ((select public.is_member())) with check ((select public.is_member()))', t);
    execute format('drop trigger if exists log_activity on public.%I', t);
    execute format('create trigger log_activity after insert or update or delete on public.%I
      for each row execute function public.log_activity()', t);
  end loop;
  -- Time off is quick to get wrong, so whoever can add it can remove it. History stays with admins.
  create policy "members remove" on public.crew_time_off for delete to authenticated using ((select public.is_member()));
end $$;

/* ---------- name these in the activity log ---------- */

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
                          'receipt_path', 'holder', 'note', 'return_note'];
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
