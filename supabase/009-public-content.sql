-- Services and pricing, the portfolio (with approval), testimonials, and fuller enquiries.
-- Run after 008-legal.sql. Safe to run again.

/* ---------- services ---------- */

create table if not exists public.services (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  name          text not null unique check (char_length(name) between 1 and 120),
  category      text not null check (category in ('film', 'audio', 'photography', 'space_hire', 'other')),
  description   text check (char_length(description) <= 600),
  pricing_model text not null default 'quote'
                check (pricing_model in ('quote', 'fixed', 'starting_from', 'hourly', 'daily', 'package')),
  base_price    numeric(14, 2) check (base_price > 0),
  currency      text not null default 'SLE' check (currency in ('SLE', 'USD')),
  addons        text check (char_length(addons) <= 600),
  delivery_time text check (char_length(delivery_time) <= 80),
  available     boolean not null default false,
  featured      boolean not null default false,
  constraint services_price_needed check (pricing_model = 'quote' or base_price is not null)
);

-- "Price on request" keeps no figure, so nothing private can leak to the website.
create or replace function public.service_guard() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.pricing_model = 'quote' then new.base_price := null; end if;
  return new;
end $$;
drop trigger if exists service_guard on public.services;
create trigger service_guard before insert or update on public.services
  for each row execute function public.service_guard();
drop trigger if exists services_touch on public.services;
create trigger services_touch before update on public.services
  for each row execute function public.touch_updated_at();

alter table public.services enable row level security;
revoke all on public.services from anon, authenticated;
grant all on public.services to service_role;
grant select on public.services to anon;
grant select, insert, update, delete on public.services to authenticated;

drop policy if exists "public reads offered services" on public.services;
create policy "public reads offered services" on public.services for select to anon using (available);
drop policy if exists "members read services" on public.services;
create policy "members read services" on public.services for select to authenticated using ((select public.is_member()));
drop policy if exists "admins manage services" on public.services;
create policy "admins manage services" on public.services for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

/* ---------- portfolio: nothing is public until an admin publishes it ---------- */

create table if not exists public.portfolio_items (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid default auth.uid(),
  title          text not null check (char_length(title) between 1 and 120),
  category       text not null check (category in ('film', 'audio', 'photography', 'space_hire', 'other')),
  summary        text check (char_length(summary) <= 600),
  client_credit  text check (char_length(client_credit) <= 120),
  image_url      text check (char_length(image_url) <= 500 and image_url ~ '^https?://'),
  video_url      text check (char_length(video_url) <= 500 and video_url ~ '^https?://'),
  project_id     uuid references public.projects (id) on delete set null,
  client_cleared boolean not null default false,
  featured       boolean not null default false,
  status         text not null default 'draft' check (status in ('draft', 'in_review', 'published')),
  review_note    text check (char_length(review_note) <= 500),
  published_at   timestamptz,
  published_by   uuid,
  constraint portfolio_publish_needs_consent check (status <> 'published' or client_cleared),
  constraint portfolio_publish_needs_picture check (status <> 'published' or image_url is not null)
);

create or replace function public.portfolio_guard() returns trigger
language plpgsql set search_path = ''
as $$
begin
  -- Who approved it, and who made it, are recorded here rather than taken from the request.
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
  -- Choosing what the website puts first is an admin's call.
  if auth.uid() is not null and not public.is_admin() then
    new.featured := case when tg_op = 'UPDATE' then old.featured else false end;
  end if;
  return new;
end $$;
drop trigger if exists portfolio_guard on public.portfolio_items;
create trigger portfolio_guard before insert or update on public.portfolio_items
  for each row execute function public.portfolio_guard();
drop trigger if exists portfolio_touch on public.portfolio_items;
create trigger portfolio_touch before update on public.portfolio_items
  for each row execute function public.touch_updated_at();

alter table public.portfolio_items enable row level security;
revoke all on public.portfolio_items from anon, authenticated;
grant all on public.portfolio_items to service_role;
-- The public gets only what the website shows: no internal notes, project links or people.
grant select (id, title, category, summary, client_credit, image_url, video_url, featured, status, published_at)
  on public.portfolio_items to anon;
grant select, insert, update, delete on public.portfolio_items to authenticated;

drop policy if exists "public reads published work" on public.portfolio_items;
create policy "public reads published work" on public.portfolio_items for select to anon using (status = 'published');
drop policy if exists "members read portfolio" on public.portfolio_items;
create policy "members read portfolio" on public.portfolio_items for select to authenticated
  using ((select public.is_member()));
drop policy if exists "members add drafts" on public.portfolio_items;
create policy "members add drafts" on public.portfolio_items for insert to authenticated
  with check ((select public.is_member()) and status in ('draft', 'in_review'));
drop policy if exists "members edit drafts" on public.portfolio_items;
create policy "members edit drafts" on public.portfolio_items for update to authenticated
  using ((select public.is_member()) and status in ('draft', 'in_review'))
  with check ((select public.is_member()) and status in ('draft', 'in_review'));
drop policy if exists "admins manage portfolio" on public.portfolio_items;
create policy "admins manage portfolio" on public.portfolio_items for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

/* ---------- testimonials ---------- */

create table if not exists public.testimonials (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  quote      text not null check (char_length(quote) between 1 and 500),
  author     text not null check (char_length(author) between 1 and 80),
  role       text check (char_length(role) <= 100),
  project_id uuid references public.projects (id) on delete set null,
  consent    boolean not null default false,
  status     text not null default 'draft' check (status in ('draft', 'published')),
  constraint testimonials_publish_needs_consent check (status <> 'published' or consent)
);

drop trigger if exists testimonials_touch on public.testimonials;
create trigger testimonials_touch before update on public.testimonials
  for each row execute function public.touch_updated_at();

alter table public.testimonials enable row level security;
revoke all on public.testimonials from anon, authenticated;
grant all on public.testimonials to service_role;
grant select (id, quote, author, role, status, created_at) on public.testimonials to anon;
grant select, insert, update, delete on public.testimonials to authenticated;

drop policy if exists "public reads published testimonials" on public.testimonials;
create policy "public reads published testimonials" on public.testimonials for select to anon
  using (status = 'published');
drop policy if exists "admins manage testimonials" on public.testimonials;
create policy "admins manage testimonials" on public.testimonials for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

/* ---------- fuller enquiries ---------- */

alter table public.leads add column if not exists service text check (char_length(service) <= 120);
alter table public.leads add column if not exists budget text check (char_length(budget) <= 60);
alter table public.leads add column if not exists preferred_date date;

/* ---------- portfolio pictures ---------- */

-- A public bucket: a picture can be opened by anyone who has its (random, unlisted) address,
-- even before the item is published. Upload finished, shareable images only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio-media', 'portfolio-media', true, 4194304, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "portfolio files add" on storage.objects;
create policy "portfolio files add" on storage.objects for insert to authenticated
  with check (bucket_id = 'portfolio-media' and (select public.is_member()));
drop policy if exists "portfolio files manage" on storage.objects;
create policy "portfolio files manage" on storage.objects for all to authenticated
  using (bucket_id = 'portfolio-media' and (select public.is_admin()))
  with check (bucket_id = 'portfolio-media' and (select public.is_admin()));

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
                          'quote', 'author', 'role', 'client_credit', 'review_note', 'addons', 'budget'];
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
      when 'testimonials' then r ->> 'author'
      else coalesce(r ->> 'name', r ->> 'title', r ->> 'client_name', r ->> 'note')
    end,
    diff
  );
  return null;
end $$;

drop trigger if exists log_activity on public.services;
create trigger log_activity after insert or update or delete on public.services
  for each row execute function public.log_activity();
drop trigger if exists log_activity on public.portfolio_items;
create trigger log_activity after insert or update or delete on public.portfolio_items
  for each row execute function public.log_activity();
drop trigger if exists log_activity on public.testimonials;
create trigger log_activity after insert or update or delete on public.testimonials
  for each row execute function public.log_activity();
