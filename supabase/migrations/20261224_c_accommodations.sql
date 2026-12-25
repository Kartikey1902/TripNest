-- ============================================================================
-- TripNest — Phase C Migration: Partners, Accommodations & Gallery Management
-- ============================================================================
-- SAFE & NON-DESTRUCTIVE:
--   - Wrapped in a transaction (BEGIN / COMMIT) so changes apply atomically.
--   - Idempotent: safe to re-run without duplicate errors.
--   - Pre-flight check aborts if Phase B prerequisites are missing.
--   - Does NOT modify or delete any existing Phase B tables, policies, or data.
--   - Inserts ZERO fictional hotels, prices, ratings, contacts, or partnerships.
--   - Does NOT create affiliate tracking, commission, or payment tables.
--
-- DESIGN GUARANTEES:
--   1. `public.partners` is strictly private (super-admin only).
--   2. `public.accommodations` has ZERO direct SELECT for anon/normal users.
--   3. `public.public_accommodations` is the ONLY public read interface,
--      exposing ONLY published + verified + non-sample stays under published
--      destinations, and masking unauthorized contact_phone/contact_email to NULL.
--   4. Editors can manage draft/ordinary accommodation content ONLY; database
--      policies + BEFORE triggers block editors from publishing, pausing,
--      verifying, sponsoring, featuring, linking partners, authorizing contacts,
--      changing sample-data status, or deleting accommodations.
--   5. Transactional AFTER triggers record all mutations to public.admin_audit_logs
--      (preserving Phase B immutability trigger untouched).
--   6. `public.accommodation_images` public SELECT requires an eligible published
--      accommodation under a published destination (via SECURITY DEFINER helper).
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 0. Pre-flight check: ensure Phase B prerequisites exist
-- ----------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.destinations') is null
     or to_regclass('public.admin_roles') is null
     or to_regclass('public.admin_audit_logs') is null
     or to_regprocedure('public.is_admin(uuid)') is null
     or to_regprocedure('public.is_super_admin(uuid)') is null
     or to_regprocedure('public.set_updated_at()') is null
  then
    raise exception
      'ABORTING Phase C migration: Phase B prerequisites (destinations, admin_roles, '
      'admin_audit_logs, is_admin, is_super_admin, set_updated_at) are missing.';
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 0B. Pure URL validation helpers for CHECK constraints (no network, immutable)
--     - Strict DB boundary: leading/trailing or internal whitespace is rejected.
--       Application services trim inputs before writing to PostgreSQL.
--     - Ports must be explicit integers 1..65535 (no leading zeros, no unsafe casts).
--     - Bracketed IPv6 literals are intentionally rejected (matches TypeScript).
--     - Hostname labels must start and end with [a-z0-9] (no trailing/double dots
--       or leading/trailing hyphens); all-numeric hosts must be valid IPv4 quads.
-- ----------------------------------------------------------------------------
create or replace function public.is_valid_http_url(u text)
returns boolean
language sql
immutable
set search_path = pg_catalog
as $$
  select u is not null
    and char_length(u) > 0
    and u !~ '[[:space:][:cntrl:]]'
    and u !~ '\\'
    and u !~ '^//'
    and u ~* '^https?://[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*(:([1-9][0-9]{0,3}|[1-5][0-9]{4}|6[0-4][0-9]{3}|65[0-4][0-9]{2}|655[0-2][0-9]|6553[0-5]))?([/?#].*)?$'
    and coalesce(
      substring(lower(u) from '^https?://([^/:?#]+)') !~ '^[0-9.]+$'
      or substring(lower(u) from '^https?://([^/:?#]+)') ~ '^(25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])(\.(25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])){3}$',
      false
    );
$$;

create or replace function public.is_valid_image_path_or_url(u text)
returns boolean
language sql
immutable
set search_path = pg_catalog
as $$
  select u is not null
    and char_length(u) > 0
    and u !~ '[[:space:][:cntrl:]]'
    and u !~ '\\'
    and (
      public.is_valid_http_url(u)
      or (u ~ '^/[^/]' and u !~ '^/\.')
    );
$$;

revoke all on function public.is_valid_http_url(text) from public;
grant execute on function public.is_valid_http_url(text) to anon, authenticated;

revoke all on function public.is_valid_image_path_or_url(text) from public;
grant execute on function public.is_valid_image_path_or_url(text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 1. public.partners (private directory — NO affiliate credentials/commissions)
-- ----------------------------------------------------------------------------
create table if not exists public.partners (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) > 0),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  partner_type text not null check (
    partner_type in (
      'ota',
      'direct_hotel',
      'direct_homestay',
      'resort',
      'tour_operator',
      'activity_provider',
      'local_business'
    )
  ),
  website_url text constraint chk_partners_website_url_valid check (website_url is null or public.is_valid_http_url(website_url)),
  contact_name text,
  contact_email text,
  contact_phone text,
  status text not null default 'draft' check (
    status in ('draft', 'active', 'paused', 'archived')
  ),
  notes text,
  is_sample_data boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_partners_updated_at on public.partners;
create trigger trg_partners_updated_at
  before update on public.partners
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. public.accommodations (strict DB-level verification & sample safeguards)
-- ----------------------------------------------------------------------------
create table if not exists public.accommodations (
  id uuid primary key default gen_random_uuid(),
  destination_id uuid not null references public.destinations (id) on delete restrict,
  partner_id uuid references public.partners (id) on delete set null,
  name text not null check (char_length(btrim(name)) > 0),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  category text not null check (
    category in (
      'hotel',
      'homestay',
      'resort',
      'guesthouse',
      'hostel',
      'boutique_stay',
      'eco_lodge',
      'camp'
    )
  ),
  address_line text,
  locality text,
  latitude double precision check (latitude is null or (latitude >= -90 and latitude <= 90)),
  longitude double precision check (longitude is null or (longitude >= -180 and longitude <= 180)),
  description text not null check (char_length(btrim(description)) > 0),
  amenities text[] not null default '{}',
  price_range_label text check (
    price_range_label is null or price_range_label in ('budget', 'mid_range', 'boutique', 'luxury')
  ),
  indicative_price_min integer check (indicative_price_min is null or indicative_price_min >= 0),
  indicative_price_max integer constraint chk_indicative_price_max_non_negative check (indicative_price_max is null or indicative_price_max >= 0),
  currency text not null default 'INR' check (char_length(currency) = 3),
  booking_provider text,
  external_website_url text constraint chk_accommodations_external_url_valid check (external_website_url is null or public.is_valid_http_url(external_website_url)),
  booking_url text constraint chk_accommodations_booking_url_valid check (booking_url is null or public.is_valid_http_url(booking_url)),
  contact_phone text,
  contact_email text,
  contact_authorized boolean not null default false,
  cover_image_url text constraint chk_accommodations_cover_image_url_valid check (cover_image_url is null or public.is_valid_image_path_or_url(cover_image_url)),
  cover_image_source text,
  listing_status text not null default 'draft' check (
    listing_status in ('draft', 'published', 'paused', 'archived')
  ),
  is_featured boolean not null default false,
  is_sponsored boolean not null default false,
  is_verified boolean not null default false,
  is_sample_data boolean not null default false,
  last_verified_at date,
  verified_source text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint chk_indicative_price_range
    check (
      indicative_price_min is null
      or indicative_price_max is null
      or indicative_price_max >= indicative_price_min
    ),
  constraint chk_no_published_sample_data
    check (not (listing_status = 'published' and is_sample_data = true)),
  constraint chk_published_requires_verified
    check (listing_status <> 'published' or (is_verified = true and last_verified_at is not null))
);

drop trigger if exists trg_accommodations_updated_at on public.accommodations;
create trigger trg_accommodations_updated_at
  before update on public.accommodations
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. public.accommodation_images (licensing metadata required)
-- ----------------------------------------------------------------------------
create table if not exists public.accommodation_images (
  id uuid primary key default gen_random_uuid(),
  accommodation_id uuid not null references public.accommodations (id) on delete cascade,
  image_url text not null constraint chk_accommodation_images_url_valid check (public.is_valid_image_path_or_url(image_url)),
  caption text,
  source_name text not null check (char_length(btrim(source_name)) > 0),
  usage_rights text not null check (char_length(btrim(usage_rights)) > 0),
  display_order integer not null default 0 check (display_order >= 0),
  created_at timestamptz not null default now()
);

-- Idempotent constraint upgrade for environments where an earlier Phase C draft ran
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.accommodations'::regclass
      and conname = 'chk_indicative_price_range'
  ) then
    alter table public.accommodations
      add constraint chk_indicative_price_range
      check (
        indicative_price_min is null
        or indicative_price_max is null
        or indicative_price_max >= indicative_price_min
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.accommodations'::regclass
      and conname = 'chk_indicative_price_max_non_negative'
  ) then
    alter table public.accommodations
      add constraint chk_indicative_price_max_non_negative
      check (indicative_price_max is null or indicative_price_max >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.partners'::regclass
      and conname = 'chk_partners_website_url_valid'
  ) then
    alter table public.partners
      add constraint chk_partners_website_url_valid
      check (website_url is null or public.is_valid_http_url(website_url));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.accommodations'::regclass
      and conname = 'chk_accommodations_external_url_valid'
  ) then
    alter table public.accommodations
      add constraint chk_accommodations_external_url_valid
      check (external_website_url is null or public.is_valid_http_url(external_website_url));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.accommodations'::regclass
      and conname = 'chk_accommodations_booking_url_valid'
  ) then
    alter table public.accommodations
      add constraint chk_accommodations_booking_url_valid
      check (booking_url is null or public.is_valid_http_url(booking_url));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.accommodations'::regclass
      and conname = 'chk_accommodations_cover_image_url_valid'
  ) then
    alter table public.accommodations
      add constraint chk_accommodations_cover_image_url_valid
      check (cover_image_url is null or public.is_valid_image_path_or_url(cover_image_url));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.accommodation_images'::regclass
      and conname = 'chk_accommodation_images_url_valid'
  ) then
    alter table public.accommodation_images
      add constraint chk_accommodation_images_url_valid
      check (public.is_valid_image_path_or_url(image_url));
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 4. Indexes
-- ----------------------------------------------------------------------------
create index if not exists idx_partners_status_type
  on public.partners (status, partner_type);
create index if not exists idx_accommodations_destination_status
  on public.accommodations (destination_id, listing_status);
create index if not exists idx_accommodations_partner
  on public.accommodations (partner_id) where partner_id is not null;
create index if not exists idx_accommodations_public_lookup
  on public.accommodations (destination_id, is_featured desc, is_sponsored desc)
  where listing_status = 'published' and is_verified = true and is_sample_data = false;
create index if not exists idx_accommodation_images_acc_order
  on public.accommodation_images (accommodation_id, display_order);

-- ----------------------------------------------------------------------------
-- 5. Helper functions for RLS (avoid giving anon direct SELECT on accommodations)
-- ----------------------------------------------------------------------------
create or replace function public.is_accommodation_public(check_acc_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.accommodations a
    join public.destinations d on d.id = a.destination_id
    where a.id = check_acc_id
      and a.listing_status = 'published'
      and a.is_verified = true
      and a.is_sample_data = false
      and d.published_status = 'published'
  );
$$;

create or replace function public.is_accommodation_draft_editable(check_acc_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() and exists (
    select 1
    from public.accommodations a
    where a.id = check_acc_id
      and a.listing_status = 'draft'
      and a.is_sample_data = false
  );
$$;

revoke all on function public.is_accommodation_public(uuid) from public;
grant execute on function public.is_accommodation_public(uuid) to anon, authenticated;

revoke all on function public.is_accommodation_draft_editable(uuid) from public, anon;
grant execute on function public.is_accommodation_draft_editable(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 6. Database-enforced editor guard trigger on public.accommodations
--    - Runs ONLY for non-super-admin roles (note: postgres/service_role outside
--      authenticated JWTs are allowed so DBA scripts still work; any JWT user
--      who is not `role = 'admin'` is strictly restricted!).
-- ----------------------------------------------------------------------------
create or replace function public.enforce_accommodation_editor_rules()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
  v_is_end_user boolean := (current_user in ('anon', 'authenticated') or v_role in ('anon', 'authenticated'));
begin
  -- Privileged DBA / migration connections without an end-user role bypass editor guard
  if not v_is_end_user then
    return new;
  end if;

  -- Super-admins have full lifecycle control (still bounded by CHECK constraints)
  if public.is_super_admin() then
    return new;
  end if;

  -- Must at least be an editor
  if not public.is_admin() then
    raise exception 'Insufficient privilege to modify accommodations.'
      using errcode = '42501';
  end if;

  if tg_op = 'INSERT' then
    if new.listing_status <> 'draft'
       or new.is_verified
       or new.is_sponsored
       or new.is_featured
       or new.is_sample_data
       or new.last_verified_at is not null
       or new.verified_source is not null
       or new.partner_id is not null
       or new.contact_authorized
    then
      raise exception
        'Editors can only create draft accommodations without verification, publication, '
        'sponsorship, featured status, sample-data flag, partner links, or contact authorization.'
        using errcode = '42501';
    end if;
    return new;
  end if;

  -- UPDATE: editors cannot alter any protected governance or partner field
  if new.listing_status is distinct from old.listing_status
     or new.is_verified is distinct from old.is_verified
     or new.is_sponsored is distinct from old.is_sponsored
     or new.is_featured is distinct from old.is_featured
     or new.is_sample_data is distinct from old.is_sample_data
     or new.last_verified_at is distinct from old.last_verified_at
     or new.verified_source is distinct from old.verified_source
     or new.partner_id is distinct from old.partner_id
     or new.contact_authorized is distinct from old.contact_authorized
  then
    raise exception
      'Only super-admins may modify listing_status, verification, sponsorship, featured status, '
      'sample-data status, partner_id, or contact_authorized.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_accommodation_editor_rules() from public, anon, authenticated;

drop trigger if exists trg_accommodations_editor_guard on public.accommodations;
create trigger trg_accommodations_editor_guard
  before insert or update on public.accommodations
  for each row execute function public.enforce_accommodation_editor_rules();

-- ----------------------------------------------------------------------------
-- 7. Transactional DB-trigger audit logging (preserves Phase B immutability!)
--    Never logs private contact_email / contact_phone into details JSONB.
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
        'accommodation_id', new.accommodation_id, 'source_name', new.source_name,
        'usage_rights', new.usage_rights, 'display_order', new.display_order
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
      v_action := 'accommodation_image.update';
      v_entity_id := new.id::text;
      v_details := jsonb_build_object(
        'accommodation_id', new.accommodation_id, 'source_name', new.source_name,
        'usage_rights', new.usage_rights, 'display_order', new.display_order,
        'changed_fields', to_jsonb(v_changed_fields),
        'changes', v_changes
      );
    else
      v_action := 'accommodation_image.delete';
      v_entity_id := old.id::text;
      v_details := jsonb_build_object(
        'accommodation_id', old.accommodation_id, 'source_name', old.source_name,
        'usage_rights', old.usage_rights, 'display_order', old.display_order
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

drop trigger if exists trg_partners_audit on public.partners;
create trigger trg_partners_audit
  after insert or update or delete on public.partners
  for each row execute function public.log_phase_c_audit();

drop trigger if exists trg_accommodations_audit on public.accommodations;
create trigger trg_accommodations_audit
  after insert or update or delete on public.accommodations
  for each row execute function public.log_phase_c_audit();

drop trigger if exists trg_accommodation_images_audit on public.accommodation_images;
create trigger trg_accommodation_images_audit
  after insert or update or delete on public.accommodation_images
  for each row execute function public.log_phase_c_audit();

-- ----------------------------------------------------------------------------
-- 8. Row Level Security policies (idempotent cleanup on the 3 new tables only)
-- ----------------------------------------------------------------------------
alter table public.partners enable row level security;
alter table public.accommodations enable row level security;
alter table public.accommodation_images enable row level security;

do $$
declare
  pol record;
begin
  for pol in
    select tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('partners', 'accommodations', 'accommodation_images')
  loop
    execute format('drop policy if exists %I on public.%I', pol.policyname, pol.tablename);
  end loop;
end $$;

-- 8A. public.partners — strictly super-admin only
create policy "partners_select_super_admin" on public.partners
  for select to authenticated
  using (public.is_super_admin());

create policy "partners_insert_super_admin" on public.partners
  for insert to authenticated
  with check (public.is_super_admin());

create policy "partners_update_super_admin" on public.partners
  for update to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "partners_delete_super_admin" on public.partners
  for delete to authenticated
  using (public.is_super_admin());

-- 8B. public.accommodations — ZERO direct anon/normal-user access
create policy "accommodations_select_cms" on public.accommodations
  for select to authenticated
  using (public.is_admin());

create policy "accommodations_insert_cms" on public.accommodations
  for insert to authenticated
  with check (
    public.is_super_admin()
    or (
      public.is_admin()
      and listing_status = 'draft'
      and is_verified = false
      and is_sponsored = false
      and is_featured = false
      and is_sample_data = false
      and last_verified_at is null
      and verified_source is null
      and partner_id is null
      and contact_authorized = false
    )
  );

create policy "accommodations_update_cms" on public.accommodations
  for update to authenticated
  using (
    public.is_super_admin()
    or (
      public.is_admin()
      and listing_status = 'draft'
      and is_sample_data = false
    )
  )
  with check (
    public.is_super_admin()
    or (
      public.is_admin()
      and listing_status = 'draft'
      and is_verified = false
      and is_sponsored = false
      and is_featured = false
      and is_sample_data = false
      and last_verified_at is null
      and verified_source is null
      and partner_id is null
      and contact_authorized = false
    )
  );

create policy "accommodations_delete_super_admin" on public.accommodations
  for delete to authenticated
  using (public.is_super_admin());

-- 8C. public.accommodation_images — public only for eligible published stays
create policy "accommodation_images_select_public_or_cms" on public.accommodation_images
  for select to anon, authenticated
  using (
    public.is_admin()
    or public.is_accommodation_public(accommodation_id)
  );

create policy "accommodation_images_insert_cms" on public.accommodation_images
  for insert to authenticated
  with check (
    public.is_super_admin()
    or (
      public.is_admin()
      and public.is_accommodation_draft_editable(accommodation_id)
    )
  );

create policy "accommodation_images_update_cms" on public.accommodation_images
  for update to authenticated
  using (
    public.is_super_admin()
    or (
      public.is_admin()
      and public.is_accommodation_draft_editable(accommodation_id)
    )
  )
  with check (
    public.is_super_admin()
    or (
      public.is_admin()
      and public.is_accommodation_draft_editable(accommodation_id)
    )
  );

create policy "accommodation_images_delete_cms" on public.accommodation_images
  for delete to authenticated
  using (
    public.is_super_admin()
    or (
      public.is_admin()
      and public.is_accommodation_draft_editable(accommodation_id)
    )
  );

-- ----------------------------------------------------------------------------
-- 9. public.public_accommodations — ONLY public read interface
--    - Intentional security_invoker = false so anon/normal users never get
--      direct SELECT on public.accommodations.
--    - Excludes sample, draft, paused, archived, and unverified stays.
--    - Excludes stays under non-published destinations.
--    - Masks contact_phone & contact_email to NULL unless contact_authorized.
--    - Omits private/internal columns (partner_id, verified_source, is_sample_data).
-- ----------------------------------------------------------------------------
create or replace view public.public_accommodations
with (security_invoker = false, security_barrier = true)
as
select
  a.id,
  a.destination_id,
  d.slug as destination_slug,
  a.name,
  a.slug,
  a.category,
  a.address_line,
  a.locality,
  a.latitude,
  a.longitude,
  a.description,
  a.amenities,
  a.price_range_label,
  a.indicative_price_min,
  a.indicative_price_max,
  a.currency,
  a.booking_provider,
  a.external_website_url,
  a.booking_url,
  case when a.contact_authorized then a.contact_phone else null end as contact_phone,
  case when a.contact_authorized then a.contact_email else null end as contact_email,
  a.contact_authorized,
  a.cover_image_url,
  a.cover_image_source,
  a.is_featured,
  a.is_sponsored,
  a.is_verified,
  a.last_verified_at,
  a.created_at,
  a.updated_at
from public.accommodations a
join public.destinations d on d.id = a.destination_id
where a.listing_status = 'published'
  and a.is_verified = true
  and a.is_sample_data = false
  and d.published_status = 'published';

-- ----------------------------------------------------------------------------
-- 10. Least-privilege table & view grants (explicitly revoke from PUBLIC)
-- ----------------------------------------------------------------------------
revoke all on table public.partners from public, anon, authenticated;
grant select, insert, update, delete on table public.partners to authenticated;

revoke all on table public.accommodations from public, anon, authenticated;
grant select, insert, update, delete on table public.accommodations to authenticated;

revoke all on table public.accommodation_images from public, anon, authenticated;
grant select on table public.accommodation_images to anon, authenticated;
grant insert, update, delete on table public.accommodation_images to authenticated;

revoke all on table public.public_accommodations from public, anon, authenticated;
grant select on table public.public_accommodations to anon, authenticated;

commit;
