-- ============================================================================
-- TripNest — Phase B Migration: Admin / Editor Role Separation, Profile Privacy,
--            Policy Hardening, PUBLIC Revokes & Audit-Log Immutability
-- ============================================================================
-- SAFE & NON-DESTRUCTIVE:
--   - Wrapped in a transaction (BEGIN / COMMIT) so changes apply atomically.
--   - Aborts immediately if zero `role = 'admin'` rows exist in public.admin_roles.
--   - Idempotent: safe to re-run without duplicate-policy errors.
--   - Does NOT drop tables, truncate rows, or delete existing data.
--   - Full policy cleanup runs ONLY on the 4 sensitive tables:
--       public.profiles, public.admin_roles, public.admin_audit_logs,
--       public.partner_inquiries (if present).
--   - Verifies public.destinations, public.attractions, and
--     public.destination_images have no unexpected write policies and scopes
--     their *_write_admin policies explicitly TO authenticated.
--   - Does NOT touch policies on countries, states, categories, trips,
--     trip_itinerary_items, trip_expenses, user_favourites, feedback_posts,
--     travel_vlogs, or storage.objects.
--   - Does NOT alter service_role or postgres owner privileges.
--
-- BACKUP REMINDER:
--   Take a Supabase backup / snapshot (Database -> Backups) before applying.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 0. Mandatory pre-flight guard: abort if no super-admin exists
-- ----------------------------------------------------------------------------
do $$
declare
  v_admin_count integer;
begin
  select count(*) into v_admin_count
  from public.admin_roles
  where role = 'admin';

  if v_admin_count = 0 then
    raise exception
      'ABORTING Phase B migration: no row with role = ''admin'' found in public.admin_roles. '
      'Insert at least one admin account before running this migration to prevent lockout.';
  end if;

  raise notice 'Pre-flight check passed: % row(s) with role = ''admin'' found.', v_admin_count;
end $$;

-- ----------------------------------------------------------------------------
-- 1. Ensure Row Level Security is enabled on all affected tables
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.admin_roles enable row level security;
alter table public.admin_audit_logs enable row level security;
alter table public.destinations enable row level security;
alter table public.attractions enable row level security;
alter table public.destination_images enable row level security;

-- ----------------------------------------------------------------------------
-- 2. Hardened role-helper functions (anti-enumeration + fixed search_path)
-- ----------------------------------------------------------------------------
-- Both helpers refuse to reveal another user's role if a caller passes a
-- foreign UUID (check_uid IS DISTINCT FROM auth.uid() -> FALSE).
-- All repo RLS policies call these with 0 args (defaulting to auth.uid()).
-- All app RPC calls (apps/web/src/components/AppProvider.tsx) pass session.user.id.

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

-- Tighten function execution privileges (PostgreSQL grants PUBLIC by default)
revoke all on function public.is_admin(uuid) from public;
grant execute on function public.is_admin(uuid) to anon, authenticated;

revoke all on function public.is_super_admin(uuid) from public, anon;
grant execute on function public.is_super_admin(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 3. Complete RLS policy cleanup on the 4 sensitive tables ONLY
--    Removes any legacy, renamed, or manually added permissive policies
--    that could otherwise OR-bypass the new restrictions.
-- ----------------------------------------------------------------------------
do $$
declare
  pol record;
begin
  for pol in
    select tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('profiles', 'admin_roles', 'admin_audit_logs', 'partner_inquiries')
  loop
    execute format('drop policy if exists %I on public.%I', pol.policyname, pol.tablename);
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- 4. Final policies — public.profiles (strict self-only access)
-- ----------------------------------------------------------------------------
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using (auth.uid() = id);

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ----------------------------------------------------------------------------
-- 5. Final policies — public.admin_roles (super-admin only for management)
-- ----------------------------------------------------------------------------
create policy "admin_roles_select_own_or_super_admin" on public.admin_roles
  for select to authenticated
  using (auth.uid() = user_id or public.is_super_admin());

create policy "admin_roles_insert_super_admin" on public.admin_roles
  for insert to authenticated
  with check (public.is_super_admin());

create policy "admin_roles_update_super_admin" on public.admin_roles
  for update to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_roles_delete_super_admin" on public.admin_roles
  for delete to authenticated
  using (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- 6. Final policies + immutability trigger — public.admin_audit_logs
--    - SELECT: strictly super-admin
--    - INSERT: admin or editor ONLY under their own auth.uid()
--    - UPDATE / DELETE: ZERO policies + revoked privileges + trigger guard
--      (allows only ON DELETE SET NULL of admin_user_id when auth user deleted)
-- ----------------------------------------------------------------------------
create policy "admin_audit_logs_select_super_admin" on public.admin_audit_logs
  for select to authenticated
  using (public.is_super_admin());

create policy "admin_audit_logs_insert_self_cms" on public.admin_audit_logs
  for insert to authenticated
  with check (public.is_admin() and admin_user_id = auth.uid());

create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Allow FK ON DELETE SET NULL when an auth.users record is removed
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

-- ----------------------------------------------------------------------------
-- 7. Final policies & privileges — public.partner_inquiries (conditional)
--    Preserves public INSERT for /partner; restricts SELECT/UPDATE/DELETE to admin.
-- ----------------------------------------------------------------------------
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'partner_inquiries'
  ) then
    execute 'alter table public.partner_inquiries enable row level security';

    execute 'create policy "partner_inquiries_insert_all" on public.partner_inquiries for insert to anon, authenticated with check (true)';
    execute 'create policy "partner_inquiries_admin_read" on public.partner_inquiries for select to authenticated using (public.is_super_admin())';
    execute 'create policy "partner_inquiries_admin_update" on public.partner_inquiries for update to authenticated using (public.is_super_admin()) with check (public.is_super_admin())';
    execute 'create policy "partner_inquiries_admin_delete" on public.partner_inquiries for delete to authenticated using (public.is_super_admin())';

    execute 'revoke all on table public.partner_inquiries from public, anon, authenticated';
    execute 'grant insert on table public.partner_inquiries to anon, authenticated';
    execute 'grant select, update, delete on table public.partner_inquiries to authenticated';
  else
    raise warning
      'public.partner_inquiries does NOT exist yet — /partner lead storage is NOT active. '
      'Run supabase/partners.sql first, then re-run this migration to apply Phase B RLS.';
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 8. Verify & tighten CMS catalog write policies (destinations, attractions,
--    destination_images) — abort if unexpected permissive write policy exists
-- ----------------------------------------------------------------------------
drop policy if exists "destinations_write_admin" on public.destinations;
create policy "destinations_write_admin" on public.destinations
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "attractions_write_admin" on public.attractions;
create policy "attractions_write_admin" on public.attractions
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "destination_images_write_admin" on public.destination_images;
create policy "destination_images_write_admin" on public.destination_images
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

do $$
declare
  v_unexpected text;
begin
  select string_agg(tablename || '.' || policyname || ' (' || cmd || ')', ', ')
    into v_unexpected
  from pg_policies
  where schemaname = 'public'
    and tablename in ('destinations', 'attractions', 'destination_images')
    and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
    and not (
      (tablename = 'destinations' and policyname = 'destinations_write_admin')
      or (tablename = 'attractions' and policyname = 'attractions_write_admin')
      or (tablename = 'destination_images' and policyname = 'destination_images_write_admin')
    );

  if v_unexpected is not null then
    raise exception
      'ABORTING Phase B migration: unexpected write policy detected on catalog table(s): %. '
      'Review and remove it before re-running.', v_unexpected;
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 9. Least-privilege table grants & explicit PUBLIC / anon / authenticated revokes
-- ----------------------------------------------------------------------------
revoke all on table public.profiles from public, anon, authenticated;
grant select, update on table public.profiles to authenticated;

revoke all on table public.admin_roles from public, anon, authenticated;
grant select, insert, update, delete on table public.admin_roles to authenticated;

revoke all on table public.admin_audit_logs from public, anon, authenticated;
grant select, insert on table public.admin_audit_logs to authenticated;

revoke insert, update, delete, truncate, references, trigger on table public.destinations from public, anon;
revoke insert, update, delete, truncate, references, trigger on table public.attractions from public, anon;
revoke insert, update, delete, truncate, references, trigger on table public.destination_images from public, anon;
revoke truncate, references, trigger on table public.destinations from authenticated;
revoke truncate, references, trigger on table public.attractions from authenticated;
revoke truncate, references, trigger on table public.destination_images from authenticated;
grant select on table public.destinations, public.attractions, public.destination_images to anon, authenticated;
grant insert, update, delete on table public.destinations, public.attractions, public.destination_images to authenticated;

-- ----------------------------------------------------------------------------
-- 10. Useful indexes for admin audit trail
-- ----------------------------------------------------------------------------
create index if not exists idx_admin_audit_logs_admin_user on public.admin_audit_logs (admin_user_id, created_at desc);
create index if not exists idx_admin_audit_logs_entity on public.admin_audit_logs (entity_type, entity_id);

commit;
