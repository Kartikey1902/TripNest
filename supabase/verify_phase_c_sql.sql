-- ============================================================================
-- TripNest — Phase C Verification Script (Final, 3 Separate Real Accounts)
-- ============================================================================
-- INSTRUCTIONS (Supabase SQL Editor):
--   1. Replace ONLY the 3 UUID placeholders below with 3 DISTINCT real users
--      from auth.users:
--        - v_admin  -> must have role = 'admin' in public.admin_roles
--        - v_editor -> must have role = 'editor' (and NOT 'admin') in public.admin_roles
--        - v_user   -> must have NO row in public.admin_roles
--   2. Do NOT highlight any text (green button must say "Run", not "Run selected").
--   3. Click "Run" in a privileged SQL Editor session (choose "Run without RLS"
--      if prompted for the temporary results table):
--        - The script explicitly switches between `anon` and `authenticated`
--          roles using SET LOCAL role and sets simulated JWT claims for the
--          three real test accounts.
--        - Real-table test mutations happen inside the nested test transaction
--          and are rolled back using SQLSTATE P0099.
--        - The temporary `phasec_results` table stores the final test output.
--        - Preflight aborts safely on any fixture UUID/slug collision.
--        - Fixtures are inserted under the REAL super-admin JWT identity so
--          transactional audit rows carry a valid auth.uid().
--        - public.admin_roles is NEVER modified.
--   4. phasec_results omits ON COMMIT DROP so results remain visible for the
--      final SELECT in Supabase SQL Editor. Each re-run truncates it cleanly.
-- ============================================================================

CREATE TEMP TABLE IF NOT EXISTS phasec_results (
  id serial PRIMARY KEY,
  role_tested text NOT NULL,
  check_name text NOT NULL,
  expected text NOT NULL,
  actual text NOT NULL,
  status text NOT NULL CHECK (status IN ('PASS', 'FAIL'))
);

TRUNCATE phasec_results RESTART IDENTITY;

DO $$
DECLARE
  v_admin  uuid := '<ADMIN_UUID>'::uuid;
  v_editor uuid := '<EDITOR_UUID>'::uuid;
  v_user   uuid := '<NORMAL_USER_UUID>'::uuid;

  v_dest uuid;
  v_pub_masked uuid := '00000000-0000-0000-0000-00000000c101';
  v_pub_auth   uuid := '00000000-0000-0000-0000-00000000c102';
  v_draft      uuid := '00000000-0000-0000-0000-00000000c103';
  v_sample     uuid := '00000000-0000-0000-0000-00000000c104';
  v_partner    uuid := '00000000-0000-0000-0000-00000000c201';

  v_img_pub      uuid;
  v_img_draft    uuid;
  v_img_sample   uuid;
  v_img_editor   uuid;
  v_img_admin    uuid;
  v_editor_draft uuid;
  v_price_eq        uuid;
  v_price_null_min  uuid;
  v_price_null_both uuid;

  v_pre_partners bigint;
  v_pre_acc      bigint;
  v_pre_imgs     bigint;
  v_pre_audit    bigint;
  v_post_cnt     bigint;

  v_res jsonb := '[]'::jsonb;
  v_cnt int;
  v_distinct int;
  v_text text;
  v_cols text;
  v_bool boolean;
  v_case text;
  v_constraint text;
BEGIN
  -- 0A. Validate 3 distinct REAL accounts exist in auth.users with exact expected roles
  IF v_admin = v_editor OR v_admin = v_user OR v_editor = v_user THEN
    RAISE EXCEPTION 'ABORT: v_admin, v_editor, and v_user must be 3 distinct UUIDs.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = v_admin) THEN
    RAISE EXCEPTION 'ABORT: v_admin (%) does not exist in auth.users.', v_admin;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = v_editor) THEN
    RAISE EXCEPTION 'ABORT: v_editor (%) does not exist in auth.users.', v_editor;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = v_user) THEN
    RAISE EXCEPTION 'ABORT: v_user (%) does not exist in auth.users.', v_user;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.admin_roles WHERE user_id = v_admin AND role = 'admin') THEN
    RAISE EXCEPTION 'ABORT: v_admin (%) must have role = ''admin'' in public.admin_roles.', v_admin;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.admin_roles WHERE user_id = v_editor AND role = 'editor')
     OR EXISTS (SELECT 1 FROM public.admin_roles WHERE user_id = v_editor AND role = 'admin') THEN
    RAISE EXCEPTION 'ABORT: v_editor (%) must have role = ''editor'' (and NOT ''admin'').', v_editor;
  END IF;

  IF EXISTS (SELECT 1 FROM public.admin_roles WHERE user_id = v_user) THEN
    RAISE EXCEPTION 'ABORT: v_user (%) must have NO row in public.admin_roles.', v_user;
  END IF;

  -- 0B. Preflight collision checks (abort safely; never delete or overwrite)
  IF EXISTS (
    SELECT 1 FROM public.partners
    WHERE id = v_partner OR slug IN ('phasec-test-partner', 'phasec-editor-partner-blocked')
  ) THEN
    RAISE EXCEPTION 'ABORT: Fixture collision detected in public.partners (UUID or slug already exists).';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.accommodations
    WHERE id IN (v_pub_masked, v_pub_auth, v_draft, v_sample)
       OR slug IN (
         'phasec-pub-masked',
         'phasec-pub-auth',
         'phasec-draft',
         'phasec-sample',
         'phasec-editor-badpub',
         'phasec-editor-draft',
         'phasec-price-neg-max',
         'phasec-price-neg-min',
         'phasec-price-max-lt-min',
         'phasec-price-equal',
         'phasec-price-null-min',
         'phasec-price-null-both'
       )
  ) THEN
    RAISE EXCEPTION 'ABORT: Fixture collision detected in public.accommodations (UUID or slug already exists).';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.admin_audit_logs
    WHERE entity_id IN (v_partner::text, v_pub_masked::text, v_pub_auth::text, v_draft::text, v_sample::text)
  ) THEN
    RAISE EXCEPTION 'ABORT: Fixture collision detected in public.admin_audit_logs (entity_id already exists).';
  END IF;

  SELECT id INTO v_dest FROM public.destinations WHERE published_status = 'published' LIMIT 1;
  IF v_dest IS NULL THEN
    RAISE EXCEPTION 'ABORT: No published destination found in public.destinations.';
  END IF;

  -- Snapshot real row counts BEFORE test subtransaction
  SELECT count(*) INTO v_pre_partners FROM public.partners;
  SELECT count(*) INTO v_pre_acc      FROM public.accommodations;
  SELECT count(*) INTO v_pre_imgs     FROM public.accommodation_images;
  SELECT count(*) INTO v_pre_audit    FROM public.admin_audit_logs;

  -- View metadata checks: owner, options, and excluded private columns
  SELECT pg_get_userbyid(c.relowner), coalesce(array_to_string(c.reloptions, ','), '')
    INTO v_text, v_cols
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'public_accommodations';

  v_res := v_res || jsonb_build_array(jsonb_build_object(
    'r','VIEW','c','public_accommodations owner','e','postgres','a',coalesce(v_text,'MISSING'),
    's',CASE WHEN v_text = 'postgres' THEN 'PASS' ELSE 'FAIL' END
  ));

  v_res := v_res || jsonb_build_array(jsonb_build_object(
    'r','VIEW','c','public_accommodations options','e','security_barrier=true & security_invoker=false','a',coalesce(v_cols,'none'),
    's',CASE WHEN v_cols LIKE '%security_barrier=true%' AND v_cols LIKE '%security_invoker=false%' THEN 'PASS' ELSE 'FAIL' END
  ));

  SELECT string_agg(column_name, ',' ORDER BY column_name) INTO v_cols
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'public_accommodations'
    AND column_name IN ('partner_id','verified_source','is_sample_data','listing_status');
  v_res := v_res || jsonb_build_array(jsonb_build_object(
    'r','VIEW','c','No private columns exposed','e','none','a',coalesce(v_cols,'none'),
    's',CASE WHEN v_cols IS NULL THEN 'PASS' ELSE 'FAIL' END
  ));

  -- Inner subtransaction: ALL fixtures & trigger audit rows roll back via P0099
  BEGIN
    -- Switch to REAL super-admin JWT BEFORE inserting fixtures so audit rows carry valid auth.uid()
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated')::text, true);
    EXECUTE 'SET LOCAL role = authenticated';

    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','SETUP','c','Fixture actor identity','e','authenticated / v_admin','a',current_user || ' / ' || coalesce(auth.uid()::text,'NULL'),
      's',CASE WHEN current_user = 'authenticated' AND auth.uid() = v_admin THEN 'PASS' ELSE 'FAIL' END
    ));

    INSERT INTO public.partners (id, name, slug, partner_type, contact_email, contact_phone, status)
    VALUES (v_partner, 'Test Partner', 'phasec-test-partner', 'direct_homestay', 'partner-secret@example.com', '+91-9999999999', 'active');

    INSERT INTO public.accommodations (
      id, destination_id, partner_id, name, slug, category, description,
      contact_phone, contact_email, contact_authorized,
      listing_status, is_verified, is_sample_data, last_verified_at
    ) VALUES
      (v_pub_masked, v_dest, v_partner, 'Pub Masked',  'phasec-pub-masked', 'homestay', 'desc', '+91-9000000001', 'hidden@example.com', false, 'published', true,  false, current_date),
      (v_pub_auth,   v_dest, null,      'Pub Auth',    'phasec-pub-auth',   'hotel',    'desc', '+91-9000000002', 'public@example.com', true,  'published', true,  false, current_date),
      (v_draft,      v_dest, null,      'Draft Stay',  'phasec-draft',      'hotel',    'desc', '+91-9000000003', 'draft@example.com',  false, 'draft',     false, false, null),
      (v_sample,     v_dest, null,      'Sample Stay', 'phasec-sample',     'hotel',    'desc', null,             null,                 false, 'draft',     false, true,  null);

    -- Insert 3 images individually with RETURNING to verify each image's audit record
    INSERT INTO public.accommodation_images (accommodation_id, image_url, caption, source_name, usage_rights, display_order)
    VALUES (v_pub_masked, '/images/dest-darjeeling.jpg', 'Pub Img', 'Test', 'Test', 0)
    RETURNING id INTO v_img_pub;

    INSERT INTO public.accommodation_images (accommodation_id, image_url, caption, source_name, usage_rights, display_order)
    VALUES (v_draft, '/images/dest-darjeeling.jpg', 'Draft Img', 'Test', 'Test', 0)
    RETURNING id INTO v_img_draft;

    INSERT INTO public.accommodation_images (accommodation_id, image_url, caption, source_name, usage_rights, display_order)
    VALUES (v_sample, '/images/dest-darjeeling.jpg', 'Sample Img', 'Test', 'Test', 0)
    RETURNING id INTO v_img_sample;

    -- Verify transactional trigger audit rows for partner + 4 accommodations:
    -- 1 exact partner.create for v_partner, 1 exact accommodation.create for each of the 4 stays,
    -- and 5 total rows / 5 distinct entity IDs under v_admin.
    SELECT count(*) INTO v_cnt FROM public.admin_audit_logs
    WHERE admin_user_id = v_admin
      AND entity_type = 'partner'
      AND action = 'partner.create'
      AND entity_id = v_partner::text;
    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','AUDIT','c','partner.create for v_partner (v_admin)','e','1','a',v_cnt::text,
      's',CASE WHEN v_cnt = 1 THEN 'PASS' ELSE 'FAIL' END
    ));

    SELECT count(*), count(DISTINCT entity_id) INTO v_cnt, v_distinct FROM public.admin_audit_logs
    WHERE admin_user_id = v_admin
      AND entity_type = 'accommodation'
      AND action = 'accommodation.create'
      AND entity_id IN (v_pub_masked::text, v_pub_auth::text, v_draft::text, v_sample::text);
    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','AUDIT','c','accommodation.create for 4 stays (v_admin)','e','4 rows / 4 distinct','a',v_cnt::text || ' rows / ' || v_distinct::text || ' distinct',
      's',CASE WHEN v_cnt = 4 AND v_distinct = 4 THEN 'PASS' ELSE 'FAIL' END
    ));

    SELECT count(*), count(DISTINCT entity_id) INTO v_cnt, v_distinct FROM public.admin_audit_logs
    WHERE admin_user_id = v_admin
      AND (
        (entity_type = 'partner' AND action = 'partner.create' AND entity_id = v_partner::text)
        OR (
          entity_type = 'accommodation'
          AND action = 'accommodation.create'
          AND entity_id IN (v_pub_masked::text, v_pub_auth::text, v_draft::text, v_sample::text)
        )
      );
    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','AUDIT','c','Initial partner+stay audit total (v_admin)','e','5 rows / 5 distinct','a',v_cnt::text || ' rows / ' || v_distinct::text || ' distinct',
      's',CASE WHEN v_cnt = 5 AND v_distinct = 5 THEN 'PASS' ELSE 'FAIL' END
    ));

    -- Independent audit verification for ALL 3 accommodation_images inserts
    SELECT count(*) INTO v_cnt FROM public.admin_audit_logs
    WHERE admin_user_id = v_admin
      AND entity_type = 'accommodation_image'
      AND action = 'accommodation_image.create'
      AND entity_id IN (v_img_pub::text, v_img_draft::text, v_img_sample::text);
    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','AUDIT','c','All 3 image insert audit rows (v_admin)','e','3','a',v_cnt::text,
      's',CASE WHEN v_cnt = 3 THEN 'PASS' ELSE 'FAIL' END
    ));

    -- Verify ZERO phone/email PII entered any audit row
    SELECT count(*) INTO v_cnt FROM public.admin_audit_logs
    WHERE entity_id IN (
      v_partner::text, v_pub_masked::text, v_pub_auth::text, v_draft::text, v_sample::text,
      v_img_pub::text, v_img_draft::text, v_img_sample::text
    )
      AND (details::text LIKE '%example.com%' OR details::text LIKE '%+91-9%');
    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','AUDIT','c','No PII in audit details','e','0','a',v_cnt::text,
      's',CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END
    ));

    -- DB CHECK constraints (tested as authenticated super-admin)
    BEGIN
      UPDATE public.accommodations SET listing_status = 'published', is_verified = true, last_verified_at = current_date WHERE id = v_sample;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','DB','c','Block publishing sample','e','check_violation','a','allowed','s','FAIL'));
    EXCEPTION WHEN check_violation THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','DB','c','Block publishing sample','e','check_violation','a','blocked','s','PASS'));
    END;

    BEGIN
      UPDATE public.accommodations SET listing_status = 'published' WHERE id = v_draft;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','DB','c','Block publishing unverified','e','check_violation','a','allowed','s','FAIL'));
    EXCEPTION WHEN check_violation THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','DB','c','Block publishing unverified','e','check_violation','a','blocked','s','PASS'));
    END;

    -- ===================== 1. ANON =====================
    EXECUTE 'RESET role';
    PERFORM set_config('request.jwt.claims', '{}', true);
    EXECUTE 'SET LOCAL role = anon';

    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','ANON','c','Role switch verified','e','anon / NULL','a',current_user || ' / ' || coalesce(auth.uid()::text,'NULL'),
      's',CASE WHEN current_user = 'anon' AND auth.uid() IS NULL THEN 'PASS' ELSE 'FAIL' END
    ));

    BEGIN PERFORM count(*) FROM public.partners; v_res := v_res || jsonb_build_array(jsonb_build_object('r','ANON','c','partners SELECT','e','blocked','a','allowed','s','FAIL'));
    EXCEPTION WHEN insufficient_privilege THEN v_res := v_res || jsonb_build_array(jsonb_build_object('r','ANON','c','partners SELECT','e','blocked','a','42501 blocked','s','PASS')); END;

    BEGIN PERFORM count(*) FROM public.accommodations; v_res := v_res || jsonb_build_array(jsonb_build_object('r','ANON','c','accommodations direct SELECT','e','blocked','a','allowed','s','FAIL'));
    EXCEPTION WHEN insufficient_privilege THEN v_res := v_res || jsonb_build_array(jsonb_build_object('r','ANON','c','accommodations direct SELECT','e','blocked','a','42501 blocked','s','PASS')); END;

    SELECT count(*) INTO v_cnt FROM public.public_accommodations WHERE id IN (v_pub_masked, v_pub_auth, v_draft, v_sample);
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','ANON','c','public_accommodations count','e','2','a',v_cnt::text,'s',CASE WHEN v_cnt = 2 THEN 'PASS' ELSE 'FAIL' END));

    SELECT contact_phone INTO v_text FROM public.public_accommodations WHERE id = v_pub_masked;
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','ANON','c','mask unauthorized phone','e','NULL','a',coalesce(v_text,'NULL'),'s',CASE WHEN v_text IS NULL THEN 'PASS' ELSE 'FAIL' END));

    SELECT contact_email INTO v_text FROM public.public_accommodations WHERE id = v_pub_masked;
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','ANON','c','mask unauthorized email','e','NULL','a',coalesce(v_text,'NULL'),'s',CASE WHEN v_text IS NULL THEN 'PASS' ELSE 'FAIL' END));

    SELECT contact_phone INTO v_text FROM public.public_accommodations WHERE id = v_pub_auth;
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','ANON','c','show authorized phone','e','+91-9000000002','a',coalesce(v_text,'NULL'),'s',CASE WHEN v_text = '+91-9000000002' THEN 'PASS' ELSE 'FAIL' END));

    SELECT contact_email INTO v_text FROM public.public_accommodations WHERE id = v_pub_auth;
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','ANON','c','show authorized email','e','public@example.com','a',coalesce(v_text,'NULL'),'s',CASE WHEN v_text = 'public@example.com' THEN 'PASS' ELSE 'FAIL' END));

    SELECT count(*) INTO v_cnt FROM public.accommodation_images WHERE id = v_img_pub;
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','ANON','c','public image visible (v_img_pub)','e','1','a',v_cnt::text,'s',CASE WHEN v_cnt = 1 THEN 'PASS' ELSE 'FAIL' END));

    SELECT count(*) INTO v_cnt FROM public.accommodation_images WHERE id IN (v_img_draft, v_img_sample);
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','ANON','c','draft/sample images hidden','e','0','a',v_cnt::text,'s',CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END));

    -- ===================== 2. REAL NORMAL USER =====================
    EXECUTE 'RESET role';
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user::text, 'role', 'authenticated')::text, true);
    EXECUTE 'SET LOCAL role = authenticated';

    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','USER','c','Role switch verified','e','authenticated / v_user','a',current_user || ' / ' || coalesce(auth.uid()::text,'NULL'),
      's',CASE WHEN current_user = 'authenticated' AND auth.uid() = v_user THEN 'PASS' ELSE 'FAIL' END
    ));

    SELECT count(*) INTO v_cnt FROM public.partners WHERE id = v_partner;
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','USER','c','partners SELECT','e','0','a',v_cnt::text,'s',CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END));

    SELECT count(*) INTO v_cnt FROM public.accommodations WHERE id IN (v_pub_masked, v_draft);
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','USER','c','accommodations direct SELECT','e','0','a',v_cnt::text,'s',CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END));

    SELECT count(*) INTO v_cnt FROM public.public_accommodations WHERE id IN (v_pub_masked, v_pub_auth, v_draft, v_sample);
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','USER','c','public_accommodations count','e','2','a',v_cnt::text,'s',CASE WHEN v_cnt = 2 THEN 'PASS' ELSE 'FAIL' END));

    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','USER','c','is_accommodation_draft_editable','e','false','a',public.is_accommodation_draft_editable(v_draft)::text,
      's',CASE WHEN NOT public.is_accommodation_draft_editable(v_draft) THEN 'PASS' ELSE 'FAIL' END
    ));

    -- ===================== 3. REAL EDITOR (admin_roles untouched) =====================
    EXECUTE 'RESET role';
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_editor::text, 'role', 'authenticated')::text, true);
    EXECUTE 'SET LOCAL role = authenticated';

    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','EDITOR','c','Role switch verified','e','authenticated / v_editor','a',current_user || ' / ' || coalesce(auth.uid()::text,'NULL'),
      's',CASE WHEN current_user = 'authenticated' AND auth.uid() = v_editor THEN 'PASS' ELSE 'FAIL' END
    ));

    -- Partners strictly blocked for editors (SELECT / INSERT / UPDATE / DELETE)
    SELECT count(*) INTO v_cnt FROM public.partners WHERE id = v_partner;
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','partners SELECT','e','0','a',v_cnt::text,'s',CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END));

    BEGIN
      INSERT INTO public.partners (name, slug, partner_type, status)
      VALUES ('Editor Partner', 'phasec-editor-partner-blocked', 'direct_hotel', 'active');
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','partners INSERT','e','blocked','a','allowed','s','FAIL'));
    EXCEPTION WHEN insufficient_privilege THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','partners INSERT','e','42501 blocked','a','42501 blocked','s','PASS'));
    END;

    UPDATE public.partners SET name = 'Tampered' WHERE id = v_partner;
    GET DIAGNOSTICS v_cnt = ROW_COUNT;
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','partners UPDATE','e','0 rows','a',v_cnt::text || ' rows','s',CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END));

    DELETE FROM public.partners WHERE id = v_partner;
    GET DIAGNOSTICS v_cnt = ROW_COUNT;
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','partners DELETE','e','0 rows','a',v_cnt::text || ' rows','s',CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END));

    -- Accommodation images on published stay blocked for editors (INSERT & DELETE)
    BEGIN
      INSERT INTO public.accommodation_images (accommodation_id, image_url, caption, source_name, usage_rights, display_order)
      VALUES (v_pub_masked, '/images/dest-darjeeling.jpg', 'Bad Img', 'Test', 'Test', 9);
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','image INSERT on published','e','blocked','a','allowed','s','FAIL'));
    EXCEPTION WHEN insufficient_privilege THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','image INSERT on published','e','42501 blocked','a','42501 blocked','s','PASS'));
    END;

    DELETE FROM public.accommodation_images WHERE id = v_img_pub;
    GET DIAGNOSTICS v_cnt = ROW_COUNT;
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','image DELETE on published','e','0 rows','a',v_cnt::text || ' rows','s',CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END));

    -- Governance field escalations blocked for editors
    BEGIN
      INSERT INTO public.accommodations (destination_id, name, slug, category, description, listing_status, is_verified, last_verified_at)
      VALUES (v_dest, 'Bad Pub', 'phasec-editor-badpub', 'hotel', 'desc', 'published', true, current_date);
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','insert published stay','e','blocked','a','allowed','s','FAIL'));
    EXCEPTION WHEN insufficient_privilege THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','insert published stay','e','42501 blocked','a','42501 blocked','s','PASS'));
    END;

    BEGIN UPDATE public.accommodations SET listing_status = 'paused' WHERE id = v_draft; v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','change listing_status','e','42501 blocked','a','allowed','s','FAIL'));
    EXCEPTION WHEN insufficient_privilege THEN v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','change listing_status','e','42501 blocked','a','42501 blocked','s','PASS')); END;

    BEGIN UPDATE public.accommodations SET is_verified = true WHERE id = v_draft; v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','toggle is_verified','e','42501 blocked','a','allowed','s','FAIL'));
    EXCEPTION WHEN insufficient_privilege THEN v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','toggle is_verified','e','42501 blocked','a','42501 blocked','s','PASS')); END;

    BEGIN UPDATE public.accommodations SET is_sponsored = true WHERE id = v_draft; v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','toggle is_sponsored','e','42501 blocked','a','allowed','s','FAIL'));
    EXCEPTION WHEN insufficient_privilege THEN v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','toggle is_sponsored','e','42501 blocked','a','42501 blocked','s','PASS')); END;

    BEGIN UPDATE public.accommodations SET is_featured = true WHERE id = v_draft; v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','toggle is_featured','e','42501 blocked','a','allowed','s','FAIL'));
    EXCEPTION WHEN insufficient_privilege THEN v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','toggle is_featured','e','42501 blocked','a','42501 blocked','s','PASS')); END;

    BEGIN UPDATE public.accommodations SET is_sample_data = true WHERE id = v_draft; v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','toggle is_sample_data','e','42501 blocked','a','allowed','s','FAIL'));
    EXCEPTION WHEN insufficient_privilege THEN v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','toggle is_sample_data','e','42501 blocked','a','42501 blocked','s','PASS')); END;

    BEGIN UPDATE public.accommodations SET partner_id = v_partner WHERE id = v_draft; v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','link partner_id','e','42501 blocked','a','allowed','s','FAIL'));
    EXCEPTION WHEN insufficient_privilege THEN v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','link partner_id','e','42501 blocked','a','42501 blocked','s','PASS')); END;

    BEGIN UPDATE public.accommodations SET contact_authorized = true WHERE id = v_draft; v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','authorize contact','e','42501 blocked','a','allowed','s','FAIL'));
    EXCEPTION WHEN insufficient_privilege THEN v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','authorize contact','e','42501 blocked','a','42501 blocked','s','PASS')); END;

    -- Allowed ordinary draft & draft-image operations by editor
    BEGIN
      INSERT INTO public.accommodations (destination_id, name, slug, category, description)
      VALUES (v_dest, 'Editor Draft', 'phasec-editor-draft', 'homestay', 'Ordinary draft content')
      RETURNING id INTO v_editor_draft;
      v_res := v_res || jsonb_build_array(jsonb_build_object(
        'r','EDITOR','c','create clean draft','e','non-null UUID',
        'a',CASE WHEN v_editor_draft IS NOT NULL THEN 'returned UUID' ELSE 'NULL' END,
        's',CASE WHEN v_editor_draft IS NOT NULL THEN 'PASS' ELSE 'FAIL' END
      ));
    EXCEPTION WHEN OTHERS THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','create clean draft','e','non-null UUID','a',SQLSTATE || ': ' || SQLERRM,'s','FAIL'));
    END;

    UPDATE public.accommodations SET description = 'Editor updated draft content' WHERE id = v_draft;
    GET DIAGNOSTICS v_cnt = ROW_COUNT;
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','update draft description','e','1 row','a',v_cnt::text || ' rows','s',CASE WHEN v_cnt = 1 THEN 'PASS' ELSE 'FAIL' END));

    BEGIN
      INSERT INTO public.accommodation_images (accommodation_id, image_url, caption, source_name, usage_rights, display_order)
      VALUES (v_draft, '/images/dest-darjeeling.jpg', 'Editor Draft Img', 'Test', 'Test', 1)
      RETURNING id INTO v_img_editor;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','draft image INSERT','e','allowed','a','allowed','s','PASS'));
    EXCEPTION WHEN OTHERS THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','draft image INSERT','e','allowed','a',SQLERRM,'s','FAIL'));
    END;

    IF v_img_editor IS NOT NULL THEN
      UPDATE public.accommodation_images SET caption = 'Editor updated caption' WHERE id = v_img_editor;
      GET DIAGNOSTICS v_cnt = ROW_COUNT;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','draft image UPDATE','e','1 row','a',v_cnt::text || ' rows','s',CASE WHEN v_cnt = 1 THEN 'PASS' ELSE 'FAIL' END));

      DELETE FROM public.accommodation_images WHERE id = v_img_editor;
      GET DIAGNOSTICS v_cnt = ROW_COUNT;
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','draft image DELETE','e','1 row','a',v_cnt::text || ' rows','s',CASE WHEN v_cnt = 1 THEN 'PASS' ELSE 'FAIL' END));
    ELSE
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','draft image UPDATE','e','1 row','a','skipped (insert failed)','s','FAIL'));
      v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','draft image DELETE','e','1 row','a','skipped (insert failed)','s','FAIL'));
    END IF;

    UPDATE public.accommodations SET description = 'Hacked' WHERE id = v_pub_masked;
    GET DIAGNOSTICS v_cnt = ROW_COUNT;
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','edit published stay','e','0 rows','a',v_cnt::text || ' rows','s',CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END));

    DELETE FROM public.accommodations WHERE id = v_draft;
    GET DIAGNOSTICS v_cnt = ROW_COUNT;
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','EDITOR','c','delete accommodation','e','0 rows','a',v_cnt::text || ' rows','s',CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END));

    -- ===================== 4. REAL SUPER-ADMIN =====================
    EXECUTE 'RESET role';
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated')::text, true);
    EXECUTE 'SET LOCAL role = authenticated';

    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','ADMIN','c','Role switch verified','e','authenticated / v_admin','a',current_user || ' / ' || coalesce(auth.uid()::text,'NULL'),
      's',CASE WHEN current_user = 'authenticated' AND auth.uid() = v_admin THEN 'PASS' ELSE 'FAIL' END
    ));

    SELECT count(*) INTO v_cnt FROM public.partners WHERE id = v_partner;
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','ADMIN','c','partners SELECT','e','1','a',v_cnt::text,'s',CASE WHEN v_cnt = 1 THEN 'PASS' ELSE 'FAIL' END));

    UPDATE public.partners SET status = 'paused' WHERE id = v_partner;
    GET DIAGNOSTICS v_cnt = ROW_COUNT;
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','ADMIN','c','partners UPDATE status','e','1 row','a',v_cnt::text || ' rows','s',CASE WHEN v_cnt = 1 THEN 'PASS' ELSE 'FAIL' END));

    SELECT count(*) INTO v_cnt FROM public.accommodations WHERE id IN (v_pub_masked, v_pub_auth, v_draft, v_sample);
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','ADMIN','c','accommodations SELECT','e','4','a',v_cnt::text,'s',CASE WHEN v_cnt = 4 THEN 'PASS' ELSE 'FAIL' END));

    -- Super-admin governance updates & audit verification
    UPDATE public.accommodations SET is_sponsored = true, is_featured = true WHERE id = v_draft;
    GET DIAGNOSTICS v_cnt = ROW_COUNT;
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','ADMIN','c','governance UPDATE (sponsor/feature)','e','1 row','a',v_cnt::text || ' rows','s',CASE WHEN v_cnt = 1 THEN 'PASS' ELSE 'FAIL' END));

    -- Super-admin image INSERT & DELETE on a published accommodation
    INSERT INTO public.accommodation_images (accommodation_id, image_url, caption, source_name, usage_rights, display_order)
    VALUES (v_pub_masked, '/images/dest-darjeeling.jpg', 'Admin Pub Img', 'Test', 'Test', 1)
    RETURNING id INTO v_img_admin;

    DELETE FROM public.accommodation_images WHERE id = v_img_admin;
    GET DIAGNOSTICS v_cnt = ROW_COUNT;
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','ADMIN','c','image INSERT/DELETE on published','e','1 row','a',v_cnt::text || ' rows','s',CASE WHEN v_cnt = 1 THEN 'PASS' ELSE 'FAIL' END));

    -- Confirm audit rows exist for the admin image delete & governance update
    -- (is_sponsored takes IF/ELSIF precedence in log_phase_c_audit, so also assert details->is_featured = true)
    SELECT count(*) INTO v_cnt FROM public.admin_audit_logs
    WHERE admin_user_id = v_admin
      AND (
        (entity_type = 'accommodation_image' AND entity_id = v_img_admin::text AND action = 'accommodation_image.delete')
        OR (
          entity_type = 'accommodation'
          AND entity_id = v_draft::text
          AND action = 'accommodation.sponsor'
          AND details -> 'is_featured' = 'true'::jsonb
        )
      );
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','AUDIT','c','Admin governance (sponsor+featured) & img delete audited','e','2','a',v_cnt::text,'s',CASE WHEN v_cnt = 2 THEN 'PASS' ELSE 'FAIL' END));

    -- Detailed Batch 1 multi-field audit verification using native JSONB types
    SELECT count(*) INTO v_cnt FROM public.admin_audit_logs
    WHERE admin_user_id = v_admin
      AND entity_type = 'accommodation'
      AND entity_id = v_draft::text
      AND action = 'accommodation.sponsor'
      AND details -> 'is_featured' = 'true'::jsonb
      AND jsonb_typeof(details -> 'is_featured') = 'boolean'
      AND (details -> 'changed_fields') ?& ARRAY['is_sponsored', 'is_featured']
      AND details #> '{changes,is_sponsored,old}' = 'false'::jsonb
      AND jsonb_typeof(details #> '{changes,is_sponsored,old}') = 'boolean'
      AND details #> '{changes,is_sponsored,new}' = 'true'::jsonb
      AND jsonb_typeof(details #> '{changes,is_sponsored,new}') = 'boolean'
      AND details #> '{changes,is_featured,old}' = 'false'::jsonb
      AND jsonb_typeof(details #> '{changes,is_featured,old}') = 'boolean'
      AND details #> '{changes,is_featured,new}' = 'true'::jsonb
      AND jsonb_typeof(details #> '{changes,is_featured,new}') = 'boolean';
    v_res := v_res || jsonb_build_array(jsonb_build_object(
      'r','AUDIT','c','Multi-field sponsor+featured old/new JSONB verified','e','1','a',v_cnt::text,
      's',CASE WHEN v_cnt = 1 THEN 'PASS' ELSE 'FAIL' END
    ));

    -- Confirm all 5 editor-positive mutations generated audit rows under v_editor
    SELECT count(*) INTO v_cnt FROM public.admin_audit_logs
    WHERE admin_user_id = v_editor
      AND (
        (entity_type = 'accommodation' AND entity_id = coalesce(v_editor_draft::text, '__none__') AND action = 'accommodation.create')
        OR (entity_type = 'accommodation' AND entity_id = v_draft::text AND action = 'accommodation.update')
        OR (entity_type = 'accommodation_image' AND entity_id = coalesce(v_img_editor::text, '__none__') AND action IN (
          'accommodation_image.create',
          'accommodation_image.update',
          'accommodation_image.delete'
        ))
      );
    v_res := v_res || jsonb_build_array(jsonb_build_object('r','AUDIT','c','All 5 editor mutations audited (v_editor)','e','5','a',v_cnt::text,'s',CASE WHEN v_cnt = 5 THEN 'PASS' ELSE 'FAIL' END));

    -- ========================================================================
    -- Batch 1.1: URL helper, image path helper, and price CHECK assertions
    -- (all executed inside the v_admin rollback-protected subtransaction)
    -- ========================================================================

    -- 1. public.is_valid_http_url(text) — positive cases (7; must return TRUE)
    FOREACH v_case IN ARRAY ARRAY[
      'https://example.com/',
      'http://localhost:3000/test',
      'https://127.0.0.1:8080/',
      'https://example.com:1/',
      'https://example.com:80/',
      'https://example.com:443/',
      'https://example.com:65535/'
    ] LOOP
      BEGIN
        v_bool := public.is_valid_http_url(v_case);
        v_res := v_res || jsonb_build_array(jsonb_build_object(
          'r','URL','c','is_valid_http_url(+) ' || v_case,'e','true','a',coalesce(v_bool::text,'NULL'),
          's',CASE WHEN v_bool IS TRUE THEN 'PASS' ELSE 'FAIL' END
        ));
      EXCEPTION WHEN OTHERS THEN
        v_res := v_res || jsonb_build_array(jsonb_build_object(
          'r','URL','c','is_valid_http_url(+) ' || v_case,'e','true','a',SQLSTATE || ': ' || SQLERRM,'s','FAIL'
        ));
      END;
    END LOOP;

    -- 1B. public.is_valid_http_url(text) — negative cases (24; must return FALSE, no exception)
    -- Note: leading-space (' https://example.com/') and trailing-space ('https://example.com/ ')
    -- literals intentionally preserve literal ASCII spaces to test strict DB whitespace rejection.
    FOREACH v_case IN ARRAY ARRAY[
      'https://example.com:0/',
      'https://example.com:080/',
      'https://example.com:65536/',
      'https://example.com:99999/',
      'https://example.com:9999999999/',
      'https://example.com:/',
      'https://example.com:abc/',
      'https://example.com:80abc/',
      'https://example.com:80:90/',
      'https://[::1]:3000/',
      'https://[2001:db8::1]/',
      'https://999.999.999.999/',
      'https://127.0.1/',
      'https://example.com./',
      'https://-bad.com/',
      'https://bad-.com/',
      'https://example..com/',
      'https://user:pass@example.com/',
      'javascript:alert(1)',
      '//example.com/path',
      'https://example.com/has space',
      ' https://example.com/',
      'https://example.com/ ',
      E'https://example.com/back\\slash'
    ] LOOP
      BEGIN
        v_bool := public.is_valid_http_url(v_case);
        v_res := v_res || jsonb_build_array(jsonb_build_object(
          'r','URL','c','is_valid_http_url(-) ' || v_case,'e','false','a',coalesce(v_bool::text,'NULL'),
          's',CASE WHEN v_bool IS FALSE THEN 'PASS' ELSE 'FAIL' END
        ));
      EXCEPTION WHEN OTHERS THEN
        v_res := v_res || jsonb_build_array(jsonb_build_object(
          'r','URL','c','is_valid_http_url(-) ' || v_case,'e','false','a',SQLSTATE || ': ' || SQLERRM,'s','FAIL'
        ));
      END;
    END LOOP;

    -- 2. public.is_valid_image_path_or_url(text) — positive cases (must return TRUE)
    FOREACH v_case IN ARRAY ARRAY[
      '/images/photo.jpg',
      '/a',
      'https://example.com/photo.jpg'
    ] LOOP
      BEGIN
        v_bool := public.is_valid_image_path_or_url(v_case);
        v_res := v_res || jsonb_build_array(jsonb_build_object(
          'r','IMG_URL','c','is_valid_image_path_or_url(+) ' || v_case,'e','true','a',coalesce(v_bool::text,'NULL'),
          's',CASE WHEN v_bool IS TRUE THEN 'PASS' ELSE 'FAIL' END
        ));
      EXCEPTION WHEN OTHERS THEN
        v_res := v_res || jsonb_build_array(jsonb_build_object(
          'r','IMG_URL','c','is_valid_image_path_or_url(+) ' || v_case,'e','true','a',SQLSTATE || ': ' || SQLERRM,'s','FAIL'
        ));
      END;
    END LOOP;

    -- 2B. public.is_valid_image_path_or_url(text) — negative cases (must return FALSE, no exception)
    FOREACH v_case IN ARRAY ARRAY[
      '/',
      '//example.com/photo.jpg',
      '/.hidden/photo.jpg',
      '/images/has space.jpg',
      E'/images/back\\slash.jpg',
      'data:image/png;base64,AAAA',
      'javascript:alert(1)'
    ] LOOP
      BEGIN
        v_bool := public.is_valid_image_path_or_url(v_case);
        v_res := v_res || jsonb_build_array(jsonb_build_object(
          'r','IMG_URL','c','is_valid_image_path_or_url(-) ' || v_case,'e','false','a',coalesce(v_bool::text,'NULL'),
          's',CASE WHEN v_bool IS FALSE THEN 'PASS' ELSE 'FAIL' END
        ));
      EXCEPTION WHEN OTHERS THEN
        v_res := v_res || jsonb_build_array(jsonb_build_object(
          'r','IMG_URL','c','is_valid_image_path_or_url(-) ' || v_case,'e','false','a',SQLSTATE || ': ' || SQLERRM,'s','FAIL'
        ));
      END;
    END LOOP;

    -- 3. Price CHECK constraint assertions (exact constraint names from migration)
    BEGIN
      INSERT INTO public.accommodations (destination_id, name, slug, category, description, indicative_price_min, indicative_price_max)
      VALUES (v_dest, 'Neg Max Test', 'phasec-price-neg-max', 'hotel', 'test', NULL, -500);
      v_res := v_res || jsonb_build_array(jsonb_build_object(
        'r','PRICE','c','negative max with NULL min rejected','e','chk_indicative_price_max_non_negative','a','allowed','s','FAIL'
      ));
    EXCEPTION WHEN check_violation THEN
      GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
      v_res := v_res || jsonb_build_array(jsonb_build_object(
        'r','PRICE','c','negative max with NULL min rejected','e','chk_indicative_price_max_non_negative','a',coalesce(v_constraint,'unknown'),
        's',CASE WHEN v_constraint = 'chk_indicative_price_max_non_negative' THEN 'PASS' ELSE 'FAIL' END
      ));
    END;

    BEGIN
      INSERT INTO public.accommodations (destination_id, name, slug, category, description, indicative_price_min, indicative_price_max)
      VALUES (v_dest, 'Neg Min Test', 'phasec-price-neg-min', 'hotel', 'test', -100, NULL);
      v_res := v_res || jsonb_build_array(jsonb_build_object(
        'r','PRICE','c','negative min rejected','e','accommodations_indicative_price_min_check','a','allowed','s','FAIL'
      ));
    EXCEPTION WHEN check_violation THEN
      GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
      v_res := v_res || jsonb_build_array(jsonb_build_object(
        'r','PRICE','c','negative min rejected','e','accommodations_indicative_price_min_check','a',coalesce(v_constraint,'unknown'),
        's',CASE WHEN v_constraint = 'accommodations_indicative_price_min_check' THEN 'PASS' ELSE 'FAIL' END
      ));
    END;

    BEGIN
      INSERT INTO public.accommodations (destination_id, name, slug, category, description, indicative_price_min, indicative_price_max)
      VALUES (v_dest, 'Max Lt Min Test', 'phasec-price-max-lt-min', 'hotel', 'test', 5000, 3000);
      v_res := v_res || jsonb_build_array(jsonb_build_object(
        'r','PRICE','c','max < min rejected','e','chk_indicative_price_range','a','allowed','s','FAIL'
      ));
    EXCEPTION WHEN check_violation THEN
      GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
      v_res := v_res || jsonb_build_array(jsonb_build_object(
        'r','PRICE','c','max < min rejected','e','chk_indicative_price_range','a',coalesce(v_constraint,'unknown'),
        's',CASE WHEN v_constraint = 'chk_indicative_price_range' THEN 'PASS' ELSE 'FAIL' END
      ));
    END;

    BEGIN
      INSERT INTO public.accommodations (destination_id, name, slug, category, description, indicative_price_min, indicative_price_max)
      VALUES (v_dest, 'Equal Price Test', 'phasec-price-equal', 'hotel', 'test', 2500, 2500)
      RETURNING id INTO v_price_eq;
      v_res := v_res || jsonb_build_array(jsonb_build_object(
        'r','PRICE','c','equal min and max allowed','e','inserted','a',CASE WHEN v_price_eq IS NOT NULL THEN 'inserted' ELSE 'null id' END,
        's',CASE WHEN v_price_eq IS NOT NULL THEN 'PASS' ELSE 'FAIL' END
      ));
    EXCEPTION WHEN OTHERS THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object(
        'r','PRICE','c','equal min and max allowed','e','inserted','a',SQLSTATE || ': ' || SQLERRM,'s','FAIL'
      ));
    END;

    BEGIN
      INSERT INTO public.accommodations (destination_id, name, slug, category, description, indicative_price_min, indicative_price_max)
      VALUES (v_dest, 'Null Min Non-Neg Max', 'phasec-price-null-min', 'hotel', 'test', NULL, 0)
      RETURNING id INTO v_price_null_min;
      v_res := v_res || jsonb_build_array(jsonb_build_object(
        'r','PRICE','c','NULL min and non-negative max allowed','e','inserted','a',CASE WHEN v_price_null_min IS NOT NULL THEN 'inserted' ELSE 'null id' END,
        's',CASE WHEN v_price_null_min IS NOT NULL THEN 'PASS' ELSE 'FAIL' END
      ));
    EXCEPTION WHEN OTHERS THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object(
        'r','PRICE','c','NULL min and non-negative max allowed','e','inserted','a',SQLSTATE || ': ' || SQLERRM,'s','FAIL'
      ));
    END;

    BEGIN
      INSERT INTO public.accommodations (destination_id, name, slug, category, description, indicative_price_min, indicative_price_max)
      VALUES (v_dest, 'Both Prices Null', 'phasec-price-null-both', 'hotel', 'test', NULL, NULL)
      RETURNING id INTO v_price_null_both;
      v_res := v_res || jsonb_build_array(jsonb_build_object(
        'r','PRICE','c','both min and max NULL allowed','e','inserted','a',CASE WHEN v_price_null_both IS NOT NULL THEN 'inserted' ELSE 'null id' END,
        's',CASE WHEN v_price_null_both IS NOT NULL THEN 'PASS' ELSE 'FAIL' END
      ));
    EXCEPTION WHEN OTHERS THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object(
        'r','PRICE','c','both min and max NULL allowed','e','inserted','a',SQLSTATE || ': ' || SQLERRM,'s','FAIL'
      ));
    END;

    -- Roll back ALL synthetic fixtures & trigger audit rows cleanly
    RAISE EXCEPTION USING ERRCODE = 'P0099';
  EXCEPTION
    WHEN SQLSTATE 'P0099' THEN
      NULL;
    WHEN OTHERS THEN
      v_res := v_res || jsonb_build_array(jsonb_build_object(
        'r','ERROR','c','Unexpected failure (rolled back)','e','none','a',SQLSTATE || ': ' || SQLERRM,'s','FAIL'
      ));
  END;

  -- Confirm ZERO fixture/audit rows persisted after rollback
  SELECT count(*) INTO v_post_cnt FROM public.partners;
  v_res := v_res || jsonb_build_array(jsonb_build_object('r','CLEANUP','c','partners count unchanged','e',v_pre_partners::text,'a',v_post_cnt::text,'s',CASE WHEN v_post_cnt = v_pre_partners THEN 'PASS' ELSE 'FAIL' END));

  SELECT count(*) INTO v_post_cnt FROM public.accommodations;
  v_res := v_res || jsonb_build_array(jsonb_build_object('r','CLEANUP','c','accommodations count unchanged','e',v_pre_acc::text,'a',v_post_cnt::text,'s',CASE WHEN v_post_cnt = v_pre_acc THEN 'PASS' ELSE 'FAIL' END));

  SELECT count(*) INTO v_post_cnt FROM public.accommodation_images;
  v_res := v_res || jsonb_build_array(jsonb_build_object('r','CLEANUP','c','accommodation_images unchanged','e',v_pre_imgs::text,'a',v_post_cnt::text,'s',CASE WHEN v_post_cnt = v_pre_imgs THEN 'PASS' ELSE 'FAIL' END));

  SELECT count(*) INTO v_post_cnt FROM public.admin_audit_logs;
  v_res := v_res || jsonb_build_array(jsonb_build_object('r','CLEANUP','c','admin_audit_logs unchanged','e',v_pre_audit::text,'a',v_post_cnt::text,'s',CASE WHEN v_post_cnt = v_pre_audit THEN 'PASS' ELSE 'FAIL' END));

  SELECT count(*) INTO v_post_cnt FROM public.admin_audit_logs
  WHERE entity_id IN (
    v_partner::text,
    v_pub_masked::text,
    v_pub_auth::text,
    v_draft::text,
    v_sample::text,
    coalesce(v_editor_draft::text, '__none__'),
    coalesce(v_img_pub::text, '__none__'),
    coalesce(v_img_draft::text, '__none__'),
    coalesce(v_img_sample::text, '__none__'),
    coalesce(v_img_editor::text, '__none__'),
    coalesce(v_img_admin::text, '__none__'),
    coalesce(v_price_eq::text, '__none__'),
    coalesce(v_price_null_min::text, '__none__'),
    coalesce(v_price_null_both::text, '__none__')
  );
  v_res := v_res || jsonb_build_array(jsonb_build_object('r','CLEANUP','c','No fixture entity IDs in audit logs','e','0','a',v_post_cnt::text,'s',CASE WHEN v_post_cnt = 0 THEN 'PASS' ELSE 'FAIL' END));

  INSERT INTO phasec_results (role_tested, check_name, expected, actual, status)
  SELECT e->>'r', e->>'c', e->>'e', e->>'a', e->>'s'
  FROM jsonb_array_elements(v_res) AS e;
END $$;

SELECT id, role_tested, check_name, expected, actual, status
FROM phasec_results
ORDER BY id;
