-- Staff attendance. Run after 012-section-headings.sql. Safe to run again.
--
-- These tables are reached only by the server, after it has checked who is asking
-- (src/lib/attendance). Nobody signed in or visiting can read or write them directly, because
-- people who only clock in have an account but are not members of the dashboard.

-- Which login belongs to which person on the crew list.
create table if not exists public.attendance_people (
  crew_id    uuid primary key references public.crew (id) on delete cascade,
  user_id    uuid not null unique references auth.users (id) on delete cascade,
  employment text not null default 'freelance' check (employment in ('salaried', 'freelance')),
  created_at timestamptz not null default now()
);

-- Tablets allowed to show the code. Only a hash of each tablet's token is kept.
create table if not exists public.attendance_screens (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  name         text not null check (char_length(name) between 1 and 60),
  token_hash   text not null unique,
  secret       text not null,
  seq          int not null default 0, -- goes up after every scan, so the code changes
  bumped_at    timestamptz,
  last_seen_at timestamptz
);

create table if not exists public.attendance_shifts (
  id         uuid primary key default gen_random_uuid(),
  crew_id    uuid not null references public.crew (id) on delete restrict,
  clock_in   timestamptz not null,
  clock_out  timestamptz,
  in_by      text not null check (in_by in ('scan', 'manager')),
  out_by     text check (out_by in ('scan', 'manager')),
  in_device  text,
  out_device text,
  note       text check (char_length(note) <= 200), -- why a manager added or changed it
  edited_by  text,
  edited_at  timestamptz,
  check (clock_out is null or clock_out > clock_in)
);

create index if not exists attendance_shifts_in_idx on public.attendance_shifts (clock_in desc);
create index if not exists attendance_shifts_crew_idx on public.attendance_shifts (crew_id, clock_in desc);

alter table public.attendance_people  enable row level security;
alter table public.attendance_screens enable row level security;
alter table public.attendance_shifts  enable row level security;
revoke all on public.attendance_people, public.attendance_screens, public.attendance_shifts from anon, authenticated;
grant all on public.attendance_people, public.attendance_screens, public.attendance_shifts to service_role;

-- One scan, all or nothing, so two quick taps can't open two shifts. A shift left open for
-- more than 12 hours no longer counts as "in" (src/lib/attendance/code.ts holds the same figure).
create or replace function public.attendance_punch(p_crew uuid, p_direction text, p_device text, p_screen uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare open_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_crew::text, 0));
  select s.id into open_id from public.attendance_shifts s
    where s.crew_id = p_crew and s.clock_out is null and s.clock_in > now() - interval '12 hours'
    order by s.clock_in desc limit 1;

  if p_direction = 'in' then
    if open_id is not null then return 'already_in'; end if;
    insert into public.attendance_shifts (crew_id, clock_in, in_by, in_device) values (p_crew, now(), 'scan', p_device);
  elsif p_direction = 'out' then
    if open_id is null then return 'not_in'; end if;
    update public.attendance_shifts set clock_out = now(), out_by = 'scan', out_device = p_device where id = open_id;
  else
    return 'bad_direction';
  end if;

  update public.attendance_screens set seq = seq + 1, bumped_at = now() where id = p_screen;
  return 'ok';
end $$;

revoke all on function public.attendance_punch(uuid, text, text, uuid) from public, anon, authenticated;
grant execute on function public.attendance_punch(uuid, text, text, uuid) to service_role;
