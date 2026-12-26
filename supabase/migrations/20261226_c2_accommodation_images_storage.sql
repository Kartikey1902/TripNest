-- ============================================================================
-- TripNest — Phase C Batch 2B Migration: Private Accommodation Image Storage
--            (Includes Batch 2B.1 Security & Verification Hardening)
-- ============================================================================
-- SAFE & NON-DESTRUCTIVE:
--   - Wrapped in a transaction (BEGIN / COMMIT) so changes apply atomically.
--   - Idempotent: safe to re-run when existing constraints match expected defs.
--   - Pre-flight check explicitly requires the Phase B (uuid DEFAULT auth.uid())
--     signatures for public.is_admin(uuid) and public.is_super_admin(uuid).
--   - Does NOT modify Phase B files, destination-images, or profile-images.
--   - Does NOT silently overwrite an existing accommodation-images bucket or
--     unexpected same-named constraints (aborts loudly on mismatch).
--   - Preserves all existing URL-based accommodation_images rows untouched.
--   - Does NOT add cover_image_id (deferred to Phase D).
--   - Does NOT add any Storage UPDATE policy (immutable uploads, upsert: false).
--   - NOTE: Declared mime_type and file_size_bytes constraints do NOT prove
--     actual file contents/magic bytes (content sniffing is handled in Batch 2C).
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 0. Pre-flight checks: relations, bucket tables, and exact Phase B signatures
--    - Requires public.is_admin(uuid) and public.is_super_admin(uuid) with
--      DEFAULT auth.uid() (exact signatures used across all repo policies).
--    - Does NOT assume unverified standalone zero-argument overloads.
-- ----------------------------------------------------------------------------
do $$
declare
  v_is_admin_default text;
  v_is_super_default text;
begin
  -- Rerun guard: refuse to run Batch 2B after Batch 2C (C3) has been applied,
  -- because Batch 2B would recreate direct authenticated Storage INSERT/DELETE policies.
  if to_regclass('public.storage_upload_intents') is not null
     or to_regclass('public.storage_cleanup_queue') is not null
  then
    raise exception
      'ABORTING Batch 2B migration: Batch 2C (C3) upload/cleanup objects already exist. '
      'Rerunning Batch 2B would restore direct authenticated Storage INSERT/DELETE policies.';
  end if;

  if to_regclass('public.accommodations') is null
     or to_regclass('public.accommodation_images') is null
     or to_regclass('public.admin_audit_logs') is null
     or to_regclass('storage.buckets') is null
     or to_regclass('storage.objects') is null
     or to_regprocedure('public.is_admin(uuid)') is null
     or to_regprocedure('public.is_super_admin(uuid)') is null
     or to_regprocedure('public.is_accommodation_draft_editable(uuid)') is null
     or to_regprocedure('public.is_valid_image_path_or_url(text)') is null
     or to_regprocedure('public.set_updated_at()') is null
  then
    raise exception
      'ABORTING Batch 2B migration: required Phase B/C/Storage tables or functions are missing.';
  end if;

  select lower(regexp_replace(coalesce(pg_get_expr(p.proargdefaults, 0), ''), '[[:space:]]+', '', 'g'))
    into v_is_admin_default
  from pg_proc p
  where p.oid = to_regprocedure('public.is_admin(uuid)')
    and p.pronargs = 1
    and p.pronargdefaults = 1;

  if v_is_admin_default is null or v_is_admin_default not in ('auth.uid()', '(auth.uid())') then
    raise exception
      'ABORTING Batch 2B migration: public.is_admin(uuid) must have DEFAULT auth.uid() (found: %).',
      coalesce(v_is_admin_default, '<none>');
  end if;

  select lower(regexp_replace(coalesce(pg_get_expr(p.proargdefaults, 0), ''), '[[:space:]]+', '', 'g'))
    into v_is_super_default
  from pg_proc p
  where p.oid = to_regprocedure('public.is_super_admin(uuid)')
    and p.pronargs = 1
    and p.pronargdefaults = 1;

  if v_is_super_default is null or v_is_super_default not in ('auth.uid()', '(auth.uid())') then
    raise exception
      'ABORTING Batch 2B migration: public.is_super_admin(uuid) must have DEFAULT auth.uid() (found: %).',
      coalesce(v_is_super_default, '<none>');
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 1. Exception-free canonical lowercase UUID parser for Storage RLS policies
--    (prevents ::uuid cast exceptions on malformed folder names)
-- ----------------------------------------------------------------------------
create or replace function public.try_parse_uuid(value text)
returns uuid
language sql
immutable
set search_path = pg_catalog
as $$
  select case
    when value is not null
     and value ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then value::uuid
    else null
  end;
$$;

revoke all on function public.try_parse_uuid(text) from public, anon;
grant execute on function public.try_parse_uuid(text) to authenticated;

-- ----------------------------------------------------------------------------
-- 2. Extend public.accommodation_images (backward-compatible & additive)
--    - Existing URL-based rows keep image_url populated and Storage cols NULL.
--    - Managed Storage uploads leave image_url NULL and populate storage_path,
--      mime_type, and file_size_bytes (never persist expiring signed URLs).
-- ----------------------------------------------------------------------------
alter table public.accommodation_images
  alter column image_url drop not null,
  add column if not exists storage_path text,
  add column if not exists mime_type text,
  add column if not exists file_size_bytes integer,
  add column if not exists updated_at timestamptz not null default now();

drop trigger if exists trg_accommodation_images_updated_at on public.accommodation_images;
create trigger trg_accommodation_images_updated_at
  before update on public.accommodation_images
  for each row execute function public.set_updated_at();

create unique index if not exists idx_accommodation_images_storage_path_unique
  on public.accommodation_images (storage_path)
  where storage_path is not null;

-- Drop legacy unnamed inline image_url CHECK if present
alter table public.accommodation_images
  drop constraint if exists accommodation_images_image_url_check;

-- Add/verify all 8 named constraints using exact PostgreSQL-deparsed definitions
-- (pg_temp reference table guarantees version- & search_path-exact comparison,
--  enforces contype = 'c' and convalidated = true, post-verifies every constraint
--  after add/upgrade/no-op, preserves the exact Batch 1 URL upgrade path only,
--  and aborts transactionally on any mismatch or unexpected constraint).
do $$
declare
  v_ref_oid oid;
  v_spec record;
  v_actual record;
  v_post record;
  v_expected_def text;
  v_legacy_url_def text;
  v_verified_cnt int := 0;
begin
  drop table if exists pg_temp._c2_constraint_ref;
  create temp table _c2_constraint_ref (
    accommodation_id uuid,
    image_url text,
    storage_path text,
    mime_type text,
    file_size_bytes integer,
    constraint chk_accommodation_images_url_valid
      check (image_url is null or public.is_valid_image_path_or_url(image_url)),
    constraint chk_legacy_batch1_url_valid
      check (public.is_valid_image_path_or_url(image_url)),
    constraint chk_accommodation_images_exactly_one_source
      check (num_nonnulls(image_url, storage_path) = 1),
    constraint chk_accommodation_images_storage_path_format
      check (
        storage_path is null
        or storage_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|avif)$'
      ),
    constraint chk_accommodation_images_storage_folder_match
      check (
        storage_path is null
        or split_part(storage_path, '/', 1) = accommodation_id::text
      ),
    constraint chk_accommodation_images_storage_meta
      check (
        (storage_path is null and mime_type is null and file_size_bytes is null)
        or (storage_path is not null and mime_type is not null and file_size_bytes is not null)
      ),
    constraint chk_accommodation_images_mime_type
      check (
        mime_type is null
        or mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/avif')
      ),
    constraint chk_accommodation_images_mime_ext_match
      check (
        storage_path is null
        or (storage_path ~ '\.jpg$'  and mime_type = 'image/jpeg')
        or (storage_path ~ '\.png$'  and mime_type = 'image/png')
        or (storage_path ~ '\.webp$' and mime_type = 'image/webp')
        or (storage_path ~ '\.avif$' and mime_type = 'image/avif')
      ),
    constraint chk_accommodation_images_file_size
      check (
        file_size_bytes is null
        or (file_size_bytes > 0 and file_size_bytes <= 5242880)
      )
  ) on commit drop;

  select 'pg_temp._c2_constraint_ref'::regclass into v_ref_oid;

  select pg_get_constraintdef(oid, false)
    into v_legacy_url_def
  from pg_constraint
  where conrelid = v_ref_oid
    and conname = 'chk_legacy_batch1_url_valid'
    and contype = 'c';

  if v_legacy_url_def is null then
    raise exception
      'ABORTING Batch 2B: reference legacy constraint chk_legacy_batch1_url_valid could not be loaded.';
  end if;

  for v_spec in
    select *
    from (values
      ('chk_accommodation_images_url_valid',
       'check (image_url is null or public.is_valid_image_path_or_url(image_url))'),
      ('chk_accommodation_images_exactly_one_source',
       'check (num_nonnulls(image_url, storage_path) = 1)'),
      ('chk_accommodation_images_storage_path_format',
       $expr$check (storage_path is null or storage_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|avif)$')$expr$),
      ('chk_accommodation_images_storage_folder_match',
       $expr$check (storage_path is null or split_part(storage_path, '/', 1) = accommodation_id::text)$expr$),
      ('chk_accommodation_images_storage_meta',
       'check ((storage_path is null and mime_type is null and file_size_bytes is null) or (storage_path is not null and mime_type is not null and file_size_bytes is not null))'),
      ('chk_accommodation_images_mime_type',
       $expr$check (mime_type is null or mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/avif'))$expr$),
      ('chk_accommodation_images_mime_ext_match',
       $expr$check (storage_path is null or (storage_path ~ '\.jpg$' and mime_type = 'image/jpeg') or (storage_path ~ '\.png$' and mime_type = 'image/png') or (storage_path ~ '\.webp$' and mime_type = 'image/webp') or (storage_path ~ '\.avif$' and mime_type = 'image/avif'))$expr$),
      ('chk_accommodation_images_file_size',
       'check (file_size_bytes is null or (file_size_bytes > 0 and file_size_bytes <= 5242880))')
    ) as t(conname, check_ddl)
  loop
    select pg_get_constraintdef(oid, false)
      into v_expected_def
    from pg_constraint
    where conrelid = v_ref_oid
      and conname = v_spec.conname
      and contype = 'c';

    if v_expected_def is null then
      raise exception
        'ABORTING Batch 2B: reference constraint % could not be loaded.',
        v_spec.conname;
    end if;

    select contype, convalidated, pg_get_constraintdef(oid, false) as def
      into v_actual
    from pg_constraint
    where conrelid = 'public.accommodation_images'::regclass
      and conname = v_spec.conname;

    if not found then
      execute format(
        'alter table public.accommodation_images add constraint %I %s',
        v_spec.conname, v_spec.check_ddl
      );
    elsif v_actual.contype <> 'c' then
      raise exception
        'ABORTING Batch 2B: constraint % has unexpected contype % (expected c): %',
        v_spec.conname, v_actual.contype, v_actual.def;
    elsif v_actual.convalidated is distinct from true then
      raise exception
        'ABORTING Batch 2B: constraint % is NOT VALID (convalidated = %); validate or review manually before rerunning: %',
        v_spec.conname, v_actual.convalidated, v_actual.def;
    elsif v_actual.def = v_expected_def then
      null; -- exact match and validated (no-op; post-verified below)
    elsif v_spec.conname = 'chk_accommodation_images_url_valid'
          and v_actual.def = v_legacy_url_def then
      -- Exact known Batch 1 non-null form only: upgrade transactionally to nullable Batch 2B form
      alter table public.accommodation_images
        drop constraint chk_accommodation_images_url_valid;
      alter table public.accommodation_images
        add constraint chk_accommodation_images_url_valid
        check (image_url is null or public.is_valid_image_path_or_url(image_url));
    else
      -- Never drop or replace an unexpected existing constraint
      raise exception
        'ABORTING Batch 2B: constraint % has unexpected definition. Found: % | Expected: %',
        v_spec.conname, v_actual.def, v_expected_def;
    end if;

    -- Unified post-verification: re-read pg_constraint for EVERY constraint
    -- (covers newly added, upgraded Batch 1, and pre-existing rows identically)
    select contype, convalidated, pg_get_constraintdef(oid, false) as def
      into v_post
    from pg_constraint
    where conrelid = 'public.accommodation_images'::regclass
      and conname = v_spec.conname;

    if not found
       or v_post.contype is distinct from 'c'
       or v_post.convalidated is distinct from true
       or v_post.def is distinct from v_expected_def
    then
      raise exception
        'ABORTING Batch 2B: post-verification failed for constraint % (found=%, contype=%, convalidated=%, def=%, expected=%).',
        v_spec.conname, found, v_post.contype, v_post.convalidated, v_post.def, v_expected_def;
    end if;

    v_verified_cnt := v_verified_cnt + 1;
  end loop;

  if v_verified_cnt <> 8 then
    raise exception
      'ABORTING Batch 2B: expected exactly 8 verified constraints on public.accommodation_images (verified %).',
      v_verified_cnt;
  end if;

  drop table if exists pg_temp._c2_constraint_ref;
end $$;

-- ----------------------------------------------------------------------------
-- 3. Private Storage bucket: accommodation-images (strict conflict guard)
--    - Never modifies destination-images or profile-images.
--    - Aborts safely if an existing accommodation-images bucket differs from
--      the approved configuration (no silent overwrite).
-- ----------------------------------------------------------------------------
do $$
declare
  v_bucket record;
  v_expected_mimes text[] := array['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
begin
  select id, name, public, file_size_limit, allowed_mime_types
    into v_bucket
  from storage.buckets
  where id = 'accommodation-images';

  if not found then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('accommodation-images', 'accommodation-images', false, 5242880, v_expected_mimes);
  else
    if v_bucket.name is distinct from 'accommodation-images'
       or v_bucket.public is distinct from false
       or v_bucket.file_size_limit is distinct from 5242880
       or v_bucket.allowed_mime_types is null
       or cardinality(v_bucket.allowed_mime_types) <> 4
       or not (
         v_bucket.allowed_mime_types @> v_expected_mimes
         and v_bucket.allowed_mime_types <@ v_expected_mimes
       )
    then
      raise exception
        'ABORTING Batch 2B migration: existing bucket "accommodation-images" has unexpected '
        'configuration (name=%, public=%, file_size_limit=%, allowed_mime_types=%).',
        v_bucket.name, v_bucket.public, v_bucket.file_size_limit, v_bucket.allowed_mime_types;
    end if;
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 4. Bucket-scoped storage.objects RLS policies
--    - Explicitly drops ONLY the 3 named policies for accommodation-images.
--    - Zero anonymous or normal-user access.
--    - No Storage UPDATE policy (immutable uploads, upsert: false).
--    - Editors may read existing accommodation folders across all listing states,
--      NOT orphaned/malformed folders; insert/delete strictly canonical draft paths.
--    - Super-admin may read/insert/delete all objects (incl. orphans/malformed).
-- ----------------------------------------------------------------------------
drop policy if exists "storage_acc_images_select" on storage.objects;
drop policy if exists "storage_acc_images_insert_cms" on storage.objects;
drop policy if exists "storage_acc_images_delete_cms" on storage.objects;

create policy "storage_acc_images_select" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'accommodation-images'
    and (
      public.is_super_admin()
      or (
        public.is_admin()
        and public.try_parse_uuid((storage.foldername(name))[1]) is not null
        and (storage.foldername(name))[2] is null
        and exists (
          select 1
          from public.accommodations a
          where a.id = public.try_parse_uuid((storage.foldername(objects.name))[1])
        )
      )
    )
  );

create policy "storage_acc_images_insert_cms" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'accommodation-images'
    and (
      public.is_super_admin()
      or (
        public.is_admin()
        and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|avif)$'
        and (storage.foldername(name))[2] is null
        and public.is_accommodation_draft_editable(public.try_parse_uuid((storage.foldername(name))[1]))
      )
    )
  );

create policy "storage_acc_images_delete_cms" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'accommodation-images'
    and (
      public.is_super_admin()
      or (
        public.is_admin()
        and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|avif)$'
        and (storage.foldername(name))[2] is null
        and public.is_accommodation_draft_editable(public.try_parse_uuid((storage.foldername(name))[1]))
      )
    )
  );

-- ----------------------------------------------------------------------------
-- 4B. Fail-closed allowlist inspection on storage.objects policies
--     - Verifies our 3 Batch 2B policies match exact name, cmd, permissive
--       status ('PERMISSIVE'), and roles ({authenticated}) with no extras.
--     - For every other PERMISSIVE policy, accepts ONLY the 3 reviewed
--       non-Batch-2B policies from supabase/schema.sql:
--         * storage_dest_images_read
--         * storage_dest_images_write_admin
--         * storage_profile_images_own
--     - Uses a pg_temp reference table with identical (bucket_id text, name text)
--       columns to compare exact PostgreSQL-deparsed policyname, cmd, permissive,
--       roles, qual, and with_check (immune to boolean negation/equivalence
--       bypasses and PG version/search_path formatting differences).
--     - Does NOT drop or modify any unrelated policy; aborts safely on any
--       unrecognized permissive policy, mismatched allowlisted policy, or
--       ambiguous catalog state.
-- ----------------------------------------------------------------------------
do $$
declare
  v_temp_schema text;
  v_ref_pol_cnt int;
  v_ours_total_cnt int;
  v_ours_exact_cnt int;
  v_pol record;
  v_exp record;
  v_diff text[];
  v_bad text[] := '{}'::text[];
begin
  if to_regprocedure('auth.uid()') is null
     or to_regprocedure('storage.foldername(text)') is null
  then
    raise exception
      'ABORTING Batch 2B migration: required functions auth.uid() or storage.foldername(text) are missing for policy allowlist verification.';
  end if;

  -- Verify our 3 Batch 2B policies exist with exact cmd, permissive status, and roles
  select count(*) into v_ours_total_cnt
  from pg_policies
  where schemaname = 'storage'
    and tablename = 'objects'
    and policyname in (
      'storage_acc_images_select',
      'storage_acc_images_insert_cms',
      'storage_acc_images_delete_cms'
    );

  select count(*) into v_ours_exact_cnt
  from pg_policies
  where schemaname = 'storage'
    and tablename = 'objects'
    and (
      (policyname = 'storage_acc_images_select'
        and cmd = 'SELECT'
        and permissive = 'PERMISSIVE'
        and roles = array['authenticated'::name])
      or (policyname = 'storage_acc_images_insert_cms'
        and cmd = 'INSERT'
        and permissive = 'PERMISSIVE'
        and roles = array['authenticated'::name])
      or (policyname = 'storage_acc_images_delete_cms'
        and cmd = 'DELETE'
        and permissive = 'PERMISSIVE'
        and roles = array['authenticated'::name])
    );

  if v_ours_total_cnt <> 3 or v_ours_exact_cnt <> 3 then
    raise exception
      'ABORTING Batch 2B migration: expected exactly 3 PERMISSIVE authenticated Batch 2B storage.objects policies (total=%, exact=%).',
      v_ours_total_cnt, v_ours_exact_cnt;
  end if;

  -- Build pg_temp reference policies matching supabase/schema.sql verbatim
  drop table if exists pg_temp._c2_policy_ref;
  create temp table _c2_policy_ref (
    bucket_id text,
    name text
  ) on commit drop;

  create policy "storage_dest_images_read" on pg_temp._c2_policy_ref
    for select using (bucket_id = 'destination-images');

  create policy "storage_dest_images_write_admin" on pg_temp._c2_policy_ref
    for all using (bucket_id = 'destination-images' and public.is_admin())
    with check (bucket_id = 'destination-images' and public.is_admin());

  create policy "storage_profile_images_own" on pg_temp._c2_policy_ref
    for all using (
      bucket_id = 'profile-images' and auth.uid()::text = (storage.foldername(name))[1]
    ) with check (
      bucket_id = 'profile-images' and auth.uid()::text = (storage.foldername(name))[1]
    );

  select nspname into v_temp_schema
  from pg_namespace
  where oid = pg_my_temp_schema();

  select count(*) into v_ref_pol_cnt
  from pg_policies
  where schemaname = v_temp_schema
    and tablename = '_c2_policy_ref';

  if v_temp_schema is null or v_ref_pol_cnt <> 3 then
    raise exception
      'ABORTING Batch 2B migration: could not load 3 reference policies from pg_temp._c2_policy_ref (schema=%, count=%).',
      coalesce(v_temp_schema, '<null>'), coalesce(v_ref_pol_cnt, -1);
  end if;

  -- Inspect ALL other PERMISSIVE policies on storage.objects against strict allowlist
  for v_pol in
    select policyname, cmd, permissive, roles, qual, with_check
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and permissive = 'PERMISSIVE'
      and policyname not in (
        'storage_acc_images_select',
        'storage_acc_images_insert_cms',
        'storage_acc_images_delete_cms'
      )
    order by policyname
  loop
    select policyname, cmd, permissive, roles, qual, with_check
      into v_exp
    from pg_policies
    where schemaname = v_temp_schema
      and tablename = '_c2_policy_ref'
      and policyname = v_pol.policyname;

    if not found then
      v_bad := array_append(v_bad, v_pol.policyname || ' (unrecognized permissive policy)');
    else
      v_diff := '{}'::text[];
      if v_pol.cmd is distinct from v_exp.cmd then
        v_diff := array_append(v_diff, format('cmd=%s expected=%s', v_pol.cmd, v_exp.cmd));
      end if;
      if v_pol.permissive is distinct from v_exp.permissive then
        v_diff := array_append(v_diff, format('permissive=%s expected=%s', v_pol.permissive, v_exp.permissive));
      end if;
      if v_pol.roles is distinct from v_exp.roles then
        v_diff := array_append(v_diff, format('roles=%s expected=%s', v_pol.roles, v_exp.roles));
      end if;
      if v_pol.qual is distinct from v_exp.qual then
        v_diff := array_append(v_diff, 'qual mismatch');
      end if;
      if v_pol.with_check is distinct from v_exp.with_check then
        v_diff := array_append(v_diff, 'with_check mismatch');
      end if;

      if cardinality(v_diff) > 0 then
        v_bad := array_append(v_bad, v_pol.policyname || ' (' || array_to_string(v_diff, '; ') || ')');
      end if;
    end if;
  end loop;

  drop table if exists pg_temp._c2_policy_ref;

  if cardinality(v_bad) > 0 then
    raise exception
      'ABORTING Batch 2B migration: non-allowlisted or mismatched permissive storage.objects '
      'policy/policies require manual review: %',
      array_to_string(v_bad, ', ');
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 5. Extend ONLY the accommodation_images branch of public.log_phase_c_audit()
--    - partners & accommodations branches preserved verbatim.
--    - Zero PII logged (no contact_email, contact_phone, credentials, or tokens).
-- ----------------------------------------------------------------------------
create or replace function public.log_phase_c_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_action text;
  v_entity_id text;
  v_details jsonb;
  v_changed_fields text[] := '{}'::text[];
  v_changes jsonb := '{}'::jsonb;
begin
  if tg_table_name = 'partners' then
    if tg_op = 'INSERT' then
      v_action := 'partner.create';
      v_entity_id := new.id::text;
      v_details := jsonb_build_object(
        'name', new.name, 'slug', new.slug, 'partner_type', new.partner_type,
        'status', new.status, 'is_sample_data', new.is_sample_data
      );
    elsif tg_op = 'UPDATE' then
      if new.status is distinct from old.status then
        v_changed_fields := array_append(v_changed_fields, 'status');
        v_changes := v_changes || jsonb_build_object('status', jsonb_build_object('old', old.status, 'new', new.status));
      end if;
      if new.partner_type is distinct from old.partner_type then
        v_changed_fields := array_append(v_changed_fields, 'partner_type');
        v_changes := v_changes || jsonb_build_object('partner_type', jsonb_build_object('old', old.partner_type, 'new', new.partner_type));
      end if;
      if new.is_sample_data is distinct from old.is_sample_data then
        v_changed_fields := array_append(v_changed_fields, 'is_sample_data');
        v_changes := v_changes || jsonb_build_object('is_sample_data', jsonb_build_object('old', old.is_sample_data, 'new', new.is_sample_data));
      end if;
      v_action := 'partner.update';
      v_entity_id := new.id::text;
      v_details := jsonb_build_object(
        'name', new.name, 'slug', new.slug, 'partner_type', new.partner_type,
        'status', new.status, 'prev_status', old.status,
        'is_sample_data', new.is_sample_data,
        'changed_fields', to_jsonb(v_changed_fields),
        'changes', v_changes
      );
    else
      v_action := 'partner.delete';
      v_entity_id := old.id::text;
      v_details := jsonb_build_object(
        'name', old.name, 'slug', old.slug, 'partner_type', old.partner_type,
        'status', old.status, 'is_sample_data', old.is_sample_data
      );
    end if;

  elsif tg_table_name = 'accommodations' then
    if tg_op = 'INSERT' then
      v_action := 'accommodation.create';
      v_entity_id := new.id::text;
      v_details := jsonb_build_object(
        'name', new.name,
        'slug', new.slug,
        'destination_id', new.destination_id,
        'category', new.category,
        'partner_id', new.partner_id,
        'listing_status', new.listing_status,
        'is_verified', new.is_verified,
        'is_featured', new.is_featured,
        'is_sponsored', new.is_sponsored,
        'is_sample_data', new.is_sample_data,
        'contact_authorized', new.contact_authorized,
        'last_verified_at', new.last_verified_at,
        'verified_source', new.verified_source
      );
    elsif tg_op = 'UPDATE' then
      -- Preserve primary action naming convention for the highest-precedence governance transition
      if new.listing_status is distinct from old.listing_status then
        v_action := case new.listing_status
          when 'published' then 'accommodation.publish'
          when 'paused' then 'accommodation.pause'
          when 'archived' then 'accommodation.archive'
          else 'accommodation.unpublish'
        end;
      elsif new.is_verified is distinct from old.is_verified then
        v_action := case when new.is_verified then 'accommodation.verify' else 'accommodation.unverify' end;
      elsif new.is_sponsored is distinct from old.is_sponsored then
        v_action := case when new.is_sponsored then 'accommodation.sponsor' else 'accommodation.unsponsor' end;
      elsif new.is_featured is distinct from old.is_featured then
        v_action := case when new.is_featured then 'accommodation.feature' else 'accommodation.unfeature' end;
      else
        v_action := 'accommodation.update';
      end if;

      -- Capture EVERY changed governance / partner field with explicit old/new values
      if new.listing_status is distinct from old.listing_status then
        v_changed_fields := array_append(v_changed_fields, 'listing_status');
        v_changes := v_changes || jsonb_build_object('listing_status', jsonb_build_object('old', old.listing_status, 'new', new.listing_status));
      end if;
      if new.is_verified is distinct from old.is_verified then
        v_changed_fields := array_append(v_changed_fields, 'is_verified');
        v_changes := v_changes || jsonb_build_object('is_verified', jsonb_build_object('old', old.is_verified, 'new', new.is_verified));
      end if;
      if new.is_sponsored is distinct from old.is_sponsored then
        v_changed_fields := array_append(v_changed_fields, 'is_sponsored');
        v_changes := v_changes || jsonb_build_object('is_sponsored', jsonb_build_object('old', old.is_sponsored, 'new', new.is_sponsored));
      end if;
      if new.is_featured is distinct from old.is_featured then
        v_changed_fields := array_append(v_changed_fields, 'is_featured');
        v_changes := v_changes || jsonb_build_object('is_featured', jsonb_build_object('old', old.is_featured, 'new', new.is_featured));
      end if;
      if new.is_sample_data is distinct from old.is_sample_data then
        v_changed_fields := array_append(v_changed_fields, 'is_sample_data');
        v_changes := v_changes || jsonb_build_object('is_sample_data', jsonb_build_object('old', old.is_sample_data, 'new', new.is_sample_data));
      end if;
      if new.contact_authorized is distinct from old.contact_authorized then
        v_changed_fields := array_append(v_changed_fields, 'contact_authorized');
        v_changes := v_changes || jsonb_build_object('contact_authorized', jsonb_build_object('old', old.contact_authorized, 'new', new.contact_authorized));
      end if;
      if new.partner_id is distinct from old.partner_id then
        v_changed_fields := array_append(v_changed_fields, 'partner_id');
        v_changes := v_changes || jsonb_build_object('partner_id', jsonb_build_object('old', old.partner_id, 'new', new.partner_id));
      end if;
      if new.last_verified_at is distinct from old.last_verified_at then
        v_changed_fields := array_append(v_changed_fields, 'last_verified_at');
        v_changes := v_changes || jsonb_build_object('last_verified_at', jsonb_build_object('old', old.last_verified_at, 'new', new.last_verified_at));
      end if;
      if new.verified_source is distinct from old.verified_source then
        v_changed_fields := array_append(v_changed_fields, 'verified_source');
        v_changes := v_changes || jsonb_build_object('verified_source', jsonb_build_object('old', old.verified_source, 'new', new.verified_source));
      end if;

      v_entity_id := new.id::text;
      v_details := jsonb_build_object(
        'name', new.name,
        'slug', new.slug,
        'destination_id', new.destination_id,
        'partner_id', new.partner_id,
        'listing_status', new.listing_status,
        'prev_status', old.listing_status,
        'is_verified', new.is_verified,
        'is_sponsored', new.is_sponsored,
        'is_featured', new.is_featured,
        'is_sample_data', new.is_sample_data,
        'contact_authorized', new.contact_authorized,
        'last_verified_at', new.last_verified_at,
        'verified_source', new.verified_source,
        'changed_fields', to_jsonb(v_changed_fields),
        'changes', v_changes
      );
    else
      v_action := 'accommodation.delete';
      v_entity_id := old.id::text;
      v_details := jsonb_build_object(
        'name', old.name,
        'slug', old.slug,
        'destination_id', old.destination_id,
        'partner_id', old.partner_id,
        'listing_status', old.listing_status,
        'is_verified', old.is_verified,
        'is_featured', old.is_featured,
        'is_sponsored', old.is_sponsored,
        'is_sample_data', old.is_sample_data,
        'contact_authorized', old.contact_authorized,
        'last_verified_at', old.last_verified_at,
        'verified_source', old.verified_source
      );
    end if;

  elsif tg_table_name = 'accommodation_images' then
    if tg_op = 'INSERT' then
      v_action := 'accommodation_image.create';
      v_entity_id := new.id::text;
      v_details := jsonb_build_object(
        'accommodation_id', new.accommodation_id,
        'source_name', new.source_name,
        'usage_rights', new.usage_rights,
        'display_order', new.display_order,
        'storage_path', new.storage_path,
        'mime_type', new.mime_type,
        'file_size_bytes', new.file_size_bytes
      );
    elsif tg_op = 'UPDATE' then
      if new.display_order is distinct from old.display_order then
        v_changed_fields := array_append(v_changed_fields, 'display_order');
        v_changes := v_changes || jsonb_build_object('display_order', jsonb_build_object('old', old.display_order, 'new', new.display_order));
      end if;
      if new.source_name is distinct from old.source_name then
        v_changed_fields := array_append(v_changed_fields, 'source_name');
        v_changes := v_changes || jsonb_build_object('source_name', jsonb_build_object('old', old.source_name, 'new', new.source_name));
      end if;
      if new.usage_rights is distinct from old.usage_rights then
        v_changed_fields := array_append(v_changed_fields, 'usage_rights');
        v_changes := v_changes || jsonb_build_object('usage_rights', jsonb_build_object('old', old.usage_rights, 'new', new.usage_rights));
      end if;
      if new.storage_path is distinct from old.storage_path then
        v_changed_fields := array_append(v_changed_fields, 'storage_path');
        v_changes := v_changes || jsonb_build_object('storage_path', jsonb_build_object('old', old.storage_path, 'new', new.storage_path));
      end if;
      if new.mime_type is distinct from old.mime_type then
        v_changed_fields := array_append(v_changed_fields, 'mime_type');
        v_changes := v_changes || jsonb_build_object('mime_type', jsonb_build_object('old', old.mime_type, 'new', new.mime_type));
      end if;
      if new.file_size_bytes is distinct from old.file_size_bytes then
        v_changed_fields := array_append(v_changed_fields, 'file_size_bytes');
        v_changes := v_changes || jsonb_build_object('file_size_bytes', jsonb_build_object('old', old.file_size_bytes, 'new', new.file_size_bytes));
      end if;
      v_action := 'accommodation_image.update';
      v_entity_id := new.id::text;
      v_details := jsonb_build_object(
        'accommodation_id', new.accommodation_id,
        'source_name', new.source_name,
        'usage_rights', new.usage_rights,
        'display_order', new.display_order,
        'storage_path', new.storage_path,
        'mime_type', new.mime_type,
        'file_size_bytes', new.file_size_bytes,
        'changed_fields', to_jsonb(v_changed_fields),
        'changes', v_changes
      );
    else
      v_action := 'accommodation_image.delete';
      v_entity_id := old.id::text;
      v_details := jsonb_build_object(
        'accommodation_id', old.accommodation_id,
        'source_name', old.source_name,
        'usage_rights', old.usage_rights,
        'display_order', old.display_order,
        'storage_path', old.storage_path,
        'mime_type', old.mime_type,
        'file_size_bytes', old.file_size_bytes
      );
    end if;
  end if;

  insert into public.admin_audit_logs (admin_user_id, action, entity_type, entity_id, details)
  values (
    auth.uid(),
    v_action,
    case tg_table_name
      when 'partners' then 'partner'
      when 'accommodations' then 'accommodation'
      else 'accommodation_image'
    end,
    v_entity_id,
    coalesce(v_details, '{}'::jsonb)
  );

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

revoke all on function public.log_phase_c_audit() from public, anon, authenticated;

commit;
