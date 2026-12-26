-- ============================================================================
-- TripNest — Phase C Batch 2B Verification Script (Batch 2B.1 Hardened)
-- ============================================================================
-- INSTRUCTIONS (Disposable STAGING Supabase SQL Editor ONLY):
--   1. Replace ONLY the 3 UUID placeholders below with 3 DISTINCT real users
--      from auth.users:
--        - v_admin  -> must have role = 'admin' in public.admin_roles
--        - v_editor -> must have role = 'editor' (and NOT 'admin') in public.admin_roles
--        - v_user   -> must have NO row in public.admin_roles
--   2. Do NOT highlight any text (click "Run", not "Run selected").
--   3. Run in a privileged SQL Editor session (choose "Run without RLS" if
--      prompted for the temporary results table):
--        - Switches explicitly between anon and authenticated roles and sets
--          simulated JWT claims for the 3 real test accounts.
--        - ALL fixture inserts/updates/deletes (including storage.objects rows
--          and trigger audit entries) run inside the P0099 rollback-protected
--          subtransaction so zero persistent rows remain.
--        - public.admin_roles is NEVER modified.
--        - Existing destination-images and profile-images buckets are verified
--          untouched.
--   4. NOTE: Declared mime_type and file_size_bytes checks validate metadata
--      only — they do NOT verify actual file contents or magic bytes.
-- ============================================================================

DROP TABLE IF EXISTS pg_temp.phasec2_results;
CREATE TEMP TABLE phasec2_results (
  id serial PRIMARY KEY,
  role_tested text NOT NULL,
  check_name text NOT NULL,
  expected text NOT NULL,
  actual text NOT NULL,
  status text NOT NULL CHECK (status IN ('PASS', 'FAIL', 'SKIP'))
);

DO $$
DECLARE
  v_admin  uuid := '<ADMIN_UUID>'::uuid;
  v_editor uuid := '<EDITOR_UUID>'::uuid;
  v_user   uuid := '<NORMAL_USER_UUID>'::uuid;

  v_dest uuid;
  v_pub    uuid := '00000000-0000-0000-0000-00000000c211';
  v_draft  uuid := '00000000-0000-0000-0000-00000000c212';
  v_sample uuid := '00000000-0000-0000-0000-00000000c213';
  v_orphan uuid := '00000000-0000-0000-0000-00000000c299';

  v_obj_pub_name     text := '00000000-0000-0000-0000-00000000c211/00000000-0000-0000-0000-00000000d001.jpg';
  v_obj_draft_name   text := '00000000-0000-0000-0000-00000000c212/00000000-0000-0000-0000-00000000d002.png';
  v_obj_draft_name2  text := '00000000-0000-0000-0000-00000000c212/00000000-0000-0000-0000-00000000d012.jpg';
  v_obj_sample_name  text := '00000000-0000-0000-0000-00000000c213/00000000-0000-0000-0000-00000000d003.webp';
  v_obj_orphan_name  text := '00000000-0000-0000-0000-00000000c299/00000000-0000-0000-0000-00000000d004.avif';
  v_obj_ed_draft     text := '00000000-0000-0000-0000-00000000c212/00000000-0000-0000-0000-00000000d005.jpg';
  v_obj_admin_tmp    text := '00000000-0000-0000-0000-00000000c211/00000000-0000-0000-0000-00000000d006.avif';
  v_obj_draft_nested text := '00000000-0000-0000-0000-00000000c212/00000000-0000-0000-0000-00000000d007/00000000-0000-0000-0000-00000000d008.jpg';
  v_obj_draft_bad    text := '00000000-0000-0000-0000-00000000c212/not-canonical.jpg';

  v_img_url_id     uuid;
  v_img_storage_id uuid;
  v_img_5mb_id     uuid;

  v_pre_acc     bigint;
  v_pre_imgs    bigint;
  v_pre_audit   bigint;
  v_pre_objects bigint;
  v_post_cnt    bigint;

  v_res jsonb := '[]'::jsonb;
  v_cnt int;
  v_bool boolean;
  v_text text;
  v_constraint text;
  v_uuid uuid;
  v_expected_mimes text[] := array['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
  v_bucket record;
  v_ts1 timestamptz;
  v_ts2 timestamptz;

  v_pol record;
  v_exp_pol record;
  v_pol_diff text[];
  v_temp_schema text;
  v_ref_pol_cnt int;
  v_ours_total_cnt int;
  v_bad text[] := '{}'::text[];
  v_ref_oid oid;
  v_probe_oid oid;
  v_con_name text;
  v_expected_def text;
  v_expected_expr text;
  v_actual_con record;
  v_con_bad text[] := '{}'::text[];
  v_con_verified int := 0;
  v_neg_case record;
  v_neg_rejected int := 0;
  v_neg_reason text;
  v_neg_ok boolean;
  v_fail_cnt int := 0;
  v_skip_cnt int := 0;
  v_failed_summary text;
BEGIN
  -- 0A. Validate 3 distinct REAL accounts exist with exact expected roles
  IF v_admin = v_editor OR v_admin = v_user OR v_editor = v_user THEN
    RAISE EXCEPTION 'ABORT: v_admin, v_editor, and v_user must be 3 distinct UUIDs.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = v_admin)
     OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id = v_editor)
     OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id = v_user)
  THEN
    RAISE EXCEPTION 'ABORT: All 3 placeholder UUIDs must exist in auth.users.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.admin_roles WHERE user_id = v_admin AND role = 'admin') THEN
    RAISE EXCEPTION 'ABORT: v_admin must have role = ''admin'' in public.admin_roles.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.admin_roles WHERE user_id = v_editor AND role = 'editor')
     OR EXISTS (SELECT 1 FROM public.admin_roles WHERE user_id = v_editor AND role = 'admin')
  THEN
    RAISE EXCEPTION 'ABORT: v_editor must have role = ''editor'' (and NOT ''admin'').';
  END IF;

  IF EXISTS (SELECT 1 FROM public.admin_roles WHERE user_id = v_user) THEN
    RAISE EXCEPTION 'ABORT: v_user must have NO row in public.admin_roles.';
  END IF;

  -- 0B. Preflight collision checks (abort safely; never overwrite real rows)
  IF EXISTS (
    SELECT 1 FROM public.accommodations
    WHERE id IN (v_pub, v_draft, v_sample, v_orphan)
       OR slug IN ('phasec2-pub', 'phasec2-draft', 'phasec2-sample')
  ) THEN
    RAISE EXCEPTION 'ABORT: Fixture collision in public.accommodations (UUID or slug exists).';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.accommodation_images
    WHERE storage_path IN (v_obj_pub_name, v_obj_draft_name, v_obj_draft_name2, v_obj_sample_name, v_obj_admin_tmp)
  ) THEN
    RAISE EXCEPTION 'ABORT: Fixture collision in public.accommodation_images (storage_path exists).';
  END IF;

  IF EXISTS (
    SELECT 1 FROM storage.objects
    WHERE bucket_id = 'accommodation-images'
      AND name IN (
        v_obj_pub_name, v_obj_draft_name, v_obj_draft_name2, v_obj_sample_name,
        v_obj_orphan_name, v_obj_ed_draft, v_obj_admin_tmp, v_obj_draft_nested, v_obj_draft_bad
      )
  ) THEN
    RAISE EXCEPTION 'ABORT: Fixture collision in storage.objects (object name exists).';
  END IF;

  SELECT id INTO v_dest FROM public.destinations WHERE published_status = 'published' LIMIT 1;
  IF v_dest IS NULL THEN
    RAISE EXCEPTION 'ABORT: No published destination found in public.destinations.';
  END IF;

  -- Snapshot row counts BEFORE test subtransaction
  SELECT count(*) INTO v_pre_acc     FROM public.accommodations;
  SELECT count(*) INTO v_pre_imgs    FROM public.accommodation_images;
  SELECT count(*) INTO v_pre_audit   FROM public.admin_audit_logs;
  SELECT count(*) INTO v_pre_objects FROM storage.objects WHERE bucket_id = 'accommodation-images';

  -- 1. Bucket configuration checks (new private bucket + existing buckets untouched)
  SELECT id, name, public, file_size_limit, allowed_mime_types
    INTO v_bucket
  FROM storage.buckets
  WHERE id = 'accommodation-images';

  v_bool := FOUND
    AND v_bucket.name = 'accommodation-images'
    AND v_bucket.public = false
    AND v_bucket.file_size_limit = 5242880
    AND v_bucket.allowed_mime_types IS NOT NULL
    AND cardinality(v_bucket.allowed_mime_types) = 4
    AND v_bucket.allowed_mime_types @> v_expected_mimes
    AND v_bucket.allowed_mime_types <@ v_expected_mimes;
  v_res := v_res || jsonb_build_array(jsonb_build_object(
    'r','BUCKET','c','accommodation-images private/5MB/4-MIME config','e','exact match','a',CASE WHEN v_bool THEN 'exact match' ELSE 'mismatch or missing' END,
    's',CASE WHEN v_bool THEN 'PASS' ELSE 'FAIL' END
  ));

  SELECT count(*) INTO v_cnt FROM storage.buckets WHERE id = 'destination-images' AND public = true;
  v_res := v_res || jsonb_build_array(jsonb_build_object(
    'r','BUCKET','c','destination-images untouched (public=true)','e','1','a',v_cnt::text,
    's',CASE WHEN v_cnt = 1 THEN 'PASS' ELSE 'FAIL' END
  ));

  SELECT count(*) INTO v_cnt FROM storage.buckets WHERE id = 'profile-images' AND public = false;
  v_res := v_res || jsonb_build_array(jsonb_build_object(
    'r','BUCKET','c','profile-images untouched (public=false)','e','1','a',v_cnt::text,
    's',CASE WHEN v_cnt = 1 THEN 'PASS' ELSE 'FAIL' END
  ));

  -- 2. Fail-closed Storage policy allowlist & helper privilege checks
  --    (matches migration section 4B exactly via pg_temp._c2_policy_ref)
  SELECT count(*) INTO v_ours_total_cnt
  FROM pg_policies
  WHERE schemaname = 'storage' AND tablename = 'objects'
    AND policyname IN (
      'storage_acc_images_select',
      'storage_acc_images_insert_cms',
      'storage_acc_images_delete_cms'
    );

  SELECT count(*) INTO v_cnt FROM pg_policies
  WHERE schemaname = 'storage' AND tablename = 'objects'
    AND (
      (policyname = 'storage_acc_images_select'
        AND cmd = 'SELECT'
        AND permissive = 'PERMISSIVE'
        AND roles = array['authenticated'::name])
      OR (policyname = 'storage_acc_images_insert_cms'
        AND cmd = 'INSERT'
        AND permissive = 'PERMISSIVE'
        AND roles = array['authenticated'::name])
      OR (policyname = 'storage_acc_images_delete_cms'
        AND cmd = 'DELETE'
        AND permissive = 'PERMISSIVE'
        AND roles = array['authenticated'::name])
    );
  v_bool := (v_ours_total_cnt = 3 AND v_cnt = 3);
  v_res := v_res || jsonb_build_array(jsonb_build_object(
    'r','CATALOG','c','3 exact PERMISSIVE Batch 2B policies present (authenticated only)',
    'e','total=3, exact=3','a',format('total=%s, exact=%s', v_ours_total_cnt, v_cnt),
    's',CASE WHEN v_bool THEN 'PASS' ELSE 'FAIL' END
  ));

  BEGIN
    IF to_regprocedure('auth.uid()') IS NULL
       OR to_regprocedure('storage.foldername(text)') IS NULL
    THEN
      RAISE EXCEPTION 'Required functions auth.uid() or storage.foldername(text) are missing.';
    END IF;

    DROP TABLE IF EXISTS pg_temp._c2_policy_ref;
    CREATE TEMP TABLE _c2_policy_ref (
      bucket_id text,
      name text
    ) ON COMMIT DROP;

    CREATE POLICY "storage_dest_images_read" ON pg_temp._c2_policy_ref
      FOR SELECT USING (bucket_id = 'destination-images');

    CREATE POLICY "storage_dest_images_write_admin" ON pg_temp._c2_policy_ref
      FOR ALL USING (bucket_id = 'destination-images' AND public.is_admin())
      WITH CHECK (bucket_id = 'destination-images' AND public.is_admin());

    CREATE POLICY "storage_profile_images_own" ON pg_temp._c2_policy_ref
      FOR ALL USING (
        bucket_id = 'profile-images' AND auth.uid()::text = (storage.foldername(name))[1]
      ) WITH CHECK (
        bucket_id = 'profile-images' AND auth.uid()::text = (storage.foldername(name))[1]
      );

    SELECT nspname INTO v_temp_schema
    FROM pg_namespace
    WHERE oid = pg_my_temp_schema();

    SELECT count(*) INTO v_ref_pol_cnt
    FROM pg_policies
    WHERE schemaname = v_temp_schema
      AND tablename = '_c2_policy_ref';

    IF v_temp_schema IS NULL OR v_ref_pol_cnt <> 3 THEN
      RAISE EXCEPTION 'Could not load 3 reference policies from pg_temp._c2_policy_ref (schema=%, count=%).',
        coalesce(v_temp_schema, '<null>'), coalesce(v_ref_pol_cnt, -1);
    END IF;

    FOR v_pol IN
      SELECT policyname, cmd, permissive, roles, qual, with_check
      FROM pg_policies
      WHERE schemaname = 'storage'
        AND tablename = 'objects'
        AND permissive = 'PERMISSIVE'
        AND policyname NOT IN (
          'storage_acc_images_select',
          'storage_acc_images_insert_cms',
          'storage_acc_images_delete_cms'
        )
      ORDER BY policyname
    LOOP
      SELECT policyname, cmd, permissive, roles, qual, with_check
        INTO v_exp_pol
      FROM pg_policies
      WHERE schemaname = v_temp_schema
        AND tablename = '_c2_policy_ref'
        AND policyname = v_pol.policyname;

      IF NOT FOUND THEN
        v_bad := array_append(v_bad, v_pol.policyname || ' (unrecognized permissive policy)');
      ELSE
        v_pol_diff := '{}'::text[];
        IF v_pol.cmd IS DISTINCT FROM v_exp_pol.cmd THEN
          v_pol_diff := array_append(v_pol_diff, format('cmd=%s expected=%s', v_pol.cmd, v_exp_pol.cmd));
        END IF;
        IF v_pol.permissive IS DISTINCT FROM v_exp_pol.permissive THEN
          v_pol_diff := array_append(v_pol_diff, format('permissive=%s expected=%s', v_pol.permissive, v_exp_pol.permissive));
        END IF;
        IF v_pol.roles IS DISTINCT FROM v_exp_pol.roles THEN
          v_pol_diff := array_append(v_pol_diff, format('roles=%s expected=%s', v_pol.roles, v_exp_pol.roles));
        END IF;
        IF v_pol.qual IS DISTINCT FROM v_exp_pol.qual THEN
          v_pol_diff := array_append(v_pol_diff, 'qual mismatch');
        END IF;
        IF v_pol.with_check IS DISTINCT FROM v_exp_pol.with_check THEN
          v_pol_diff := array_append(v_pol_diff, 'with_check mismatch');
        END IF;

        IF cardinality(v_pol_diff) > 0 THEN
          v_bad := array_append(v_bad, v_pol.policyname || ' (' || array_to_string(v_pol_diff, '; ') || ')');
        END IF;
      END IF;
    END LOOP;

    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','CATALOG','c','All other PERMISSIVE storage.objects policies match exact allowlist','e','none flagged',
      'a',CASE WHEN cardinality(v_bad) = 0 THEN 'none flagged' ELSE array_to_string(v_bad, ', ') END,
      's',CASE WHEN cardinality(v_bad) = 0 THEN 'PASS' ELSE 'FAIL' END
    ));

    DROP TABLE IF EXISTS pg_temp._c2_policy_ref;

    RAISE EXCEPTION USING ERRCODE = 'P0099';
  EXCEPTION
    WHEN SQLSTATE 'P0099' THEN
      NULL;
    WHEN OTHERS THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object(
        'r','ERROR','c','Policy allowlist verification failed (rolled back)','e','none','a',SQLSTATE || ': ' || SQLERRM,'s','FAIL'
      ));
  END;

  v_bool := (to_regclass('pg_temp._c2_policy_ref') IS NULL);
  v_res := v_res || jsonb_build_array(jsonb_build_object(
    'r','CLEANUP','c','Temporary policy reference table removed','e','absent',
    'a',CASE WHEN v_bool THEN 'absent' ELSE 'temp table still present' END,
    's',CASE WHEN v_bool THEN 'PASS' ELSE 'FAIL' END
  ));

  v_bool := has_function_privilege('authenticated', 'public.try_parse_uuid(text)', 'EXECUTE')
            AND NOT has_function_privilege('anon', 'public.try_parse_uuid(text)', 'EXECUTE');
  v_res := v_res || jsonb_build_array(jsonb_build_object(
    'r','CATALOG','c','try_parse_uuid execute: authenticated only','e','true','a',coalesce(v_bool::text,'NULL'),
    's',CASE WHEN v_bool IS TRUE THEN 'PASS' ELSE 'FAIL' END
  ));

  -- 2B. Exact pg_constraint verification + pg_temp negative self-tests
  --     - Reads public.accommodation_images catalog only (zero persistent mutations).
  --     - Builds reference and weakened probe tables strictly in pg_temp inside
  --       a P0099 rollback subtransaction with explicit DROP TABLE cleanup.
  BEGIN
    DROP TABLE IF EXISTS pg_temp._c2_weak_probe;
    DROP TABLE IF EXISTS pg_temp._c2_verify_ref;

    CREATE TEMP TABLE _c2_verify_ref (
      accommodation_id uuid,
      image_url text,
      storage_path text,
      mime_type text,
      file_size_bytes integer,
      CONSTRAINT chk_accommodation_images_url_valid
        CHECK (image_url IS NULL OR public.is_valid_image_path_or_url(image_url)),
      CONSTRAINT chk_accommodation_images_exactly_one_source
        CHECK (num_nonnulls(image_url, storage_path) = 1),
      CONSTRAINT chk_accommodation_images_storage_path_format
        CHECK (
          storage_path IS NULL
          OR storage_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|avif)$'
        ),
      CONSTRAINT chk_accommodation_images_storage_folder_match
        CHECK (
          storage_path IS NULL
          OR split_part(storage_path, '/', 1) = accommodation_id::text
        ),
      CONSTRAINT chk_accommodation_images_storage_meta
        CHECK (
          (storage_path IS NULL AND mime_type IS NULL AND file_size_bytes IS NULL)
          OR (storage_path IS NOT NULL AND mime_type IS NOT NULL AND file_size_bytes IS NOT NULL)
        ),
      CONSTRAINT chk_accommodation_images_mime_type
        CHECK (
          mime_type IS NULL
          OR mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'image/avif')
        ),
      CONSTRAINT chk_accommodation_images_mime_ext_match
        CHECK (
          storage_path IS NULL
          OR (storage_path ~ '\.jpg$'  AND mime_type = 'image/jpeg')
          OR (storage_path ~ '\.png$'  AND mime_type = 'image/png')
          OR (storage_path ~ '\.webp$' AND mime_type = 'image/webp')
          OR (storage_path ~ '\.avif$' AND mime_type = 'image/avif')
        ),
      CONSTRAINT chk_accommodation_images_file_size
        CHECK (
          file_size_bytes IS NULL
          OR (file_size_bytes > 0 AND file_size_bytes <= 5242880)
        )
    ) ON COMMIT DROP;

    SELECT 'pg_temp._c2_verify_ref'::regclass INTO v_ref_oid;

    -- Verify ALL 8 live constraints on public.accommodation_images
    FOREACH v_con_name IN ARRAY ARRAY[
      'chk_accommodation_images_url_valid',
      'chk_accommodation_images_exactly_one_source',
      'chk_accommodation_images_storage_path_format',
      'chk_accommodation_images_storage_folder_match',
      'chk_accommodation_images_storage_meta',
      'chk_accommodation_images_mime_type',
      'chk_accommodation_images_mime_ext_match',
      'chk_accommodation_images_file_size'
    ] LOOP
      SELECT pg_get_constraintdef(oid, false)
        INTO v_expected_def
      FROM pg_constraint
      WHERE conrelid = v_ref_oid
        AND conname = v_con_name
        AND contype = 'c';

      SELECT contype, convalidated, pg_get_constraintdef(oid, false) AS def
        INTO v_actual_con
      FROM pg_constraint
      WHERE conrelid = 'public.accommodation_images'::regclass
        AND conname = v_con_name;

      IF NOT FOUND THEN
        v_con_bad := array_append(v_con_bad, v_con_name || ' (missing)');
      ELSIF v_actual_con.contype IS DISTINCT FROM 'c' THEN
        v_con_bad := array_append(v_con_bad, v_con_name || ' (contype=' || coalesce(v_actual_con.contype::text, 'null') || ')');
      ELSIF v_actual_con.convalidated IS DISTINCT FROM true THEN
        v_con_bad := array_append(v_con_bad, v_con_name || ' (NOT VALID)');
      ELSIF v_expected_def IS NULL OR v_actual_con.def IS DISTINCT FROM v_expected_def THEN
        v_con_bad := array_append(v_con_bad, v_con_name || ' (def mismatch)');
      ELSE
        v_con_verified := v_con_verified + 1;
      END IF;
    END LOOP;

    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','CATALOG',
      'c','All 8 accommodation_images CHECK constraints exact + validated',
      'e','8/8 exact & valid',
      'a',CASE
            WHEN v_con_verified = 8 AND cardinality(v_con_bad) = 0 THEN '8/8 exact & valid'
            ELSE v_con_verified::text || '/8; issues: ' || array_to_string(v_con_bad, ', ')
          END,
      's',CASE WHEN v_con_verified = 8 AND cardinality(v_con_bad) = 0 THEN 'PASS' ELSE 'FAIL' END
    ));

    -- Pure pg_temp negative self-tests (public.accommodation_images is NEVER altered)
    CREATE TEMP TABLE _c2_weak_probe (
      accommodation_id uuid,
      image_url text,
      storage_path text,
      mime_type text,
      file_size_bytes integer
    ) ON COMMIT DROP;

    -- 1. Weakened OR TRUE constraint
    ALTER TABLE pg_temp._c2_weak_probe
      ADD CONSTRAINT chk_accommodation_images_exactly_one_source
      CHECK (num_nonnulls(image_url, storage_path) = 1 OR true);

    -- 2. NOT VALID constraint (exact expression, unvalidated)
    ALTER TABLE pg_temp._c2_weak_probe
      ADD CONSTRAINT chk_accommodation_images_file_size
      CHECK (file_size_bytes IS NULL OR (file_size_bytes > 0 AND file_size_bytes <= 5242880))
      NOT VALID;

    -- 3. Swapped MIME/extension mapping (.jpg <-> image/png)
    ALTER TABLE pg_temp._c2_weak_probe
      ADD CONSTRAINT chk_accommodation_images_mime_ext_match
      CHECK (
        storage_path IS NULL
        OR (storage_path ~ '\.jpg$'  AND mime_type = 'image/png')
        OR (storage_path ~ '\.png$'  AND mime_type = 'image/jpeg')
        OR (storage_path ~ '\.webp$' AND mime_type = 'image/webp')
        OR (storage_path ~ '\.avif$' AND mime_type = 'image/avif')
      );

    -- 4. Weakened regex definition (case-insensitive ~* and missing ^/$ anchors)
    ALTER TABLE pg_temp._c2_weak_probe
      ADD CONSTRAINT chk_accommodation_images_storage_path_format
      CHECK (
        storage_path IS NULL
        OR storage_path ~* '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|avif)'
      );

    SELECT 'pg_temp._c2_weak_probe'::regclass INTO v_probe_oid;

    FOR v_neg_case IN
      SELECT *
      FROM (VALUES
        ('chk_accommodation_images_exactly_one_source',  'weakened OR TRUE',          false),
        ('chk_accommodation_images_file_size',           'NOT VALID constraint',      true),
        ('chk_accommodation_images_mime_ext_match',      'swapped MIME/ext mapping',  false),
        ('chk_accommodation_images_storage_path_format', 'weakened regex (~*, no ^$)', false)
      ) AS t(conname, label, expect_unvalidated)
    LOOP
      SELECT pg_get_constraintdef(oid, false),
             pg_get_expr(conbin, conrelid, false)
        INTO v_expected_def, v_expected_expr
      FROM pg_constraint
      WHERE conrelid = v_ref_oid
        AND conname = v_neg_case.conname
        AND contype = 'c';

      SELECT contype,
             convalidated,
             pg_get_constraintdef(oid, false) AS def,
             pg_get_expr(conbin, conrelid, false) AS expr
        INTO v_actual_con
      FROM pg_constraint
      WHERE conrelid = v_probe_oid
        AND conname = v_neg_case.conname;

      IF NOT FOUND THEN
        v_neg_ok := false;
        v_neg_reason := 'probe constraint missing';
      ELSIF v_expected_def IS NULL OR v_expected_expr IS NULL THEN
        v_neg_ok := false;
        v_neg_reason := 'reference constraint missing';
      ELSIF v_neg_case.expect_unvalidated THEN
        -- Strict NOT VALID self-test:
        --   1. contype = 'c'
        --   2. underlying expression matches reference exactly (conbin + def without suffix)
        --      (pg_get_constraintdef appends literal ' NOT VALID' when convalidated = false)
        --   3. convalidated = false (rejected solely due to being unvalidated)
        IF v_actual_con.contype IS DISTINCT FROM 'c' THEN
          v_neg_ok := false;
          v_neg_reason := 'wrong contype: ' || coalesce(v_actual_con.contype::text, 'null') || ' (test invalid)';
        ELSIF v_actual_con.convalidated IS DISTINCT FROM false THEN
          v_neg_ok := false;
          v_neg_reason := 'expected convalidated=false, got ' || coalesce(v_actual_con.convalidated::text, 'null') || ' (test invalid)';
        ELSIF v_actual_con.expr IS DISTINCT FROM v_expected_expr
              OR v_actual_con.def IS DISTINCT FROM (v_expected_def || ' NOT VALID')
        THEN
          v_neg_ok := false;
          v_neg_reason := 'expression/def differs from reference beyond NOT VALID (test invalid)';
        ELSE
          v_neg_ok := true;
          v_neg_reason := 'rejected (contype=c, exact expr & def+NOT VALID, convalidated=false)';
        END IF;
      ELSIF v_actual_con.convalidated IS DISTINCT FROM true THEN
        v_neg_ok := false;
        v_neg_reason := 'unexpectedly unvalidated (test invalid)';
      ELSIF v_actual_con.contype IS DISTINCT FROM 'c' THEN
        v_neg_ok := true;
        v_neg_reason := 'rejected (contype mismatch)';
      ELSIF v_actual_con.def IS DISTINCT FROM v_expected_def THEN
        v_neg_ok := true;
        v_neg_reason := 'rejected (exact def mismatch)';
      ELSE
        v_neg_ok := false;
        v_neg_reason := 'FALSE ACCEPT (comparator bypassed)';
      END IF;

      IF v_neg_ok THEN
        v_neg_rejected := v_neg_rejected + 1;
      END IF;

      v_res := v_res || jsonb_build_array(jsonb_build_object(
        'r','SELFTEST',
        'c','Exact comparator rejects ' || v_neg_case.label || ' (' || v_neg_case.conname || ')',
        'e','rejected',
        'a',v_neg_reason,
        's',CASE WHEN v_neg_ok THEN 'PASS' ELSE 'FAIL' END
      ));
    END LOOP;

    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','SELFTEST',
      'c','All 4 weakened-constraint negative self-tests rejected',
      'e','4/4 rejected',
      'a',v_neg_rejected::text || '/4 rejected',
      's',CASE WHEN v_neg_rejected = 4 THEN 'PASS' ELSE 'FAIL' END
    ));

    DROP TABLE IF EXISTS pg_temp._c2_weak_probe;
    DROP TABLE IF EXISTS pg_temp._c2_verify_ref;

    RAISE EXCEPTION USING ERRCODE = 'P0099';
  EXCEPTION
    WHEN SQLSTATE 'P0099' THEN
      NULL;
    WHEN OTHERS THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object(
        'r','ERROR','c','Section 2B constraint verification self-test failed (rolled back)','e','none','a',SQLSTATE || ': ' || SQLERRM,'s','FAIL'
      ));
  END;

  -- Confirm zero leftover pg_temp probe/reference tables in session
  v_bool := (to_regclass('pg_temp._c2_verify_ref') IS NULL)
            AND (to_regclass('pg_temp._c2_weak_probe') IS NULL);
  v_res := v_res || jsonb_build_array(jsonb_build_object(
    'r','CLEANUP',
    'c','Temporary constraint reference/probe tables removed',
    'e','both absent',
    'a',CASE WHEN v_bool THEN 'both absent' ELSE 'temp table still present' END,
    's',CASE WHEN v_bool THEN 'PASS' ELSE 'FAIL' END
  ));

  -- 3. try_parse_uuid() unit checks (valid lowercase + malformed inputs, zero exceptions)
  v_uuid := public.try_parse_uuid(v_draft::text);
  v_res := v_res || jsonb_build_array(jsonb_build_object(
    'r','HELPER','c','try_parse_uuid(valid lowercase)','e',v_draft::text,'a',coalesce(v_uuid::text,'NULL'),
    's',CASE WHEN v_uuid = v_draft THEN 'PASS' ELSE 'FAIL' END
  ));

  FOREACH v_text IN ARRAY ARRAY[
    upper(v_draft::text),
    'not-a-uuid',
    '../etc/passwd',
    '',
    NULL::text
  ] LOOP
    BEGIN
      v_uuid := public.try_parse_uuid(v_text);
      v_res := v_res || jsonb_build_array(jsonb_build_object(
        'r','HELPER','c','try_parse_uuid(' || coalesce(v_text,'<NULL>') || ')','e','NULL','a',coalesce(v_uuid::text,'NULL'),
        's',CASE WHEN v_uuid IS NULL THEN 'PASS' ELSE 'FAIL' END
      ));
    EXCEPTION WHEN OTHERS THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object(
        'r','HELPER','c','try_parse_uuid(' || coalesce(v_text,'<NULL>') || ')','e','NULL','a',SQLSTATE || ': ' || SQLERRM,'s','FAIL'
      ));
    END;
  END LOOP;

  -- 4. Rollback-protected fixture, constraint, Storage RLS & audit tests
  BEGIN
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated')::text, true);
    EXECUTE 'SET LOCAL role = authenticated';

    INSERT INTO public.accommodations (
      id, destination_id, name, slug, category, description,
      listing_status, is_verified, is_sample_data, last_verified_at
    ) VALUES
      (v_pub,    v_dest, 'C2 Pub',    'phasec2-pub',    'hotel', 'desc', 'published', true,  false, current_date),
      (v_draft,  v_dest, 'C2 Draft',  'phasec2-draft',  'hotel', 'desc', 'draft',     false, false, null),
      (v_sample, v_dest, 'C2 Sample', 'phasec2-sample', 'hotel', 'desc', 'draft',     false, true,  null);

    -- 4A. Table constraint positive tests
    INSERT INTO public.accommodation_images (accommodation_id, image_url, caption, source_name, usage_rights, display_order)
    VALUES (v_pub, '/images/dest-darjeeling.jpg', 'Legacy URL', 'Test', 'Test', 0)
    RETURNING id INTO v_img_url_id;
    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','CHECK','c','URL-only image row remains valid','e','inserted','a',CASE WHEN v_img_url_id IS NOT NULL THEN 'inserted' ELSE 'null' END,
      's',CASE WHEN v_img_url_id IS NOT NULL THEN 'PASS' ELSE 'FAIL' END
    ));

    INSERT INTO public.accommodation_images (
      accommodation_id, image_url, storage_path, mime_type, file_size_bytes, caption, source_name, usage_rights, display_order, updated_at
    ) VALUES (v_draft, NULL, v_obj_draft_name, 'image/png', 1024, 'Storage PNG', 'Owner', 'Authorized', 0, '2000-01-01T00:00:00Z'::timestamptz)
    RETURNING id, updated_at INTO v_img_storage_id, v_ts1;
    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','CHECK','c','Valid Storage-only row inserted','e','inserted','a',CASE WHEN v_img_storage_id IS NOT NULL THEN 'inserted' ELSE 'null' END,
      's',CASE WHEN v_img_storage_id IS NOT NULL THEN 'PASS' ELSE 'FAIL' END
    ));

    INSERT INTO public.accommodation_images (
      accommodation_id, image_url, storage_path, mime_type, file_size_bytes, caption, source_name, usage_rights, display_order
    ) VALUES (v_pub, NULL, v_obj_pub_name, 'image/jpeg', 5242880, 'Exact 5MB', 'Owner', 'Authorized', 1)
    RETURNING id INTO v_img_5mb_id;
    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','CHECK','c','Exact 5MB file_size_bytes allowed','e','inserted','a',CASE WHEN v_img_5mb_id IS NOT NULL THEN 'inserted' ELSE 'null' END,
      's',CASE WHEN v_img_5mb_id IS NOT NULL THEN 'PASS' ELSE 'FAIL' END
    ));

    -- Update Storage metadata to verify updated_at trigger + audit changed_fields/changes old/new values
    -- (baseline updated_at was seeded to 2000-01-01T00:00:00Z on INSERT because trg_accommodation_images_updated_at
    --  is BEFORE UPDATE and would overwrite a separate baseline UPDATE; strict > proves the trigger fired)
    UPDATE public.accommodation_images
       SET caption = 'Storage JPG Updated',
           storage_path = v_obj_draft_name2,
           mime_type = 'image/jpeg',
           file_size_bytes = 2048
     WHERE id = v_img_storage_id;
    SELECT updated_at INTO v_ts2 FROM public.accommodation_images WHERE id = v_img_storage_id;
    v_bool := (v_ts1 = '2000-01-01T00:00:00Z'::timestamptz)
              AND (v_ts2 IS NOT NULL)
              AND (v_ts2 > v_ts1);
    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','TRIGGER','c','updated_at advances on UPDATE (proves trigger fired)',
      'e','> 2000-01-01T00:00:00Z',
      'a',CASE WHEN v_bool THEN 'advanced strictly past baseline' ELSE format('baseline=%s, after=%s', coalesce(v_ts1::text,'NULL'), coalesce(v_ts2::text,'NULL')) END,
      's',CASE WHEN v_bool THEN 'PASS' ELSE 'FAIL' END
    ));

    -- 4B. Table constraint negative tests (exact constraint names)
    BEGIN
      INSERT INTO public.accommodation_images (accommodation_id, image_url, storage_path, source_name, usage_rights)
      VALUES (v_draft, NULL, NULL, 'Test', 'Test');
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','both sources NULL rejected','e','chk_accommodation_images_exactly_one_source','a','allowed','s','FAIL'));
    EXCEPTION WHEN check_violation THEN
      GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','both sources NULL rejected','e','chk_accommodation_images_exactly_one_source','a',coalesce(v_constraint,'unknown'),'s',CASE WHEN v_constraint = 'chk_accommodation_images_exactly_one_source' THEN 'PASS' ELSE 'FAIL' END));
    END;

    BEGIN
      INSERT INTO public.accommodation_images (accommodation_id, image_url, storage_path, mime_type, file_size_bytes, source_name, usage_rights)
      VALUES (v_draft, '/images/dest-darjeeling.jpg', v_obj_sample_name, 'image/webp', 500, 'Test', 'Test');
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','both sources set rejected','e','chk_accommodation_images_exactly_one_source','a','allowed','s','FAIL'));
    EXCEPTION WHEN check_violation THEN
      GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','both sources set rejected','e','chk_accommodation_images_exactly_one_source','a',coalesce(v_constraint,'unknown'),'s',CASE WHEN v_constraint = 'chk_accommodation_images_exactly_one_source' THEN 'PASS' ELSE 'FAIL' END));
    END;

    BEGIN
      INSERT INTO public.accommodation_images (accommodation_id, image_url, storage_path, mime_type, file_size_bytes, source_name, usage_rights)
      VALUES (v_draft, NULL, v_pub::text || '/00000000-0000-0000-0000-00000000d099.jpg', 'image/jpeg', 500, 'Test', 'Test');
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','cross-accommodation folder rejected','e','chk_accommodation_images_storage_folder_match','a','allowed','s','FAIL'));
    EXCEPTION WHEN check_violation THEN
      GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','cross-accommodation folder rejected','e','chk_accommodation_images_storage_folder_match','a',coalesce(v_constraint,'unknown'),'s',CASE WHEN v_constraint = 'chk_accommodation_images_storage_folder_match' THEN 'PASS' ELSE 'FAIL' END));
    END;

    -- Note: PostgreSQL evaluates multiple CHECK constraints alphabetically:
    --   mime_ext_match -> storage_folder_match -> storage_path_format
    BEGIN
      INSERT INTO public.accommodation_images (accommodation_id, image_url, storage_path, mime_type, file_size_bytes, source_name, usage_rights)
      VALUES (v_draft, NULL, v_draft::text || '/00000000-0000-0000-0000-00000000d098.svg', 'image/jpeg', 500, 'Test', 'Test');
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','.svg storage_path rejected','e','chk_accommodation_images_mime_ext_match','a','allowed','s','FAIL'));
    EXCEPTION WHEN check_violation THEN
      GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','.svg storage_path rejected','e','chk_accommodation_images_mime_ext_match','a',coalesce(v_constraint,'unknown'),'s',CASE WHEN v_constraint = 'chk_accommodation_images_mime_ext_match' THEN 'PASS' ELSE 'FAIL' END));
    END;

    BEGIN
      INSERT INTO public.accommodation_images (accommodation_id, image_url, storage_path, mime_type, file_size_bytes, source_name, usage_rights)
      VALUES (v_draft, NULL, upper(v_draft::text) || '/00000000-0000-0000-0000-00000000d094.jpg', 'image/jpeg', 500, 'Test', 'Test');
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','uppercase UUID folder rejected','e','chk_accommodation_images_storage_folder_match','a','allowed','s','FAIL'));
    EXCEPTION WHEN check_violation THEN
      GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','uppercase UUID folder rejected','e','chk_accommodation_images_storage_folder_match','a',coalesce(v_constraint,'unknown'),'s',CASE WHEN v_constraint = 'chk_accommodation_images_storage_folder_match' THEN 'PASS' ELSE 'FAIL' END));
    END;

    BEGIN
      INSERT INTO public.accommodation_images (accommodation_id, image_url, storage_path, mime_type, file_size_bytes, source_name, usage_rights)
      VALUES (v_draft, NULL, v_draft::text || '/' || upper('00000000-0000-0000-0000-00000000d094') || '.jpg', 'image/jpeg', 500, 'Test', 'Test');
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','uppercase UUID filename rejected (valid folder)','e','chk_accommodation_images_storage_path_format','a','allowed','s','FAIL'));
    EXCEPTION WHEN check_violation THEN
      GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','uppercase UUID filename rejected (valid folder)','e','chk_accommodation_images_storage_path_format','a',coalesce(v_constraint,'unknown'),'s',CASE WHEN v_constraint = 'chk_accommodation_images_storage_path_format' THEN 'PASS' ELSE 'FAIL' END));
    END;

    BEGIN
      INSERT INTO public.accommodation_images (accommodation_id, image_url, storage_path, mime_type, file_size_bytes, source_name, usage_rights)
      VALUES (v_draft, NULL, v_obj_draft_nested, 'image/jpeg', 500, 'Test', 'Test');
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','nested storage_path rejected','e','chk_accommodation_images_storage_path_format','a','allowed','s','FAIL'));
    EXCEPTION WHEN check_violation THEN
      GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','nested storage_path rejected','e','chk_accommodation_images_storage_path_format','a',coalesce(v_constraint,'unknown'),'s',CASE WHEN v_constraint = 'chk_accommodation_images_storage_path_format' THEN 'PASS' ELSE 'FAIL' END));
    END;

    BEGIN
      INSERT INTO public.accommodation_images (accommodation_id, image_url, storage_path, mime_type, file_size_bytes, source_name, usage_rights)
      VALUES (v_draft, NULL, 'not-a-uuid/00000000-0000-0000-0000-00000000d093.jpg', 'image/jpeg', 500, 'Test', 'Test');
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','malformed UUID folder rejected','e','chk_accommodation_images_storage_folder_match','a','allowed','s','FAIL'));
    EXCEPTION WHEN check_violation THEN
      GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','malformed UUID folder rejected','e','chk_accommodation_images_storage_folder_match','a',coalesce(v_constraint,'unknown'),'s',CASE WHEN v_constraint = 'chk_accommodation_images_storage_folder_match' THEN 'PASS' ELSE 'FAIL' END));
    END;

    BEGIN
      INSERT INTO public.accommodation_images (accommodation_id, image_url, storage_path, mime_type, file_size_bytes, source_name, usage_rights)
      VALUES (v_draft, NULL, v_draft::text || '/not-a-uuid.jpg', 'image/jpeg', 500, 'Test', 'Test');
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','malformed UUID filename rejected (valid folder)','e','chk_accommodation_images_storage_path_format','a','allowed','s','FAIL'));
    EXCEPTION WHEN check_violation THEN
      GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','malformed UUID filename rejected (valid folder)','e','chk_accommodation_images_storage_path_format','a',coalesce(v_constraint,'unknown'),'s',CASE WHEN v_constraint = 'chk_accommodation_images_storage_path_format' THEN 'PASS' ELSE 'FAIL' END));
    END;

    BEGIN
      INSERT INTO public.accommodation_images (accommodation_id, image_url, storage_path, mime_type, file_size_bytes, source_name, usage_rights)
      VALUES (v_draft, NULL, v_draft::text || '/00000000-0000-0000-0000-00000000d097.jpg', 'image/png', 500, 'Test', 'Test');
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','MIME/ext mismatch (.jpg vs png) rejected','e','chk_accommodation_images_mime_ext_match','a','allowed','s','FAIL'));
    EXCEPTION WHEN check_violation THEN
      GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','MIME/ext mismatch (.jpg vs png) rejected','e','chk_accommodation_images_mime_ext_match','a',coalesce(v_constraint,'unknown'),'s',CASE WHEN v_constraint = 'chk_accommodation_images_mime_ext_match' THEN 'PASS' ELSE 'FAIL' END));
    END;

    BEGIN
      INSERT INTO public.accommodation_images (accommodation_id, image_url, storage_path, mime_type, file_size_bytes, source_name, usage_rights)
      VALUES (v_draft, NULL, v_draft::text || '/00000000-0000-0000-0000-00000000d092.webp', 'image/jpeg', 500, 'Test', 'Test');
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','MIME/ext mismatch (.webp vs jpeg) rejected','e','chk_accommodation_images_mime_ext_match','a','allowed','s','FAIL'));
    EXCEPTION WHEN check_violation THEN
      GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','MIME/ext mismatch (.webp vs jpeg) rejected','e','chk_accommodation_images_mime_ext_match','a',coalesce(v_constraint,'unknown'),'s',CASE WHEN v_constraint = 'chk_accommodation_images_mime_ext_match' THEN 'PASS' ELSE 'FAIL' END));
    END;

    BEGIN
      INSERT INTO public.accommodation_images (accommodation_id, image_url, storage_path, mime_type, file_size_bytes, source_name, usage_rights)
      VALUES (v_draft, NULL, v_draft::text || '/00000000-0000-0000-0000-00000000d091.avif', 'image/webp', 500, 'Test', 'Test');
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','MIME/ext mismatch (.avif vs webp) rejected','e','chk_accommodation_images_mime_ext_match','a','allowed','s','FAIL'));
    EXCEPTION WHEN check_violation THEN
      GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','MIME/ext mismatch (.avif vs webp) rejected','e','chk_accommodation_images_mime_ext_match','a',coalesce(v_constraint,'unknown'),'s',CASE WHEN v_constraint = 'chk_accommodation_images_mime_ext_match' THEN 'PASS' ELSE 'FAIL' END));
    END;

    BEGIN
      INSERT INTO public.accommodation_images (accommodation_id, image_url, storage_path, mime_type, file_size_bytes, source_name, usage_rights)
      VALUES (v_draft, NULL, v_draft::text || '/00000000-0000-0000-0000-00000000d096.webp', NULL, 500, 'Test', 'Test');
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','NULL mime_type with storage_path rejected','e','chk_accommodation_images_storage_meta','a','allowed','s','FAIL'));
    EXCEPTION WHEN check_violation THEN
      GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','NULL mime_type with storage_path rejected','e','chk_accommodation_images_storage_meta','a',coalesce(v_constraint,'unknown'),'s',CASE WHEN v_constraint = 'chk_accommodation_images_storage_meta' THEN 'PASS' ELSE 'FAIL' END));
    END;

    BEGIN
      INSERT INTO public.accommodation_images (accommodation_id, image_url, storage_path, mime_type, file_size_bytes, source_name, usage_rights)
      VALUES (v_draft, NULL, v_draft::text || '/00000000-0000-0000-0000-00000000d090.webp', 'image/webp', NULL, 'Test', 'Test');
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','NULL file_size_bytes with storage_path rejected','e','chk_accommodation_images_storage_meta','a','allowed','s','FAIL'));
    EXCEPTION WHEN check_violation THEN
      GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','NULL file_size_bytes with storage_path rejected','e','chk_accommodation_images_storage_meta','a',coalesce(v_constraint,'unknown'),'s',CASE WHEN v_constraint = 'chk_accommodation_images_storage_meta' THEN 'PASS' ELSE 'FAIL' END));
    END;

    BEGIN
      INSERT INTO public.accommodation_images (accommodation_id, image_url, storage_path, mime_type, file_size_bytes, source_name, usage_rights)
      VALUES (v_draft, NULL, v_draft::text || '/00000000-0000-0000-0000-00000000d089.webp', 'image/webp', 0, 'Test', 'Test');
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','file_size = 0 rejected','e','chk_accommodation_images_file_size','a','allowed','s','FAIL'));
    EXCEPTION WHEN check_violation THEN
      GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','file_size = 0 rejected','e','chk_accommodation_images_file_size','a',coalesce(v_constraint,'unknown'),'s',CASE WHEN v_constraint = 'chk_accommodation_images_file_size' THEN 'PASS' ELSE 'FAIL' END));
    END;

    BEGIN
      INSERT INTO public.accommodation_images (accommodation_id, image_url, storage_path, mime_type, file_size_bytes, source_name, usage_rights)
      VALUES (v_draft, NULL, v_draft::text || '/00000000-0000-0000-0000-00000000d095.webp', 'image/webp', 5242881, 'Test', 'Test');
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','file_size > 5MB rejected','e','chk_accommodation_images_file_size','a','allowed','s','FAIL'));
    EXCEPTION WHEN check_violation THEN
      GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','file_size > 5MB rejected','e','chk_accommodation_images_file_size','a',coalesce(v_constraint,'unknown'),'s',CASE WHEN v_constraint = 'chk_accommodation_images_file_size' THEN 'PASS' ELSE 'FAIL' END));
    END;

    BEGIN
      INSERT INTO public.accommodation_images (accommodation_id, image_url, storage_path, mime_type, file_size_bytes, source_name, usage_rights)
      VALUES (v_draft, NULL, v_obj_draft_name2, 'image/jpeg', 2048, 'Dup', 'Test');
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','duplicate storage_path rejected','e','unique_violation','a','allowed','s','FAIL'));
    EXCEPTION WHEN unique_violation THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','CHECK','c','duplicate storage_path rejected','e','unique_violation','a','unique_violation','s','PASS'));
    END;

    -- 4C. Audit metadata assertions (exact old/new values + recursive PII key absence)
    SELECT count(*) INTO v_cnt FROM public.admin_audit_logs
    WHERE admin_user_id = v_admin
      AND entity_type = 'accommodation_image'
      AND entity_id = v_img_storage_id::text
      AND action = 'accommodation_image.create'
      AND details ->> 'storage_path' = v_obj_draft_name
      AND details ->> 'mime_type' = 'image/png'
      AND details -> 'file_size_bytes' = '1024'::jsonb
      AND jsonb_typeof(details -> 'file_size_bytes') = 'number';
    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','AUDIT','c','accommodation_image.create logs Storage metadata','e','1','a',v_cnt::text,
      's',CASE WHEN v_cnt = 1 THEN 'PASS' ELSE 'FAIL' END
    ));

    SELECT count(*) INTO v_cnt FROM public.admin_audit_logs
    WHERE admin_user_id = v_admin
      AND entity_type = 'accommodation_image'
      AND entity_id = v_img_storage_id::text
      AND action = 'accommodation_image.update'
      AND details ->> 'storage_path' = v_obj_draft_name2
      AND details ->> 'mime_type' = 'image/jpeg'
      AND details -> 'file_size_bytes' = '2048'::jsonb
      AND jsonb_typeof(details -> 'file_size_bytes') = 'number'
      AND (details -> 'changed_fields') ?& ARRAY['storage_path', 'mime_type', 'file_size_bytes']
      AND details #>> '{changes,storage_path,old}' = v_obj_draft_name
      AND details #>> '{changes,storage_path,new}' = v_obj_draft_name2
      AND details #>> '{changes,mime_type,old}' = 'image/png'
      AND details #>> '{changes,mime_type,new}' = 'image/jpeg'
      AND details #> '{changes,file_size_bytes,old}' = '1024'::jsonb
      AND jsonb_typeof(details #> '{changes,file_size_bytes,old}') = 'number'
      AND details #> '{changes,file_size_bytes,new}' = '2048'::jsonb
      AND jsonb_typeof(details #> '{changes,file_size_bytes,new}') = 'number';
    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','AUDIT','c','accommodation_image.update changed_fields & old/new JSONB exact','e','1','a',v_cnt::text,
      's',CASE WHEN v_cnt = 1 THEN 'PASS' ELSE 'FAIL' END
    ));

    -- 4D. storage.objects RLS tests — SUPER-ADMIN inserts 6 objects (incl. orphan, nested & malformed)
    INSERT INTO storage.objects (bucket_id, name, owner_id) VALUES
      ('accommodation-images', v_obj_pub_name,     v_admin::text),
      ('accommodation-images', v_obj_draft_name,   v_admin::text),
      ('accommodation-images', v_obj_sample_name,  v_admin::text),
      ('accommodation-images', v_obj_orphan_name,  v_admin::text),
      ('accommodation-images', v_obj_draft_nested, v_admin::text),
      ('accommodation-images', v_obj_draft_bad,    v_admin::text);

    SELECT count(*) INTO v_cnt FROM storage.objects
    WHERE bucket_id = 'accommodation-images'
      AND name IN (
        v_obj_pub_name, v_obj_draft_name, v_obj_sample_name,
        v_obj_orphan_name, v_obj_draft_nested, v_obj_draft_bad
      );
    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','ADMIN','c','storage SELECT all 6 objects (incl. orphan/nested/malformed)','e','6','a',v_cnt::text,
      's',CASE WHEN v_cnt = 6 THEN 'PASS' ELSE 'FAIL' END
    ));

    UPDATE storage.objects SET name = v_obj_pub_name WHERE bucket_id = 'accommodation-images' AND name = v_obj_pub_name;
    GET DIAGNOSTICS v_cnt = ROW_COUNT;
    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','ADMIN','c','storage UPDATE blocked (no UPDATE policy)','e','0 rows','a',v_cnt::text || ' rows',
      's',CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END
    ));

    -- 4E. storage.objects RLS tests — ANON (zero access even on published stay)
    EXECUTE 'SET LOCAL role = anon';
    PERFORM set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);

    BEGIN
      SELECT count(*) INTO v_cnt FROM storage.objects WHERE bucket_id = 'accommodation-images';
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','ANON','c','storage SELECT denied/empty','e','0 or 42501','a',v_cnt::text,'s',CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END));
    EXCEPTION WHEN insufficient_privilege THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','ANON','c','storage SELECT denied/empty','e','0 or 42501','a','42501 blocked','s','PASS'));
    END;

    BEGIN
      INSERT INTO storage.objects (bucket_id, name) VALUES ('accommodation-images', v_obj_admin_tmp);
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','ANON','c','storage INSERT blocked','e','42501 blocked','a','allowed','s','FAIL'));
    EXCEPTION WHEN insufficient_privilege THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','ANON','c','storage INSERT blocked','e','42501 blocked','a','42501 blocked','s','PASS'));
    END;

    BEGIN
      DELETE FROM storage.objects WHERE bucket_id = 'accommodation-images' AND name = v_obj_pub_name;
      GET DIAGNOSTICS v_cnt = ROW_COUNT;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','ANON','c','storage DELETE denied/0 rows','e','0 or 42501','a',v_cnt::text || ' rows','s',CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END));
    EXCEPTION WHEN insufficient_privilege THEN
      IF SQLERRM ILIKE '%Direct deletion from storage tables is not allowed%' THEN
        v_res := v_res || jsonb_build_array(jsonb_build_object('r','ANON','c','storage DELETE denied/0 rows','e','0 or RLS 42501','a','SKIP (storage.protect_delete(); test via Storage API)','s','SKIP'));
      ELSE
        v_res := v_res || jsonb_build_array(jsonb_build_object('r','ANON','c','storage DELETE denied/0 rows','e','0 or RLS 42501','a','42501 blocked: ' || SQLERRM,'s','PASS'));
      END IF;
    END;

    -- 4F. storage.objects RLS tests — NORMAL USER (zero access even on published stay)
    EXECUTE 'SET LOCAL role = authenticated';
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user::text, 'role', 'authenticated')::text, true);

    SELECT count(*) INTO v_cnt FROM storage.objects WHERE bucket_id = 'accommodation-images';
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','USER','c','storage SELECT empty (incl. published)','e','0','a',v_cnt::text,'s',CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END));

    BEGIN
      INSERT INTO storage.objects (bucket_id, name, owner_id) VALUES ('accommodation-images', v_obj_admin_tmp, v_user::text);
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','USER','c','storage INSERT blocked','e','42501 blocked','a','allowed','s','FAIL'));
    EXCEPTION WHEN insufficient_privilege THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','USER','c','storage INSERT blocked','e','42501 blocked','a','42501 blocked','s','PASS'));
    END;

    BEGIN
      DELETE FROM storage.objects WHERE bucket_id = 'accommodation-images' AND name = v_obj_pub_name;
      GET DIAGNOSTICS v_cnt = ROW_COUNT;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','USER','c','storage DELETE blocked (0 rows)','e','0 rows','a',v_cnt::text || ' rows','s',CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END));
    EXCEPTION WHEN insufficient_privilege THEN
      IF SQLERRM ILIKE '%Direct deletion from storage tables is not allowed%' THEN
        v_res := v_res || jsonb_build_array(jsonb_build_object('r','USER','c','storage DELETE blocked (0 rows)','e','0 rows','a','SKIP (storage.protect_delete(); test via Storage API)','s','SKIP'));
      ELSE
        v_res := v_res || jsonb_build_array(jsonb_build_object('r','USER','c','storage DELETE blocked (0 rows)','e','0 rows','a','42501: ' || SQLERRM,'s','FAIL'));
      END IF;
    END;

    -- 4G. storage.objects RLS tests — EDITOR
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_editor::text, 'role', 'authenticated')::text, true);

    SELECT count(*) INTO v_cnt FROM storage.objects
    WHERE bucket_id = 'accommodation-images'
      AND name IN (v_obj_pub_name, v_obj_draft_name, v_obj_sample_name);
    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','EDITOR','c','storage SELECT 3 existing accommodation folders','e','3','a',v_cnt::text,
      's',CASE WHEN v_cnt = 3 THEN 'PASS' ELSE 'FAIL' END
    ));

    SELECT count(*) INTO v_cnt FROM storage.objects
    WHERE bucket_id = 'accommodation-images' AND name = v_obj_orphan_name;
    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','EDITOR','c','storage SELECT orphan folder hidden','e','0','a',v_cnt::text,
      's',CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END
    ));

    BEGIN
      INSERT INTO storage.objects (bucket_id, name, owner_id) VALUES ('accommodation-images', v_obj_ed_draft, v_editor::text);
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage INSERT valid draft object','e','allowed','a','allowed','s','PASS'));
    EXCEPTION WHEN OTHERS THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage INSERT valid draft object','e','allowed','a',SQLSTATE || ': ' || SQLERRM,'s','FAIL'));
    END;

    BEGIN
      INSERT INTO storage.objects (bucket_id, name, owner_id) VALUES ('accommodation-images', v_obj_admin_tmp, v_editor::text);
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage INSERT published folder blocked','e','42501 blocked','a','allowed','s','FAIL'));
    EXCEPTION WHEN insufficient_privilege THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage INSERT published folder blocked','e','42501 blocked','a','42501 blocked','s','PASS'));
    END;

    BEGIN
      INSERT INTO storage.objects (bucket_id, name, owner_id) VALUES ('accommodation-images', v_draft::text || '/00000000-0000-0000-0000-00000000d090.svg', v_editor::text);
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage INSERT .svg blocked','e','42501 blocked','a','allowed','s','FAIL'));
    EXCEPTION WHEN insufficient_privilege THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage INSERT .svg blocked','e','42501 blocked','a','42501 blocked','s','PASS'));
    END;

    BEGIN
      INSERT INTO storage.objects (bucket_id, name, owner_id) VALUES ('accommodation-images', upper(v_draft::text) || '/00000000-0000-0000-0000-00000000d088.jpg', v_editor::text);
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage INSERT uppercase UUID blocked','e','42501 blocked','a','allowed','s','FAIL'));
    EXCEPTION WHEN insufficient_privilege THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage INSERT uppercase UUID blocked','e','42501 blocked','a','42501 blocked','s','PASS'));
    END;

    BEGIN
      INSERT INTO storage.objects (bucket_id, name, owner_id) VALUES ('accommodation-images', v_draft::text || '/00000000-0000-0000-0000-00000000d087/00000000-0000-0000-0000-00000000d086.jpg', v_editor::text);
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage INSERT nested path blocked','e','42501 blocked','a','allowed','s','FAIL'));
    EXCEPTION WHEN insufficient_privilege THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage INSERT nested path blocked','e','42501 blocked','a','42501 blocked','s','PASS'));
    END;

    BEGIN
      INSERT INTO storage.objects (bucket_id, name, owner_id) VALUES ('accommodation-images', 'not-a-uuid/00000000-0000-0000-0000-00000000d085.jpg', v_editor::text);
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage INSERT malformed folder blocked','e','42501 blocked','a','allowed','s','FAIL'));
    EXCEPTION WHEN insufficient_privilege THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage INSERT malformed folder blocked','e','42501 blocked','a','42501 blocked','s','PASS'));
    END;

    BEGIN
      DELETE FROM storage.objects WHERE bucket_id = 'accommodation-images' AND name = v_obj_pub_name;
      GET DIAGNOSTICS v_cnt = ROW_COUNT;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage DELETE published object blocked','e','0 rows','a',v_cnt::text || ' rows','s',CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END));
    EXCEPTION WHEN insufficient_privilege THEN
      IF SQLERRM ILIKE '%Direct deletion from storage tables is not allowed%' THEN
        v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage DELETE published object blocked','e','0 rows','a','SKIP (storage.protect_delete(); test via Storage API)','s','SKIP'));
      ELSE
        v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage DELETE published object blocked','e','0 rows','a','42501: ' || SQLERRM,'s','FAIL'));
      END IF;
    END;

    BEGIN
      DELETE FROM storage.objects WHERE bucket_id = 'accommodation-images' AND name = v_obj_sample_name;
      GET DIAGNOSTICS v_cnt = ROW_COUNT;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage DELETE sample object blocked','e','0 rows','a',v_cnt::text || ' rows','s',CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END));
    EXCEPTION WHEN insufficient_privilege THEN
      IF SQLERRM ILIKE '%Direct deletion from storage tables is not allowed%' THEN
        v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage DELETE sample object blocked','e','0 rows','a','SKIP (storage.protect_delete(); test via Storage API)','s','SKIP'));
      ELSE
        v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage DELETE sample object blocked','e','0 rows','a','42501: ' || SQLERRM,'s','FAIL'));
      END IF;
    END;

    BEGIN
      DELETE FROM storage.objects WHERE bucket_id = 'accommodation-images' AND name = v_obj_orphan_name;
      GET DIAGNOSTICS v_cnt = ROW_COUNT;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage DELETE orphan object blocked','e','0 rows','a',v_cnt::text || ' rows','s',CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END));
    EXCEPTION WHEN insufficient_privilege THEN
      IF SQLERRM ILIKE '%Direct deletion from storage tables is not allowed%' THEN
        v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage DELETE orphan object blocked','e','0 rows','a','SKIP (storage.protect_delete(); test via Storage API)','s','SKIP'));
      ELSE
        v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage DELETE orphan object blocked','e','0 rows','a','42501: ' || SQLERRM,'s','FAIL'));
      END IF;
    END;

    BEGIN
      DELETE FROM storage.objects WHERE bucket_id = 'accommodation-images' AND name = v_obj_draft_nested;
      GET DIAGNOSTICS v_cnt = ROW_COUNT;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage DELETE nested draft object blocked','e','0 rows','a',v_cnt::text || ' rows','s',CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END));
    EXCEPTION WHEN insufficient_privilege THEN
      IF SQLERRM ILIKE '%Direct deletion from storage tables is not allowed%' THEN
        v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage DELETE nested draft object blocked','e','0 rows','a','SKIP (storage.protect_delete(); test via Storage API)','s','SKIP'));
      ELSE
        v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage DELETE nested draft object blocked','e','0 rows','a','42501: ' || SQLERRM,'s','FAIL'));
      END IF;
    END;

    BEGIN
      DELETE FROM storage.objects WHERE bucket_id = 'accommodation-images' AND name = v_obj_draft_bad;
      GET DIAGNOSTICS v_cnt = ROW_COUNT;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage DELETE malformed draft object blocked','e','0 rows','a',v_cnt::text || ' rows','s',CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END));
    EXCEPTION WHEN insufficient_privilege THEN
      IF SQLERRM ILIKE '%Direct deletion from storage tables is not allowed%' THEN
        v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage DELETE malformed draft object blocked','e','0 rows','a','SKIP (storage.protect_delete(); test via Storage API)','s','SKIP'));
      ELSE
        v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage DELETE malformed draft object blocked','e','0 rows','a','42501: ' || SQLERRM,'s','FAIL'));
      END IF;
    END;

    BEGIN
      DELETE FROM storage.objects WHERE bucket_id = 'accommodation-images' AND name = v_obj_ed_draft;
      GET DIAGNOSTICS v_cnt = ROW_COUNT;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage DELETE own canonical draft object allowed','e','1 row','a',v_cnt::text || ' rows','s',CASE WHEN v_cnt = 1 THEN 'PASS' ELSE 'FAIL' END));
    EXCEPTION WHEN insufficient_privilege THEN
      IF SQLERRM ILIKE '%Direct deletion from storage tables is not allowed%' THEN
        v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage DELETE own canonical draft object allowed','e','1 row','a','SKIP (storage.protect_delete(); test via Storage API)','s','SKIP'));
      ELSE
        v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','storage DELETE own canonical draft object allowed','e','1 row','a','42501: ' || SQLERRM,'s','FAIL'));
      END IF;
    END;

    -- 4H. SUPER-ADMIN cleanup DELETE on nested/malformed + delete audit + recursive PII check
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated')::text, true);

    BEGIN
      DELETE FROM storage.objects
      WHERE bucket_id = 'accommodation-images'
        AND name IN (v_obj_draft_nested, v_obj_draft_bad);
      GET DIAGNOSTICS v_cnt = ROW_COUNT;
      v_res := v_res || jsonb_build_array(jsonb_build_object(
        'r','ADMIN','c','storage DELETE nested/malformed cleanup allowed','e','2 rows','a',v_cnt::text || ' rows',
        's',CASE WHEN v_cnt = 2 THEN 'PASS' ELSE 'FAIL' END
      ));
    EXCEPTION WHEN insufficient_privilege THEN
      IF SQLERRM ILIKE '%Direct deletion from storage tables is not allowed%' THEN
        v_res := v_res || jsonb_build_array(jsonb_build_object(
          'r','ADMIN','c','storage DELETE nested/malformed cleanup allowed','e','2 rows','a','SKIP (storage.protect_delete(); test via Storage API)','s','SKIP'
        ));
      ELSE
        v_res := v_res || jsonb_build_array(jsonb_build_object(
          'r','ADMIN','c','storage DELETE nested/malformed cleanup allowed','e','2 rows','a','42501: ' || SQLERRM,'s','FAIL'
        ));
      END IF;
    END;

    DELETE FROM public.accommodation_images WHERE id = v_img_storage_id;
    SELECT count(*) INTO v_cnt FROM public.admin_audit_logs
    WHERE admin_user_id = v_admin
      AND entity_type = 'accommodation_image'
      AND entity_id = v_img_storage_id::text
      AND action = 'accommodation_image.delete'
      AND details ->> 'storage_path' = v_obj_draft_name2
      AND details ->> 'mime_type' = 'image/jpeg'
      AND details -> 'file_size_bytes' = '2048'::jsonb;
    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','AUDIT','c','accommodation_image.delete logs final Storage metadata','e','1','a',v_cnt::text,
      's',CASE WHEN v_cnt = 1 THEN 'PASS' ELSE 'FAIL' END
    ));

    -- Recursive PII/secret key check across all nested JSON objects and arrays
    WITH RECURSIVE walk(val) AS (
      SELECT details
      FROM public.admin_audit_logs
      WHERE entity_type = 'accommodation_image'
        AND entity_id IN (
          coalesce(v_img_url_id::text, '__none__'),
          coalesce(v_img_storage_id::text, '__none__'),
          coalesce(v_img_5mb_id::text, '__none__')
        )
      UNION ALL
      SELECT child.elem
      FROM walk w
      CROSS JOIN LATERAL (
        SELECT e.value AS elem
        FROM jsonb_each(CASE WHEN jsonb_typeof(w.val) = 'object' THEN w.val ELSE '{}'::jsonb END) e
        UNION ALL
        SELECT a.elem
        FROM jsonb_array_elements(CASE WHEN jsonb_typeof(w.val) = 'array' THEN w.val ELSE '[]'::jsonb END) a(elem)
      ) child
      WHERE jsonb_typeof(w.val) IN ('object', 'array')
    )
    SELECT count(*) INTO v_cnt
    FROM walk w
    CROSS JOIN LATERAL jsonb_object_keys(
      CASE WHEN jsonb_typeof(w.val) = 'object' THEN w.val ELSE '{}'::jsonb END
    ) AS keys(key)
    WHERE lower(keys.key) = ANY (ARRAY['contact_email','contact_phone','email','phone','password','jwt','token','api_key']);
    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','AUDIT','c','Zero PII/secret keys recursively in image audit JSON','e','0','a',v_cnt::text,
      's',CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END
    ));

    -- Roll back ALL synthetic fixtures, storage.objects rows & audit rows
    RAISE EXCEPTION USING ERRCODE = 'P0099';
  EXCEPTION
    WHEN SQLSTATE 'P0099' THEN
      NULL;
    WHEN OTHERS THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object(
        'r','ERROR','c','Unexpected failure (rolled back)','e','none','a',SQLSTATE || ': ' || SQLERRM,'s','FAIL'
      ));
  END;

  -- 5. Post-rollback verification (zero persistent fixtures or audit entries)
  SELECT count(*) INTO v_post_cnt FROM public.accommodations;
  v_res := v_res || jsonb_build_array(jsonb_build_object('r','CLEANUP','c','accommodations count unchanged','e',v_pre_acc::text,'a',v_post_cnt::text,'s',CASE WHEN v_post_cnt = v_pre_acc THEN 'PASS' ELSE 'FAIL' END));

  SELECT count(*) INTO v_post_cnt FROM public.accommodation_images;
  v_res := v_res || jsonb_build_array(jsonb_build_object('r','CLEANUP','c','accommodation_images count unchanged','e',v_pre_imgs::text,'a',v_post_cnt::text,'s',CASE WHEN v_post_cnt = v_pre_imgs THEN 'PASS' ELSE 'FAIL' END));

  SELECT count(*) INTO v_post_cnt FROM public.admin_audit_logs;
  v_res := v_res || jsonb_build_array(jsonb_build_object('r','CLEANUP','c','admin_audit_logs count unchanged','e',v_pre_audit::text,'a',v_post_cnt::text,'s',CASE WHEN v_post_cnt = v_pre_audit THEN 'PASS' ELSE 'FAIL' END));

  SELECT count(*) INTO v_post_cnt FROM storage.objects WHERE bucket_id = 'accommodation-images';
  v_res := v_res || jsonb_build_array(jsonb_build_object('r','CLEANUP','c','storage.objects count unchanged','e',v_pre_objects::text,'a',v_post_cnt::text,'s',CASE WHEN v_post_cnt = v_pre_objects THEN 'PASS' ELSE 'FAIL' END));

  SELECT count(*) INTO v_post_cnt FROM public.admin_audit_logs
  WHERE entity_id IN (
    v_pub::text, v_draft::text, v_sample::text,
    coalesce(v_img_url_id::text, '__none__'),
    coalesce(v_img_storage_id::text, '__none__'),
    coalesce(v_img_5mb_id::text, '__none__')
  );
  v_res := v_res || jsonb_build_array(jsonb_build_object('r','CLEANUP','c','No fixture entity IDs in audit logs','e','0','a',v_post_cnt::text,'s',CASE WHEN v_post_cnt = 0 THEN 'PASS' ELSE 'FAIL' END));

  INSERT INTO phasec2_results (role_tested, check_name, expected, actual, status)
  SELECT e->>'r', e->>'c', e->>'e', e->>'a', e->>'s'
  FROM jsonb_array_elements(v_res) AS e;

  SELECT count(*) INTO v_skip_cnt
  FROM phasec2_results
  WHERE status = 'SKIP';

  SELECT count(*),
         string_agg(
           format('[%s] %s => %s', role_tested, check_name, actual),
           '; ' ORDER BY id
         )
    INTO v_fail_cnt, v_failed_summary
  FROM phasec2_results
  WHERE status = 'FAIL';

  INSERT INTO phasec2_results (role_tested, check_name, expected, actual, status)
  VALUES (
    'OVERALL',
    'Phase C Batch 2B verification summary',
    '0 failures',
    CASE
      WHEN v_fail_cnt = 0 AND v_skip_cnt = 0 THEN '0 failures (ALL PASS)'
      WHEN v_fail_cnt = 0 THEN format('0 failures, %s SKIP (test DELETE via Storage API)', v_skip_cnt)
      ELSE format('%s failure(s), %s SKIP', v_fail_cnt, v_skip_cnt)
    END,
    CASE WHEN v_fail_cnt = 0 THEN 'PASS' ELSE 'FAIL' END
  );

  IF v_fail_cnt > 0 THEN
    RAISE EXCEPTION
      'VERIFICATION FAILED (% check(s) reported FAIL): %',
      v_fail_cnt, coalesce(v_failed_summary, 'see phasec2_results');
  END IF;
END $$;

SELECT id, role_tested, check_name, expected, actual, status
FROM phasec2_results
ORDER BY id;
