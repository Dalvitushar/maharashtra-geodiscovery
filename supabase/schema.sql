-- Maharashtra GeoDiscovery MVP schema
-- Run in Supabase SQL Editor. Review policies before production deployment.

create extension if not exists postgis with schema extensions;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'contributor' check (role in ('contributor','reviewer','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.places (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  category text not null check (category in ('natural','historical','water','infrastructure','terrain','local')),
  country_code char(2) not null default 'IN',
  state text not null default 'Maharashtra',
  district text not null,
  taluka text,
  village text,
  latitude double precision not null check (latitude between 5 and 38),
  longitude double precision not null check (longitude between 65 and 100),
  geom extensions.geography(point,4326) generated always as
    (extensions.st_setsrid(extensions.st_makepoint(longitude,latitude),4326)::extensions.geography) stored,
  description text check (description is null or char_length(description) <= 1500),
  source_type text not null default 'field_observation'
    check (source_type in ('field_observation','government_dataset','open_dataset','historical_record','community_report','remote_sensing')),
  source_url text,
  image_url text,
  accuracy_m integer check (accuracy_m is null or accuracy_m between 1 and 100000),
  observed_on date,
  status text not null default 'pending' check (status in ('pending','approved','rejected','needs_changes')),
  submitted_by uuid references auth.users(id) on delete set null,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,
  sensitivity text not null default 'public'
    check (sensitivity in ('public','generalized','restricted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists places_geom_idx on public.places using gist (geom);
create index if not exists places_category_status_idx on public.places(category,status);
create index if not exists places_admin_area_idx on public.places(state,district,taluka,village);
create index if not exists places_created_idx on public.places(created_at desc);

create or replace function public.set_place_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists places_updated_at on public.places;
create trigger places_updated_at before update on public.places
for each row execute function public.set_place_updated_at();

create or replace function public.is_reviewer()
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles p where p.id = auth.uid() and p.role in ('reviewer','admin'));
$$;

alter table public.profiles enable row level security;
alter table public.places enable row level security;

drop policy if exists "profile read own" on public.profiles;
create policy "profile read own" on public.profiles for select to authenticated using (id = auth.uid() or public.is_reviewer());

-- No client-side profile insert/update policy: assign reviewer/admin roles manually
-- from the Supabase SQL editor or a trusted server process.

drop policy if exists "public read approved places" on public.places;
create policy "public read approved places" on public.places for select to anon, authenticated
using (status = 'approved' and sensitivity = 'public');

drop policy if exists "reviewers read all places" on public.places;
create policy "reviewers read all places" on public.places for select to authenticated
using (public.is_reviewer());

drop policy if exists "public submit pending places" on public.places;
create policy "public submit pending places" on public.places for insert to anon, authenticated
with check (
  status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
  and sensitivity in ('public','generalized')
);

drop policy if exists "reviewers update places" on public.places;
create policy "reviewers update places" on public.places for update to authenticated
using (public.is_reviewer())
with check (public.is_reviewer());

-- Create an admin profile only after the user has registered and confirmed their email:
-- insert into public.profiles (id, display_name, role)
-- select id, 'Project Administrator', 'admin'
-- from auth.users where email = 'YOUR_ADMIN_EMAIL';
--
-- Never expose the Supabase service-role key in the browser.
