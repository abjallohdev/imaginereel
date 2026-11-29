-- Headings for the Work and Services sections, editable under Pages & images.
-- Run after 004-content.sql. Safe to run again.

alter table public.site_content drop constraint if exists site_content_key_check;
alter table public.site_content add constraint site_content_key_check check (key in
  ('hero', 'enquiry', 'film', 'sound', 'stills', 'work', 'process', 'services', 'hire', 'contact'));
