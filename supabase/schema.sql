-- iMAGiNEREEL STUDiOS — phase 1: saved enquiries and admin access.
-- Run once in the Supabase SQL editor. Safe to run again.

create table if not exists public.leads (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  intent       text not null check (intent in ('updates', 'callback', 'contact')),
  name         text not null check (char_length(name) between 1 and 120),
  email        text not null default '' check (char_length(email) <= 200),
  phone        text not null default '' check (char_length(phone) <= 32),
  preferred    text check (char_length(preferred) <= 40),
  enquiry      text check (char_length(enquiry) <= 80),
  message      text check (char_length(message) <= 2000),
  utm_source   text not null default '',
  utm_medium   text not null default '',
  utm_campaign text not null default '',
  utm_content  text not null default '',
  utm_term     text not null default '',
  referrer     text not null default '',
  status       text not null default 'new' check (status in ('new', 'contacted', 'closed')),
  notes        text not null default '' check (char_length(notes) <= 4000)
);

create index if not exists leads_created_at_idx on public.leads (created_at desc);

-- People allowed into the dashboard. Add rows by hand (see ADMIN.md).
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.leads enable row level security;
alter table public.admins enable row level security;

-- Visitors never touch these tables: the website writes with the server-only secret key.
revoke all on public.leads, public.admins from anon, authenticated;
grant all on public.leads, public.admins to service_role;
grant select, delete on public.leads to authenticated;
grant update (status, notes) on public.leads to authenticated;
grant select on public.admins to authenticated;

drop policy if exists "see own admin row" on public.admins;
create policy "see own admin row" on public.admins
  for select to authenticated using (user_id = (select auth.uid()));

-- Created only the first time: later files give this a narrower meaning (admins, not all staff),
-- and re-running this one must not undo that.
do $do$
begin
  if to_regprocedure('public.is_admin()') is null then
    create function public.is_admin() returns boolean
    language sql stable security definer set search_path = ''
    as $$ select exists (select 1 from public.admins where user_id = (select auth.uid())) $$;
  end if;
end $do$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

drop policy if exists "admins read leads" on public.leads;
create policy "admins read leads" on public.leads
  for select to authenticated using ((select public.is_admin()));

drop policy if exists "admins update leads" on public.leads;
create policy "admins update leads" on public.leads
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "admins delete leads" on public.leads;
create policy "admins delete leads" on public.leads
  for delete to authenticated using ((select public.is_admin()));

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = ''
as $$ begin new.updated_at = now(); return new; end $$;

drop trigger if exists leads_touch on public.leads;
create trigger leads_touch before update on public.leads
  for each row execute function public.touch_updated_at();
