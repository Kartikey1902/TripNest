-- ============================================================================
-- TripNest — Phase C Batch 2C (C3) Verification Script (Post-C3 State)
-- ============================================================================
-- NOTE: `verify_phase_c2_storage.sql` verifies the HISTORICAL pre-C3 policy
--       state (where direct authenticated Storage INSERT/DELETE existed).
--       Use THIS script to verify the post-C3 locked-down state.
--
-- IMPORTANT: Behavioral test results are accumulated in a PL/pgSQL jsonb array
-- (`v_buf`) inside the P0099 rollback subtransaction and inserted into
-- `pg_temp.phasec3_results` AFTER the sentinel rolls back fixture mutations.
-- This prevents rollback from erasing FAIL/PASS rows.
--
-- INSTRUCTIONS (Disposable STAGING Supabase SQL Editor ONLY):
--   1. Replace ONLY the 3 UUID placeholders below with 3 DISTINCT real users
--      from auth.users:
--        - v_admin  -> must have role = 'admin' in public.admin_roles
--        - v_editor -> must have role = 'editor' (and NOT 'admin') in public.admin_roles
--        - v_user   -> must have NO row in public.admin_roles
--   2. Do NOT highlight any text (click "Run", not "Run selected").
-- ============================================================================

DROP TABLE IF EXISTS pg_temp.phasec3_results;
CREATE TEMP TABLE phasec3_results (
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

  v_dest    uuid;
  v_draft   uuid := '00000000-0000-0000-0000-00000000c311';
  v_pub     uuid := '00000000-0000-0000-0000-00000000c312';
  v_sample  uuid := '00000000-0000-0000-0000-00000000c313';
  v_obj1    text := '00000000-0000-0000-0000-00000000c311/00000000-0000-0000-0000-00000000e001.jpg';
  v_obj2    text := '00000000-0000-0000-0000-00000000c311/00000000-0000-0000-0000-00000000e002.png';
  v_obj3    text := '00000000-0000-0000-0000-00000000c311/00000000-0000-0000-0000-00000000e003.webp';
  v_obj4    text := '00000000-0000-0000-0000-00000000c311/00000000-0000-0000-0000-00000000e004.avif';
  v_obj5    text := '00000000-0000-0000-0000-00000000c311/00000000-0000-0000-0000-00000000e005.jpg';
  v_orphan  text := '00000000-0000-0000-0000-00000000c399/00000000-0000-0000-0000-00000000e099.jpg';

  v_buf        jsonb := '[]'::jsonb;
  v_intent_id  uuid;
  v_img_id     uuid;
  v_url_img_id uuid;
  v_queue_id   uuid;
  v_skip_qid   uuid;
  v_fail_qid   uuid;
  v_res_json   jsonb;
  v_res_json2  jsonb;
  v_cnt        bigint;
  v_cnt2       bigint;
  v_next_at    timestamptz;
  v_err        text;
  v_fail_cnt   bigint;
  v_fn         record;
  v_temp_schema text;
  v_pol        record;
  v_exp        record;
  v_bad        text[] := '{}'::text[];
  v_claim      record;
  v_pre_acc    bigint;
  v_pre_imgs   bigint;
  v_pre_audit  bigint;
  v_pre_intent bigint;
  v_pre_queue  bigint;
  v_pii_hit    text;
  v_caught     boolean;
BEGIN
  IF v_admin = v_editor OR v_admin = v_user OR v_editor = v_user THEN
    RAISE EXCEPTION 'ABORT: v_admin, v_editor, and v_user must be 3 DISTINCT Auth users.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.admin_roles WHERE user_id = v_admin AND role = 'admin') THEN
    RAISE EXCEPTION 'ABORT: v_admin must have role = ''admin'' in public.admin_roles.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.admin_roles WHERE user_id = v_editor AND role = 'editor')
     OR EXISTS (SELECT 1 FROM public.admin_roles WHERE user_id = v_editor AND role = 'admin') THEN
    RAISE EXCEPTION 'ABORT: v_editor must have role = ''editor'' and NOT ''admin''.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.admin_roles WHERE user_id = v_user) THEN
    RAISE EXCEPTION 'ABORT: v_user must have NO row in public.admin_roles.';
  END IF;

  -- 1. Catalog: dropped direct Storage INSERT/DELETE, retained SELECT, exact allowlist
  SELECT count(*) INTO v_cnt
  FROM pg_policies
  WHERE schemaname = 'storage'
    AND tablename = 'objects'
    AND policyname IN ('storage_acc_images_insert_cms', 'storage_acc_images_delete_cms');

  INSERT INTO pg_temp.phasec3_results (role_tested, check_name, expected, actual, status)
  VALUES ('CATALOG', 'Direct Storage INSERT & DELETE policies dropped', '0', v_cnt::text,
          CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END);

  SELECT count(*) INTO v_cnt
  FROM pg_policies
  WHERE schemaname = 'storage'
    AND tablename = 'objects'
    AND policyname = 'storage_acc_images_select'
    AND cmd = 'SELECT'
    AND permissive = 'PERMISSIVE'
    AND roles = ARRAY['authenticated'::name];

  INSERT INTO pg_temp.phasec3_results (role_tested, check_name, expected, actual, status)
  VALUES ('CATALOG', 'storage_acc_images_select retained (SELECT/PERMISSIVE/authenticated)', '1', v_cnt::text,
          CASE WHEN v_cnt = 1 THEN 'PASS' ELSE 'FAIL' END);

  DROP TABLE IF EXISTS pg_temp._c3v_policy_ref;
  CREATE TEMP TABLE _c3v_policy_ref (bucket_id text, name text) ON COMMIT DROP;
  CREATE POLICY "storage_dest_images_read" ON pg_temp._c3v_policy_ref
    FOR SELECT USING (bucket_id = 'destination-images');
  CREATE POLICY "storage_dest_images_write_admin" ON pg_temp._c3v_policy_ref
    FOR ALL USING (bucket_id = 'destination-images' AND public.is_admin())
    WITH CHECK (bucket_id = 'destination-images' AND public.is_admin());
  CREATE POLICY "storage_profile_images_own" ON pg_temp._c3v_policy_ref
    FOR ALL USING (bucket_id = 'profile-images' AND auth.uid()::text = (storage.foldername(name))[1])
    WITH CHECK (bucket_id = 'profile-images' AND auth.uid()::text = (storage.foldername(name))[1]);

  SELECT nspname INTO v_temp_schema FROM pg_namespace WHERE oid = pg_my_temp_schema();
  FOR v_pol IN
    SELECT policyname, cmd, permissive, roles, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND permissive = 'PERMISSIVE' AND policyname <> 'storage_acc_images_select'
    ORDER BY policyname
  LOOP
    SELECT policyname, cmd, permissive, roles, qual, with_check
      INTO v_exp
    FROM pg_policies
    WHERE schemaname = v_temp_schema AND tablename = '_c3v_policy_ref'
      AND policyname = v_pol.policyname;
    IF NOT FOUND
       OR v_pol.cmd IS DISTINCT FROM v_exp.cmd
       OR v_pol.permissive IS DISTINCT FROM v_exp.permissive
       OR v_pol.roles IS DISTINCT FROM v_exp.roles
       OR v_pol.qual IS DISTINCT FROM v_exp.qual
       OR v_pol.with_check IS DISTINCT FROM v_exp.with_check
    THEN
      v_bad := array_append(v_bad, v_pol.policyname);
    END IF;
  END LOOP;
  DROP TABLE IF EXISTS pg_temp._c3v_policy_ref;

  INSERT INTO pg_temp.phasec3_results (role_tested, check_name, expected, actual, status)
  VALUES ('CATALOG', 'Other PERMISSIVE storage.objects policies match schema.sql allowlist',
          'none flagged', COALESCE(NULLIF(array_to_string(v_bad, ', '), ''), 'none flagged'),
          CASE WHEN cardinality(v_bad) = 0 THEN 'PASS' ELSE 'FAIL' END);

  -- 2. Private operational tables: RLS enabled, ZERO client policies
  SELECT count(*) INTO v_cnt
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname IN ('storage_upload_intents', 'storage_cleanup_queue')
    AND c.relrowsecurity = true;

  INSERT INTO pg_temp.phasec3_results (role_tested, check_name, expected, actual, status)
  VALUES ('CATALOG', 'RLS enabled on storage_upload_intents & storage_cleanup_queue', '2', v_cnt::text,
          CASE WHEN v_cnt = 2 THEN 'PASS' ELSE 'FAIL' END);

  SELECT count(*) INTO v_cnt
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename IN ('storage_upload_intents', 'storage_cleanup_queue');

  INSERT INTO pg_temp.phasec3_results (role_tested, check_name, expected, actual, status)
  VALUES ('CATALOG', 'ZERO client RLS policies on private intent/queue tables', '0', v_cnt::text,
          CASE WHEN v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END);

  -- 3. SECURITY DEFINER search_path = pg_catalog, public on all 11 C3 functions
  v_bad := '{}'::text[];
  FOR v_fn IN
    SELECT p.proname, p.prosecdef, p.proconfig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN (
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
    ORDER BY p.proname
  LOOP
    IF v_fn.prosecdef IS DISTINCT FROM true
       OR v_fn.proconfig IS NULL
       OR NOT (v_fn.proconfig @> ARRAY['search_path=pg_catalog, public'])
    THEN
      v_bad := array_append(v_bad, v_fn.proname);
    END IF;
  END LOOP;

  SELECT count(*) INTO v_cnt
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname IN (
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
    );

  INSERT INTO pg_temp.phasec3_results (role_tested, check_name, expected, actual, status)
  VALUES ('CATALOG', 'All 11 C3 functions SECURITY DEFINER with search_path=pg_catalog, public',
          'count=11, bad=none',
          format('count=%s, bad=%s', v_cnt, COALESCE(NULLIF(array_to_string(v_bad, ', '), ''), 'none')),
          CASE WHEN v_cnt = 11 AND cardinality(v_bad) = 0 THEN 'PASS' ELSE 'FAIL' END);

  -- Snapshot pre-test row counts
  SELECT count(*) INTO v_pre_acc FROM public.accommodations;
  SELECT count(*) INTO v_pre_imgs FROM public.accommodation_images;
  SELECT count(*) INTO v_pre_audit FROM public.admin_audit_logs;
  SELECT count(*) INTO v_pre_intent FROM public.storage_upload_intents;
  SELECT count(*) INTO v_pre_queue FROM public.storage_cleanup_queue;

  -- Check fixture ID collision
  IF EXISTS (SELECT 1 FROM public.accommodations WHERE id IN (v_draft, v_pub, v_sample)) THEN
    RAISE EXCEPTION 'ABORT: C3 fixture UUIDs already exist in public.accommodations.';
  END IF;

  SELECT id INTO v_dest FROM public.destinations LIMIT 1;
  IF v_dest IS NULL THEN
    RAISE EXCEPTION 'ABORT: At least one destination is required for C3 fixture tests.';
  END IF;

  -- 4. Transactional behavioral tests (rolled back via P0099; results buffered in v_buf!)
  BEGIN
    INSERT INTO public.accommodations (id, destination_id, name, slug, category, description, listing_status, is_verified, is_sample_data, last_verified_at)
    VALUES
      (v_draft, v_dest, 'C3 Draft Fixture', 'c3-draft-fixture', 'homestay', 'Disposable C3 draft', 'draft', false, false, null),
      (v_pub,   v_dest, 'C3 Pub Fixture',   'c3-pub-fixture',   'hotel',    'Disposable C3 pub',   'published', true, false, current_date),
      (v_sample,v_dest, 'C3 Sample Fixture','c3-sample-fixture','hotel',    'Disposable C3 sample','draft', false, true, null);

    -- 4A. storage_cleanup_queue bucket CHECK rejects other buckets
    v_caught := false;
    BEGIN
      INSERT INTO public.storage_cleanup_queue (bucket_id, storage_path, reason)
      VALUES ('destination-images', v_orphan, 'manual_orphan_cleanup');
    EXCEPTION WHEN check_violation THEN
      v_caught := true;
    END;
    v_buf := v_buf || jsonb_build_array(jsonb_build_object(
      'role_tested', 'CHECK', 'check_name', 'storage_cleanup_queue rejects non-accommodation-images bucket',
      'expected', 'check_violation', 'actual', CASE WHEN v_caught THEN 'check_violation' ELSE 'ALLOWED' END,
      'status', CASE WHEN v_caught THEN 'PASS' ELSE 'FAIL' END));

    -- 4B. Direct editor INSERT with storage_path and NO intent MUST fail
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_editor::text, 'role', 'authenticated')::text, true);
    EXECUTE 'SET LOCAL ROLE authenticated';
    v_caught := false;
    BEGIN
      INSERT INTO public.accommodation_images (accommodation_id, storage_path, mime_type, file_size_bytes, source_name, usage_rights, display_order)
      VALUES (v_draft, v_obj1, 'image/jpeg', 1234, 'Owner', 'Authorized', 0);
    EXCEPTION WHEN insufficient_privilege THEN
      v_caught := true;
    END;
    RESET ROLE;
    v_buf := v_buf || jsonb_build_array(jsonb_build_object(
      'role_tested', 'EDITOR', 'check_name', 'Direct storage_path INSERT without intent rejected',
      'expected', '42501', 'actual', CASE WHEN v_caught THEN '42501' ELSE 'ALLOWED' END,
      'status', CASE WHEN v_caught THEN 'PASS' ELSE 'FAIL' END));

    -- 4C. External URL INSERT still works for editor on draft stay
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_editor::text, 'role', 'authenticated')::text, true);
    EXECUTE 'SET LOCAL ROLE authenticated';
    INSERT INTO public.accommodation_images (accommodation_id, image_url, source_name, usage_rights, display_order)
    VALUES (v_draft, '/images/c3-url-test.jpg', 'Owner', 'Authorized', 0)
    RETURNING id INTO v_url_img_id;
    RESET ROLE;
    v_buf := v_buf || jsonb_build_array(jsonb_build_object(
      'role_tested', 'EDITOR', 'check_name', 'External URL INSERT remains allowed on draft stay',
      'expected', 'inserted', 'actual', CASE WHEN v_url_img_id IS NOT NULL THEN 'inserted' ELSE 'missing' END,
      'status', CASE WHEN v_url_img_id IS NOT NULL THEN 'PASS' ELSE 'FAIL' END));

    -- 4D. Expired intent rejected; matching unexpired caller-owned intent succeeds & consumed
    INSERT INTO public.storage_upload_intents (accommodation_id, storage_path, mime_type, file_size_bytes, created_by, status, expires_at)
    VALUES (v_draft, v_obj2, 'image/png', 2048, v_editor, 'uploading', now() - interval '1 minute');

    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_editor::text, 'role', 'authenticated')::text, true);
    EXECUTE 'SET LOCAL ROLE authenticated';
    v_caught := false;
    BEGIN
      INSERT INTO public.accommodation_images (accommodation_id, storage_path, mime_type, file_size_bytes, source_name, usage_rights, display_order)
      VALUES (v_draft, v_obj2, 'image/png', 2048, 'Owner', 'Authorized', 1);
    EXCEPTION WHEN insufficient_privilege THEN
      v_caught := true;
    END;
    RESET ROLE;
    v_buf := v_buf || jsonb_build_array(jsonb_build_object(
      'role_tested', 'EDITOR', 'check_name', 'Expired upload intent rejected on INSERT',
      'expected', '42501', 'actual', CASE WHEN v_caught THEN '42501' ELSE 'ALLOWED' END,
      'status', CASE WHEN v_caught THEN 'PASS' ELSE 'FAIL' END));

    INSERT INTO public.storage_upload_intents (accommodation_id, storage_path, mime_type, file_size_bytes, created_by, status, expires_at)
    VALUES (v_draft, v_obj1, 'image/jpeg', 1234, v_editor, 'uploading', now() + interval '15 minutes')
    RETURNING id INTO v_intent_id;

    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_editor::text, 'role', 'authenticated')::text, true);
    EXECUTE 'SET LOCAL ROLE authenticated';
    INSERT INTO public.accommodation_images (accommodation_id, storage_path, mime_type, file_size_bytes, source_name, usage_rights, display_order)
    VALUES (v_draft, v_obj1, 'image/jpeg', 1234, 'Owner', 'Authorized', 1)
    RETURNING id INTO v_img_id;
    RESET ROLE;

    SELECT count(*) INTO v_cnt FROM public.storage_upload_intents WHERE id = v_intent_id;
    v_buf := v_buf || jsonb_build_array(jsonb_build_object(
      'role_tested', 'EDITOR', 'check_name', 'Matching caller-owned intent permits INSERT & is consumed',
      'expected', 'img=set, intent_left=0',
      'actual', format('img=%s, intent_left=%s', CASE WHEN v_img_id IS NOT NULL THEN 'set' ELSE 'null' END, v_cnt),
      'status', CASE WHEN v_img_id IS NOT NULL AND v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END));

    -- 4E. Source identity immutability enforced on UPDATE (even for super-admin)
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated')::text, true);
    EXECUTE 'SET LOCAL ROLE authenticated';
    v_caught := false;
    BEGIN
      UPDATE public.accommodation_images SET storage_path = v_obj3 WHERE id = v_img_id;
    EXCEPTION WHEN insufficient_privilege THEN
      v_caught := true;
    END;
    UPDATE public.accommodation_images SET caption = 'Updated caption', display_order = 2 WHERE id = v_img_id;
    RESET ROLE;
    v_buf := v_buf || jsonb_build_array(jsonb_build_object(
      'role_tested', 'ADMIN', 'check_name', 'Source-identity UPDATE blocked even for super-admin; caption/order allowed',
      'expected', '42501', 'actual', CASE WHEN v_caught THEN '42501' ELSE 'ALLOWED' END,
      'status', CASE WHEN v_caught THEN 'PASS' ELSE 'FAIL' END));

    -- 4F. Expired-intent reconciliation when live image row exists:
    --     MUST delete stale intent without enqueueing deletion, and second reconcile must see processed=0!
    INSERT INTO public.storage_upload_intents (accommodation_id, storage_path, mime_type, file_size_bytes, created_by, status, expires_at)
    VALUES (v_draft, v_obj1, 'image/jpeg', 1234, v_editor, 'uploading', now() - interval '1 minute')
    RETURNING id INTO v_intent_id;

    v_res_json := public.reconcile_expired_storage_upload_intents(25);
    SELECT count(*) INTO v_cnt FROM public.storage_upload_intents WHERE id = v_intent_id;
    SELECT count(*) INTO v_cnt2 FROM public.storage_cleanup_queue WHERE storage_path = v_obj1;
    v_res_json2 := public.reconcile_expired_storage_upload_intents(25);

    v_buf := v_buf || jsonb_build_array(jsonb_build_object(
      'role_tested', 'RPC',
      'check_name', 'Expired intent with live row is removed without enqueueing & not revisited',
      'expected', 'resolved=1, intent_left=0, queued=0, second_processed=0',
      'actual', format('resolved=%s, intent_left=%s, queued=%s, second_processed=%s',
                       COALESCE(v_res_json ->> 'resolved_live_row', 'null'), v_cnt, v_cnt2,
                       COALESCE(v_res_json2 ->> 'processed', 'null')),
      'status', CASE WHEN (v_res_json ->> 'resolved_live_row') = '1'
                      AND v_cnt = 0 AND v_cnt2 = 0
                      AND (v_res_json2 ->> 'processed') = '0'
                     THEN 'PASS' ELSE 'FAIL' END));

    -- 4G. Abandoning unlinked expired intent enqueues + sets cleanup_enqueued_at atomically
    INSERT INTO public.storage_upload_intents (accommodation_id, storage_path, mime_type, file_size_bytes, created_by, status, expires_at)
    VALUES (v_draft, v_obj3, 'image/webp', 3000, v_editor, 'uploading', now() - interval '1 minute')
    RETURNING id INTO v_intent_id;

    v_res_json := public.abandon_storage_upload_intent_and_enqueue(v_intent_id, 'definite reject');
    v_buf := v_buf || jsonb_build_array(jsonb_build_object(
      'role_tested', 'RPC', 'check_name', 'abandon_storage_upload_intent_and_enqueue enqueues unlinked path',
      'expected', 'enqueued', 'actual', COALESCE(v_res_json ->> 'outcome', 'null'),
      'status', CASE WHEN v_res_json ->> 'outcome' = 'enqueued' THEN 'PASS' ELSE 'FAIL' END));

    -- 4H. Lease claim, stale-lease rejection, expired-lease reclaim, skipped_in_use audit, and backoff/prune
    SELECT * INTO v_claim FROM public.claim_storage_cleanup_batch('worker-a', 1, 120);
    v_res_json := public.complete_storage_cleanup_item(v_claim.id, 'wrong-worker', 'succeeded', null);
    v_buf := v_buf || jsonb_build_array(jsonb_build_object(
      'role_tested', 'RPC', 'check_name', 'complete_storage_cleanup_item rejects wrong lease_owner',
      'expected', 'lease_mismatch', 'actual', COALESCE(v_res_json ->> 'reason', 'null'),
      'status', CASE WHEN v_res_json ->> 'reason' = 'lease_mismatch' THEN 'PASS' ELSE 'FAIL' END));

    -- Simulate crashed worker lease expiry and verify reclaim increments attempts
    UPDATE public.storage_cleanup_queue SET lease_expires_at = now() - interval '5 seconds' WHERE id = v_claim.id;
    SELECT * INTO v_claim FROM public.claim_storage_cleanup_batch('worker-b', 1, 120);
    v_buf := v_buf || jsonb_build_array(jsonb_build_object(
      'role_tested', 'RPC', 'check_name', 'Expired lease is reclaimed by another worker with attempts=2',
      'expected', 'attempts=2', 'actual', format('attempts=%s', COALESCE(v_claim.attempts::text, 'null')),
      'status', CASE WHEN v_claim.attempts = 2 THEN 'PASS' ELSE 'FAIL' END));

    v_res_json := public.complete_storage_cleanup_item(v_claim.id, 'worker-b', 'succeeded', null);
    v_buf := v_buf || jsonb_build_array(jsonb_build_object(
      'role_tested', 'RPC', 'check_name', 'complete_storage_cleanup_item succeeds for matching lease_owner',
      'expected', 'succeeded', 'actual', COALESCE(v_res_json ->> 'status', 'null'),
      'status', CASE WHEN v_res_json ->> 'status' = 'succeeded' THEN 'PASS' ELSE 'FAIL' END));

    -- Test skipped_in_use status + audit row creation
    INSERT INTO public.storage_cleanup_queue (bucket_id, storage_path, reason, requested_by, next_attempt_at)
    VALUES ('accommodation-images', v_obj1, 'upload_intent_abandoned', v_admin, now() - interval '1 second')
    RETURNING id INTO v_skip_qid;
    SELECT * INTO v_claim FROM public.claim_storage_cleanup_batch('worker-skip', 1, 120);
    v_res_json := public.complete_storage_cleanup_item(v_claim.id, 'worker-skip', 'skipped_in_use', 'live ref test');
    SELECT count(*) INTO v_cnt FROM public.admin_audit_logs
    WHERE action = 'storage_cleanup.skipped_in_use' AND entity_id = v_obj1;
    v_buf := v_buf || jsonb_build_array(jsonb_build_object(
      'role_tested', 'RPC', 'check_name', 'skipped_in_use updates queue and writes audit log',
      'expected', 'status=skipped_in_use, audit=1',
      'actual', format('status=%s, audit=%s', COALESCE(v_res_json ->> 'status', 'null'), v_cnt),
      'status', CASE WHEN v_res_json ->> 'status' = 'skipped_in_use' AND v_cnt = 1 THEN 'PASS' ELSE 'FAIL' END));

    -- Test max_attempts failure transition + prune preserves 'failed' rows
    INSERT INTO public.storage_cleanup_queue (bucket_id, storage_path, reason, max_attempts, next_attempt_at)
    VALUES ('accommodation-images', v_obj5, 'upload_intent_abandoned', 1, now() - interval '1 second')
    RETURNING id INTO v_fail_qid;
    SELECT * INTO v_claim FROM public.claim_storage_cleanup_batch('worker-fail', 1, 120);
    v_res_json := public.complete_storage_cleanup_item(v_claim.id, 'worker-fail', 'retry_or_fail', 'permanent test err');
    UPDATE public.storage_cleanup_queue SET completed_at = now() - interval '60 days' WHERE id = v_fail_qid;
    PERFORM public.prune_storage_cleanup_records();
    SELECT count(*) INTO v_cnt FROM public.storage_cleanup_queue WHERE id = v_fail_qid AND status = 'failed';
    v_buf := v_buf || jsonb_build_array(jsonb_build_object(
      'role_tested', 'RPC', 'check_name', 'Exhausted item becomes failed and prune never deletes failed rows',
      'expected', 'status=failed, kept=1',
      'actual', format('status=%s, kept=%s', COALESCE(v_res_json ->> 'status', 'null'), v_cnt),
      'status', CASE WHEN v_res_json ->> 'status' = 'failed' AND v_cnt = 1 THEN 'PASS' ELSE 'FAIL' END));

    -- 4I. Row delete triggers generic 'image_row_deleted' cleanup queue entry
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_editor::text, 'role', 'authenticated')::text, true);
    EXECUTE 'SET LOCAL ROLE authenticated';
    DELETE FROM public.accommodation_images WHERE id = v_img_id;
    RESET ROLE;
    SELECT count(*) INTO v_cnt
    FROM public.storage_cleanup_queue
    WHERE bucket_id = 'accommodation-images' AND storage_path = v_obj1 AND reason = 'image_row_deleted';
    v_buf := v_buf || jsonb_build_array(jsonb_build_object(
      'role_tested', 'TRIGGER', 'check_name', 'AFTER DELETE enqueues generic image_row_deleted job',
      'expected', '1', 'actual', v_cnt::text,
      'status', CASE WHEN v_cnt = 1 THEN 'PASS' ELSE 'FAIL' END));

    -- 4J. Super-admin manual orphan enqueue; editor denied
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_editor::text, 'role', 'authenticated')::text, true);
    EXECUTE 'SET LOCAL ROLE authenticated';
    v_caught := false;
    BEGIN
      PERFORM public.queue_manual_orphan_storage_cleanup(v_orphan);
    EXCEPTION WHEN insufficient_privilege THEN
      v_caught := true;
    END;
    RESET ROLE;
    v_buf := v_buf || jsonb_build_array(jsonb_build_object(
      'role_tested', 'EDITOR', 'check_name', 'queue_manual_orphan_storage_cleanup denied for editor',
      'expected', '42501', 'actual', CASE WHEN v_caught THEN '42501' ELSE 'ALLOWED' END,
      'status', CASE WHEN v_caught THEN 'PASS' ELSE 'FAIL' END));

    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated')::text, true);
    EXECUTE 'SET LOCAL ROLE authenticated';
    v_res_json := public.queue_manual_orphan_storage_cleanup(v_orphan);
    v_queue_id := (v_res_json ->> 'queue_id')::uuid;
    RESET ROLE;
    v_buf := v_buf || jsonb_build_array(jsonb_build_object(
      'role_tested', 'ADMIN', 'check_name', 'queue_manual_orphan_storage_cleanup allowed for unlinked orphan',
      'expected', 'enqueued', 'actual', CASE WHEN v_queue_id IS NOT NULL THEN 'enqueued' ELSE 'failed' END,
      'status', CASE WHEN v_queue_id IS NOT NULL THEN 'PASS' ELSE 'FAIL' END));

    -- 4K. Accommodation delete enqueues in-flight uploading intent with DEFERRED next_attempt_at
    --     (must NOT be immediately claimable before the Edge Function grace window expires!)
    INSERT INTO public.storage_upload_intents (accommodation_id, storage_path, mime_type, file_size_bytes, created_by, status, expires_at)
    VALUES (v_draft, v_obj4, 'image/avif', 4096, v_editor, 'uploading', now() + interval '15 minutes');
    DELETE FROM public.accommodations WHERE id = v_draft;

    SELECT count(*), max(next_attempt_at) INTO v_cnt, v_next_at
    FROM public.storage_cleanup_queue
    WHERE bucket_id = 'accommodation-images' AND storage_path = v_obj4 AND reason = 'accommodation_deleted_intent';

    SELECT count(*) INTO v_cnt2
    FROM public.claim_storage_cleanup_batch('worker-race-check', 50, 120)
    WHERE storage_path = v_obj4;

    v_buf := v_buf || jsonb_build_array(jsonb_build_object(
      'role_tested', 'TRIGGER',
      'check_name', 'Accommodation DELETE defers in-flight intent cleanup beyond grace window',
      'expected', 'queued=1, deferred=true, claimed_now=0',
      'actual', format('queued=%s, deferred=%s, claimed_now=%s',
                       v_cnt, (v_next_at > now() + interval '14 minutes')::text, v_cnt2),
      'status', CASE WHEN v_cnt = 1 AND v_next_at > now() + interval '14 minutes' AND v_cnt2 = 0
                     THEN 'PASS' ELSE 'FAIL' END));

    -- 4L. Recursive PII key check across new audit entries
    WITH RECURSIVE walk(k, v) AS (
      SELECT NULL::text, a.details
      FROM public.admin_audit_logs a
      WHERE a.entity_id IN (v_img_id::text, v_url_img_id::text, v_orphan, v_obj1)
      UNION ALL
      SELECT keys.key, jsonb_extract_path(w.v, keys.key)
      FROM walk w
      CROSS JOIN LATERAL jsonb_object_keys(
        CASE WHEN jsonb_typeof(w.v) = 'object' THEN w.v ELSE '{}'::jsonb END
      ) AS keys(key)
    )
    SELECT string_agg(DISTINCT lower(k), ', ') INTO v_pii_hit
    FROM walk
    WHERE lower(k) IN ('contact_email', 'contact_phone', 'password', 'jwt', 'access_token', 'refresh_token', 'api_key', 'service_role_key');

    v_buf := v_buf || jsonb_build_array(jsonb_build_object(
      'role_tested', 'AUDIT', 'check_name', 'Recursive PII/secret key check on C3 audit logs',
      'expected', 'none', 'actual', COALESCE(v_pii_hit, 'none'),
      'status', CASE WHEN v_pii_hit IS NULL THEN 'PASS' ELSE 'FAIL' END));

    -- Mandatory rollback of ALL fixture mutations
    RAISE EXCEPTION 'C3 rollback sentinel' USING ERRCODE = 'P0099';
  EXCEPTION
    WHEN SQLSTATE 'P0099' THEN
      NULL;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_err = MESSAGE_TEXT;
      v_buf := v_buf || jsonb_build_array(jsonb_build_object(
        'role_tested', 'ERROR', 'check_name', 'Unexpected failure (rolled back)',
        'expected', 'none', 'actual', v_err, 'status', 'FAIL'));
  END;

  -- Flush ALL buffered behavioral results AFTER rollback so nothing is lost!
  INSERT INTO pg_temp.phasec3_results (role_tested, check_name, expected, actual, status)
  SELECT r.role_tested, r.check_name, r.expected, r.actual, r.status
  FROM jsonb_to_recordset(v_buf) AS r(
    role_tested text,
    check_name text,
    expected text,
    actual text,
    status text
  );

  -- 5. Verify zero leftover fixture rows after rollback
  SELECT count(*) INTO v_cnt FROM public.accommodations;
  INSERT INTO pg_temp.phasec3_results (role_tested, check_name, expected, actual, status)
  VALUES ('CLEANUP', 'accommodations count unchanged', v_pre_acc::text, v_cnt::text,
          CASE WHEN v_cnt = v_pre_acc THEN 'PASS' ELSE 'FAIL' END);

  SELECT count(*) INTO v_cnt FROM public.accommodation_images;
  INSERT INTO pg_temp.phasec3_results (role_tested, check_name, expected, actual, status)
  VALUES ('CLEANUP', 'accommodation_images count unchanged', v_pre_imgs::text, v_cnt::text,
          CASE WHEN v_cnt = v_pre_imgs THEN 'PASS' ELSE 'FAIL' END);

  SELECT count(*) INTO v_cnt FROM public.admin_audit_logs;
  INSERT INTO pg_temp.phasec3_results (role_tested, check_name, expected, actual, status)
  VALUES ('CLEANUP', 'admin_audit_logs count unchanged', v_pre_audit::text, v_cnt::text,
          CASE WHEN v_cnt = v_pre_audit THEN 'PASS' ELSE 'FAIL' END);

  SELECT count(*) INTO v_cnt FROM public.storage_upload_intents;
  INSERT INTO pg_temp.phasec3_results (role_tested, check_name, expected, actual, status)
  VALUES ('CLEANUP', 'storage_upload_intents count unchanged', v_pre_intent::text, v_cnt::text,
          CASE WHEN v_cnt = v_pre_intent THEN 'PASS' ELSE 'FAIL' END);

  SELECT count(*) INTO v_cnt FROM public.storage_cleanup_queue;
  INSERT INTO pg_temp.phasec3_results (role_tested, check_name, expected, actual, status)
  VALUES ('CLEANUP', 'storage_cleanup_queue count unchanged', v_pre_queue::text, v_cnt::text,
          CASE WHEN v_cnt = v_pre_queue THEN 'PASS' ELSE 'FAIL' END);

  SELECT count(*) INTO v_fail_cnt FROM pg_temp.phasec3_results WHERE status = 'FAIL';
  INSERT INTO pg_temp.phasec3_results (role_tested, check_name, expected, actual, status)
  VALUES ('OVERALL', 'Phase C3 verification summary', '0 FAIL', format('%s FAIL', v_fail_cnt),
          CASE WHEN v_fail_cnt = 0 THEN 'PASS' ELSE 'FAIL' END);

  IF v_fail_cnt > 0 THEN
    SELECT string_agg(format('[%s] %s => %s', role_tested, check_name, actual), '; ')
      INTO v_err
    FROM pg_temp.phasec3_results
    WHERE status = 'FAIL' AND role_tested <> 'OVERALL';
    RAISE EXCEPTION 'C3 VERIFICATION FAILED (% check(s)): %', v_fail_cnt, v_err;
  END IF;
END $$;

SELECT id, role_tested, check_name, expected, actual, status
FROM pg_temp.phasec3_results
ORDER BY id;
