-- Phase 2: events managed from the dashboard. Run after schema.sql. Safe to run again.

create table if not exists public.events (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  series        text not null default '' check (char_length(series) <= 60),
  name          text not null check (char_length(name) between 1 and 24),
  edition       text not null default '' check (char_length(edition) <= 8),
  tagline       text not null default '' check (char_length(tagline) <= 70),
  summary       text not null check (char_length(summary) between 1 and 220),
  venue         text not null check (char_length(venue) between 1 and 80),
  entry         text not null default '' check (char_length(entry) <= 20),
  welcome       text not null default '' check (char_length(welcome) <= 120),
  extras        text not null default '' check (char_length(extras) <= 120),
  audience      text not null default 'creators' check (char_length(audience) between 1 and 20),
  starts_at     timestamptz not null,
  ends_at       timestamptz not null,
  presentations jsonb not null default '[]' check (jsonb_typeof(presentations) = 'array'),
  creators      text[] not null default '{}' check (cardinality(creators) <= 6),
  activities    text[] not null default '{}' check (cardinality(activities) <= 6),
  flyer_url     text not null default '' check (flyer_url = '' or flyer_url ~ '^(/assets/|https://|http://(127\.0\.0\.1|localhost)[:/])'),
  portrait_url  text not null default '' check (portrait_url = '' or portrait_url ~ '^(/assets/|https://|http://(127\.0\.0\.1|localhost)[:/])'),
  published     boolean not null default false,
  popup_enabled boolean not null default false,
  popup_until   timestamptz,
  check (ends_at > starts_at)
);

alter table public.events enable row level security;

revoke all on public.events from anon, authenticated;
grant all on public.events to service_role;
grant select on public.events to anon;
grant select, insert, update, delete on public.events to authenticated;

-- Anyone may read what has been published; drafts are for admins only.
drop policy if exists "read published events" on public.events;
create policy "read published events" on public.events
  for select to anon, authenticated using (published);

drop policy if exists "admins manage events" on public.events;
create policy "admins manage events" on public.events
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop trigger if exists events_touch on public.events;
create trigger events_touch before update on public.events
  for each row execute function public.touch_updated_at();

-- Public image storage for flyers and artwork. Only admins can add or remove files.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-media', 'event-media', true, 4194304, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admins manage event media" on storage.objects;
create policy "admins manage event media" on storage.objects
  for all to authenticated
  using (bucket_id = 'event-media' and (select public.is_admin()))
  with check (bucket_id = 'event-media' and (select public.is_admin()));

-- Carry over the event the website already shows.
insert into public.events (
  series, name, edition, tagline, summary, venue, entry, welcome, extras, audience,
  starts_at, ends_at, presentations, creators, activities,
  flyer_url, portrait_url, published, popup_enabled
)
select
  'ImagineFest for Creators', 'Frontier', '1.0', 'The creative industry connect',
  'A public showcase, networking and activation event for Sierra Leone’s creative economy.',
  'Bintumani Conference Hall, Aberdeen', 'Free entry',
  'Free entry. Families, schools and children welcome.',
  'Free photoshoot, and lots of free prizes to be won.', 'creators',
  '2026-12-30 14:00+00', '2026-12-30 18:00+00',
  '[{"label":"Presentation 1","time":"2:00 – 3:00 PM"},{"label":"Presentation 2","time":"5:00 – 6:00 PM"}]',
  array['Film & Television', 'Documentaries', 'Podcasts', 'Photography', 'Digital Media & Content Creation'],
  array['Creative networking', 'Live showcase', 'Tech & brand activation', 'Cross-industry collaboration'],
  '/assets/event/frontier-flyer.webp', '/assets/event/frontier-portrait.jpg', true, true
where not exists (select 1 from public.events);
