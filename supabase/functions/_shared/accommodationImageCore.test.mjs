import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACCOMMODATION_IMAGES_BUCKET,
  DEFAULT_SIGNED_URL_TTL_SECONDS,
  MAX_ACCOMMODATION_IMAGE_BYTES,
  PayloadTooLargeError,
  handleProcessStorageCleanup,
  handleUploadAccommodationImage,
  parseClaimedCleanupBatch,
  parseCompleteCleanupItemResult,
  parseLiveImageRowCheck,
  parsePruneCleanupRecordsResult,
  parseReconcileExpiredIntentsResult,
  readStreamBounded,
  validateAccommodationImageBytes,
} from './accommodationImageCore.ts';
import { validateAccommodationImageFile } from '../../../packages/shared/src/accommodations.ts';

const ACC_ID = '11111111-2222-4aaa-8bbb-555555555555';
const OBJ_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const VALID_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const VALID_JPEG = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);
const SVG_BYTES = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');

function makeFtypBox(majorBrand, compatBrands, overrideBoxSize) {
  const declaredSize = overrideBoxSize ?? 16 + compatBrands.length * 4;
  const buf = new Uint8Array(16 + compatBrands.length * 4);
  buf[0] = (declaredSize >>> 24) & 0xff;
  buf[1] = (declaredSize >>> 16) & 0xff;
  buf[2] = (declaredSize >>> 8) & 0xff;
  buf[3] = declaredSize & 0xff;
  const enc = new TextEncoder();
  buf.set(enc.encode('ftyp'), 4);
  buf.set(enc.encode(majorBrand), 8);
  compatBrands.forEach((brand, idx) => buf.set(enc.encode(brand), 16 + idx * 4));
  return buf;
}

function makeUploadRequest({
  token = 'jwt-editor',
  accommodationId = ACC_ID,
  bytes = VALID_PNG,
  fileName = 'stay.png',
  mimeType = '',
  sourceName = 'Owner',
  usageRights = 'Authorized',
  displayOrder = '0',
  caption = 'Front',
} = {}) {
  const form = new FormData();
  form.set('accommodationId', accommodationId);
  form.set('file', new File([bytes], fileName, { type: mimeType }));
  form.set('sourceName', sourceName);
  form.set('usageRights', usageRights);
  form.set('displayOrder', displayOrder);
  form.set('caption', caption);
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  return new Request('https://example.supabase.co/functions/v1/upload-accommodation-image', {
    method: 'POST',
    headers,
    body: form,
  });
}

function makeUploadDeps(overrides = {}) {
  const calls = {
    markedFailedDefinite: [],
    abandonedAndEnqueued: [],
    uploaded: [],
    insertedAsCaller: [],
    signed: [],
  };
  const deps = {
    authenticateCaller: async (tok) => (tok ? { userId: 'user-ed-1', accessToken: tok } : null),
    checkAccommodationEligibility: async () => ({ allowed: true, isSuperAdmin: false }),
    createUploadIntent: async () => ({ ok: true, intentId: 'intent-1' }),
    markIntentFailedDefinite: async (id, err) => {
      calls.markedFailedDefinite.push({ id, err });
    },
    abandonIntentAndEnqueue: async (id, err) => {
      calls.abandonedAndEnqueued.push({ id, err });
      return { ok: true };
    },
    uploadToStorage: async (input) => {
      calls.uploaded.push(input);
      return { ok: true };
    },
    insertImageRowAsCaller: async (caller, row) => {
      calls.insertedAsCaller.push({ caller, row });
      return { ok: true, row: { id: 'img-1', ...row } };
    },
    createSignedPreviewUrl: async (bucket, path, ttl) => {
      calls.signed.push({ bucket, path, ttl });
      return `https://signed.example/${path}?ttl=${ttl}`;
    },
    generateUuid: () => OBJ_ID,
    ...overrides,
  };
  return { deps, calls };
}

test('Edge validator matches shared validator across key positive/negative cases', () => {
  const cases = [
    { bytes: VALID_PNG, fileName: 'a.png', declaredMimeType: '' },
    { bytes: VALID_JPEG, fileName: 'a.jpg', declaredMimeType: 'image/jpeg' },
    { bytes: SVG_BYTES, fileName: 'a.png', declaredMimeType: 'image/png' },
    { bytes: new Uint8Array(0), fileName: 'empty.jpg', declaredMimeType: 'image/jpeg' },
    { bytes: makeFtypBox('avif', ['mif1'], 64), fileName: 'trunc.avif', declaredMimeType: 'image/avif' },
    { bytes: makeFtypBox('mif1', ['avif'], 64), fileName: 'trunc2.avif', declaredMimeType: 'image/avif' },
    {
      bytes: makeFtypBox('mif1', [...Array.from({ length: 140 }, () => 'mp41'), 'avif']),
      fileName: 'late.avif',
      declaredMimeType: 'image/avif',
    },
  ];
  for (const c of cases) {
    assert.deepEqual(validateAccommodationImageBytes(c), validateAccommodationImageFile(c));
  }
});

test('readStreamBounded aborts immediately when stream exceeds byte limit', async () => {
  let canceled = false;
  let emitted = 0;
  const stream = new ReadableStream({
    pull(controller) {
      emitted += 1;
      controller.enqueue(new Uint8Array(10));
    },
    cancel() {
      canceled = true;
    },
  });
  await assert.rejects(() => readStreamBounded(stream, 15), PayloadTooLargeError);
  assert.equal(canceled, true);
  assert.equal(emitted, 2);
});

test('handleUploadAccommodationImage succeeds with empty File.type, caller-JWT insert, and 300s signed URL', async () => {
  const { deps, calls } = makeUploadDeps();
  const resp = await handleUploadAccommodationImage(makeUploadRequest({ token: 'caller-jwt-123' }), deps);
  assert.equal(resp.status, 201);
  const body = await resp.json();
  assert.equal(body.image.storage_path, `${ACC_ID}/${OBJ_ID}.png`);
  assert.equal(body.image.image_url, null);
  assert.equal(body.signedUrlExpiresInSeconds, DEFAULT_SIGNED_URL_TTL_SECONDS);
  assert.equal(calls.uploaded.length, 1);
  assert.equal(calls.uploaded[0].bucketId, ACCOMMODATION_IMAGES_BUCKET);
  assert.equal(calls.uploaded[0].upsert, false);
  assert.equal(calls.insertedAsCaller[0].caller.accessToken, 'caller-jwt-123');
  assert.equal(calls.signed[0].ttl, 300);
});

test('handleUploadAccommodationImage denies unauthenticated, ineligible, and renamed SVG uploads', async () => {
  const { deps: d1 } = makeUploadDeps();
  const noAuth = await handleUploadAccommodationImage(makeUploadRequest({ token: '' }), d1);
  assert.equal(noAuth.status, 401);

  const { deps: d2, calls: c2 } = makeUploadDeps({
    checkAccommodationEligibility: async () => ({
      allowed: false,
      status: 403,
      error: 'Editors may only upload to draft stays.',
    }),
  });
  const denied = await handleUploadAccommodationImage(makeUploadRequest(), d2);
  assert.equal(denied.status, 403);
  assert.equal(c2.uploaded.length, 0);

  const { deps: d3, calls: c3 } = makeUploadDeps();
  const svgResp = await handleUploadAccommodationImage(
    makeUploadRequest({ bytes: SVG_BYTES, fileName: 'fake.png', mimeType: 'image/png' }),
    d3
  );
  assert.equal(svgResp.status, 400);
  assert.equal(c3.uploaded.length, 0);

  // Generic octet-stream with SVG or garbage bytes must still be rejected
  const octetSvg = await handleUploadAccommodationImage(
    makeUploadRequest({ bytes: SVG_BYTES, fileName: 'fake.jpg', mimeType: 'application/octet-stream' }),
    d3
  );
  assert.equal(octetSvg.status, 400);
  const octetGarbage = await handleUploadAccommodationImage(
    makeUploadRequest({ bytes: new Uint8Array([1, 2, 3, 4]), fileName: 'fake.jpg', mimeType: '' }),
    d3
  );
  assert.equal(octetGarbage.status, 400);
  assert.equal(c3.uploaded.length, 0);

  // Explicit unsupported MIME (e.g. image/gif) must still be rejected even with PNG bytes
  const gifResp = await handleUploadAccommodationImage(
    makeUploadRequest({ bytes: VALID_PNG, fileName: 'stay.gif', mimeType: 'image/gif' }),
    d3
  );
  assert.equal(gifResp.status, 400);
  assert.equal(c3.uploaded.length, 0);
});

test('handleUploadAccommodationImage handles definite vs ambiguous Storage failures', async () => {
  const { deps: dDef, calls: cDef } = makeUploadDeps({
    uploadToStorage: async () => ({ ok: false, kind: 'definite_reject', error: 'Bucket rejected MIME' }),
  });
  const rDef = await handleUploadAccommodationImage(makeUploadRequest(), dDef);
  assert.equal(rDef.status, 400);
  assert.equal(cDef.markedFailedDefinite.length, 1);
  assert.equal(cDef.abandonedAndEnqueued.length, 0);

  const { deps: dAmb, calls: cAmb } = makeUploadDeps({
    uploadToStorage: async () => ({ ok: false, kind: 'ambiguous', error: 'Network reset' }),
  });
  const rAmb = await handleUploadAccommodationImage(makeUploadRequest(), dAmb);
  assert.equal(rAmb.status, 502);
  assert.equal(cAmb.markedFailedDefinite.length, 0);
  assert.equal(cAmb.abandonedAndEnqueued.length, 0);
});

test('handleUploadAccommodationImage handles definite vs ambiguous DB insert failures safely', async () => {
  // Definite DB rejection -> atomic abandon + enqueue
  const { deps: dDef, calls: cDef } = makeUploadDeps({
    insertImageRowAsCaller: async () => ({ ok: false, kind: 'definite_reject', error: 'RLS denied' }),
  });
  const rDef = await handleUploadAccommodationImage(makeUploadRequest(), dDef);
  assert.equal(rDef.status, 403);
  const bDef = await rDef.json();
  assert.equal(bDef.cleanupQueued, true);
  assert.equal(cDef.abandonedAndEnqueued.length, 1);

  // Ambiguous DB timeout -> DO NOT enqueue immediate deletion!
  const { deps: dAmb, calls: cAmb } = makeUploadDeps({
    insertImageRowAsCaller: async () => ({ ok: false, kind: 'ambiguous', error: 'Gateway timeout' }),
  });
  const rAmb = await handleUploadAccommodationImage(makeUploadRequest(), dAmb);
  assert.equal(rAmb.status, 504);
  const bAmb = await rAmb.json();
  assert.equal(bAmb.cleanupQueued, false);
  assert.equal(bAmb.reconciliationPending, true);
  assert.equal(cAmb.abandonedAndEnqueued.length, 0);
});

test('handleUploadAccommodationImage rejects > 5 MiB file', async () => {
  const overMax = new Uint8Array(MAX_ACCOMMODATION_IMAGE_BYTES + 1);
  overMax.set(VALID_PNG, 0);
  const { deps, calls } = makeUploadDeps();
  const resp = await handleUploadAccommodationImage(
    makeUploadRequest({ bytes: overMax, fileName: 'huge.png', mimeType: 'image/png' }),
    deps
  );
  assert.equal(resp.status, 413);
  assert.equal(calls.uploaded.length, 0);
});

test('handleProcessStorageCleanup enforces secret auth, live-row guard, bucket scope, and lease propagation', async () => {
  const completed = [];
  const deleted = [];
  const deps = {
    workerSecret: 'top-secret-test-value',
    generateWorkerId: () => 'w1',
    reconcileExpiredIntents: async () => ({ processed: 1, enqueued: 1, resolved_live_row: 0 }),
    claimBatch: async () => [
      { id: 'q1', bucket_id: 'accommodation-images', storage_path: `${ACC_ID}/${OBJ_ID}.jpg`, reason: 'image_row_deleted', attempts: 1, max_attempts: 5, requested_by: 'u1' },
      { id: 'q2', bucket_id: 'accommodation-images', storage_path: `${ACC_ID}/live.png`, reason: 'upload_intent_abandoned', attempts: 1, max_attempts: 5, requested_by: 'u1' },
      { id: 'q3', bucket_id: 'destination-images', storage_path: 'other/pic.jpg', reason: 'manual_orphan_cleanup', attempts: 1, max_attempts: 5, requested_by: 'u1' },
      { id: 'q4', bucket_id: 'accommodation-images', storage_path: `${ACC_ID}/err.webp`, reason: 'image_row_deleted', attempts: 5, max_attempts: 5, requested_by: 'u1' },
    ],
    hasLiveImageRow: async (p) => p.endsWith('live.png'),
    deleteStorageObject: async (bucket, p) => {
      deleted.push({ bucket, p });
      if (p.endsWith('err.webp')) return { ok: false, error: '503 Storage unavailable' };
      return { ok: true };
    },
    completeItem: async (item) => {
      completed.push(item);
      if (item.id === 'q4') return { updated: true, status: 'failed' };
      if (item.outcome === 'retry_or_fail') return { updated: true, status: 'pending' };
      return { updated: true, status: item.outcome };
    },
    pruneOldRecords: async () => ({ pruned_intents: 2, pruned_queue_items: 3 }),
  };

  // Wrong secret -> 401
  const bad = await handleProcessStorageCleanup(
    new Request('https://example.supabase.co/functions/v1/process-storage-cleanup', {
      method: 'POST',
      headers: { 'x-cleanup-worker-secret': 'nope' },
    }),
    deps
  );
  assert.equal(bad.status, 401);

  const ok = await handleProcessStorageCleanup(
    new Request('https://example.supabase.co/functions/v1/process-storage-cleanup', {
      method: 'POST',
      headers: { 'x-cleanup-worker-secret': 'top-secret-test-value' },
      body: JSON.stringify({ prune: true, batchSize: 10 }),
    }),
    deps
  );
  assert.equal(ok.status, 200);
  const body = await ok.json();
  assert.equal(body.succeeded, 1);
  assert.equal(body.skippedInUse, 1);
  assert.equal(body.retriedOrFailed, 2);
  assert.equal(body.failedPermanent, 1);
  assert.equal(body.leaseOrCompletionErrors, 0);
  assert.equal(body.liveCheckErrors, 0);
  assert.equal(body.pruneError, null);
  assert.deepEqual(body.pruned, { pruned_intents: 2, pruned_queue_items: 3 });

  // Verify live row and wrong bucket were NEVER passed to deleteStorageObject
  assert.deepEqual(
    deleted.map((d) => d.p),
    [`${ACC_ID}/${OBJ_ID}.jpg`, `${ACC_ID}/err.webp`]
  );
  assert.ok(completed.every((c) => c.leaseOwner === 'worker-w1'));
  assert.equal(completed.find((c) => c.id === 'q2').outcome, 'skipped_in_use');
  assert.equal(completed.find((c) => c.id === 'q3').outcome, 'retry_or_fail');
});

test('handleProcessStorageCleanup returns HTTP 500 on RPC, stale-lease, and prune failures', async () => {
  const makeReq = () =>
    new Request('https://example.supabase.co/functions/v1/process-storage-cleanup', {
      method: 'POST',
      headers: { 'x-cleanup-worker-secret': 's' },
      body: JSON.stringify({ prune: true }),
    });

  // 1. reconcile failure -> 500
  const r1 = await handleProcessStorageCleanup(makeReq(), {
    workerSecret: 's',
    generateWorkerId: () => 'w',
    reconcileExpiredIntents: async () => {
      throw new Error('DB down');
    },
    claimBatch: async () => [],
    hasLiveImageRow: async () => false,
    deleteStorageObject: async () => ({ ok: true }),
    completeItem: async () => ({ updated: true }),
  });
  assert.equal(r1.status, 500);

  // 2. claimBatch failure -> 500
  const r2 = await handleProcessStorageCleanup(makeReq(), {
    workerSecret: 's',
    generateWorkerId: () => 'w',
    reconcileExpiredIntents: async () => ({ processed: 0, enqueued: 0, resolved_live_row: 0 }),
    claimBatch: async () => {
      throw new Error('claim RPC failed');
    },
    hasLiveImageRow: async () => false,
    deleteStorageObject: async () => ({ ok: true }),
    completeItem: async () => ({ updated: true }),
  });
  assert.equal(r2.status, 500);

  // 3. stale lease (updated: false) & prune failure -> 500 and NOT counted as succeeded
  const r3 = await handleProcessStorageCleanup(makeReq(), {
    workerSecret: 's',
    generateWorkerId: () => 'w',
    reconcileExpiredIntents: async () => ({ processed: 0, enqueued: 0, resolved_live_row: 0 }),
    claimBatch: async () => [
      { id: 'q-stale', bucket_id: 'accommodation-images', storage_path: `${ACC_ID}/${OBJ_ID}.png`, reason: 'image_row_deleted', attempts: 1, max_attempts: 5, requested_by: 'u1' },
    ],
    hasLiveImageRow: async () => false,
    deleteStorageObject: async () => ({ ok: true }),
    completeItem: async () => ({ updated: false, reason: 'lease_mismatch' }),
    pruneOldRecords: async () => {
      throw new Error('prune failed');
    },
  });
  assert.equal(r3.status, 500);
  const b3 = await r3.json();
  assert.equal(b3.succeeded, 0);
  assert.equal(b3.leaseOrCompletionErrors, 1);
  assert.equal(b3.pruneError, 'prune failed');
});

test('strict worker RPC response parsers reject coerced, missing, and malformed shapes', () => {
  // reconcile_expired_storage_upload_intents
  assert.deepEqual(
    parseReconcileExpiredIntentsResult({ processed: 2, enqueued: 1, resolved_live_row: 1 }),
    { processed: 2, enqueued: 1, resolved_live_row: 1 }
  );
  for (const bad of [
    null,
    [],
    { processed: '2', enqueued: 1, resolved_live_row: 1 },
    { processed: 2, enqueued: -1, resolved_live_row: 1 },
    { processed: 2, enqueued: 1.5, resolved_live_row: 1 },
    { processed: 2, enqueued: 1 },
  ]) {
    assert.throws(() => parseReconcileExpiredIntentsResult(bad));
  }

  // claim_storage_cleanup_batch
  const validClaim = {
    id: 'q1',
    bucket_id: 'accommodation-images',
    storage_path: `${ACC_ID}/${OBJ_ID}.jpg`,
    reason: 'image_row_deleted',
    attempts: 1,
    max_attempts: 5,
    requested_by: null,
  };
  assert.deepEqual(parseClaimedCleanupBatch([validClaim]), [validClaim]);
  for (const bad of [
    null,
    {},
    [{ ...validClaim, id: '' }],
    [{ ...validClaim, reason: 'unknown_reason' }],
    [{ ...validClaim, attempts: '1' }],
    [{ ...validClaim, max_attempts: 0 }],
    [{ ...validClaim, requested_by: 123 }],
  ]) {
    assert.throws(() => parseClaimedCleanupBatch(bad));
  }

  // complete_storage_cleanup_item
  assert.deepEqual(parseCompleteCleanupItemResult({ updated: true, status: 'succeeded' }), {
    updated: true,
    status: 'succeeded',
  });
  assert.deepEqual(parseCompleteCleanupItemResult({ updated: false, reason: 'lease_mismatch' }), {
    updated: false,
    reason: 'lease_mismatch',
  });
  for (const bad of [
    null,
    { updated: 'true', status: 'succeeded' },
    { updated: true, status: 'bogus' },
    { updated: true },
    { updated: false },
    { updated: true, status: 'pending', retry_in_seconds: '30' },
  ]) {
    assert.throws(() => parseCompleteCleanupItemResult(bad));
  }

  // prune_storage_cleanup_records
  assert.deepEqual(parsePruneCleanupRecordsResult({ pruned_intents: 0, pruned_queue_items: 4 }), {
    pruned_intents: 0,
    pruned_queue_items: 4,
  });
  for (const bad of [
    null,
    { pruned_intents: 0 },
    { pruned_intents: '0', pruned_queue_items: 4 },
    { pruned_intents: -1, pruned_queue_items: 4 },
  ]) {
    assert.throws(() => parsePruneCleanupRecordsResult(bad));
  }

  // hasLiveImageRow check
  assert.equal(parseLiveImageRowCheck([]), false);
  assert.equal(parseLiveImageRowCheck([{ id: 'img-1' }]), true);
  assert.throws(() => parseLiveImageRowCheck(null));
  assert.throws(() => parseLiveImageRowCheck([{}]));
  assert.throws(() => parseLiveImageRowCheck([{ id: 42 }]));
});

test('handleProcessStorageCleanup rejects completion status mismatched with requested outcome', async () => {
  const cases = [
    {
      label: 'succeeded returned pending',
      hasLive: false,
      deleteRes: { ok: true },
      returnedStatus: 'pending',
    },
    {
      label: 'skipped_in_use returned succeeded',
      hasLive: true,
      deleteRes: { ok: true },
      returnedStatus: 'succeeded',
    },
    {
      label: 'retry_or_fail returned succeeded',
      hasLive: false,
      deleteRes: { ok: false, error: '503 temp' },
      returnedStatus: 'succeeded',
    },
  ];

  for (const c of cases) {
    const resp = await handleProcessStorageCleanup(
      new Request('https://example.supabase.co/functions/v1/process-storage-cleanup', {
        method: 'POST',
        headers: { 'x-cleanup-worker-secret': 'sec' },
      }),
      {
        workerSecret: 'sec',
        generateWorkerId: () => 'w',
        reconcileExpiredIntents: async () => ({ processed: 0, enqueued: 0, resolved_live_row: 0 }),
        claimBatch: async () => [
          {
            id: 'q-mismatch',
            bucket_id: 'accommodation-images',
            storage_path: `${ACC_ID}/${OBJ_ID}.png`,
            reason: 'image_row_deleted',
            attempts: 1,
            max_attempts: 5,
            requested_by: 'u1',
          },
        ],
        hasLiveImageRow: async () => c.hasLive,
        deleteStorageObject: async () => c.deleteRes,
        completeItem: async () => ({ updated: true, status: c.returnedStatus }),
      }
    );
    assert.equal(resp.status, 500, `Expected 500 for: ${c.label}`);
    const body = await resp.json();
    assert.equal(body.succeeded, 0, c.label);
    assert.equal(body.skippedInUse, 0, c.label);
    assert.equal(body.retriedOrFailed, 0, c.label);
    assert.equal(body.leaseOrCompletionErrors, 1, c.label);
  }
});
