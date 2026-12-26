-- ============================================================================
-- TripNest — Phase C Batch 2C (C3) Migration:
--            Authoritative Edge Uploads, Upload Intents, Source Immutability,
--            Bucket-Scoped Cleanup Queue & Direct Storage Write Lock-Down
-- ============================================================================
-- SAFE & NON-DESTRUCTIVE:
--   - Wrapped in a single transaction (BEGIN / COMMIT).
--   - Idempotent: safe to re-run once Batch 2B is in place.
--   - Drops BOTH direct authenticated Storage INSERT and DELETE policies on
--     accommodation-images (`storage_acc_images_insert_cms` and
--     `storage_acc_images_delete_cms`); retains ONLY `storage_acc_images_select`
--     for CMS previews (signed URLs generated with 300s TTL, never persisted).
--   - Service-role Edge Functions bypass Storage RLS for validated uploads and
--     cleanup deletions; metadata INSERTs use the caller JWT so `auth.uid()`
--     audit attribution records the real actor.
--   - Private queue & intent tables (`storage_upload_intents` and
--     `storage_cleanup_queue`) have RLS enabled, ZERO client policies, revoked
--     from PUBLIC/anon/authenticated, and granted ONLY to service_role.
--   - Every SECURITY DEFINER function uses `SET search_path = pg_catalog, public`
--     and fully qualified object names.
--   - Preserves all existing External URL workflows and Phase B/C audit logging.
--   - Does NOT touch `destination-images` or `profile-images`.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 0. Pre-flight checks: Batch 2B tables, functions, bucket, constraints,
--    and fail-closed storage.objects policy allowlist.
-- ----------------------------------------------------------------------------
do $$
declare
  v_is_admin_default text;
  v_is_super_default text;
  v_bucket record;
  v_expected_mimes text[] := array['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
  v_con_cnt int;
  v_temp_schema text;
  v_pol record;
  v_exp record;
  v_diff text[];
  v_bad text[] := '{}'::text[];
begin
  if to_regclass('public.accommodations') is null
     or to_regclass('public.accommodation_images') is null
     or to_regclass('public.admin_audit_logs') is null
     or to_regclass('storage.buckets') is null
     or to_regclass('storage.objects') is null
     or to_regprocedure('public.is_admin(uuid)') is null
     or to_regprocedure('public.is_super_admin(uuid)') is null
     or to_regprocedure('public.is_accommodation_draft_editable(uuid)') is null
     or to_regprocedure('public.is_valid_image_path_or_url(text)') is null
     or to_regprocedure('public.try_parse_uuid(text)') is null
     or to_regprocedure('public.set_updated_at()') is null
     or to_regprocedure('auth.uid()') is null
     or to_regprocedure('storage.foldername(text)') is null
  then
    raise exception
      'ABORTING C3 migration: required Phase B/C/2B/Storage tables or functions are missing.';
  end if;

  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    raise exception 'ABORTING C3 migration: role service_role does not exist.';
  end if;

  select lower(regexp_replace(coalesce(pg_get_expr(p.proargdefaults, 0), ''), '[[:space:]]+', '', 'g'))
    into v_is_admin_default
  from pg_proc p
  where p.oid = to_regprocedure('public.is_admin(uuid)')
    and p.pronargs = 1
    and p.pronargdefaults = 1;

  if v_is_admin_default is null or v_is_admin_default not in ('auth.uid()', '(auth.uid())') then
    raise exception
      'ABORTING C3 migration: public.is_admin(uuid) must have DEFAULT auth.uid() (found: %).',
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
      'ABORTING C3 migration: public.is_super_admin(uuid) must have DEFAULT auth.uid() (found: %).',
      coalesce(v_is_super_default, '<none>');
  end if;

  select id, name, public, file_size_limit, allowed_mime_types
    into v_bucket
  from storage.buckets
  where id = 'accommodation-images';

  if not found
     or v_bucket.name is distinct from 'accommodation-images'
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
      'ABORTING C3 migration: bucket "accommodation-images" is missing or has unexpected configuration.';
  end if;

  select count(*) into v_con_cnt
  from pg_constraint
  where conrelid = 'public.accommodation_images'::regclass
    and contype = 'c'
    and convalidated = true
    and conname in (
      'chk_accommodation_images_url_valid',
      'chk_accommodation_images_exactly_one_source',
      'chk_accommodation_images_storage_path_format',
      'chk_accommodation_images_storage_folder_match',
      'chk_accommodation_images_storage_meta',
      'chk_accommodation_images_mime_type',
      'chk_accommodation_images_mime_ext_match',
      'chk_accommodation_images_file_size'
    );

  if v_con_cnt <> 8 then
    raise exception
      'ABORTING C3 migration: expected 8 validated Batch 2B CHECK constraints on public.accommodation_images (found %).',
      v_con_cnt;
  end if;

  -- Verify no unrecognized permissive policies exist outside Batch 2B + schema.sql allowlist
  drop table if exists pg_temp._c3_pre_policy_ref;
  create temp table _c3_pre_policy_ref (
    bucket_id text,
    name text
  ) on commit drop;

  create policy "storage_dest_images_read" on pg_temp._c3_pre_policy_ref
    for select using (bucket_id = 'destination-images');

  create policy "storage_dest_images_write_admin" on pg_temp._c3_pre_policy_ref
    for all using (bucket_id = 'destination-images' and public.is_admin())
    with check (bucket_id = 'destination-images' and public.is_admin());

  create policy "storage_profile_images_own" on pg_temp._c3_pre_policy_ref
    for all using (
      bucket_id = 'profile-images' and auth.uid()::text = (storage.foldername(name))[1]
    ) with check (
      bucket_id = 'profile-images' and auth.uid()::text = (storage.foldername(name))[1]
    );

  select nspname into v_temp_schema
  from pg_namespace
  where oid = pg_my_temp_schema();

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
      and tablename = '_c3_pre_policy_ref'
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

  drop table if exists pg_temp._c3_pre_policy_ref;

  if cardinality(v_bad) > 0 then
    raise exception
      'ABORTING C3 migration: non-allowlisted or mismatched permissive storage.objects policy/policies: %',
      array_to_string(v_bad, ', ');
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 1. Drop direct authenticated Storage INSERT and DELETE policies.
--    Retain ONLY `storage_acc_images_select` for private signed-URL previews.
--    (service_role bypasses Storage RLS for validated uploads and cleanup.)
-- ----------------------------------------------------------------------------
drop policy if exists "storage_acc_images_insert_cms" on storage.objects;
drop policy if exists "storage_acc_images_delete_cms" on storage.objects;

drop policy if exists "storage_acc_images_select" on storage.objects;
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

-- ----------------------------------------------------------------------------
-- 2. Private operational tables (RLS enabled, ZERO client policies, service_role only)
-- ----------------------------------------------------------------------------
create table if not exists public.storage_upload_intents (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null default 'accommodation-images',
  accommodation_id uuid not null references public.accommodations (id) on delete cascade,
  storage_path text not null unique,
  mime_type text not null,
  file_size_bytes integer not null,
  created_by uuid not null,
  status text not null default 'uploading',
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  abandoned_at timestamptz,
  cleanup_enqueued_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint chk_storage_upload_intents_bucket
    check (bucket_id = 'accommodation-images'),
  constraint chk_storage_upload_intents_path_format
    check (
      storage_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|avif)$'
    ),
  constraint chk_storage_upload_intents_folder_match
    check (split_part(storage_path, '/', 1) = accommodation_id::text),
  constraint chk_storage_upload_intents_mime_type
    check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/avif')),
  constraint chk_storage_upload_intents_mime_ext_match
    check (
      (storage_path ~ '\.jpg$'  and mime_type = 'image/jpeg')
      or (storage_path ~ '\.png$'  and mime_type = 'image/png')
      or (storage_path ~ '\.webp$' and mime_type = 'image/webp')
      or (storage_path ~ '\.avif$' and mime_type = 'image/avif')
    ),
  constraint chk_storage_upload_intents_file_size
    check (file_size_bytes > 0 and file_size_bytes <= 5242880),
  constraint chk_storage_upload_intents_status
    check (status in ('uploading', 'abandoned', 'failed_definite')),
  constraint chk_storage_upload_intents_cleanup_status
    check (
      cleanup_enqueued_at is null
      or (status = 'abandoned' and abandoned_at is not null)
    )
);

drop trigger if exists trg_storage_upload_intents_updated_at on public.storage_upload_intents;
create trigger trg_storage_upload_intents_updated_at
  before update on public.storage_upload_intents
  for each row execute function public.set_updated_at();

create index if not exists idx_storage_upload_intents_reconcile
  on public.storage_upload_intents (status, expires_at)
  where cleanup_enqueued_at is null;

create index if not exists idx_storage_upload_intents_acc
  on public.storage_upload_intents (accommodation_id);

create index if not exists idx_storage_upload_intents_retention
  on public.storage_upload_intents (status, updated_at)
  where status in ('abandoned', 'failed_definite');

alter table public.storage_upload_intents enable row level security;
revoke all on table public.storage_upload_intents from public, anon, authenticated;
grant select, insert, update, delete on table public.storage_upload_intents to service_role;

create table if not exists public.storage_cleanup_queue (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null default 'accommodation-images',
  storage_path text not null,
  reason text not null,
  status text not null default 'pending',
  attempts integer not null default 0,
  max_attempts integer not null default 5,
  next_attempt_at timestamptz not null default now(),
  lease_owner text,
  lease_expires_at timestamptz,
  last_error text,
  requested_by uuid,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint chk_storage_cleanup_queue_bucket
    check (bucket_id = 'accommodation-images'),
  constraint chk_storage_cleanup_queue_path_safe
    check (
      char_length(btrim(storage_path)) > 0
      and storage_path = btrim(storage_path)
      and storage_path !~ '^/'
      and storage_path !~ '\.\.'
      and storage_path !~ '//'
      and storage_path !~ '\\'
      and storage_path !~ '[[:space:]]'
    ),
  constraint chk_storage_cleanup_queue_reason
    check (reason in (
      'image_row_deleted',
      'upload_intent_abandoned',
      'accommodation_deleted_intent',
      'manual_orphan_cleanup'
    )),
  constraint chk_storage_cleanup_queue_status
    check (status in ('pending', 'processing', 'succeeded', 'skipped_in_use', 'failed')),
  constraint chk_storage_cleanup_queue_attempts
    check (attempts >= 0 and max_attempts > 0 and max_attempts <= 20)
);

drop trigger if exists trg_storage_cleanup_queue_updated_at on public.storage_cleanup_queue;
create trigger trg_storage_cleanup_queue_updated_at
  before update on public.storage_cleanup_queue
  for each row execute function public.set_updated_at();

create unique index if not exists idx_storage_cleanup_queue_active_path
  on public.storage_cleanup_queue (bucket_id, storage_path)
  where status in ('pending', 'processing');

create index if not exists idx_storage_cleanup_queue_claim
  on public.storage_cleanup_queue (status, next_attempt_at, lease_expires_at)
  where status in ('pending', 'processing');

create index if not exists idx_storage_cleanup_queue_retention
  on public.storage_cleanup_queue (status, completed_at)
  where status in ('succeeded', 'skipped_in_use');

alter table public.storage_cleanup_queue enable row level security;
revoke all on table public.storage_cleanup_queue from public, anon, authenticated;
grant select, insert, update, delete on table public.storage_cleanup_queue to service_role;

-- ----------------------------------------------------------------------------
-- 3. SECURITY DEFINER trigger functions (`SET search_path = pg_catalog, public`)
-- ----------------------------------------------------------------------------

-- 3A. BEFORE INSERT on public.accommodation_images:
--     Require a matching, unexpired, caller-owned `uploading` intent whenever
--     `storage_path IS NOT NULL`. External URL rows remain unrestricted here
--     (still governed by Batch 2B CHECK constraints and existing CMS RLS).
create or replace function public.enforce_storage_image_insert_intent()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_caller_uid uuid := auth.uid();
  v_intent public.storage_upload_intents%rowtype;
begin
  if new.storage_path is null then
    return new;
  end if;

  if v_caller_uid is null then
    raise exception
      'Storage-backed accommodation_images INSERT requires an authenticated caller matching the upload intent.'
      using errcode = '42501';
  end if;

  select *
    into v_intent
  from public.storage_upload_intents
  where storage_path = new.storage_path
  for update;

  if not found then
    raise exception
      'Direct Storage-backed accommodation_images INSERT denied: no matching upload intent.'
      using errcode = '42501';
  end if;

  if v_intent.bucket_id is distinct from 'accommodation-images'
     or v_intent.status is distinct from 'uploading'
     or v_intent.cleanup_enqueued_at is not null
     or v_intent.expires_at <= pg_catalog.now()
     or v_intent.accommodation_id is distinct from new.accommodation_id
     or v_intent.mime_type is distinct from new.mime_type
     or v_intent.file_size_bytes is distinct from new.file_size_bytes
     or v_intent.created_by is distinct from v_caller_uid
  then
    raise exception
      'Storage-backed accommodation_images INSERT denied: upload intent is expired, abandoned, mismatched, or owned by another user.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_storage_image_insert_intent() from public, anon, authenticated;

drop trigger if exists trg_accommodation_images_require_intent on public.accommodation_images;
create trigger trg_accommodation_images_require_intent
  before insert on public.accommodation_images
  for each row execute function public.enforce_storage_image_insert_intent();

-- 3B. AFTER INSERT on public.accommodation_images:
--     Consume the matching caller-owned upload intent atomically inside the
--     same transaction as the metadata insert.
create or replace function public.consume_storage_upload_intent()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_caller_uid uuid := auth.uid();
begin
  if new.storage_path is null then
    return new;
  end if;

  delete from public.storage_upload_intents
  where storage_path = new.storage_path
    and status = 'uploading'
    and cleanup_enqueued_at is null
    and created_by = v_caller_uid;

  if not found then
    raise exception
      'Storage upload intent could not be consumed for path %.',
      new.storage_path
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.consume_storage_upload_intent() from public, anon, authenticated;

drop trigger if exists trg_accommodation_images_consume_intent on public.accommodation_images;
create trigger trg_accommodation_images_consume_intent
  after insert on public.accommodation_images
  for each row execute function public.consume_storage_upload_intent();

-- 3C. BEFORE UPDATE on public.accommodation_images:
--     Source identity fields are immutable for ALL roles (including super-admin).
--     Caption, source_name, usage_rights, display_order, and updated_at remain editable.
create or replace function public.enforce_accommodation_image_source_immutability()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.accommodation_id is distinct from old.accommodation_id
     or new.image_url is distinct from old.image_url
     or new.storage_path is distinct from old.storage_path
     or new.mime_type is distinct from old.mime_type
     or new.file_size_bytes is distinct from old.file_size_bytes
  then
    raise exception
      'Accommodation image source identity fields (accommodation_id, image_url, storage_path, mime_type, file_size_bytes) are immutable; delete and add a new image instead.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_accommodation_image_source_immutability() from public, anon, authenticated;

drop trigger if exists trg_accommodation_images_immutable_source on public.accommodation_images;
create trigger trg_accommodation_images_immutable_source
  before update on public.accommodation_images
  for each row execute function public.enforce_accommodation_image_source_immutability();

-- 3D. AFTER DELETE on public.accommodation_images:
--     Enqueue Storage cleanup transactionally with generic reason `'image_row_deleted'`
--     (covers both single-image deletion and accommodation ON DELETE CASCADE).
create or replace function public.enqueue_storage_cleanup_on_image_delete()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if old.storage_path is null then
    return old;
  end if;

  insert into public.storage_cleanup_queue (
    bucket_id,
    storage_path,
    reason,
    requested_by
  )
  values (
    'accommodation-images',
    old.storage_path,
    'image_row_deleted',
    auth.uid()
  )
  on conflict (bucket_id, storage_path) where status in ('pending', 'processing')
  do nothing;

  return old;
end;
$$;

revoke all on function public.enqueue_storage_cleanup_on_image_delete() from public, anon, authenticated;

drop trigger if exists trg_accommodation_images_enqueue_cleanup on public.accommodation_images;
create trigger trg_accommodation_images_enqueue_cleanup
  after delete on public.accommodation_images
  for each row execute function public.enqueue_storage_cleanup_on_image_delete();

-- 3E. BEFORE DELETE on public.accommodations:
--     Enqueue any in-flight `uploading` intents before ON DELETE CASCADE deletes them.
--     RACE PROTECTION: Never make these jobs immediately claimable! Defer
--     `next_attempt_at` to GREATEST(intent.expires_at, now() + 15 minutes), which
--     exceeds Supabase Edge Functions' maximum execution window (150s Free / 400s Pro)
--     so an in-flight upload cannot finish AFTER the cleanup worker deletes its path.
create or replace function public.enqueue_storage_cleanup_on_accommodation_delete()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  insert into public.storage_cleanup_queue (
    bucket_id,
    storage_path,
    reason,
    next_attempt_at,
    requested_by
  )
  select
    'accommodation-images',
    i.storage_path,
    'accommodation_deleted_intent',
    greatest(i.expires_at, pg_catalog.now() + interval '15 minutes'),
    coalesce(auth.uid(), i.created_by)
  from public.storage_upload_intents i
  where i.accommodation_id = old.id
    and i.status = 'uploading'
    and i.cleanup_enqueued_at is null
  on conflict (bucket_id, storage_path) where status in ('pending', 'processing')
  do nothing;

  return old;
end;
$$;

revoke all on function public.enqueue_storage_cleanup_on_accommodation_delete() from public, anon, authenticated;

drop trigger if exists trg_accommodations_enqueue_intents on public.accommodations;
create trigger trg_accommodations_enqueue_intents
  before delete on public.accommodations
  for each row execute function public.enqueue_storage_cleanup_on_accommodation_delete();

-- ----------------------------------------------------------------------------
-- 4. Queue / Intent RPCs (`SET search_path = pg_catalog, public`)
-- ----------------------------------------------------------------------------

-- 4A. Atomic abandon + enqueue (service_role only).
--     Never sets cleanup_enqueued_at unless the queue item commits in the same txn.
--     Skips cleanup if a live accommodation_images row already references the path.
create or replace function public.abandon_storage_upload_intent_and_enqueue(
  p_intent_id uuid,
  p_error text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_intent public.storage_upload_intents%rowtype;
  v_queue_id uuid;
begin
  select *
    into v_intent
  from public.storage_upload_intents
  where id = p_intent_id
  for update;

  if not found then
    return pg_catalog.jsonb_build_object('outcome', 'not_found');
  end if;

  if v_intent.cleanup_enqueued_at is not null then
    return pg_catalog.jsonb_build_object(
      'outcome', 'already_enqueued',
      'intent_id', v_intent.id,
      'storage_path', v_intent.storage_path
    );
  end if;

  if exists (
    select 1
    from public.accommodation_images ai
    where ai.storage_path = v_intent.storage_path
  ) then
    -- Resolve/remove the stale intent without enqueueing deletion of the live object,
    -- so repeated reconciliation runs never revisit it.
    delete from public.storage_upload_intents
    where id = v_intent.id;

    return pg_catalog.jsonb_build_object(
      'outcome', 'resolved_live_row',
      'intent_id', v_intent.id,
      'storage_path', v_intent.storage_path
    );
  end if;

  insert into public.storage_cleanup_queue (
    bucket_id,
    storage_path,
    reason,
    requested_by,
    last_error
  )
  values (
    'accommodation-images',
    v_intent.storage_path,
    'upload_intent_abandoned',
    v_intent.created_by,
    pg_catalog.left(p_error, 500)
  )
  on conflict (bucket_id, storage_path) where status in ('pending', 'processing')
  do update set updated_at = pg_catalog.now()
  returning id into v_queue_id;

  update public.storage_upload_intents
  set
    status = 'abandoned',
    abandoned_at = pg_catalog.now(),
    cleanup_enqueued_at = pg_catalog.now(),
    last_error = pg_catalog.left(p_error, 500)
  where id = v_intent.id;

  return pg_catalog.jsonb_build_object(
    'outcome', 'enqueued',
    'intent_id', v_intent.id,
    'queue_id', v_queue_id,
    'storage_path', v_intent.storage_path
  );
end;
$$;

revoke all on function public.abandon_storage_upload_intent_and_enqueue(uuid, text) from public, anon, authenticated;
grant execute on function public.abandon_storage_upload_intent_and_enqueue(uuid, text) to service_role;

-- 4B. Reconcile expired upload intents (service_role only).
create or replace function public.reconcile_expired_storage_upload_intents(
  p_limit integer default 25
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_limit integer := least(100, greatest(1, coalesce(p_limit, 25)));
  v_rec record;
  v_res jsonb;
  v_processed integer := 0;
  v_enqueued integer := 0;
  v_resolved_live integer := 0;
begin
  for v_rec in
    select id
    from public.storage_upload_intents
    where status = 'uploading'
      and cleanup_enqueued_at is null
      and expires_at <= pg_catalog.now()
    order by expires_at asc
    limit v_limit
    for update skip locked
  loop
    v_processed := v_processed + 1;
    v_res := public.abandon_storage_upload_intent_and_enqueue(
      v_rec.id,
      'Intent grace period expired before metadata insert completed'
    );
    if v_res ->> 'outcome' = 'enqueued' then
      v_enqueued := v_enqueued + 1;
    elsif v_res ->> 'outcome' = 'resolved_live_row' then
      v_resolved_live := v_resolved_live + 1;
    end if;
  end loop;

  return pg_catalog.jsonb_build_object(
    'processed', v_processed,
    'enqueued', v_enqueued,
    'resolved_live_row', v_resolved_live
  );
end;
$$;

revoke all on function public.reconcile_expired_storage_upload_intents(integer) from public, anon, authenticated;
grant execute on function public.reconcile_expired_storage_upload_intents(integer) to service_role;

-- 4C. Atomic lease-based cleanup queue claiming with FOR UPDATE SKIP LOCKED (service_role only).
create or replace function public.claim_storage_cleanup_batch(
  p_lease_owner text,
  p_batch_size integer default 10,
  p_lease_seconds integer default 120
)
returns table (
  id uuid,
  bucket_id text,
  storage_path text,
  reason text,
  attempts integer,
  max_attempts integer,
  requested_by uuid
)
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_owner text := pg_catalog.btrim(coalesce(p_lease_owner, ''));
  v_batch integer := least(50, greatest(1, coalesce(p_batch_size, 10)));
  v_lease integer := least(600, greatest(30, coalesce(p_lease_seconds, 120)));
begin
  if v_owner = '' then
    raise exception 'p_lease_owner must be a non-empty string.' using errcode = '22023';
  end if;

  -- Mark any crashed-lease items that already exhausted max_attempts as permanently failed.
  update public.storage_cleanup_queue q
  set
    status = 'failed',
    completed_at = pg_catalog.now(),
    lease_owner = null,
    lease_expires_at = null,
    last_error = coalesce(q.last_error, 'Exceeded max_attempts after lease expiration')
  where q.status = 'processing'
    and q.lease_expires_at <= pg_catalog.now()
    and q.attempts >= q.max_attempts;

  return query
  with candidates as (
    select q.id
    from public.storage_cleanup_queue q
    where q.bucket_id = 'accommodation-images'
      and q.attempts < q.max_attempts
      and (
        (q.status = 'pending' and q.next_attempt_at <= pg_catalog.now())
        or (q.status = 'processing' and q.lease_expires_at <= pg_catalog.now())
      )
    order by q.next_attempt_at asc, q.created_at asc
    limit v_batch
    for update skip locked
  )
  update public.storage_cleanup_queue q
  set
    status = 'processing',
    attempts = q.attempts + 1,
    lease_owner = v_owner,
    lease_expires_at = pg_catalog.now() + pg_catalog.make_interval(secs => v_lease)
  from candidates c
  where q.id = c.id
  returning
    q.id,
    q.bucket_id,
    q.storage_path,
    q.reason,
    q.attempts,
    q.max_attempts,
    q.requested_by;
end;
$$;

revoke all on function public.claim_storage_cleanup_batch(text, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_storage_cleanup_batch(text, integer, integer) to service_role;

-- 4D. Complete / skip / retry a leased cleanup queue item (service_role only).
create or replace function public.complete_storage_cleanup_item(
  p_id uuid,
  p_lease_owner text,
  p_outcome text,
  p_error text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_row public.storage_cleanup_queue%rowtype;
  v_backoff_seconds integer;
begin
  if p_outcome not in ('succeeded', 'skipped_in_use', 'retry_or_fail') then
    raise exception 'Invalid cleanup outcome: %.', coalesce(p_outcome, '<null>')
      using errcode = '22023';
  end if;

  select *
    into v_row
  from public.storage_cleanup_queue
  where id = p_id
  for update;

  if not found then
    return pg_catalog.jsonb_build_object('updated', false, 'reason', 'not_found');
  end if;

  if v_row.status is distinct from 'processing'
     or v_row.lease_owner is distinct from pg_catalog.btrim(coalesce(p_lease_owner, ''))
  then
    return pg_catalog.jsonb_build_object('updated', false, 'reason', 'lease_mismatch');
  end if;

  if p_outcome = 'succeeded' then
    update public.storage_cleanup_queue
    set
      status = 'succeeded',
      completed_at = pg_catalog.now(),
      lease_owner = null,
      lease_expires_at = null,
      last_error = null
    where id = v_row.id;

    return pg_catalog.jsonb_build_object('updated', true, 'status', 'succeeded');
  end if;

  if p_outcome = 'skipped_in_use' then
    update public.storage_cleanup_queue
    set
      status = 'skipped_in_use',
      completed_at = pg_catalog.now(),
      lease_owner = null,
      lease_expires_at = null,
      last_error = pg_catalog.left(coalesce(p_error, 'Referenced by live accommodation_images row'), 500)
    where id = v_row.id;

    insert into public.admin_audit_logs (admin_user_id, action, entity_type, entity_id, details)
    values (
      v_row.requested_by,
      'storage_cleanup.skipped_in_use',
      'storage_object',
      v_row.storage_path,
      pg_catalog.jsonb_build_object(
        'bucket_id', v_row.bucket_id,
        'queue_id', v_row.id,
        'reason', v_row.reason,
        'note', 'Skipped deletion because a live accommodation_images row references this path.'
      )
    );

    return pg_catalog.jsonb_build_object('updated', true, 'status', 'skipped_in_use');
  end if;

  -- retry_or_fail
  if v_row.attempts >= v_row.max_attempts then
    update public.storage_cleanup_queue
    set
      status = 'failed',
      completed_at = pg_catalog.now(),
      lease_owner = null,
      lease_expires_at = null,
      last_error = pg_catalog.left(p_error, 500)
    where id = v_row.id;

    return pg_catalog.jsonb_build_object('updated', true, 'status', 'failed');
  end if;

  v_backoff_seconds := least(
    3600,
    30 * (pg_catalog.power(2, greatest(0, v_row.attempts - 1)))::integer
  );

  update public.storage_cleanup_queue
  set
    status = 'pending',
    next_attempt_at = pg_catalog.now() + pg_catalog.make_interval(secs => v_backoff_seconds),
    lease_owner = null,
    lease_expires_at = null,
    last_error = pg_catalog.left(p_error, 500)
  where id = v_row.id;

  return pg_catalog.jsonb_build_object(
    'updated', true,
    'status', 'pending',
    'retry_in_seconds', v_backoff_seconds
  );
end;
$$;

revoke all on function public.complete_storage_cleanup_item(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.complete_storage_cleanup_item(uuid, text, text, text) to service_role;

-- 4E. Retention pruning (service_role only).
--     - Finalized intents ('abandoned', 'failed_definite'): 7 days.
--     - Resolved queue items ('succeeded', 'skipped_in_use'): 30 days.
--     - 'failed' queue items are NEVER auto-pruned.
create or replace function public.prune_storage_cleanup_records()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_pruned_intents integer := 0;
  v_pruned_queue integer := 0;
begin
  delete from public.storage_upload_intents
  where status in ('abandoned', 'failed_definite')
    and (status = 'failed_definite' or cleanup_enqueued_at is not null)
    and updated_at < pg_catalog.now() - interval '7 days';
  get diagnostics v_pruned_intents = row_count;

  delete from public.storage_cleanup_queue
  where status in ('succeeded', 'skipped_in_use')
    and completed_at is not null
    and completed_at < pg_catalog.now() - interval '30 days';
  get diagnostics v_pruned_queue = row_count;

  return pg_catalog.jsonb_build_object(
    'pruned_intents', v_pruned_intents,
    'pruned_queue_items', v_pruned_queue
  );
end;
$$;

revoke all on function public.prune_storage_cleanup_records() from public, anon, authenticated;
grant execute on function public.prune_storage_cleanup_records() to service_role;

-- 4F. Constrained super-admin manual orphan cleanup enqueue (authenticated, super-admin checked).
--     Replaces blanket direct Storage DELETE without allowing deletion of live rows or active uploads.
create or replace function public.queue_manual_orphan_storage_cleanup(
  p_storage_path text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_path text := coalesce(p_storage_path, '');
  v_queue_id uuid;
begin
  if not public.is_super_admin() then
    raise exception 'Only super-admins may queue manual orphan storage cleanup.'
      using errcode = '42501';
  end if;

  if pg_catalog.char_length(pg_catalog.btrim(v_path)) = 0
     or v_path <> pg_catalog.btrim(v_path)
     or v_path ~ '^/'
     or v_path ~ '\.\.'
     or v_path ~ '//'
     or v_path ~ '\\'
     or v_path ~ '[[:space:]]'
  then
    raise exception 'Invalid storage path for orphan cleanup.'
      using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.accommodation_images ai
    where ai.storage_path = v_path
  ) then
    raise exception
      'Cannot enqueue orphan cleanup: a live accommodation_images row references this path.'
      using errcode = '23505';
  end if;

  if exists (
    select 1
    from public.storage_upload_intents i
    where i.storage_path = v_path
      and i.status = 'uploading'
      and i.cleanup_enqueued_at is null
  ) then
    raise exception
      'Cannot enqueue orphan cleanup: an active upload intent references this path.'
      using errcode = '23505';
  end if;

  insert into public.storage_cleanup_queue (
    bucket_id,
    storage_path,
    reason,
    requested_by
  )
  values (
    'accommodation-images',
    v_path,
    'manual_orphan_cleanup',
    auth.uid()
  )
  on conflict (bucket_id, storage_path) where status in ('pending', 'processing')
  do update set updated_at = pg_catalog.now()
  returning id into v_queue_id;

  insert into public.admin_audit_logs (admin_user_id, action, entity_type, entity_id, details)
  values (
    auth.uid(),
    'storage_cleanup.manual_enqueue',
    'storage_object',
    v_path,
    pg_catalog.jsonb_build_object(
      'bucket_id', 'accommodation-images',
      'queue_id', v_queue_id,
      'reason', 'manual_orphan_cleanup'
    )
  );

  return pg_catalog.jsonb_build_object(
    'queue_id', v_queue_id,
    'bucket_id', 'accommodation-images',
    'storage_path', v_path
  );
end;
$$;

revoke all on function public.queue_manual_orphan_storage_cleanup(text) from public, anon;
grant execute on function public.queue_manual_orphan_storage_cleanup(text) to authenticated;

-- ----------------------------------------------------------------------------
-- 5. Post-flight verification (fail-closed)
-- ----------------------------------------------------------------------------
do $$
declare
  v_temp_schema text;
  v_acc_pol_cnt int;
  v_sel_exact int;
  v_pol record;
  v_exp record;
  v_bad text[] := '{}'::text[];
  v_fn record;
begin
  -- Verify direct Storage INSERT and DELETE policies are gone and only SELECT remains
  select count(*) into v_acc_pol_cnt
  from pg_policies
  where schemaname = 'storage'
    and tablename = 'objects'
    and policyname in (
      'storage_acc_images_select',
      'storage_acc_images_insert_cms',
      'storage_acc_images_delete_cms'
    );

  select count(*) into v_sel_exact
  from pg_policies
  where schemaname = 'storage'
    and tablename = 'objects'
    and policyname = 'storage_acc_images_select'
    and cmd = 'SELECT'
    and permissive = 'PERMISSIVE'
    and roles = array['authenticated'::name];

  if v_acc_pol_cnt <> 1 or v_sel_exact <> 1 then
    raise exception
      'ABORTING C3 migration: expected only storage_acc_images_select on storage.objects (total=%, exact_select=%).',
      v_acc_pol_cnt, v_sel_exact;
  end if;

  -- Verify all other PERMISSIVE storage.objects policies match schema.sql allowlist
  drop table if exists pg_temp._c3_post_policy_ref;
  create temp table _c3_post_policy_ref (
    bucket_id text,
    name text
  ) on commit drop;

  create policy "storage_dest_images_read" on pg_temp._c3_post_policy_ref
    for select using (bucket_id = 'destination-images');

  create policy "storage_dest_images_write_admin" on pg_temp._c3_post_policy_ref
    for all using (bucket_id = 'destination-images' and public.is_admin())
    with check (bucket_id = 'destination-images' and public.is_admin());

  create policy "storage_profile_images_own" on pg_temp._c3_post_policy_ref
    for all using (
      bucket_id = 'profile-images' and auth.uid()::text = (storage.foldername(name))[1]
    ) with check (
      bucket_id = 'profile-images' and auth.uid()::text = (storage.foldername(name))[1]
    );

  select nspname into v_temp_schema
  from pg_namespace
  where oid = pg_my_temp_schema();

  for v_pol in
    select policyname, cmd, permissive, roles, qual, with_check
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and permissive = 'PERMISSIVE'
      and policyname <> 'storage_acc_images_select'
    order by policyname
  loop
    select policyname, cmd, permissive, roles, qual, with_check
      into v_exp
    from pg_policies
    where schemaname = v_temp_schema
      and tablename = '_c3_post_policy_ref'
      and policyname = v_pol.policyname;

    if not found
       or v_pol.cmd is distinct from v_exp.cmd
       or v_pol.permissive is distinct from v_exp.permissive
       or v_pol.roles is distinct from v_exp.roles
       or v_pol.qual is distinct from v_exp.qual
       or v_pol.with_check is distinct from v_exp.with_check
    then
      v_bad := array_append(v_bad, v_pol.policyname);
    end if;
  end loop;

  drop table if exists pg_temp._c3_post_policy_ref;

  if cardinality(v_bad) > 0 then
    raise exception
      'ABORTING C3 migration: post-flight allowlist mismatch on storage.objects: %',
      array_to_string(v_bad, ', ');
  end if;

  -- Verify every C3 SECURITY DEFINER function pins search_path = pg_catalog, public
  for v_fn in
    select p.proname, p.prosecdef, p.proconfig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in (
        'enforce_storage_image_insert_intent',
        'consume_storage_upload_intent',
        'enforce_accommodation_image_source_immutability',
        'enqueue_storage_cleanup_on_image_delete',
        'enqueue_storage_cleanup_on_accommodation_delete',
        'abandon_storage_upload_intent_and_enqueue',
        'reconcile_expired_storage_upload_intents',
        'claim_storage_cleanup_batch',
        'complete_storage_cleanup_item',
        'prune_storage_cleanup_records',
        'queue_manual_orphan_storage_cleanup'
      )
  loop
    if v_fn.prosecdef is distinct from true
       or v_fn.proconfig is null
       or not (v_fn.proconfig @> array['search_path=pg_catalog, public'])
    then
      raise exception
        'ABORTING C3 migration: function public.% must be SECURITY DEFINER with search_path=pg_catalog, public (prosecdef=%, proconfig=%).',
        v_fn.proname, v_fn.prosecdef, v_fn.proconfig;
    end if;
  end loop;
end $$;

commit;
