#!/usr/bin/env node
/**
 * TripNest — Phase C Batch 2B Storage API Verification Script (Hardened)
 * ----------------------------------------------------------------------------
 * PURPOSE:
 *   Completes the 9 direct-SQL-SKIPped DELETE RLS checks (plus strict gateway
 *   upload/privacy/signed-URL checks) against the REAL Supabase Storage HTTP API
 *   using temporary in-memory dummy images on the disposable `tripnest-staging`
 *   project. Never uses direct SQL deletes on storage.objects (respects
 *   Supabase's `storage.protect_delete()` trigger).
 *
 * SAFETY:
 *   - Disabled by default (dry guard). To run against STAGING ONLY:
 *       export CONFIRM_STAGING_STORAGE_API_TESTS=1
 *       export STAGING_PROJECT_CONFIRM=tripnest-staging
 *       export EXPECTED_STAGING_PROJECT_REF="<STAGING_PROJECT_REF>"
 *       export PROD_PROJECT_REF="<PROD_PROJECT_REF>"
 *       export SUPABASE_URL="https://<STAGING_PROJECT_REF>.supabase.co"
 *       export SUPABASE_ANON_KEY="<STAGING_PUBLISHABLE_OR_ANON_KEY>"
 *       export ADMIN_JWT="<STAGING_ADMIN_ACCESS_TOKEN>"
 *       export EDITOR_JWT="<STAGING_EDITOR_ACCESS_TOKEN>"
 *       export USER_JWT="<STAGING_NORMAL_USER_ACCESS_TOKEN>"
 *       node supabase/verify_phase_c2_storage_api.mjs
 *   - Validates SUPABASE_URL is strictly `https://<EXPECTED_STAGING_PROJECT_REF>.supabase.co`
 *     with no custom/proxy host, path, query, hash, port, or credentials, and
 *     differs from PROD_PROJECT_REF.
 *   - NEVER accepts arbitrary existing accommodation IDs. Always generates fresh
 *     UUIDs with `disposable-b2b-<runTag>-...` slugs, confirms absence BEFORE
 *     POST, registers each ID/path for cleanup BEFORE POST, and verifies removal
 *     by reading each back as absent in `finally`.
 *   - NEVER sweeps or lists the bucket; cleanup touches ONLY this run's
 *     confirmed-absent generated paths and accommodation IDs.
 *   - Note: `public.admin_audit_logs` is append-only, so audit entries for the
 *     3 disposable staging accommodations remain in staging.
 *   - NEVER prints project refs, URLs, API keys, JWTs, emails, or user IDs.
 *   - Exits nonzero if any check or cleanup step fails.
 */

import { randomUUID } from 'node:crypto';

const BUCKET = 'accommodation-images';
const PROJECT_REF_RE = /^[a-z0-9]{15,30}$/;

// Minimal valid in-memory dummy image payloads (no external files required)
// 1x1 PNG
const DUMMY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2ZkAAAAASUVORK5CYII=',
  'base64'
);
// Minimal valid JPEG SOI + APP0 + EOI placeholder bytes
const DUMMY_JPEG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
  0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xd9,
]);
// Minimal valid WebP RIFF container (lossless VP8L 1x1)
const DUMMY_WEBP = Buffer.from(
  'UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAQAcJaQAA3AA/v3AgAA=',
  'base64'
);
const DUMMY_SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>');

let passed = 0;
let failed = 0;
let secretValues = [];

function record(role, name, ok, detail = '') {
  if (ok) {
    passed += 1;
    console.log(`PASS | ${role.padEnd(7)} | ${name}${detail ? ` | ${detail}` : ''}`);
  } else {
    failed += 1;
    console.error(`FAIL | ${role.padEnd(7)} | ${name}${detail ? ` | ${detail}` : ''}`);
  }
}

function requiredEnv(name) {
  const val = process.env[name]?.trim();
  if (!val) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return val;
}

function redactForLog(rawText) {
  if (!rawText) return '';
  let out = String(rawText);
  out = out.replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[JWT]');
  out = out.replace(/[a-z0-9-]+\.supabase\.co/gi, '[SUPABASE_HOST]');
  out = out.replace(/sb_(?:secret|publishable)_[A-Za-z0-9_-]+/g, '[SUPABASE_KEY]');
  for (const s of secretValues) {
    if (s && s.length >= 8) {
      out = out.split(s).join('[REDACTED]');
    }
  }
  return out.length > 180 ? `${out.slice(0, 180)}...` : out;
}

function validateStagingOrigin(rawUrl, expectedStagingRef, prodRef) {
  if (!PROJECT_REF_RE.test(expectedStagingRef)) {
    throw new Error('EXPECTED_STAGING_PROJECT_REF must be a lowercase alphanumeric Supabase project ref.');
  }
  if (!PROJECT_REF_RE.test(prodRef)) {
    throw new Error('PROD_PROJECT_REF must be a lowercase alphanumeric Supabase project ref.');
  }
  if (expectedStagingRef === prodRef) {
    throw new Error('ABORT: EXPECTED_STAGING_PROJECT_REF matches PROD_PROJECT_REF.');
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('SUPABASE_URL is not a valid URL.');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('SUPABASE_URL must use https://.');
  }
  if (parsed.username || parsed.password || parsed.port || parsed.search || parsed.hash) {
    throw new Error('SUPABASE_URL must not contain credentials, port, query, or hash.');
  }
  if (parsed.pathname !== '/' && parsed.pathname !== '') {
    throw new Error('SUPABASE_URL must not contain a sub-path.');
  }
  if (parsed.hostname !== `${expectedStagingRef}.supabase.co`) {
    throw new Error('ABORT: SUPABASE_URL host does not match EXPECTED_STAGING_PROJECT_REF.');
  }

  return parsed.origin;
}

function authHeaders(anonKey, jwt = null, extra = {}) {
  const headers = { apikey: anonKey, ...extra };
  if (jwt) {
    headers.Authorization = `Bearer ${jwt}`;
  }
  return headers;
}

function encodeStoragePath(path) {
  return path.split('/').map(encodeURIComponent).join('/');
}

async function readFullAndRedacted(res) {
  let raw = '';
  try {
    raw = await res.text();
  } catch {
    raw = '';
  }
  return { raw, safe: redactForLog(raw) };
}

function parseFullJson(res, raw) {
  if (!raw) return null;
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('application/json')) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function storageUpload(origin, anonKey, jwt, path, body, contentType) {
  const url = `${origin}/storage/v1/object/${BUCKET}/${encodeStoragePath(path)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: authHeaders(anonKey, jwt, {
      'Content-Type': contentType,
      'x-upsert': 'false',
    }),
    body,
  });
  const { safe } = await readFullAndRedacted(res);
  return { status: res.status, text: safe };
}

async function storageDelete(origin, anonKey, jwt, path) {
  const url = `${origin}/storage/v1/object/${BUCKET}/${encodeStoragePath(path)}`;
  const res = await fetch(url, {
    method: 'DELETE',
    headers: authHeaders(anonKey, jwt),
  });
  const { safe } = await readFullAndRedacted(res);
  return { status: res.status, text: safe };
}

async function storageExistsAsAdmin(origin, anonKey, adminJwt, path) {
  const url = `${origin}/storage/v1/object/authenticated/${BUCKET}/${encodeStoragePath(path)}`;
  const res = await fetch(url, {
    method: 'HEAD',
    headers: authHeaders(anonKey, adminJwt),
  });
  if (res.status === 200) return true;
  if (res.status === 400 || res.status === 404) return false;
  throw new Error(`Unexpected HEAD status ${res.status} while checking object existence.`);
}

async function storageSignAsAdmin(origin, anonKey, adminJwt, path) {
  const url = `${origin}/storage/v1/object/sign/${BUCKET}/${encodeStoragePath(path)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: authHeaders(anonKey, adminJwt, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ expiresIn: 60 }),
  });
  const { raw, safe } = await readFullAndRedacted(res);
  const json = parseFullJson(res, raw);
  return {
    status: res.status,
    hasSignedUrl: Boolean(json && typeof json.signedURL === 'string' && json.signedURL.length > 0),
    text: safe,
  };
}

async function restRequest(origin, anonKey, jwt, path, options = {}) {
  const url = `${origin}/rest/v1/${path}`;
  const res = await fetch(url, {
    ...options,
    headers: authHeaders(anonKey, jwt, {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    }),
  });
  const { raw, safe } = await readFullAndRedacted(res);
  const json = parseFullJson(res, raw);
  return { status: res.status, text: safe, json };
}

async function assertAccommodationAbsent(origin, anonKey, adminJwt, id, label) {
  const res = await restRequest(
    origin,
    anonKey,
    adminJwt,
    `accommodations?id=eq.${encodeURIComponent(id)}&select=id`
  );
  if (res.status !== 200 || !Array.isArray(res.json)) {
    throw new Error(`Collision check failed for ${label} accommodation (HTTP ${res.status}).`);
  }
  if (res.json.length !== 0) {
    throw new Error(`ABORT: Generated ${label} accommodation ID already exists.`);
  }
}

async function verifyJwtRole(origin, anonKey, jwt, label, expectedRoles) {
  const userRes = await fetch(`${origin}/auth/v1/user`, {
    headers: authHeaders(anonKey, jwt),
  });
  const { raw, safe } = await readFullAndRedacted(userRes);
  if (userRes.status !== 200) {
    throw new Error(`${label} JWT rejected by /auth/v1/user (HTTP ${userRes.status}: ${safe}).`);
  }
  const user = parseFullJson(userRes, raw);
  if (!user || typeof user.id !== 'string' || !user.id) {
    throw new Error(`${label} JWT returned invalid user payload.`);
  }

  const rolesRes = await restRequest(
    origin,
    anonKey,
    jwt,
    `admin_roles?select=role&user_id=eq.${encodeURIComponent(user.id)}`
  );
  if (rolesRes.status !== 200 || !Array.isArray(rolesRes.json)) {
    throw new Error(`Could not read admin_roles for ${label} (HTTP ${rolesRes.status}).`);
  }
  const roles = rolesRes.json.map((r) => r.role).sort();
  const exp = [...expectedRoles].sort();
  if (roles.length !== exp.length || roles.some((r, i) => r !== exp[i])) {
    throw new Error(`${label} role mismatch (expected [${exp.join(',')}], got [${roles.join(',')}]).`);
  }
  return user.id;
}

async function main() {
  if (
    process.env.CONFIRM_STAGING_STORAGE_API_TESTS !== '1' ||
    process.env.STAGING_PROJECT_CONFIRM !== 'tripnest-staging'
  ) {
    console.log('DRY GUARD: No network requests made and no Storage objects created or deleted.');
    console.log('To run against disposable tripnest-staging, set:');
    console.log('  CONFIRM_STAGING_STORAGE_API_TESTS=1');
    console.log('  STAGING_PROJECT_CONFIRM=tripnest-staging');
    console.log('  EXPECTED_STAGING_PROJECT_REF, PROD_PROJECT_REF');
    console.log('  SUPABASE_URL, SUPABASE_ANON_KEY, ADMIN_JWT, EDITOR_JWT, USER_JWT');
    process.exit(0);
  }

  // Strictly refuse arbitrary accommodation ID overrides
  if (
    process.env.TEST_PUB_ACC_ID ||
    process.env.TEST_DRAFT_ACC_ID ||
    process.env.TEST_SAMPLE_ACC_ID
  ) {
    throw new Error(
      'ABORT: Arbitrary TEST_*_ACC_ID overrides are not allowed; script uses fresh disposable fixtures only.'
    );
  }

  const rawUrl = requiredEnv('SUPABASE_URL');
  const expectedStagingRef = requiredEnv('EXPECTED_STAGING_PROJECT_REF').toLowerCase();
  const prodRef = requiredEnv('PROD_PROJECT_REF').toLowerCase();
  const anonKey = requiredEnv('SUPABASE_ANON_KEY');
  const adminJwt = requiredEnv('ADMIN_JWT');
  const editorJwt = requiredEnv('EDITOR_JWT');
  const userJwt = requiredEnv('USER_JWT');

  secretValues = [rawUrl, expectedStagingRef, prodRef, anonKey, adminJwt, editorJwt, userJwt];

  const origin = validateStagingOrigin(rawUrl, expectedStagingRef, prodRef);
  record('SETUP', 'SUPABASE_URL matches expected staging ref and differs from prod', true);

  // Verify 3 distinct real staging accounts with exact expected roles
  const adminId = await verifyJwtRole(origin, anonKey, adminJwt, 'ADMIN', ['admin']);
  const editorId = await verifyJwtRole(origin, anonKey, editorJwt, 'EDITOR', ['editor']);
  const userId = await verifyJwtRole(origin, anonKey, userJwt, 'USER', []);
  secretValues.push(adminId, editorId, userId);
  if (new Set([adminId, editorId, userId]).size !== 3) {
    throw new Error('ADMIN_JWT, EDITOR_JWT, and USER_JWT must belong to 3 distinct users.');
  }
  record('SETUP', '3 distinct staging JWT identities & roles verified', true);

  // Track ONLY confirmed-absent IDs and paths created by THIS run
  const trackedAccIds = [];
  const trackedObjects = [];

  try {
    const destRes = await restRequest(
      origin,
      anonKey,
      adminJwt,
      'destinations?select=id&published_status=eq.published&limit=1'
    );
    if (destRes.status !== 200 || !Array.isArray(destRes.json) || !destRes.json[0]?.id) {
      throw new Error(`Could not locate a published destination (HTTP ${destRes.status}).`);
    }
    const destId = destRes.json[0].id;

    // Generate fresh UUIDs for all 3 disposable accommodations + 1 orphan folder
    const pubId = randomUUID();
    const draftId = randomUUID();
    const sampleId = randomUUID();
    const orphanId = randomUUID();
    const runTag = randomUUID().slice(0, 8);
    const today = new Date().toISOString().slice(0, 10);

    // Pre-creation absence checks for all 4 generated accommodation UUIDs
    await assertAccommodationAbsent(origin, anonKey, adminJwt, pubId, 'pub');
    await assertAccommodationAbsent(origin, anonKey, adminJwt, draftId, 'draft');
    await assertAccommodationAbsent(origin, anonKey, adminJwt, sampleId, 'sample');
    await assertAccommodationAbsent(origin, anonKey, adminJwt, orphanId, 'orphan');
    record('SETUP', 'Confirmed all 4 generated accommodation UUIDs absent', true);

    const accSpecs = [
      {
        id: pubId,
        slot: 'pub',
        body: {
          id: pubId,
          destination_id: destId,
          name: `Disposable B2B Pub ${runTag}`,
          slug: `disposable-b2b-pub-${runTag}`,
          category: 'hotel',
          description: 'Disposable staging test record for Storage API verification.',
          listing_status: 'published',
          is_verified: true,
          is_sample_data: false,
          last_verified_at: today,
        },
      },
      {
        id: draftId,
        slot: 'draft',
        body: {
          id: draftId,
          destination_id: destId,
          name: `Disposable B2B Draft ${runTag}`,
          slug: `disposable-b2b-draft-${runTag}`,
          category: 'hotel',
          description: 'Disposable staging test record for Storage API verification.',
          listing_status: 'draft',
          is_verified: false,
          is_sample_data: false,
        },
      },
      {
        id: sampleId,
        slot: 'sample',
        body: {
          id: sampleId,
          destination_id: destId,
          name: `Disposable B2B Sample ${runTag}`,
          slug: `disposable-b2b-sample-${runTag}`,
          category: 'hotel',
          description: 'Disposable staging test record for Storage API verification.',
          listing_status: 'draft',
          is_verified: false,
          is_sample_data: true,
        },
      },
    ];

    // Register each confirmed-absent ID BEFORE POST so ambiguous failures still clean up
    for (const spec of accSpecs) {
      trackedAccIds.push(spec.id);
      const res = await restRequest(origin, anonKey, adminJwt, 'accommodations', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(spec.body),
      });
      if (res.status !== 201 || !Array.isArray(res.json) || res.json[0]?.id !== spec.id) {
        throw new Error(`Failed to create disposable ${spec.slot} accommodation (HTTP ${res.status}).`);
      }
    }
    record('SETUP', 'Created 3 disposable staging accommodations', true);

    const pubObj = `${pubId}/${randomUUID()}.jpg`;
    const draftEdObj = `${draftId}/${randomUUID()}.png`;
    const sampleObj = `${sampleId}/${randomUUID()}.webp`;
    const orphanObj = `${orphanId}/${randomUUID()}.jpg`;
    const nestedObj = `${draftId}/${randomUUID()}/${randomUUID()}.jpg`;
    const badObj = `${draftId}/not-canonical.jpg`;
    const svgPath = `${draftId}/${randomUUID()}.svg`;
    const bigPath = `${draftId}/${randomUUID()}.jpg`;

    const allCandidatePaths = [pubObj, sampleObj, orphanObj, nestedObj, badObj, draftEdObj, svgPath, bigPath];

    // Pre-upload collision checks: confirm EVERY candidate object path is absent
    for (const p of allCandidatePaths) {
      const exists = await storageExistsAsAdmin(origin, anonKey, adminJwt, p);
      if (exists) {
        throw new Error('ABORT: Generated Storage object path already exists.');
      }
    }
    record('SETUP', 'Confirmed all 8 generated Storage object paths absent', true);

    // Seed 6 dummy images (register each confirmed-absent path BEFORE upload POST)
    const uploads = [
      { role: 'ADMIN', jwt: adminJwt, path: pubObj, body: DUMMY_JPEG, mime: 'image/jpeg' },
      { role: 'ADMIN', jwt: adminJwt, path: sampleObj, body: DUMMY_WEBP, mime: 'image/webp' },
      { role: 'ADMIN', jwt: adminJwt, path: orphanObj, body: DUMMY_JPEG, mime: 'image/jpeg' },
      { role: 'ADMIN', jwt: adminJwt, path: nestedObj, body: DUMMY_JPEG, mime: 'image/jpeg' },
      { role: 'ADMIN', jwt: adminJwt, path: badObj, body: DUMMY_JPEG, mime: 'image/jpeg' },
      { role: 'EDITOR', jwt: editorJwt, path: draftEdObj, body: DUMMY_PNG, mime: 'image/png' },
    ];

    for (const u of uploads) {
      trackedObjects.push(u.path);
      const up = await storageUpload(origin, anonKey, u.jwt, u.path, u.body, u.mime);
      if (up.status !== 200) {
        throw new Error(`Fixture upload failed for ${u.role} (HTTP ${up.status}: ${up.text}).`);
      }
    }
    record('UPLOAD', 'Seeded 6 dummy images via Storage API (incl. editor draft PNG)', true);

    // Gateway checks with strict expected HTTP statuses (never treat 5xx/429 as PASS)
    const publicGet = await fetch(`${origin}/storage/v1/object/public/${BUCKET}/${encodeStoragePath(pubObj)}`);
    record(
      'ANON',
      'Public URL access denied on private bucket',
      publicGet.status === 400 || publicGet.status === 404,
      `HTTP ${publicGet.status}`
    );

    trackedObjects.push(svgPath);
    const svgUp = await storageUpload(origin, anonKey, adminJwt, svgPath, DUMMY_SVG, 'image/svg+xml');
    record(
      'ADMIN',
      'Storage gateway rejects image/svg+xml upload',
      svgUp.status === 400 || svgUp.status === 403 || svgUp.status === 415,
      `HTTP ${svgUp.status}`
    );

    trackedObjects.push(bigPath);
    const bigBuf = Buffer.alloc(5242881, 0);
    const bigUp = await storageUpload(origin, anonKey, adminJwt, bigPath, bigBuf, 'image/jpeg');
    record(
      'ADMIN',
      'Storage gateway rejects >5MB upload',
      bigUp.status === 400 || bigUp.status === 403 || bigUp.status === 413,
      `HTTP ${bigUp.status}`
    );

    const signRes = await storageSignAsAdmin(origin, anonKey, adminJwt, pubObj);
    record(
      'ADMIN',
      'Signed URL generation succeeds for private object',
      signRes.status === 200 && signRes.hasSignedUrl,
      `HTTP ${signRes.status}, hasSignedUrl=${signRes.hasSignedUrl}`
    );

    // Denied DELETE checks: strict HTTP status set AND confirmed object still exists
    const allowedDeniedStatuses = new Set([200, 400, 403, 404]);
    const deniedDeletes = [
      { role: 'ANON', jwt: null, label: 'DELETE published object denied', path: pubObj },
      { role: 'USER', jwt: userJwt, label: 'DELETE published object denied', path: pubObj },
      { role: 'EDITOR', jwt: editorJwt, label: 'DELETE published object denied', path: pubObj },
      { role: 'EDITOR', jwt: editorJwt, label: 'DELETE sample object denied', path: sampleObj },
      { role: 'EDITOR', jwt: editorJwt, label: 'DELETE orphan object denied', path: orphanObj },
      { role: 'EDITOR', jwt: editorJwt, label: 'DELETE nested draft object denied', path: nestedObj },
      { role: 'EDITOR', jwt: editorJwt, label: 'DELETE malformed draft object denied', path: badObj },
    ];

    for (const t of deniedDeletes) {
      const del = await storageDelete(origin, anonKey, t.jwt, t.path);
      const stillExists = await storageExistsAsAdmin(origin, anonKey, adminJwt, t.path);
      const ok = allowedDeniedStatuses.has(del.status) && stillExists === true;
      record(t.role, t.label, ok, `HTTP ${del.status}, stillExists=${stillExists}`);
    }

    // 8. EDITOR deletes own canonical draft object -> HTTP 200 AND confirmed gone
    const edDel = await storageDelete(origin, anonKey, editorJwt, draftEdObj);
    const edGone = !(await storageExistsAsAdmin(origin, anonKey, adminJwt, draftEdObj));
    record(
      'EDITOR',
      'DELETE own canonical draft object allowed',
      edDel.status === 200 && edGone,
      `HTTP ${edDel.status}, gone=${edGone}`
    );

    // 9. ADMIN deletes nested + malformed cleanup objects -> HTTP 200 AND confirmed gone
    const admDelNested = await storageDelete(origin, anonKey, adminJwt, nestedObj);
    const nestedGone = !(await storageExistsAsAdmin(origin, anonKey, adminJwt, nestedObj));
    const admDelBad = await storageDelete(origin, anonKey, adminJwt, badObj);
    const badGone = !(await storageExistsAsAdmin(origin, anonKey, adminJwt, badObj));
    record(
      'ADMIN',
      'DELETE nested/malformed cleanup objects allowed',
      admDelNested.status === 200 && nestedGone && admDelBad.status === 200 && badGone,
      `nested=${admDelNested.status}/${nestedGone}, bad=${admDelBad.status}/${badGone}`
    );
  } finally {
    // Cleanup ONLY this run's confirmed-absent generated Storage paths (never sweep bucket)
    let leftover = 0;
    for (const path of trackedObjects) {
      try {
        const exists = await storageExistsAsAdmin(origin, anonKey, adminJwt, path);
        if (exists) {
          await storageDelete(origin, anonKey, adminJwt, path);
        }
        const stillThere = await storageExistsAsAdmin(origin, anonKey, adminJwt, path);
        if (stillThere) {
          leftover += 1;
        }
      } catch {
        leftover += 1;
      }
    }
    record(
      'CLEANUP',
      'All tracked Storage objects removed & verified absent',
      leftover === 0,
      `checked=${trackedObjects.length}, leftover=${leftover}`
    );

    // Cleanup ONLY this run's confirmed-absent generated accommodations + read-back verify absent
    let accLeftover = 0;
    for (const id of trackedAccIds) {
      try {
        const getBefore = await restRequest(
          origin,
          anonKey,
          adminJwt,
          `accommodations?id=eq.${encodeURIComponent(id)}&select=id`
        );
        if (getBefore.status !== 200 || !Array.isArray(getBefore.json)) {
          accLeftover += 1;
          continue;
        }
        if (getBefore.json.length > 0) {
          const delRes = await restRequest(
            origin,
            anonKey,
            adminJwt,
            `accommodations?id=eq.${encodeURIComponent(id)}`,
            { method: 'DELETE' }
          );
          if (delRes.status !== 200 && delRes.status !== 204) {
            accLeftover += 1;
            continue;
          }
        }
        const getAfter = await restRequest(
          origin,
          anonKey,
          adminJwt,
          `accommodations?id=eq.${encodeURIComponent(id)}&select=id`
        );
        if (getAfter.status !== 200 || !Array.isArray(getAfter.json) || getAfter.json.length !== 0) {
          accLeftover += 1;
        }
      } catch {
        accLeftover += 1;
      }
    }
    record(
      'CLEANUP',
      'All tracked disposable accommodations removed & verified absent (audit rows remain append-only)',
      accLeftover === 0,
      `checked=${trackedAccIds.length}, leftover=${accLeftover}`
    );
  }

  console.log(`\nSUMMARY: passed=${passed}, failed=${failed}`);
  if (failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(`ERROR: ${redactForLog(err?.message || String(err))}`);
  process.exit(1);
});
