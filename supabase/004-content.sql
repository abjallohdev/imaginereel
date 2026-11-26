-- Editable page text and section images. Run after schema.sql. Safe to run again.

-- One row per page section that has been changed; anything not here uses the built-in default.
create table if not exists public.site_content (
  key        text primary key check (key in
             ('hero', 'enquiry', 'film', 'sound', 'stills', 'process', 'hire', 'contact')),
  data       jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 8192),
  updated_at timestamptz not null default now()
);

alter table public.site_content enable row level security;

revoke all on public.site_content from anon, authenticated;
grant all on public.site_content to service_role;
grant select on public.site_content to anon;
grant select, insert, update, delete on public.site_content to authenticated;

-- It is the public website's text: anyone may read it, only admins may change it.
drop policy if exists "read site content" on public.site_content;
create policy "read site content" on public.site_content for select to anon, authenticated using (true);

drop policy if exists "admins manage site content" on public.site_content;
create policy "admins manage site content" on public.site_content
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop trigger if exists site_content_touch on public.site_content;
create trigger site_content_touch before update on public.site_content
  for each row execute function public.touch_updated_at();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-media', 'site-media', true, 4194304, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admins manage site media" on storage.objects;
create policy "admins manage site media" on storage.objects
  for all to authenticated
  using (bucket_id = 'site-media' and (select public.is_admin()))
  with check (bucket_id = 'site-media' and (select public.is_admin()));
