-- ============================================================================
-- TripNest — Explicit Data API Grants (Required on newer Supabase projects)
-- Run this once in Supabase SQL Editor after schema.sql & seed.sql.
-- Safe to re-run. All tables still enforce Row Level Security (RLS).
-- ============================================================================

grant usage on schema public to anon, authenticated;

-- Public catalog tables (RLS ensures only published destinations are visible to anon)
grant select on public.countries to anon, authenticated;
grant select on public.states to anon, authenticated;
grant select on public.categories to anon, authenticated;
grant select on public.destinations to anon, authenticated;
grant select on public.attractions to anon, authenticated;
grant select on public.destination_images to anon, authenticated;

-- Shared read-only trips (RLS restricts anon to rows where is_shared = true)
grant select on public.trips to anon, authenticated;
grant select on public.trip_itinerary_items to anon, authenticated;
grant select on public.trip_expenses to anon, authenticated;

-- Authenticated user writes (RLS strictly enforces auth.uid() = user_id)
grant select, update on public.profiles to authenticated;
grant select, insert, delete on public.user_favourites to authenticated;
grant insert, update, delete on public.trips to authenticated;
grant insert, update, delete on public.trip_itinerary_items to authenticated;
grant insert, update, delete on public.trip_expenses to authenticated;

-- Admin CMS & audit tables (RLS strictly restricts writes to public.is_admin())
grant select on public.admin_roles to authenticated;
grant insert, update, delete on public.admin_roles to authenticated;
grant select, insert on public.admin_audit_logs to authenticated;
grant insert, update, delete on public.countries to authenticated;
grant insert, update, delete on public.states to authenticated;
grant insert, update, delete on public.categories to authenticated;
grant insert, update, delete on public.destinations to authenticated;
grant insert, update, delete on public.attractions to authenticated;
grant insert, update, delete on public.destination_images to authenticated;

-- Allow helper function in RLS policies
grant execute on function public.is_admin(uuid) to anon, authenticated;
