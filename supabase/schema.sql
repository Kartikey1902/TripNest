-- ============================================================================
-- TripNest — PostgreSQL / Supabase Database Schema
-- Aligned with the TripNest Project Master Synopsis (Sections 7 & 9)
-- ============================================================================
-- Run this in Supabase SQL Editor (or via `supabase db push`).
-- Safe to run on a fresh Supabase project with default `auth` schema.

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Helper functions & triggers
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. User profiles (linked 1:1 to auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  email text unique,
  profile_image text,
  preferred_travel_style text default 'balanced' check (
    preferred_travel_style in ('budget', 'balanced', 'comfort', 'luxury', 'adventure', 'nature', 'heritage', 'spiritual', 'weekend')
  ),
  preferred_budget_tier text default 'moderate' check (
    preferred_budget_tier in ('budget', 'moderate', 'premium')
  ),
  home_city text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, profile_image)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.email,
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. Admin roles & audit logs
-- ----------------------------------------------------------------------------
create table if not exists public.admin_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('admin', 'editor')),
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

create or replace function public.is_admin(check_uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when check_uid is null then false
    when check_uid is distinct from auth.uid() then false
    else exists (
      select 1
      from public.admin_roles ar
      where ar.user_id = check_uid
        and ar.role in ('admin', 'editor')
    )
  end;
$$;

create or replace function public.is_super_admin(check_uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when check_uid is null then false
    when check_uid is distinct from auth.uid() then false
    else exists (
      select 1
      from public.admin_roles ar
      where ar.user_id = check_uid
        and ar.role = 'admin'
    )
  end;
$$;

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid references auth.users (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. Geography: Countries & States (ready for pan-India & global expansion)
-- ----------------------------------------------------------------------------
create table if not exists public.countries (
  id uuid primary key default gen_random_uuid(),
  country_name text not null unique,
  country_code text not null unique check (char_length(country_code) between 2 and 3),
  created_at timestamptz not null default now()
);

create table if not exists public.states (
  id uuid primary key default gen_random_uuid(),
  country_id uuid not null references public.countries (id) on delete cascade,
  state_name text not null,
  state_code text not null,
  region text not null default 'Eastern India',
  tagline text,
  description text,
  hero_image text,
  created_at timestamptz not null default now(),
  unique (country_id, state_code)
);

-- ----------------------------------------------------------------------------
-- 4. Categories
-- ----------------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  category_name text not null unique,
  slug text not null unique,
  description text,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 5. Destinations
-- ----------------------------------------------------------------------------
create table if not exists public.destinations (
  id uuid primary key default gen_random_uuid(),
  state_id uuid not null references public.states (id) on delete restrict,
  category_id uuid references public.categories (id) on delete set null,
  name text not null,
  slug text not null unique,
  tagline text,
  description text not null,
  best_time text not null,
  best_months integer[] default '{}',
  budget_min integer not null check (budget_min >= 0),
  budget_max integer not null check (budget_max >= budget_min),
  recommended_days_min integer not null default 2 check (recommended_days_min >= 1),
  recommended_days_max integer not null default 4 check (recommended_days_max >= recommended_days_min),
  latitude double precision not null,
  longitude double precision not null,
  cover_image text,
  cover_image_source text,
  travel_tips text[] default '{}',
  permits_info text,
  official_source_url text,
  last_checked_at date not null default current_date,
  travel_styles text[] default '{}',
  nearest_hub text,
  is_featured boolean not null default false,
  is_hidden_gem boolean not null default false,
  published_status text not null default 'draft' check (published_status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_destinations_updated_at
  before update on public.destinations
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. Attractions
-- ----------------------------------------------------------------------------
create table if not exists public.attractions (
  id uuid primary key default gen_random_uuid(),
  destination_id uuid not null references public.destinations (id) on delete cascade,
  name text not null,
  description text not null,
  category text not null,
  visit_duration_hours numeric(4, 1) not null default 2.0 check (visit_duration_hours > 0),
  latitude double precision not null,
  longitude double precision not null,
  entry_fee_estimate integer not null default 0 check (entry_fee_estimate >= 0),
  best_time_of_day text not null default 'morning' check (
    best_time_of_day in ('morning', 'afternoon', 'evening', 'anytime')
  ),
  is_hidden_gem boolean not null default false,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 7. Destination Images (with usage rights & source attribution)
-- ----------------------------------------------------------------------------
create table if not exists public.destination_images (
  id uuid primary key default gen_random_uuid(),
  destination_id uuid not null references public.destinations (id) on delete cascade,
  image_url text not null,
  caption text,
  display_order integer not null default 0,
  source_name text not null,
  usage_rights text not null,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 8. User Favourites
-- ----------------------------------------------------------------------------
create table if not exists public.user_favourites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  destination_id uuid not null references public.destinations (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, destination_id)
);

-- ----------------------------------------------------------------------------
-- 9. Trips, Itinerary Items & Expenses
-- ----------------------------------------------------------------------------
create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  trip_name text not null,
  start_location text not null,
  destination_id uuid not null references public.destinations (id) on delete restrict,
  start_date date,
  end_date date,
  duration_days integer not null check (duration_days between 1 and 21),
  traveller_count integer not null default 2 check (traveller_count between 1 and 30),
  budget integer not null check (budget >= 0),
  travel_style text not null default 'balanced' check (
    travel_style in ('budget', 'balanced', 'comfort', 'luxury', 'adventure', 'nature', 'heritage', 'spiritual', 'weekend')
  ),
  pace text not null default 'moderate' check (pace in ('relaxed', 'moderate', 'packed')),
  notes text,
  is_shared boolean not null default false,
  share_slug text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_trips_updated_at
  before update on public.trips
  for each row execute function public.set_updated_at();

create table if not exists public.trip_itinerary_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  day_number integer not null check (day_number >= 1),
  attraction_id uuid references public.attractions (id) on delete set null,
  activity_title text not null,
  description text,
  time_slot text default 'Morning',
  estimated_cost integer not null default 0 check (estimated_cost >= 0),
  sequence_number integer not null default 0,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.trip_expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  category text not null check (
    category in ('transport', 'accommodation', 'food', 'local_travel', 'activities', 'other')
  ),
  estimated_amount integer not null default 0 check (estimated_amount >= 0),
  notes text,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Indexes for query performance (Section 7)
-- ----------------------------------------------------------------------------
create index if not exists idx_states_country_id on public.states (country_id);
create index if not exists idx_destinations_slug on public.destinations (slug);
create index if not exists idx_destinations_state_id on public.destinations (state_id);
create index if not exists idx_destinations_category_id on public.destinations (category_id);
create index if not exists idx_destinations_published_status on public.destinations (published_status);
create index if not exists idx_destinations_featured on public.destinations (is_featured) where is_featured = true;
create index if not exists idx_attractions_destination_id on public.attractions (destination_id);
create index if not exists idx_destination_images_destination_id on public.destination_images (destination_id);
create index if not exists idx_user_favourites_user_id on public.user_favourites (user_id);
create index if not exists idx_trips_user_id on public.trips (user_id);
create index if not exists idx_trips_destination_id on public.trips (destination_id);
create index if not exists idx_trips_share_slug on public.trips (share_slug) where share_slug is not null;
create index if not exists idx_trip_itinerary_items_trip_id on public.trip_itinerary_items (trip_id, day_number, sequence_number);
create index if not exists idx_trip_expenses_trip_id on public.trip_expenses (trip_id);
create index if not exists idx_admin_audit_logs_created_at on public.admin_audit_logs (created_at desc);

create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
     and new.id = old.id
     and new.action = old.action
     and new.entity_type = old.entity_type
     and new.entity_id is not distinct from old.entity_id
     and new.details is not distinct from old.details
     and new.created_at = old.created_at
     and old.admin_user_id is not null
     and new.admin_user_id is null
  then
    return new;
  end if;

  raise exception 'public.admin_audit_logs is append-only; % is prohibited.', tg_op;
end;
$$;

revoke all on function public.prevent_audit_log_mutation() from public, anon, authenticated;

drop trigger if exists trg_admin_audit_logs_immutable on public.admin_audit_logs;
create trigger trg_admin_audit_logs_immutable
  before update or delete on public.admin_audit_logs
  for each row execute function public.prevent_audit_log_mutation();

-- ============================================================================
-- Row Level Security (RLS) Policies
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.admin_roles enable row level security;
alter table public.admin_audit_logs enable row level security;
alter table public.countries enable row level security;
alter table public.states enable row level security;
alter table public.categories enable row level security;
alter table public.destinations enable row level security;
alter table public.attractions enable row level security;
alter table public.destination_images enable row level security;
alter table public.user_favourites enable row level security;
alter table public.trips enable row level security;
alter table public.trip_itinerary_items enable row level security;
alter table public.trip_expenses enable row level security;

-- Profiles: strict self-only access (editors cannot read other users' emails/profiles)
create policy "profiles_select_own" on public.profiles
  for select to authenticated using (auth.uid() = id);

create policy "profiles_update_own" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- Admin roles: users can check only their own role; ONLY role='admin' manages roles
create policy "admin_roles_select_own_or_super_admin" on public.admin_roles
  for select to authenticated using (auth.uid() = user_id or public.is_super_admin());

create policy "admin_roles_insert_super_admin" on public.admin_roles
  for insert to authenticated with check (public.is_super_admin());

create policy "admin_roles_update_super_admin" on public.admin_roles
  for update to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

create policy "admin_roles_delete_super_admin" on public.admin_roles
  for delete to authenticated using (public.is_super_admin());

-- Audit logs: super-admin reads; admin/editor writes strictly under own auth.uid(); append-only
create policy "admin_audit_logs_select_super_admin" on public.admin_audit_logs
  for select to authenticated using (public.is_super_admin());

create policy "admin_audit_logs_insert_self_cms" on public.admin_audit_logs
  for insert to authenticated with check (public.is_admin() and admin_user_id = auth.uid());

-- Geography & categories: publicly readable, admin-writable
create policy "countries_select_public" on public.countries for select using (true);
create policy "countries_write_admin" on public.countries for all using (public.is_admin()) with check (public.is_admin());

create policy "states_select_public" on public.states for select using (true);
create policy "states_write_admin" on public.states for all using (public.is_admin()) with check (public.is_admin());

create policy "categories_select_public" on public.categories for select using (true);
create policy "categories_write_admin" on public.categories for all using (public.is_admin()) with check (public.is_admin());

-- Destinations: published rows public; draft/archived admins only
create policy "destinations_select_published_or_admin" on public.destinations
  for select using (published_status = 'published' or public.is_admin());

create policy "destinations_write_admin" on public.destinations
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Attractions & images: readable when parent destination is published (or admin)
create policy "attractions_select_public" on public.attractions
  for select using (
    public.is_admin() or exists (
      select 1 from public.destinations d
      where d.id = attractions.destination_id and d.published_status = 'published'
    )
  );

create policy "attractions_write_admin" on public.attractions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "destination_images_select_public" on public.destination_images
  for select using (
    public.is_admin() or exists (
      select 1 from public.destinations d
      where d.id = destination_images.destination_id and d.published_status = 'published'
    )
  );

create policy "destination_images_write_admin" on public.destination_images
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Favourites: strictly owner-scoped
create policy "favourites_select_own" on public.user_favourites
  for select using (auth.uid() = user_id);

create policy "favourites_insert_own" on public.user_favourites
  for insert with check (auth.uid() = user_id);

create policy "favourites_delete_own" on public.user_favourites
  for delete using (auth.uid() = user_id);

-- Trips: owner can CRUD; public can read ONLY if is_shared = true
create policy "trips_select_own_or_shared" on public.trips
  for select using (auth.uid() = user_id or is_shared = true);

create policy "trips_insert_own" on public.trips
  for insert with check (auth.uid() = user_id);

create policy "trips_update_own" on public.trips
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "trips_delete_own" on public.trips
  for delete using (auth.uid() = user_id);

-- Trip itinerary items: follow parent trip ownership / shared read
create policy "trip_items_select_own_or_shared" on public.trip_itinerary_items
  for select using (
    exists (
      select 1 from public.trips t
      where t.id = trip_itinerary_items.trip_id
        and (t.user_id = auth.uid() or t.is_shared = true)
    )
  );

create policy "trip_items_write_own" on public.trip_itinerary_items
  for all using (
    exists (select 1 from public.trips t where t.id = trip_itinerary_items.trip_id and t.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.trips t where t.id = trip_itinerary_items.trip_id and t.user_id = auth.uid())
  );

-- Trip expenses: follow parent trip ownership / shared read
create policy "trip_expenses_select_own_or_shared" on public.trip_expenses
  for select using (
    exists (
      select 1 from public.trips t
      where t.id = trip_expenses.trip_id
        and (t.user_id = auth.uid() or t.is_shared = true)
    )
  );

create policy "trip_expenses_write_own" on public.trip_expenses
  for all using (
    exists (select 1 from public.trips t where t.id = trip_expenses.trip_id and t.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.trips t where t.id = trip_expenses.trip_id and t.user_id = auth.uid())
  );

-- ----------------------------------------------------------------------------
-- Storage buckets (run once in Supabase Dashboard -> Storage or via SQL)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('destination-images', 'destination-images', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('profile-images', 'profile-images', false)
on conflict (id) do nothing;

-- Destination images: public read, admin write
create policy "storage_dest_images_read" on storage.objects
  for select using (bucket_id = 'destination-images');

create policy "storage_dest_images_write_admin" on storage.objects
  for all using (bucket_id = 'destination-images' and public.is_admin())
  with check (bucket_id = 'destination-images' and public.is_admin());

-- Profile images: owner folder (<uid>/...) read/write
create policy "storage_profile_images_own" on storage.objects
  for all using (
    bucket_id = 'profile-images' and auth.uid()::text = (storage.foldername(name))[1]
  ) with check (
    bucket_id = 'profile-images' and auth.uid()::text = (storage.foldername(name))[1]
  );

-- ----------------------------------------------------------------------------
-- Explicit Data API Grants (least-privilege; RLS enforces row ownership)
-- Required when automatic exposure of new tables to anon/authenticated is off.
-- ----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

grant select on public.countries to anon, authenticated;
grant select on public.states to anon, authenticated;
grant select on public.categories to anon, authenticated;
grant select on public.destinations to anon, authenticated;
grant select on public.attractions to anon, authenticated;
grant select on public.destination_images to anon, authenticated;

grant select on public.trips to anon, authenticated;
grant select on public.trip_itinerary_items to anon, authenticated;
grant select on public.trip_expenses to anon, authenticated;

revoke all on table public.profiles from public, anon, authenticated;
grant select, update on table public.profiles to authenticated;
grant select, insert, delete on public.user_favourites to authenticated;
grant insert, update, delete on public.trips to authenticated;
grant insert, update, delete on public.trip_itinerary_items to authenticated;
grant insert, update, delete on public.trip_expenses to authenticated;

revoke all on table public.admin_roles from public, anon, authenticated;
grant select, insert, update, delete on table public.admin_roles to authenticated;
revoke all on table public.admin_audit_logs from public, anon, authenticated;
grant select, insert on table public.admin_audit_logs to authenticated;
grant insert, update, delete on public.countries to authenticated;
grant insert, update, delete on public.states to authenticated;
grant insert, update, delete on public.categories to authenticated;
revoke insert, update, delete, truncate, references, trigger on table public.destinations, public.attractions, public.destination_images from public, anon;
grant insert, update, delete on public.destinations to authenticated;
grant insert, update, delete on public.attractions to authenticated;
grant insert, update, delete on public.destination_images to authenticated;

revoke all on function public.is_admin(uuid) from public;
grant execute on function public.is_admin(uuid) to anon, authenticated;
revoke all on function public.is_super_admin(uuid) from public, anon;
grant execute on function public.is_super_admin(uuid) to authenticated;
