-- Phase 3: roles, studio bookings, projects, crew and equipment scheduling, and finances.
-- Run after schema.sql (and 002-events.sql). Safe to run again.

create extension if not exists btree_gist with schema public;

/* ---------- roles ---------- */

alter table public.admins add column if not exists role text not null default 'admin';
alter table public.admins drop constraint if exists admins_role_check;
alter table public.admins add constraint admins_role_check check (role in ('admin', 'staff'));

-- is_admin() already guards enquiries, events and uploads: from now on it means the admin role,
-- so a staff account never inherits that access.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins where user_id = (select auth.uid()) and role = 'admin') $$;

create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins where user_id = (select auth.uid())) $$;

revoke all on function public.is_member() from public, anon;
grant execute on function public.is_member() to authenticated;

/* ---------- tables ---------- */

create table if not exists public.rooms (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name       text not null unique check (char_length(name) between 1 and 60),
  active     boolean not null default true,
  notes      text check (char_length(notes) <= 2000)
);

create table if not exists public.projects (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  name        text not null check (char_length(name) between 1 and 120),
  client_name text check (char_length(client_name) <= 120),
  status      text not null default 'planning'
              check (status in ('planning', 'active', 'on_hold', 'completed', 'cancelled')),
  start_date  date,
  due_date    date,
  description text check (char_length(description) <= 2000)
);

create table if not exists public.bookings (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  room_id      uuid not null references public.rooms (id) on delete restrict,
  client_name  text not null check (char_length(client_name) between 1 and 120),
  client_phone text check (char_length(client_phone) <= 32),
  client_email text check (char_length(client_email) <= 200),
  purpose      text check (char_length(purpose) <= 120),
  starts_at    timestamptz not null,
  ends_at      timestamptz not null,
  status       text not null default 'confirmed' check (status in ('tentative', 'confirmed', 'cancelled')),
  project_id   uuid references public.projects (id) on delete set null,
  notes        text check (char_length(notes) <= 2000),
  check (ends_at > starts_at),
  -- The database itself refuses to double-book a room. Back-to-back bookings are fine.
  constraint bookings_no_overlap exclude using gist
    (room_id with =, tstzrange(starts_at, ends_at) with &&) where (status <> 'cancelled')
);

create table if not exists public.deliverables (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 120),
  due_date   date,
  status     text not null default 'pending'
             check (status in ('pending', 'in_progress', 'in_review', 'delivered', 'approved')),
  link       text check (link is null or link ~ '^https?://'),
  notes      text check (char_length(notes) <= 2000)
);

create table if not exists public.tasks (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 120),
  assignee   text check (char_length(assignee) <= 120),
  due_date   date,
  status     text not null default 'todo' check (status in ('todo', 'doing', 'done'))
);

create table if not exists public.crew (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name       text not null check (char_length(name) between 1 and 120),
  job        text check (char_length(job) <= 80),
  phone      text check (char_length(phone) <= 32),
  email      text check (char_length(email) <= 200),
  active     boolean not null default true
);

create table if not exists public.equipment (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name       text not null check (char_length(name) between 1 and 120),
  category   text check (char_length(category) <= 60),
  serial     text check (char_length(serial) <= 80),
  condition  text not null default 'available' check (condition in ('available', 'maintenance', 'retired')),
  notes      text check (char_length(notes) <= 2000)
);

-- One person or one piece of kit, for a stretch of time.
create table if not exists public.allocations (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  crew_id      uuid references public.crew (id) on delete restrict,
  equipment_id uuid references public.equipment (id) on delete restrict,
  project_id   uuid references public.projects (id) on delete set null,
  starts_at    timestamptz not null,
  ends_at      timestamptz not null,
  note         text check (char_length(note) <= 120),
  check (num_nonnulls(crew_id, equipment_id) = 1),
  check (ends_at > starts_at),
  constraint allocations_crew_no_overlap exclude using gist
    (crew_id with =, tstzrange(starts_at, ends_at) with &&) where (crew_id is not null),
  constraint allocations_equipment_no_overlap exclude using gist
    (equipment_id with =, tstzrange(starts_at, ends_at) with &&) where (equipment_id is not null)
);

-- All money lives in this one table, so staff can be shut out of it completely.
create table if not exists public.finance_entries (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  kind        text not null check (kind in ('budget', 'agreed', 'income', 'expense')),
  amount      numeric(14, 2) not null check (amount > 0),
  currency    text not null check (currency in ('SLE', 'USD')),
  entry_date  date not null,
  category    text check (char_length(category) <= 60),
  description text check (char_length(description) <= 200),
  project_id  uuid references public.projects (id) on delete restrict,
  booking_id  uuid references public.bookings (id) on delete restrict
);

create index if not exists bookings_time_idx on public.bookings (starts_at, ends_at);
create index if not exists allocations_time_idx on public.allocations (starts_at, ends_at);
create index if not exists finance_date_idx on public.finance_entries (entry_date);

/* ---------- access ---------- */

do $$
declare t text;
begin
  foreach t in array array['rooms', 'projects', 'bookings', 'deliverables', 'tasks', 'crew',
                           'equipment', 'allocations', 'finance_entries'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists "members read" on public.%I', t);
    execute format('drop policy if exists "members add" on public.%I', t);
    execute format('drop policy if exists "members edit" on public.%I', t);
    execute format('drop policy if exists "admins manage" on public.%I', t);
    -- Admins can do everything everywhere.
    execute format('create policy "admins manage" on public.%I for all to authenticated
      using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;

  -- Staff see everything except money.
  foreach t in array array['rooms', 'projects', 'bookings', 'deliverables', 'tasks', 'crew',
                           'equipment', 'allocations'] loop
    execute format('create policy "members read" on public.%I for select to authenticated
      using ((select public.is_member()))', t);
  end loop;

  -- Staff add and edit day-to-day work. Deleting, and the room, crew and kit lists, stay with admins.
  foreach t in array array['projects', 'bookings', 'deliverables', 'tasks', 'allocations'] loop
    execute format('create policy "members add" on public.%I for insert to authenticated
      with check ((select public.is_member()))', t);
    execute format('create policy "members edit" on public.%I for update to authenticated
      using ((select public.is_member())) with check ((select public.is_member()))', t);
  end loop;
end $$;
