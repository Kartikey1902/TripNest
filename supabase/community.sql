-- ============================================================================
-- TripNest — Customer Feedback & Travel Vlogs Schema + Grants + Starter Seed
-- Run this once in Supabase SQL Editor. Safe to re-run.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Customer Feedback / Destination Reviews
-- ----------------------------------------------------------------------------
create table if not exists public.feedback_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  author_name text not null,
  destination_slug text not null,
  destination_name text not null,
  rating integer not null check (rating between 1 and 5),
  title text not null,
  message text not null,
  trip_month text,
  status text not null default 'published' check (status in ('published', 'pending', 'hidden')),
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. Traveller Vlogs (YouTube / Instagram Reels / External links)
-- ----------------------------------------------------------------------------
create table if not exists public.travel_vlogs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  creator_name text not null,
  destination_slug text not null,
  destination_name text not null,
  title text not null,
  description text not null,
  video_url text not null,
  platform text not null default 'youtube' check (platform in ('youtube', 'instagram', 'other')),
  duration_label text default '4:30',
  thumbnail_url text,
  likes_count integer not null default 0 check (likes_count >= 0),
  status text not null default 'published' check (status in ('published', 'pending', 'hidden')),
  created_at timestamptz not null default now()
);

create index if not exists idx_feedback_posts_dest on public.feedback_posts (destination_slug, created_at desc);
create index if not exists idx_travel_vlogs_dest on public.travel_vlogs (destination_slug, created_at desc);

-- ----------------------------------------------------------------------------
-- Row Level Security (RLS)
-- ----------------------------------------------------------------------------
alter table public.feedback_posts enable row level security;
alter table public.travel_vlogs enable row level security;

drop policy if exists "feedback_select_published" on public.feedback_posts;
create policy "feedback_select_published" on public.feedback_posts
  for select using (status = 'published' or auth.uid() = user_id or public.is_admin());

drop policy if exists "feedback_insert_auth" on public.feedback_posts;
create policy "feedback_insert_auth" on public.feedback_posts
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "feedback_delete_own_or_admin" on public.feedback_posts;
create policy "feedback_delete_own_or_admin" on public.feedback_posts
  for delete to authenticated using (auth.uid() = user_id or public.is_admin());

drop policy if exists "vlogs_select_published" on public.travel_vlogs;
create policy "vlogs_select_published" on public.travel_vlogs
  for select using (status = 'published' or auth.uid() = user_id or public.is_admin());

drop policy if exists "vlogs_insert_auth" on public.travel_vlogs;
create policy "vlogs_insert_auth" on public.travel_vlogs
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "vlogs_delete_own_or_admin" on public.travel_vlogs;
create policy "vlogs_delete_own_or_admin" on public.travel_vlogs
  for delete to authenticated using (auth.uid() = user_id or public.is_admin());

-- ----------------------------------------------------------------------------
-- Explicit Data API Grants
-- ----------------------------------------------------------------------------
grant select on public.feedback_posts, public.travel_vlogs to anon, authenticated;
grant insert, delete on public.feedback_posts, public.travel_vlogs to authenticated;
