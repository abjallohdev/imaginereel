-- Quotes, invoices, payments and receipts, crew rates and payouts. All admin-only.
-- Run after 005-crm.sql. Safe to run again.

/* ---------- who you are on paper ---------- */

create table if not exists public.billing_settings (
  id                   boolean primary key default true check (id),
  business_name        text not null default 'iMAGiNEREEL STUDiOS' check (char_length(business_name) between 1 and 120),
  address              text not null default '' check (char_length(address) <= 300),
  phone                text not null default '' check (char_length(phone) <= 60),
  email                text not null default '' check (char_length(email) <= 200),
  tax_name             text not null default '' check (char_length(tax_name) <= 30),
  tax_rate             numeric(5, 2) not null default 0 check (tax_rate between 0 and 100),
  payment_instructions text not null default '' check (char_length(payment_instructions) <= 800),
  terms                text not null default '' check (char_length(terms) <= 800),
  due_days             integer not null default 14 check (due_days between 0 and 365)
);
insert into public.billing_settings (id) values (true) on conflict do nothing;

/* ---------- numbering: one unbroken series per kind per year ---------- */

create table if not exists public.number_counters (
  series text not null,
  year   integer not null,
  last   integer not null default 0,
  primary key (series, year)
);

create or replace function public.next_number(prefix text, on_date date) returns text
language plpgsql security definer set search_path = ''
as $$
declare n integer; y integer := extract(year from on_date);
begin
  insert into public.number_counters as c (series, year, last) values (prefix, y, 1)
    on conflict (series, year) do update set last = c.last + 1
    returning last into n;
  return prefix || '-' || y || '-' || lpad(n::text, 4, '0');
end $$;
revoke all on function public.next_number(text, date) from public, anon, authenticated;

/* ---------- quotes and invoices ---------- */

create table if not exists public.documents (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  kind           text not null check (kind in ('quote', 'invoice')),
  number         text unique,
  status         text not null default 'draft' check (status in ('draft', 'sent', 'accepted', 'declined', 'void')),
  client_id      uuid not null references public.clients (id) on delete restrict,
  project_id     uuid references public.projects (id) on delete restrict,
  quote_id       uuid references public.documents (id) on delete restrict,
  issue_date     date not null,
  due_date       date not null,
  currency       text not null check (currency in ('SLE', 'USD')),
  items          jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 40),
  tax_rate       numeric(5, 2) not null default 0 check (tax_rate between 0 and 100),
  tax_name       text not null default '' check (char_length(tax_name) <= 30),
  subtotal       numeric(14, 2) not null default 0,
  tax            numeric(14, 2) not null default 0,
  total          numeric(14, 2) not null default 0,
  notes          text check (char_length(notes) <= 2000),
  -- Copied when issued, so later changes to settings or the client don't rewrite old paperwork.
  business       jsonb,
  billed_to      jsonb,
  check (due_date >= issue_date)
);
-- A quote becomes at most one live invoice.
create unique index if not exists one_invoice_per_quote on public.documents (quote_id)
  where kind = 'invoice' and status <> 'void';

alter table public.finance_entries add column if not exists invoice_id uuid references public.documents (id) on delete restrict;
alter table public.finance_entries add column if not exists method text check (char_length(method) <= 40);
alter table public.finance_entries add column if not exists receipt_number text unique;
alter table public.finance_entries add column if not exists receipt_path text check (char_length(receipt_path) <= 200);

create or replace function public.guard_document() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare item jsonb; sum_ numeric := 0;
begin
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then raise exception 'Issued documents are kept. Void an invoice instead.'; end if;
    return old;
  end if;

  if tg_op = 'INSERT' and new.status <> 'draft' then raise exception 'A new document starts as a draft.'; end if;

  if tg_op = 'UPDATE' and old.status <> 'draft' then
    if row(new.kind, new.number, new.client_id, new.project_id, new.quote_id, new.issue_date, new.due_date,
           new.currency, new.items, new.tax_rate, new.tax_name, new.subtotal, new.tax, new.total, new.notes,
           new.business, new.billed_to)
       is distinct from
       row(old.kind, old.number, old.client_id, old.project_id, old.quote_id, old.issue_date, old.due_date,
           old.currency, old.items, old.tax_rate, old.tax_name, old.subtotal, old.tax, old.total, old.notes,
           old.business, old.billed_to)
    then raise exception 'An issued document can no longer be edited.'; end if;

    if new.status is distinct from old.status then
      if not ((old.kind = 'quote' and old.status = 'sent' and new.status in ('accepted', 'declined'))
           or (old.kind = 'invoice' and old.status = 'sent' and new.status = 'void'))
      then raise exception 'That change of status isn’t allowed.'; end if;
      if new.status = 'void' and exists (select 1 from public.finance_entries f where f.invoice_id = old.id and f.kind = 'income')
      then raise exception 'This invoice has payments. Remove them before voiding it.'; end if;
    end if;
    new.updated_at := now();
    return new;
  end if;

  -- Still a draft (or being issued): the totals are always worked out here, never taken from the browser.
  if tg_op = 'UPDATE' and new.status not in ('draft', 'sent') then raise exception 'Issue the draft first.'; end if;
  for item in select * from jsonb_array_elements(new.items) loop
    if char_length(coalesce(item ->> 'description', '')) not between 1 and 200
       or coalesce((item ->> 'quantity')::numeric, 0) <= 0
       or coalesce((item ->> 'price')::numeric, -1) < 0
    then raise exception 'Each line needs a description, a quantity above zero and a price.'; end if;
    sum_ := sum_ + round((item ->> 'quantity')::numeric * (item ->> 'price')::numeric, 2);
  end loop;
  if new.project_id is not null and exists (
    select 1 from public.projects p where p.id = new.project_id and p.client_id is not null and p.client_id <> new.client_id)
  then raise exception 'That project belongs to a different client.'; end if;

  new.subtotal := sum_;
  new.tax := round(sum_ * new.tax_rate / 100, 2);
  new.total := sum_ + new.tax;
  new.number := null;
  new.business := null;
  new.billed_to := null;
  new.updated_at := now();

  if new.status = 'sent' then
    if new.total <= 0 then raise exception 'The total must be more than zero.'; end if;
    new.number := public.next_number(case new.kind when 'quote' then 'QUO' else 'INV' end, new.issue_date);
    select to_jsonb(s) - 'id' - 'due_days' - 'tax_rate' - 'tax_name' into new.business from public.billing_settings s;
    select jsonb_build_object('name', c.name, 'contact_person', c.contact_person, 'email', c.email, 'phone', c.phone)
      into new.billed_to from public.clients c where c.id = new.client_id;
  end if;
  return new;
end $$;

drop trigger if exists documents_guard on public.documents;
create trigger documents_guard before insert or update or delete on public.documents
  for each row execute function public.guard_document();

-- Issuing an invoice records the agreed fee in Finance; voiding it takes that away again.
create or replace function public.book_invoice() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.kind <> 'invoice' or new.status is not distinct from old.status then return null; end if;
  if new.status = 'sent' then
    insert into public.finance_entries (kind, amount, currency, entry_date, category, description, project_id, invoice_id)
    values ('agreed', new.total, new.currency, new.issue_date, 'Invoice', new.number, new.project_id, new.id);
  elsif new.status = 'void' then
    delete from public.finance_entries where invoice_id = new.id and kind = 'agreed';
  end if;
  return null;
end $$;

drop trigger if exists documents_book on public.documents;
create trigger documents_book after update on public.documents
  for each row execute function public.book_invoice();

/* ---------- crew rates and payouts ---------- */

-- Kept apart from the crew list, which staff can see.
create table if not exists public.crew_rates (
  crew_id  uuid primary key references public.crew (id) on delete cascade,
  rate     numeric(14, 2) not null check (rate > 0),
  unit     text not null check (unit in ('day', 'hour')),
  currency text not null check (currency in ('SLE', 'USD'))
);

create table if not exists public.crew_payouts (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  crew_id          uuid not null references public.crew (id) on delete restrict,
  project_id       uuid references public.projects (id) on delete restrict,
  -- One assignment can only be paid for once.
  allocation_id    uuid unique references public.allocations (id) on delete set null,
  description      text not null check (char_length(description) between 1 and 200),
  work_date        date not null,
  amount           numeric(14, 2) not null check (amount > 0),
  currency         text not null check (currency in ('SLE', 'USD')),
  status           text not null default 'pending' check (status in ('pending', 'paid')),
  paid_on          date,
  method           text check (char_length(method) <= 40),
  finance_entry_id uuid references public.finance_entries (id) on delete restrict
);

create or replace function public.guard_payout() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare entry uuid; who text;
begin
  if tg_op = 'DELETE' then
    if old.status = 'paid' then raise exception 'A paid payout is kept. Mark it unpaid first.'; end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    if new.status <> 'pending' then raise exception 'A new payout starts as unpaid.'; end if;
    new.finance_entry_id := null;
    return new;
  end if;

  if old.status = 'paid' and new.status = 'paid' then
    -- The assignment may be deleted later; nothing else about a paid payout changes.
    if row(new.crew_id, new.project_id, new.description, new.work_date, new.amount, new.currency, new.paid_on, new.method, new.finance_entry_id)
       is distinct from
       row(old.crew_id, old.project_id, old.description, old.work_date, old.amount, old.currency, old.paid_on, old.method, old.finance_entry_id)
    then raise exception 'A paid payout can no longer be edited.'; end if;
  elsif old.status = 'pending' and new.status = 'paid' then
    new.paid_on := coalesce(new.paid_on, current_date);
    select name into who from public.crew where id = new.crew_id;
    insert into public.finance_entries (kind, amount, currency, entry_date, category, description, project_id, method)
    values ('expense', new.amount, new.currency, new.paid_on, 'Crew payout', left(who || ' – ' || new.description, 200), new.project_id, new.method)
    returning id into entry;
    new.finance_entry_id := entry;
  elsif old.status = 'paid' and new.status = 'pending' then
    -- The expense it created is removed by payouts_unbook, once this row no longer points at it.
    new.finance_entry_id := null;
    new.paid_on := null;
  end if;
  return new;
end $$;

drop trigger if exists payouts_guard on public.crew_payouts;
create trigger payouts_guard before insert or update or delete on public.crew_payouts
  for each row execute function public.guard_payout();

create or replace function public.unbook_payout() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.status = 'paid' and new.status = 'pending' and old.finance_entry_id is not null then
    delete from public.finance_entries where id = old.finance_entry_id;
  end if;
  return null;
end $$;

drop trigger if exists payouts_unbook on public.crew_payouts;
create trigger payouts_unbook after update on public.crew_payouts
  for each row execute function public.unbook_payout();

/* ---------- money entries: payments, receipt numbers, protected rows ---------- */

create or replace function public.guard_finance() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare inv public.documents; paid numeric;
begin
  -- Rows made by an invoice or a payout change only through them (depth 1 = typed in directly).
  if tg_op in ('UPDATE', 'DELETE') and pg_trigger_depth() = 1 then
    if old.kind = 'agreed' and old.invoice_id is not null then
      raise exception 'This fee comes from an invoice. Void the invoice to remove it.';
    end if;
    if exists (select 1 from public.crew_payouts p where p.finance_entry_id = old.id)
       and (tg_op = 'DELETE' or row(new.kind, new.amount, new.currency) is distinct from row(old.kind, old.amount, old.currency)) then
      raise exception 'This expense comes from a crew payout. Change it under Payouts.';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;

  if tg_op = 'INSERT' then
    new.receipt_number := case when new.kind = 'income' then public.next_number('REC', new.entry_date) end;
  else
    new.receipt_number := coalesce(old.receipt_number, case when new.kind = 'income' then public.next_number('REC', new.entry_date) end);
  end if;

  if new.invoice_id is not null and new.kind = 'income' then
    -- Lock the invoice so two payments at once can't both fit the same balance.
    select * into inv from public.documents where id = new.invoice_id for update;
    if inv.kind <> 'invoice' or inv.status <> 'sent' then raise exception 'Payments go against an issued invoice.'; end if;
    if inv.currency <> new.currency then raise exception 'Pay in the invoice’s currency.'; end if;
    select coalesce(sum(amount), 0) into paid from public.finance_entries
      where invoice_id = new.invoice_id and kind = 'income' and id <> new.id;
    if paid + new.amount > inv.total then raise exception 'That is more than is owed on this invoice.'; end if;
    new.project_id := inv.project_id;
  end if;
  return new;
end $$;

drop trigger if exists finance_guard on public.finance_entries;
create trigger finance_guard before insert or update or delete on public.finance_entries
  for each row execute function public.guard_finance();

/* ---------- the activity log can name these ---------- */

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
                          'items', 'business', 'billed_to', 'address', 'payment_instructions', 'terms', 'receipt_path'];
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
      else coalesce(r ->> 'name', r ->> 'title', r ->> 'client_name', r ->> 'note')
    end,
    diff
  );
  return null;
end $$;

/* ---------- access: admins only ---------- */

do $$
declare t text;
begin
  foreach t in array array['billing_settings', 'documents', 'crew_rates', 'crew_payouts', 'number_counters'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('drop policy if exists "admins manage" on public.%I', t);
  end loop;
  -- number_counters gets no grant: only the numbering function touches it.
  foreach t in array array['billing_settings', 'documents', 'crew_rates', 'crew_payouts'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "admins manage" on public.%I for all to authenticated
      using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;
  foreach t in array array['billing_settings', 'documents', 'crew_rates', 'crew_payouts'] loop
    execute format('drop trigger if exists log_activity on public.%I', t);
    execute format('create trigger log_activity after insert or update or delete on public.%I
      for each row execute function public.log_activity()', t);
  end loop;
end $$;

/* ---------- expense receipts: a private bucket ---------- */

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 4194304, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = false,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admins manage receipts" on storage.objects;
create policy "admins manage receipts" on storage.objects
  for all to authenticated
  using (bucket_id = 'receipts' and (select public.is_admin()))
  with check (bucket_id = 'receipts' and (select public.is_admin()));
