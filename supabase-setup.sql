-- =====================================================================
-- directed drama: database setup (run ONCE in Supabase > SQL Editor)
-- Before running: replace REPLACE_WITH_MANJIRI_EMAIL below with the email
-- of the admin account (the one you create in Authentication > Users).
-- Safe to run more than once: policies are dropped and recreated each time.
-- =====================================================================

-- 1) WHO IS THE ADMIN?
create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select coalesce(
    lower(auth.jwt() ->> 'email') = any (array['kumawatmanjiri@gmail.com']),
    false
  );
$$;

-- 2) TABLE: one row per editable photo ("home_photo", "about_photo")
create table if not exists public.site_images (
  key         text primary key check (key in ('home_photo', 'about_photo')),
  url         text not null,
  alt         text not null default '',
  path        text,
  updated_at  timestamptz not null default now()
);

-- 3) TABLE: one row per contact detail (email, whatsapp, social links)
create table if not exists public.site_settings (
  key         text primary key check (key in ('contact_email','whatsapp_number','instagram_link','linkedin_link','clients_page')),
  value       text not null default '',
  label       text not null default '',
  updated_at  timestamptz not null default now()
);

-- Allow 'clients_page' key on older installations
alter table public.site_settings drop constraint if exists site_settings_key_check;
alter table public.site_settings add constraint site_settings_key_check check (key in ('contact_email','whatsapp_number','instagram_link','linkedin_link','clients_page','featured_work'));

-- 4) TABLE: one row per portfolio project
create table if not exists public.projects (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  category      text not null default 'Brand',
  challenge     text not null default '',
  did           text not null default '',
  result_num    text not null default '',
  result_text   text not null default '',
  reel_link     text not null default '',
  cover_url     text not null default '',
  cover_alt     text not null default '',
  cover_path    text,
  featured      boolean not null default false,
  sort_order    bigint not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Upgrade sort_order to bigint if an older run created it as integer
alter table public.projects alter column sort_order type bigint;

-- 4) GRANTS (door lock): roles may use the tables at all
grant usage on schema public to anon, authenticated;
grant select on public.site_images to anon, authenticated;
grant insert, update, delete on public.site_images to authenticated;
grant select on public.projects to anon, authenticated;
grant insert, update, delete on public.projects to authenticated;
grant select on public.site_settings to anon, authenticated;
grant insert, update, delete on public.site_settings to authenticated;

-- 5) TURN ON ROW LEVEL SECURITY (the guard inside)
alter table public.site_images enable row level security;
alter table public.projects enable row level security;
alter table public.site_settings enable row level security;

-- Drop old policies so this file is safe to re-run.
drop policy if exists "public can read site images" on public.site_images;
drop policy if exists "admin can insert site images" on public.site_images;
drop policy if exists "admin can update site images" on public.site_images;
drop policy if exists "admin can delete site images" on public.site_images;
drop policy if exists "public can read projects" on public.projects;
drop policy if exists "admin can insert projects" on public.projects;
drop policy if exists "admin can update projects" on public.projects;
drop policy if exists "admin can delete projects" on public.projects;
drop policy if exists "public can read site settings" on public.site_settings;
drop policy if exists "admin can insert site settings" on public.site_settings;
drop policy if exists "admin can update site settings" on public.site_settings;
drop policy if exists "admin can delete site settings" on public.site_settings;

-- Everyone may READ photo addresses and projects.
create policy "public can read site images"
  on public.site_images for select using (true);
create policy "public can read projects"
  on public.projects for select using (true);

-- Only the admin may ADD / CHANGE / DELETE photos and projects.
create policy "admin can insert site images"
  on public.site_images for insert with check (public.is_admin());
create policy "admin can update site images"
  on public.site_images for update using (public.is_admin()) with check (public.is_admin());
create policy "admin can delete site images"
  on public.site_images for delete using (public.is_admin());

create policy "admin can insert projects"
  on public.projects for insert with check (public.is_admin());
create policy "admin can update projects"
  on public.projects for update using (public.is_admin()) with check (public.is_admin());
create policy "admin can delete projects"
  on public.projects for delete using (public.is_admin());

-- Everyone may READ contact details.
create policy "public can read site settings"
  on public.site_settings for select using (true);

-- Only the admin may ADD / CHANGE / DELETE contact details.
create policy "admin can insert site settings"
  on public.site_settings for insert with check (public.is_admin());
create policy "admin can update site settings"
  on public.site_settings for update using (public.is_admin()) with check (public.is_admin());
create policy "admin can delete site settings"
  on public.site_settings for delete using (public.is_admin());

-- 5) TABLE: one row per client logo / brand
create table if not exists public.clients (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  logo_url      text not null default '',
  website_link  text not null default '',
  visible       boolean not null default true,
  sort_order    bigint not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Add visible column if an older run created the table without it
alter table public.clients add column if not exists visible boolean not null default true;

grant select on public.clients to anon, authenticated;
grant insert, update, delete on public.clients to authenticated;

alter table public.clients enable row level security;

drop policy if exists "public can read clients" on public.clients;
drop policy if exists "admin can insert clients" on public.clients;
drop policy if exists "admin can update clients" on public.clients;
drop policy if exists "admin can delete clients" on public.clients;

create policy "public can read clients"
  on public.clients for select using (true);

create policy "admin can insert clients"
  on public.clients for insert with check (public.is_admin());
create policy "admin can update clients"
  on public.clients for update using (public.is_admin()) with check (public.is_admin());
create policy "admin can delete clients"
  on public.clients for delete using (public.is_admin());

-- 6) STORAGE BUCKET: photo files live here (reused for project covers)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-images', 'site-images', true, 2097152,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Only the admin may upload / replace / list / delete files in that bucket.
drop policy if exists "admin can upload site images" on storage.objects;
drop policy if exists "admin can update site images files" on storage.objects;
drop policy if exists "admin can delete site images files" on storage.objects;
drop policy if exists "admin can list site images files" on storage.objects;

create policy "admin can upload site images"
  on storage.objects for insert with check (bucket_id = 'site-images' and public.is_admin());
create policy "admin can update site images files"
  on storage.objects for update using (bucket_id = 'site-images' and public.is_admin());
create policy "admin can delete site images files"
  on storage.objects for delete using (bucket_id = 'site-images' and public.is_admin());
create policy "admin can list site images files"
  on storage.objects for select using (bucket_id = 'site-images' and public.is_admin());
