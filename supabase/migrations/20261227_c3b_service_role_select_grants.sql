-- ============================================================================
-- TripNest — Phase C Batch 2C (C3b): Least-Privilege service_role SELECT Grants
-- ============================================================================
-- Fixes staging Edge Function HTTP 500 ("Could not verify user role.") caused by
-- newer Supabase projects not auto-granting `service_role` privileges on
-- manually SQL-created tables.
--
-- Strictly minimal & read-only:
--   - Grants SELECT ONLY to `service_role` on:
--       * public.admin_roles          (upload-accommodation-image role check)
--       * public.accommodations       (upload-accommodation-image draft check)
--       * public.accommodation_images (process-storage-cleanup live-row guard)
--   - Grants NO INSERT/UPDATE/DELETE to `service_role` on any of these tables.
--   - Idempotent and safe to run multiple times.
-- ============================================================================

begin;

grant usage on schema public to service_role;

grant select on table public.admin_roles to service_role;
grant select on table public.accommodations to service_role;
grant select on table public.accommodation_images to service_role;

commit;
