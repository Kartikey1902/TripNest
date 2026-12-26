// ============================================================================
// TripNest — Phase C Batch 2C (C3) Staging API Verifier (Dry-Guarded)
// ============================================================================
// Verifies POST-C3 live behavior against disposable `tripnest-staging` ONLY.
//
// DEPLOYMENT REQUIREMENT:
//   `process-storage-cleanup` is invoked here with `x-cleanup-worker-secret`
//   and NO user JWT, so that Edge Function MUST be deployed with gateway JWT
//   verification disabled (`verify_jwt = false` in `supabase/config.toml` or
//   `--no-verify-jwt`). The function itself strictly enforces the secret.
//
// DRY GUARD: Makes ZERO network requests unless ALL required env vars are set:
//   CONFIRM_STAGING_C3_API_TESTS=1
//   STAGING_PROJECT_CONFIRM=tripnest-staging
//   EXPECTED_STAGING_PROJECT_REF, PROD_PROJECT_REF
//   SUPABASE_URL, SUPABASE_ANON_KEY, ADMIN_JWT, EDITOR_JWT, USER_JWT
//   CLEANUP_WORKER_SECRET
//
// Never prints secrets, JWTs, API keys, or project references.
// Do NOT run this against production.
// ============================================================================

import crypto from 'node:crypto';
import {
  cleanupDirectInsertCandidatesAndOrphans,
  isSafeDeniedDeleteResponse,
  verifyDirectInsertDenied,
  verifyForgedImageInsertDenied,
} from './verify_phase_c3_upload_api_helpers.mjs';

const BUCKET = 'accommodation-images';
const FIVE_MIB = 5_242_880;
const TINY_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const SVG_BYTES = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');

const required = [
  'CONFIRM_STAGING_C3_API_TESTS',
  'STAGING_PROJECT_CONFIRM',
  'EXPECTED_STAGING_PROJECT_REF',
  'PROD_PROJECT_REF',
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'ADMIN_JWT',
  'EDITOR_JWT',
  'USER_JWT',
  'CLEANUP_WORKER_SECRET',
];

const missing = required.filter((k) => !process.env[k]?.trim());
if (
  missing.length > 0 ||
  process.env.CONFIRM_STAGING_C3_API_TESTS !== '1' ||
  process.env.STAGING_PROJECT_CONFIRM !== 'tripnest-staging'
) {
  console.log('DRY GUARD: No network requests made and no Storage objects created or deleted.');
  console.log('To run against disposable tripnest-staging, set:');
  console.log('  CONFIRM_STAGING_C3_API_TESTS=1');
  console.log('  STAGING_PROJECT_CONFIRM=tripnest-staging');
  console.log('  EXPECTED_STAGING_PROJECT_REF, PROD_PROJECT_REF');
  console.log('  SUPABASE_URL, SUPABASE_ANON_KEY, ADMIN_JWT, EDITOR_JWT, USER_JWT');
  console.log('  CLEANUP_WORKER_SECRET');
  process.exit(0);
}

const REF_RE = /^[a-z0-9]+$/;
const stagingRef = process.env.EXPECTED_STAGING_PROJECT_REF.trim();
const prodRef = process.env.PROD_PROJECT_REF.trim();
if (!REF_RE.test(stagingRef)) {
  console.error('ERROR: EXPECTED_STAGING_PROJECT_REF must be a lowercase alphanumeric ref.');
  process.exit(1);
}
if (!REF_RE.test(prodRef) || stagingRef === prodRef) {
  console.error('ERROR: PROD_PROJECT_REF must differ from EXPECTED_STAGING_PROJECT_REF.');
  process.exit(1);
}

let origin;
try {
  const parsed = new URL(process.env.SUPABASE_URL.trim());
  if (parsed.protocol !== 'https:' || parsed.hostname !== `${stagingRef}.supabase.co`) {
    throw new Error('host mismatch');
  }
  origin = parsed.origin;
} catch {
  console.error('ERROR: SUPABASE_URL must match https://<EXPECTED_STAGING_PROJECT_REF>.supabase.co.');
  process.exit(1);
}

const ANON_KEY = process.env.SUPABASE_ANON_KEY.trim();
const ADMIN_JWT = process.env.ADMIN_JWT.trim();
const EDITOR_JWT = process.env.EDITOR_JWT.trim();
const USER_JWT = process.env.USER_JWT.trim();
const WORKER_SECRET = process.env.CLEANUP_WORKER_SECRET.trim();

let passed = 0;
let failed = 0;
function record(ok, role, name, detail = '') {
  if (ok) passed += 1;
  else failed += 1;
  const suffix = detail ? ` | ${detail}` : '';
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${role.padEnd(7)} | ${name}${suffix}`);
}

async function rawFetch(path, opts = {}) {
  const resp = await fetch(`${origin}${path}`, opts);
  const text = await resp.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: resp.status, ok: resp.ok, text, json };
}

function authHeaders(jwt, extra = {}) {
  return { apikey: ANON_KEY, Authorization: `Bearer ${jwt}`, ...extra };
}

async function objectExistsAsAdmin(objectPath) {
  const signCheck = await rawFetch(`/storage/v1/object/sign/${BUCKET}/${objectPath}`, {
    method: 'POST',
    headers: authHeaders(ADMIN_JWT, { 'content-type': 'application/json' }),
    body: JSON.stringify({ expiresIn: 60 }),
  });
  const hasSignedUrl = Boolean(signCheck.json?.signedURL || signCheck.json?.signedUrl);
  if (signCheck.status === 200 && hasSignedUrl) {
    return { status: signCheck.status, exists: true, conclusive: true };
  }
  const msg = String(signCheck.json?.message ?? signCheck.json?.error ?? signCheck.text ?? '');
  if (
    signCheck.status === 404 ||
    (signCheck.status === 400 && /not\s*found|no such object/i.test(msg))
  ) {
    return { status: signCheck.status, exists: false, conclusive: true };
  }
  return { status: signCheck.status, exists: false, conclusive: false };
}

function trackImageResponse(res, imageIdsSet, pathsSet, orphanPathsSet) {
  const imgObj = Array.isArray(res.json) ? res.json[0] : (res.json?.image ?? res.json);
  const hasId = Boolean(imgObj?.id && typeof imgObj.id === 'string');
  const hasPath = Boolean(imgObj?.storage_path && typeof imgObj.storage_path === 'string');
  if (hasId) imageIdsSet.add(imgObj.id);
  if (hasPath) {
    pathsSet.add(imgObj.storage_path);
    if (!hasId) orphanPathsSet.add(imgObj.storage_path);
  }
}

async function run() {
  const createdAccIds = new Set();
  const createdImageIds = new Set();
  const trackedPaths = new Set();
  const orphanPaths = new Set();
  const directInsertCandidates = new Set();
  let draftAccId = null;

  try {
    // 1. Resolve a destination ID for disposable accommodation fixture
    const destRes = await rawFetch('/rest/v1/destinations?select=id&limit=1', {
      headers: authHeaders(ADMIN_JWT),
    });
    const destId = destRes.json?.[0]?.id;
    record(Boolean(destId), 'SETUP', 'Resolved destination ID for disposable fixture', `HTTP ${destRes.status}`);
    if (!destId) {
      throw new Error('Cannot proceed without at least one destination row in staging.');
    }

    // 2. Create disposable draft accommodation
    draftAccId = crypto.randomUUID();
    createdAccIds.add(draftAccId);
    const accRes = await rawFetch('/rest/v1/accommodations', {
      method: 'POST',
      headers: authHeaders(ADMIN_JWT, {
        'content-type': 'application/json',
        Prefer: 'return=representation',
      }),
      body: JSON.stringify({
        id: draftAccId,
        destination_id: destId,
        name: 'C3 API Disposable Draft',
        slug: `c3-api-${draftAccId.slice(0, 8)}`,
        category: 'homestay',
        description: 'Disposable staging fixture for C3 API verifier.',
        listing_status: 'draft',
        is_verified: false,
        is_sample_data: false,
      }),
    });
    record(accRes.status === 201, 'SETUP', 'Created disposable draft accommodation', `HTTP ${accRes.status}`);
    if (accRes.status !== 201) {
      throw new Error(`Could not create disposable accommodation (HTTP ${accRes.status}).`);
    }

    // 3. Direct authenticated Storage INSERT MUST be denied for editor and super-admin.
    //    Register the candidate path BEFORE sending any request and immediately verify
    //    object absence even when the Storage request returned 4xx.
    const directObjPath = `${draftAccId}/${crypto.randomUUID()}.png`;
    directInsertCandidates.add(directObjPath);
    for (const [role, jwt] of [['EDITOR', EDITOR_JWT], ['ADMIN', ADMIN_JWT]]) {
      const ins = await rawFetch(`/storage/v1/object/${BUCKET}/${directObjPath}`, {
        method: 'POST',
        headers: authHeaders(jwt, { 'content-type': 'image/png', 'x-upsert': 'false' }),
        body: TINY_PNG,
      });
      await verifyDirectInsertDenied({
        role,
        ins,
        candidatePath: directObjPath,
        objectExistsAsAdmin,
        trackedPaths,
        orphanPaths,
        record,
      });
    }

    // 4. Direct PostgREST INSERT with storage_path and NO intent MUST be denied
    //    AND leave zero matching rows in public.accommodation_images.
    const forgedInsert = await rawFetch('/rest/v1/accommodation_images', {
      method: 'POST',
      headers: authHeaders(EDITOR_JWT, {
        'content-type': 'application/json',
        Prefer: 'return=representation',
      }),
      body: JSON.stringify({
        accommodation_id: draftAccId,
        storage_path: directObjPath,
        mime_type: 'image/png',
        file_size_bytes: TINY_PNG.byteLength,
        source_name: 'Owner',
        usage_rights: 'Authorized',
        display_order: 0,
      }),
    });
    trackImageResponse(forgedInsert, createdImageIds, trackedPaths, orphanPaths);
    await verifyForgedImageInsertDenied({
      forgedInsert,
      queryMatchingRows: () =>
        rawFetch(
          `/rest/v1/accommodation_images?select=id,storage_path&accommodation_id=eq.${encodeURIComponent(draftAccId)}&storage_path=eq.${encodeURIComponent(directObjPath)}`,
          { headers: authHeaders(ADMIN_JWT) }
        ),
      createdImageIds,
      trackedPaths,
      orphanPaths,
      record,
    });

    // 5. Edge Function upload rejects SVG even when renamed to .png
    const svgForm = new FormData();
    svgForm.set('accommodationId', draftAccId);
    svgForm.set('file', new File([SVG_BYTES], 'fake.png', { type: 'image/png' }));
    svgForm.set('sourceName', 'Owner');
    svgForm.set('usageRights', 'Authorized');
    svgForm.set('displayOrder', '0');
    const svgRes = await rawFetch('/functions/v1/upload-accommodation-image', {
      method: 'POST',
      headers: authHeaders(EDITOR_JWT),
      body: svgForm,
    });
    trackImageResponse(svgRes, createdImageIds, trackedPaths, orphanPaths);
    record(svgRes.status === 400, 'EDITOR', 'Edge Function rejects renamed SVG upload', `HTTP ${svgRes.status}`);

    // 6. Edge Function upload succeeds for valid PNG with empty File.type
    const pngForm = new FormData();
    pngForm.set('accommodationId', draftAccId);
    pngForm.set('file', new File([TINY_PNG], 'room.png', { type: '' }));
    pngForm.set('sourceName', 'Owner');
    pngForm.set('usageRights', 'Authorized');
    pngForm.set('displayOrder', '0');
    const okRes = await rawFetch('/functions/v1/upload-accommodation-image', {
      method: 'POST',
      headers: authHeaders(EDITOR_JWT),
      body: pngForm,
    });
    trackImageResponse(okRes, createdImageIds, trackedPaths, orphanPaths);
    const uploadedImage = okRes.json?.image;
    const uploadedPath = uploadedImage?.storage_path;
    record(
      okRes.status === 201 && Boolean(uploadedPath) && Boolean(okRes.json?.signedUrl),
      'EDITOR',
      'Edge Function upload succeeds with empty File.type & returns 300s signed URL',
      `HTTP ${okRes.status}`
    );

    // 7. Exact 5 MiB upload probe
    const fiveMibPng = new Uint8Array(FIVE_MIB);
    fiveMibPng.set(TINY_PNG, 0);
    const bigForm = new FormData();
    bigForm.set('accommodationId', draftAccId);
    bigForm.set('file', new File([fiveMibPng], 'max.png', { type: 'image/png' }));
    bigForm.set('sourceName', 'Owner');
    bigForm.set('usageRights', 'Authorized');
    bigForm.set('displayOrder', '1');
    const bigRes = await rawFetch('/functions/v1/upload-accommodation-image', {
      method: 'POST',
      headers: authHeaders(EDITOR_JWT),
      body: bigForm,
    });
    trackImageResponse(bigRes, createdImageIds, trackedPaths, orphanPaths);
    record(bigRes.status === 201, 'EDITOR', 'Edge Function accepts exact 5 MiB PNG upload', `HTTP ${bigRes.status}`);

    // 8. Direct Storage DELETE MUST NOT remove the object for editor OR super-admin.
    //    Accept documented 4xx denials OR 2xx empty/no-op RLS responses, and REQUIRE
    //    a conclusive authorized sign check proving the object STILL EXISTS.
    if (uploadedPath) {
      for (const [role, jwt] of [['EDITOR', EDITOR_JWT], ['ADMIN', ADMIN_JWT]]) {
        const del = await rawFetch(`/storage/v1/object/${BUCKET}/${uploadedPath}`, {
          method: 'DELETE',
          headers: authHeaders(jwt),
        });
        const safeResp = isSafeDeniedDeleteResponse(del);
        const after = await objectExistsAsAdmin(uploadedPath);
        record(
          safeResp && after.conclusive && after.exists,
          role,
          'Direct Storage DELETE denied/no-op and object still exists',
          `HTTP ${del.status}, safeResp=${safeResp}, stillExists=${after.exists}, conclusive=${after.conclusive}, signStatus=${after.status}`
        );
      }

      // 9. Source-identity UPDATE MUST be denied via PostgREST
      const patch = await rawFetch(`/rest/v1/accommodation_images?id=eq.${uploadedImage.id}`, {
        method: 'PATCH',
        headers: authHeaders(ADMIN_JWT, { 'content-type': 'application/json' }),
        body: JSON.stringify({ file_size_bytes: 9999 }),
      });
      record(
        patch.status >= 400 && patch.status < 500,
        'ADMIN',
        'Source-identity UPDATE denied',
        `HTTP ${patch.status}`
      );
    }

    // 10. Cleanup worker rejects unauthenticated call (wrong secret, no JWT)
    const badWorker = await rawFetch('/functions/v1/process-storage-cleanup', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-cleanup-worker-secret': 'wrong' },
      body: JSON.stringify({ batchSize: 5 }),
    });
    record(badWorker.status === 401, 'WORKER', 'Cleanup worker rejects invalid secret', `HTTP ${badWorker.status}`);
  } catch (err) {
    record(false, 'ERROR', 'Verifier encountered fatal error', err instanceof Error ? err.message : 'Unexpected failure');
  } finally {
    // Clean up tracked DB image rows first (enqueues Storage deletions via AFTER DELETE trigger)
    for (const imgId of [...createdImageIds]) {
      try {
        const delImg = await rawFetch(`/rest/v1/accommodation_images?id=eq.${imgId}`, {
          method: 'DELETE',
          headers: authHeaders(ADMIN_JWT),
        });
        record(
          delImg.status >= 200 && delImg.status < 300,
          'CLEANUP',
          'Deleted disposable DB image row',
          `HTTP ${delImg.status}`
        );
      } catch (err) {
        record(false, 'CLEANUP', 'Failed deleting disposable DB image row', err instanceof Error ? err.message : 'error');
      }
    }

    // Clean up disposable accommodation fixtures
    for (const accId of [...createdAccIds]) {
      try {
        const delAcc = await rawFetch(`/rest/v1/accommodations?id=eq.${accId}`, {
          method: 'DELETE',
          headers: authHeaders(ADMIN_JWT),
        });
        record(
          delAcc.status >= 200 && delAcc.status < 300,
          'CLEANUP',
          'Deleted disposable accommodation fixture',
          `HTTP ${delAcc.status}`
        );
      } catch (err) {
        record(false, 'CLEANUP', 'Failed deleting disposable accommodation fixture', err instanceof Error ? err.message : 'error');
      }
    }

    // Check pre-registered direct-INSERT candidates, enqueue any existing/inconclusive
    // orphans through queue_manual_orphan_storage_cleanup, invoke cleanup worker,
    // and conclusively verify every tracked object is absent.
    await cleanupDirectInsertCandidatesAndOrphans({
      directInsertCandidates,
      orphanPaths,
      trackedPaths,
      objectExistsAsAdmin,
      enqueueManualOrphan: (orphanPath) =>
        rawFetch('/rest/v1/rpc/queue_manual_orphan_storage_cleanup', {
          method: 'POST',
          headers: authHeaders(ADMIN_JWT, { 'content-type': 'application/json' }),
          body: JSON.stringify({ p_storage_path: orphanPath }),
        }),
      runCleanupWorker: () =>
        rawFetch('/functions/v1/process-storage-cleanup', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-cleanup-worker-secret': WORKER_SECRET },
          body: JSON.stringify({ batchSize: 50 }),
        }),
      record,
    });
  }

  console.log(`\nSUMMARY: passed=${passed}, failed=${failed}`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('FATAL:', err instanceof Error ? err.message : 'Unexpected failure');
  process.exit(1);
});
