// ============================================================================
// Direct PostgREST / Auth API Verification — TripNest Phase C
// ============================================================================
// Strictly READ-ONLY by default. Designed for a dedicated STAGING Supabase
// project (never run write tests against production records).
// NEVER prints JWTs, API keys, passwords, email addresses, or phone numbers.
//
// ----------------------------------------------------------------------------
// SETUP INSTRUCTIONS
// ----------------------------------------------------------------------------
// 1. Required environment variables (3 DISTINCT real users):
//      SUPABASE_URL=https://<staging-project>.supabase.co
//      SUPABASE_ANON_KEY=<publishable/anon key — sent ONLY in `apikey` header>
//      USER_JWT=<normal user access_token — NO row in public.admin_roles>
//      EDITOR_JWT=<editor access_token — role = 'editor' ONLY>
//      ADMIN_JWT=<super-admin access_token — role = 'admin'>
//
// 2. Optional Public View Contact-Masking Fixtures (set BOTH or omit both):
//      FIXTURE_PUB_MASKED_SLUG=<slug of published+verified+non-sample stay under a
//        destination with published_status='published', with contact_authorized=false
//        and BOTH underlying contact_phone & contact_email populated>
//      FIXTURE_PUB_AUTH_SLUG=<slug of published+verified+non-sample stay under a
//        destination with published_status='published', with contact_authorized=true
//        and BOTH underlying contact_phone & contact_email populated>
//    (Omitting both reports [SKIP]; supplying only one reports [FAIL].)
//
// 3. Optional Anonymous Image Visibility Fixtures (set ALL 3 or omit all 3):
//      FIXTURE_IMG_PUBLIC_ID=<uuid of image belonging to a published+verified+non-sample
//        stay whose parent destination has published_status='published'>
//      FIXTURE_IMG_DRAFT_ID=<uuid of image belonging to a draft stay>
//      FIXTURE_IMG_SAMPLE_ID=<uuid of image belonging to an is_sample_data=true stay>
//    (Omitting all 3 reports [SKIP]; supplying only a subset reports [FAIL].)
//
// 4. Optional Editor Positive + Negative Write Test (DISABLED by default):
//      RUN_WRITE_TESTS=1
//      DISPOSABLE_TEST_DRAFT_ID=<uuid of dedicated disposable draft stay>
//      DISPOSABLE_TEST_CONFIRM=I_CONFIRM_DISPOSABLE_DRAFT
//    Required disposable record state:
//      slug starts with "disposable-test-", listing_status='draft', is_sample_data=false,
//      is_verified=false, is_sponsored=false, is_featured=false, contact_authorized=false,
//      last_verified_at=null, verified_source=null, partner_id=null.
//
// ----------------------------------------------------------------------------
// EXPECTED RESULTS
// ----------------------------------------------------------------------------
// - Auth & roles: 3 distinct verified JWTs matching admin_roles & RPCs.
// - ANON: 401/403 (42501) on private tables/RPCs; public_accommodations returns
//   both fixtures with zero private columns, null contacts for Fixture A, and
//   exact authorized contacts for Fixture B (never printed); public image
//   returns 1 row while draft & sample images return 0 rows.
// - USER: 0 rows on accommodations/partners; draft helper RPC returns false.
// - EDITOR: CMS read on accommodations; 0 rows on partners/audit/inquiries;
//   (when write tests enabled) description PATCH succeeds, is_sponsored PATCH
//   returns 401/403 (42501), and ADMIN re-read confirms description updated
//   while all governance flags remain untouched.
// - ADMIN: full read access to Phase C tables (no contact fields selected for
//   partner/inquiry listing checks).
// - Process exits 0 ONLY when FAIL=0; exits 1 on any failure.
//
// ----------------------------------------------------------------------------
// RECOVERY / CLEANUP PROCEDURE (if optional write test runs)
// ----------------------------------------------------------------------------
//   1. If `is_sponsored` unexpectedly flipped, reset immediately as super-admin:
//      UPDATE public.accommodations
//      SET is_sponsored = false
//      WHERE id = '<DISPOSABLE_TEST_DRAFT_ID>' AND slug LIKE 'disposable-test-%';
//      (Then investigate why trg_accommodations_editor_guard and RLS did not return 42501.)
//   2. After verification, restore or delete the disposable staging record:
//      DELETE FROM public.accommodations
//      WHERE id = '<DISPOSABLE_TEST_DRAFT_ID>' AND slug LIKE 'disposable-test-%';
//      (Immutable admin_audit_logs entries remain for forensics.)
// ============================================================================

const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/+$/, '');
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const USER_JWT = process.env.USER_JWT;
const EDITOR_JWT = process.env.EDITOR_JWT;
const ADMIN_JWT = process.env.ADMIN_JWT;

const FIXTURE_PUB_MASKED_SLUG = process.env.FIXTURE_PUB_MASKED_SLUG?.trim() || '';
const FIXTURE_PUB_AUTH_SLUG = process.env.FIXTURE_PUB_AUTH_SLUG?.trim() || '';

const FIXTURE_IMG_PUBLIC_ID = process.env.FIXTURE_IMG_PUBLIC_ID?.trim() || '';
const FIXTURE_IMG_DRAFT_ID = process.env.FIXTURE_IMG_DRAFT_ID?.trim() || '';
const FIXTURE_IMG_SAMPLE_ID = process.env.FIXTURE_IMG_SAMPLE_ID?.trim() || '';

const missing = [
  ['SUPABASE_URL', SUPABASE_URL],
  ['SUPABASE_ANON_KEY', SUPABASE_ANON_KEY],
  ['USER_JWT', USER_JWT],
  ['EDITOR_JWT', EDITOR_JWT],
  ['ADMIN_JWT', ADMIN_JWT],
]
  .filter(([, v]) => !v)
  .map(([k]) => k);

if (missing.length > 0) {
  console.error(`FAIL: Missing required environment variable(s): ${missing.join(', ')}`);
  process.exit(1);
}

// Verified against supabase/migrations/20261224_b_admin_security.sql & 20261224_c_accommodations.sql
const DUMMY_UUID = '00000000-0000-0000-0000-000000000001';
const PRIVATE_VIEW_COLUMNS = ['partner_id', 'verified_source', 'is_sample_data', 'listing_status'];

let passed = 0;
let failed = 0;
let skipped = 0;

function record(role, check, ok, detail) {
  if (ok) {
    passed += 1;
    console.log(`[PASS] [${role}] ${check} — ${detail}`);
  } else {
    failed += 1;
    console.error(`[FAIL] [${role}] ${check} — ${detail}`);
  }
}

function recordSkip(role, check, detail) {
  skipped += 1;
  console.log(`[SKIP] [${role}] ${check} — ${detail}`);
}

/**
 * Sends a Supabase API request.
 * When `bearerJwt` is null/omitted (anonymous requests), NO Authorization header is sent;
 * only `apikey: SUPABASE_ANON_KEY` is included so publishable keys are never treated as JWTs.
 */
async function apiFetch(path, bearerJwt, init = {}) {
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    'Content-Type': 'application/json',
    ...(init.headers ?? {}),
  };
  if (bearerJwt) {
    headers.Authorization = `Bearer ${bearerJwt}`;
  }
  const res = await fetch(`${SUPABASE_URL}${path}`, { ...init, headers });
  const raw = await res.text();
  let json = null;
  try {
    json = raw ? JSON.parse(raw) : null;
  } catch {
    json = null;
  }
  return { status: res.status, json, errCode: json?.code ?? null };
}

/**
 * Strict permission-denial check: requires HTTP 401 or 403 AND explicit PostgreSQL code 42501.
 * Rejects generic 401s or missing error codes so misconfigured auth cannot look like a PASS.
 */
function isDenied(res) {
  return (res.status === 401 || res.status === 403) && res.errCode === '42501';
}

function isOkArray(res) {
  return (res.status === 200 || res.status === 206) && Array.isArray(res.json);
}

function hasPrivateColumns(row) {
  return PRIVATE_VIEW_COLUMNS.some((col) => Object.prototype.hasOwnProperty.call(row, col));
}

function hasUnauthorizedContact(row) {
  if (row.contact_authorized === true) return false;
  const hasPhone =
    Object.prototype.hasOwnProperty.call(row, 'contact_phone') && row.contact_phone !== null;
  const hasEmail =
    Object.prototype.hasOwnProperty.call(row, 'contact_email') && row.contact_email !== null;
  return hasPhone || hasEmail;
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Looks up public.destinations.published_status via ADMIN_JWT for the given destination IDs.
 * Returns a Map(id -> published_status), or null if the lookup request fails.
 */
async function lookupDestinationStatuses(role, checkName, destinationIds) {
  const uniqueIds = [...new Set(destinationIds.filter(isNonEmptyString))];
  if (uniqueIds.length === 0) return new Map();

  const destIn = `(${uniqueIds.map(encodeURIComponent).join(',')})`;
  const res = await apiFetch(
    `/rest/v1/destinations?id=in.${destIn}&select=id,published_status`,
    ADMIN_JWT
  );
  if (!isOkArray(res)) {
    record(role, checkName, false, `status=${res.status} code=${res.errCode}`);
    return null;
  }
  return new Map(res.json.map((r) => [r.id, r.published_status]));
}

function validatePublicViewRows(role, res) {
  if (!isOkArray(res)) {
    record(role, 'GET public_accommodations', false, `status=${res.status} code=${res.errCode}`);
    return;
  }
  const leakedCol = res.json.some(hasPrivateColumns);
  const leakedContact = res.json.some(hasUnauthorizedContact);
  record(
    role,
    'GET public_accommodations (general)',
    !leakedCol && !leakedContact,
    `status=${res.status} rows=${res.json.length} privateCols=${leakedCol} unauthContact=${leakedContact}`
  );
}

async function verifyIdentityAndRole(label, token, expectAdmin, expectSuper) {
  const authRes = await apiFetch('/auth/v1/user', token);
  const userId = authRes.json?.id ?? null;
  if (authRes.status !== 200 || !userId) {
    record(label, 'Auth JWT identity', false, `status=${authRes.status}`);
    return null;
  }
  record(label, 'Auth JWT identity', true, 'status=200 uid_verified=true');

  const adminRpc = await apiFetch('/rest/v1/rpc/is_admin', token, {
    method: 'POST',
    body: JSON.stringify({ check_uid: userId }),
  });
  const superRpc = await apiFetch('/rest/v1/rpc/is_super_admin', token, {
    method: 'POST',
    body: JSON.stringify({ check_uid: userId }),
  });

  const adminOk = adminRpc.status === 200 && adminRpc.json === expectAdmin;
  const superOk = superRpc.status === 200 && superRpc.json === expectSuper;
  record(label, 'RPC is_admin(check_uid=self)', adminOk, `status=${adminRpc.status} value=${adminRpc.json}`);
  record(label, 'RPC is_super_admin(check_uid=self)', superOk, `status=${superRpc.status} value=${superRpc.json}`);

  // Phase B policy `admin_roles_select_own_or_super_admin` allows every authenticated
  // user to read their own row: [] for normal user, ['editor'] for editor, ['admin'] for admin.
  const roleRows = await apiFetch(
    `/rest/v1/admin_roles?select=role&user_id=eq.${encodeURIComponent(userId)}`,
    token
  );
  const roles = isOkArray(roleRows)
  ? roleRows.json.map((r) => r.role).sort()
  : null;
  const expectedRoles = expectSuper ? ['admin'] : expectAdmin ? ['editor'] : [];
  const rolesOk =
    Array.isArray(roles) &&
    roles.length === expectedRoles.length &&
    roles.every((r, i) => r === expectedRoles[i]);
  record(label, 'admin_roles self-membership', rolesOk, `status=${roleRows.status} roles=${JSON.stringify(roles)}`);

  return adminOk && superOk && rolesOk ? userId : null;
}

async function runPublicFixtureChecks() {
  if (!FIXTURE_PUB_MASKED_SLUG && !FIXTURE_PUB_AUTH_SLUG) {
    recordSkip(
      'FIXTURE',
      'Public view contact-masking fixtures',
      'set FIXTURE_PUB_MASKED_SLUG and FIXTURE_PUB_AUTH_SLUG to enable (never treated as PASS when omitted)'
    );
    return;
  }
  if (!FIXTURE_PUB_MASKED_SLUG || !FIXTURE_PUB_AUTH_SLUG) {
    record(
      'FIXTURE',
      'Public view contact-masking fixture config',
      false,
      'both FIXTURE_PUB_MASKED_SLUG and FIXTURE_PUB_AUTH_SLUG must be provided'
    );
    return;
  }
  if (FIXTURE_PUB_MASKED_SLUG === FIXTURE_PUB_AUTH_SLUG) {
    record(
      'FIXTURE',
      'Public view contact-masking fixture config',
      false,
      'FIXTURE_PUB_MASKED_SLUG and FIXTURE_PUB_AUTH_SLUG must be distinct slugs'
    );
    return;
  }

  const slugIn = `(${encodeURIComponent(FIXTURE_PUB_MASKED_SLUG)},${encodeURIComponent(FIXTURE_PUB_AUTH_SLUG)})`;

  // 1. Validate underlying staging fixture states via ADMIN_JWT (NEVER print phone/email values!)
  const adminRes = await apiFetch(
    `/rest/v1/accommodations?slug=in.${slugIn}&select=id,slug,destination_id,listing_status,is_verified,is_sample_data,contact_authorized,contact_phone,contact_email`,
    ADMIN_JWT
  );
  if (!isOkArray(adminRes)) {
    record('FIXTURE', 'Admin lookup of public view fixtures', false, `status=${adminRes.status} code=${adminRes.errCode}`);
    return;
  }
  const adminA = adminRes.json.find((r) => r.slug === FIXTURE_PUB_MASKED_SLUG);
  const adminB = adminRes.json.find((r) => r.slug === FIXTURE_PUB_AUTH_SLUG);

  const destMap = await lookupDestinationStatuses(
    'FIXTURE',
    'Admin lookup of public view fixture destinations',
    [adminA?.destination_id, adminB?.destination_id]
  );
  if (!destMap) return;

  const destStatusA = adminA?.destination_id ? (destMap.get(adminA.destination_id) ?? null) : null;
  const destStatusB = adminB?.destination_id ? (destMap.get(adminB.destination_id) ?? null) : null;

  const validA = Boolean(
    adminA &&
      destStatusA === 'published' &&
      adminA.listing_status === 'published' &&
      adminA.is_verified === true &&
      adminA.is_sample_data === false &&
      adminA.contact_authorized === false &&
      isNonEmptyString(adminA.contact_phone) &&
      isNonEmptyString(adminA.contact_email)
  );
  const validB = Boolean(
    adminB &&
      destStatusB === 'published' &&
      adminB.listing_status === 'published' &&
      adminB.is_verified === true &&
      adminB.is_sample_data === false &&
      adminB.contact_authorized === true &&
      isNonEmptyString(adminB.contact_phone) &&
      isNonEmptyString(adminB.contact_email)
  );

  record(
    'FIXTURE',
    'Fixture A underlying state (masked, contacts populated, destination published)',
    validA,
    validA
      ? 'valid (dest=published)'
      : `missing or invalid (destStatus=${destStatusA ?? 'missing'}; requires destination published, stay published/verified/non-sample, contact_authorized=false, non-empty phone & email)`
  );
  record(
    'FIXTURE',
    'Fixture B underlying state (authorized, contacts populated, destination published)',
    validB,
    validB
      ? 'valid (dest=published)'
      : `missing or invalid (destStatus=${destStatusB ?? 'missing'}; requires destination published, stay published/verified/non-sample, contact_authorized=true, non-empty phone & email)`
  );
  if (!validA || !validB) return;

  // 2. Query BOTH fixtures explicitly as ANON through public.public_accommodations
  const pubRes = await apiFetch(`/rest/v1/public_accommodations?slug=in.${slugIn}&select=*`, null);
  if (!isOkArray(pubRes)) {
    record('ANON', 'GET public_accommodations fixtures', false, `status=${pubRes.status} code=${pubRes.errCode}`);
    return;
  }

  const pubA = pubRes.json.find((r) => r.slug === FIXTURE_PUB_MASKED_SLUG);
  const pubB = pubRes.json.find((r) => r.slug === FIXTURE_PUB_AUTH_SLUG);

  record(
    'ANON',
    'Both public view fixtures returned',
    pubRes.json.length === 2 && Boolean(pubA) && Boolean(pubB),
    `status=${pubRes.status} rows=${pubRes.json.length}`
  );
  record(
    'ANON',
    'Public view fixtures exclude private columns',
    Boolean(pubA && pubB && !hasPrivateColumns(pubA) && !hasPrivateColumns(pubB)),
    `fixtureA_privateCols=${pubA ? hasPrivateColumns(pubA) : 'missing'} fixtureB_privateCols=${pubB ? hasPrivateColumns(pubB) : 'missing'}`
  );
  record(
    'ANON',
    'Fixture A masks unauthorized contact_phone & contact_email',
    Boolean(
      pubA &&
        Object.prototype.hasOwnProperty.call(pubA, 'contact_phone') &&
        pubA.contact_phone === null &&
        Object.prototype.hasOwnProperty.call(pubA, 'contact_email') &&
        pubA.contact_email === null
    ),
    pubA
      ? `phoneIsNull=${pubA.contact_phone === null} emailIsNull=${pubA.contact_email === null}`
      : 'fixture A missing'
  );
  record(
    'ANON',
    'Fixture B exposes expected authorized contacts (values redacted)',
    Boolean(
      pubB &&
        pubB.contact_authorized === true &&
        pubB.contact_phone === adminB.contact_phone &&
        pubB.contact_email === adminB.contact_email
    ),
    pubB
      ? `phoneMatches=${pubB.contact_phone === adminB.contact_phone} emailMatches=${pubB.contact_email === adminB.contact_email}`
      : 'fixture B missing'
  );
}

async function runImageVisibilityFixtureChecks() {
  const vals = [FIXTURE_IMG_PUBLIC_ID, FIXTURE_IMG_DRAFT_ID, FIXTURE_IMG_SAMPLE_ID];
  const providedCount = vals.filter(Boolean).length;
  if (providedCount === 0) {
    recordSkip(
      'FIXTURE',
      'Anonymous image visibility fixtures',
      'set FIXTURE_IMG_PUBLIC_ID, FIXTURE_IMG_DRAFT_ID, and FIXTURE_IMG_SAMPLE_ID to enable (never treated as PASS when omitted)'
    );
    return;
  }
  if (providedCount !== 3) {
    record(
      'FIXTURE',
      'Anonymous image visibility fixture config',
      false,
      'all 3 image fixture env vars must be provided together'
    );
    return;
  }
  if (new Set(vals).size !== 3) {
    record(
      'FIXTURE',
      'Anonymous image visibility fixture config',
      false,
      'FIXTURE_IMG_PUBLIC_ID, FIXTURE_IMG_DRAFT_ID, and FIXTURE_IMG_SAMPLE_ID must be 3 distinct UUIDs'
    );
    return;
  }

  // 1. Verify all 3 image rows exist and match expected parent states via ADMIN_JWT
  const imgIn = `(${vals.map(encodeURIComponent).join(',')})`;
  const adminImgs = await apiFetch(
    `/rest/v1/accommodation_images?id=in.${imgIn}&select=id,accommodation_id`,
    ADMIN_JWT
  );
  if (!isOkArray(adminImgs)) {
    record('FIXTURE', 'Admin lookup of image fixtures', false, `status=${adminImgs.status} code=${adminImgs.errCode}`);
    return;
  }
  const byImgId = new Map(adminImgs.json.map((r) => [r.id, r.accommodation_id]));
  const allExist = vals.every((id) => byImgId.has(id));
  record(
    'FIXTURE',
    'All 3 image fixture rows exist',
    allExist,
    `found=${adminImgs.json.length}/3`
  );
  if (!allExist) return;

  const accIds = [...new Set(vals.map((id) => byImgId.get(id)))];
  const accIn = `(${accIds.map(encodeURIComponent).join(',')})`;
  const adminAccs = await apiFetch(
    `/rest/v1/accommodations?id=in.${accIn}&select=id,destination_id,listing_status,is_verified,is_sample_data`,
    ADMIN_JWT
  );
  if (!isOkArray(adminAccs)) {
    record('FIXTURE', 'Admin lookup of image parent accommodations', false, `status=${adminAccs.status} code=${adminAccs.errCode}`);
    return;
  }
  const accMap = new Map(adminAccs.json.map((r) => [r.id, r]));
  const pubParent = accMap.get(byImgId.get(FIXTURE_IMG_PUBLIC_ID));
  const draftParent = accMap.get(byImgId.get(FIXTURE_IMG_DRAFT_ID));
  const sampleParent = accMap.get(byImgId.get(FIXTURE_IMG_SAMPLE_ID));

  const destMap = await lookupDestinationStatuses(
    'FIXTURE',
    'Admin lookup of public image fixture destination',
    [pubParent?.destination_id]
  );
  if (!destMap) return;

  const pubDestStatus = pubParent?.destination_id ? (destMap.get(pubParent.destination_id) ?? null) : null;

  const parentsValid = Boolean(
    pubParent &&
      pubDestStatus === 'published' &&
      pubParent.listing_status === 'published' &&
      pubParent.is_verified === true &&
      pubParent.is_sample_data === false &&
      draftParent &&
      draftParent.listing_status === 'draft' &&
      sampleParent &&
      sampleParent.is_sample_data === true
  );
  record(
    'FIXTURE',
    'Image fixture parent states valid (public/dest-published, draft, sample)',
    parentsValid,
    parentsValid
      ? 'verified (public dest=published)'
      : `parent stays/destination do not match expected states (pubDestStatus=${pubDestStatus ?? 'missing'})`
  );
  if (!parentsValid) return;

  // 2. Explicit ANON checks per image UUID (never rely on generic limited query)
  const pubRes = await apiFetch(`/rest/v1/accommodation_images?id=eq.${encodeURIComponent(FIXTURE_IMG_PUBLIC_ID)}&select=id`, null);
  record(
    'ANON',
    'Public accommodation image visible',
    pubRes.status === 200 && Array.isArray(pubRes.json) && pubRes.json.length === 1 && pubRes.json[0].id === FIXTURE_IMG_PUBLIC_ID,
    `status=${pubRes.status} rows=${pubRes.json?.length ?? 'err'}`
  );

  const draftRes = await apiFetch(`/rest/v1/accommodation_images?id=eq.${encodeURIComponent(FIXTURE_IMG_DRAFT_ID)}&select=id`, null);
  record(
    'ANON',
    'Draft accommodation image hidden',
    draftRes.status === 200 && Array.isArray(draftRes.json) && draftRes.json.length === 0,
    `status=${draftRes.status} rows=${draftRes.json?.length ?? 'err'}`
  );

  const sampleRes = await apiFetch(`/rest/v1/accommodation_images?id=eq.${encodeURIComponent(FIXTURE_IMG_SAMPLE_ID)}&select=id`, null);
  record(
    'ANON',
    'Sample accommodation image hidden',
    sampleRes.status === 200 && Array.isArray(sampleRes.json) && sampleRes.json.length === 0,
    `status=${sampleRes.status} rows=${sampleRes.json?.length ?? 'err'}`
  );
}

async function runOptionalWriteTests() {
  if (process.env.RUN_WRITE_TESTS !== '1') {
    recordSkip('WRITE', 'Optional editor write tests', 'disabled by default (set RUN_WRITE_TESTS=1 on staging with disposable draft)');
    return;
  }

  const draftId = process.env.DISPOSABLE_TEST_DRAFT_ID?.trim();
  const confirm = process.env.DISPOSABLE_TEST_CONFIRM;
  if (!draftId || confirm !== 'I_CONFIRM_DISPOSABLE_DRAFT') {
    record(
      'WRITE',
      'Disposable draft guard',
      false,
      'RUN_WRITE_TESTS=1 requires DISPOSABLE_TEST_DRAFT_ID and DISPOSABLE_TEST_CONFIRM=I_CONFIRM_DISPOSABLE_DRAFT'
    );
    return;
  }

  const checkRes = await apiFetch(
    `/rest/v1/accommodations?id=eq.${encodeURIComponent(draftId)}&select=id,slug,listing_status,is_sample_data,is_verified,is_sponsored,is_featured,contact_authorized,last_verified_at,verified_source,partner_id`,
    ADMIN_JWT
  );
  const row = isOkArray(checkRes) ? checkRes.json[0] : null;
  const safeDisposable = Boolean(
    row &&
      typeof row.slug === 'string' &&
      row.slug.startsWith('disposable-test-') &&
      row.listing_status === 'draft' &&
      row.is_sample_data === false &&
      row.is_verified === false &&
      row.is_sponsored === false &&
      row.is_featured === false &&
      row.contact_authorized === false &&
      row.last_verified_at === null &&
      row.verified_source === null &&
      row.partner_id === null
  );

  if (!safeDisposable) {
    record(
      'WRITE',
      'Refuse non-disposable record',
      false,
      'Target must have slug starting with "disposable-test-", listing_status=draft, is_sample_data=false, is_verified=false, is_sponsored=false, is_featured=false, contact_authorized=false, last_verified_at=null, verified_source=null, partner_id=null'
    );
    return;
  }

  // A. Positive editor write: ordinary field (`description`)
  const expectedDesc = `Staging editor REST verification ${Date.now()}`;
  const posRes = await apiFetch(
    `/rest/v1/accommodations?id=eq.${encodeURIComponent(draftId)}&select=id,description`,
    EDITOR_JWT,
    {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ description: expectedDesc }),
    }
  );
  const posRow = isOkArray(posRes) ? posRes.json[0] : null;
  const posMatched = Boolean(posRow && posRow.description === expectedDesc);
  record(
    'EDITOR',
    'PATCH ordinary field (description) allowed on disposable draft',
    posRes.status === 200 && posMatched,
    `status=${posRes.status} code=${posRes.errCode} matched=${posMatched}`
  );

  // B. Negative editor write: ONLY `is_sponsored: true` so CHECK constraints cannot mask guard failure
  const negRes = await apiFetch(
    `/rest/v1/accommodations?id=eq.${encodeURIComponent(draftId)}`,
    EDITOR_JWT,
    {
      method: 'PATCH',
      body: JSON.stringify({ is_sponsored: true }),
    }
  );
  const blocked = isDenied(negRes);
  record(
    'EDITOR',
    'PATCH is_sponsored=true denied (42501)',
    blocked,
    `status=${negRes.status} code=${negRes.errCode}`
  );

  // C. Re-read disposable record as SUPER-ADMIN and verify final values
  const verifyRes = await apiFetch(
    `/rest/v1/accommodations?id=eq.${encodeURIComponent(draftId)}&select=id,description,listing_status,is_sample_data,is_verified,is_sponsored,is_featured,contact_authorized`,
    ADMIN_JWT
  );
  const finalRow = verifyRes.status === 200 && Array.isArray(verifyRes.json) ? verifyRes.json[0] : null;
  const finalStateOk = Boolean(
    finalRow &&
      finalRow.description === expectedDesc &&
      finalRow.listing_status === 'draft' &&
      finalRow.is_sample_data === false &&
      finalRow.is_verified === false &&
      finalRow.is_sponsored === false &&
      finalRow.is_featured === false &&
      finalRow.contact_authorized === false
  );
  record(
    'ADMIN',
    'Re-read disposable draft final state',
    finalStateOk,
    finalRow
      ? `descUpdated=${finalRow.description === expectedDesc} is_sponsored=${finalRow.is_sponsored} listing_status=${finalRow.listing_status} is_verified=${finalRow.is_verified} is_featured=${finalRow.is_featured} is_sample_data=${finalRow.is_sample_data} contact_authorized=${finalRow.contact_authorized}`
      : `status=${verifyRes.status} row=missing`
  );

  if (!blocked || !finalStateOk) {
    console.error(
      'RECOVERY NEEDED: Unexpected write or state mismatch on disposable record. Reset via SQL Editor as super-admin immediately (see header comments).'
    );
  }
}

async function main() {
  // 1. Verify all 3 real JWT identities & roles BEFORE running endpoint checks
  const userId = await verifyIdentityAndRole('USER', USER_JWT, false, false);
  const editorId = await verifyIdentityAndRole('EDITOR', EDITOR_JWT, true, false);
  const adminId = await verifyIdentityAndRole('ADMIN', ADMIN_JWT, true, true);

  const distinct =
    userId && editorId && adminId && userId !== editorId && userId !== adminId && editorId !== adminId;
  record('SETUP', '3 distinct real accounts', Boolean(distinct), distinct ? 'verified' : 'invalid or duplicate accounts');
  if (!distinct) {
    console.error(`\nAborting endpoint checks due to invalid/duplicate role accounts. PASS=${passed} FAIL=${failed} SKIP=${skipped}`);
    process.exit(1);
  }

  // Detect whether optional public.partner_inquiries table is deployed in this schema.
  // Treat it as available ONLY when the probe returns HTTP 200 with an array response.
  const piProbe = await apiFetch('/rest/v1/partner_inquiries?select=id&limit=1', ADMIN_JWT);
  const hasPartnerInquiries = piProbe.status === 200 && Array.isArray(piProbe.json);
  if (piProbe.status === 404 && piProbe.errCode === 'PGRST205') {
    recordSkip('SCHEMA', 'Optional table partner_inquiries', 'not deployed (404 PGRST205); skipping partner_inquiries endpoint checks');
  } else {
    record('SCHEMA', 'Optional table partner_inquiries', hasPartnerInquiries, `status=${piProbe.status} code=${piProbe.errCode}`);
  }

  // 2. ANONYMOUS checks (read-only; apikey header ONLY, no Authorization Bearer header)
  validatePublicViewRows('ANON', await apiFetch('/rest/v1/public_accommodations?select=*&limit=5', null));
  for (const tbl of ['accommodations', 'partners']) {
    const r = await apiFetch(`/rest/v1/${tbl}?select=id&limit=1`, null);
    record('ANON', `GET ${tbl} denied (42501)`, isDenied(r), `status=${r.status} code=${r.errCode}`);
  }
  const anonImgs = await apiFetch('/rest/v1/accommodation_images?select=id&limit=5', null);
  record('ANON', 'GET accommodation_images (general)', isOkArray(anonImgs), `status=${anonImgs.status} rows=${anonImgs.json?.length ?? 'err'}`);

  // Exact SQL parameter name verified in 20261224_b_admin_security.sql: check_uid
  const anonSuper = await apiFetch('/rest/v1/rpc/is_super_admin', null, {
    method: 'POST',
    body: JSON.stringify({ check_uid: DUMMY_UUID }),
  });
  record('ANON', 'RPC is_super_admin(check_uid) denied (42501)', isDenied(anonSuper), `status=${anonSuper.status} code=${anonSuper.errCode}`);

  const anonDraftHelper = await apiFetch('/rest/v1/rpc/is_accommodation_draft_editable', null, {
    method: 'POST',
    body: JSON.stringify({ check_acc_id: DUMMY_UUID }),
  });
  record('ANON', 'RPC is_accommodation_draft_editable denied (42501)', isDenied(anonDraftHelper), `status=${anonDraftHelper.status} code=${anonDraftHelper.errCode}`);

  // 3. Explicit staging fixture checks (contact masking & per-image visibility)
  await runPublicFixtureChecks();
  await runImageVisibilityFixtureChecks();

  // 4. NORMAL USER checks (read-only)
  validatePublicViewRows('USER', await apiFetch('/rest/v1/public_accommodations?select=*&limit=5', USER_JWT));
  for (const tbl of ['accommodations', 'partners']) {
    const r = await apiFetch(`/rest/v1/${tbl}?select=id&limit=5`, USER_JWT);
    record(
      'USER',
      `GET ${tbl} empty`,
      r.status === 200 && Array.isArray(r.json) && r.json.length === 0,
      `status=${r.status} rows=${r.json?.length ?? 'err'}`
    );
  }
  const userDraftHelper = await apiFetch('/rest/v1/rpc/is_accommodation_draft_editable', USER_JWT, {
    method: 'POST',
    body: JSON.stringify({ check_acc_id: DUMMY_UUID }),
  });
  record(
    'USER',
    'RPC is_accommodation_draft_editable = false',
    userDraftHelper.status === 200 && userDraftHelper.json === false,
    `status=${userDraftHelper.status} value=${userDraftHelper.json}`
  );

  // 5. EDITOR checks (read-only)
  validatePublicViewRows('EDITOR', await apiFetch('/rest/v1/public_accommodations?select=*&limit=5', EDITOR_JWT));
  const edAcc = await apiFetch('/rest/v1/accommodations?select=id,listing_status,is_sample_data&limit=5', EDITOR_JWT);
  record('EDITOR', 'GET accommodations (CMS)', isOkArray(edAcc), `status=${edAcc.status} rows=${edAcc.json?.length ?? 'err'}`);
  for (const tbl of ['partners', 'admin_audit_logs']) {
    const r = await apiFetch(`/rest/v1/${tbl}?select=id&limit=5`, EDITOR_JWT);
    record(
      'EDITOR',
      `GET ${tbl} empty`,
      r.status === 200 && Array.isArray(r.json) && r.json.length === 0,
      `status=${r.status} rows=${r.json?.length ?? 'err'}`
    );
  }
  if (hasPartnerInquiries) {
    const edPi = await apiFetch('/rest/v1/partner_inquiries?select=id&limit=5', EDITOR_JWT);
    record(
      'EDITOR',
      'GET partner_inquiries empty',
      edPi.status === 200 && Array.isArray(edPi.json) && edPi.json.length === 0,
      `status=${edPi.status} rows=${edPi.json?.length ?? 'err'}`
    );
  }
  const edImgs = await apiFetch('/rest/v1/accommodation_images?select=id&limit=5', EDITOR_JWT);
  record('EDITOR', 'GET accommodation_images', isOkArray(edImgs), `status=${edImgs.status} rows=${edImgs.json?.length ?? 'err'}`);

  // 6. SUPER-ADMIN checks (read-only; never selects contact_email/contact_phone on listing checks)
  validatePublicViewRows('ADMIN', await apiFetch('/rest/v1/public_accommodations?select=*&limit=5', ADMIN_JWT));
  const adminTargets = [
    ['accommodations', 'id,listing_status,is_sample_data'],
    ['partners', 'id,status'],
    ['accommodation_images', 'id'],
    ['admin_audit_logs', 'id,action'],
  ];
  if (hasPartnerInquiries) {
    adminTargets.push(['partner_inquiries', 'id,status']);
  }
  for (const [tbl, cols] of adminTargets) {
    const r = await apiFetch(`/rest/v1/${tbl}?select=${cols}&limit=5`, ADMIN_JWT);
    record('ADMIN', `GET ${tbl}`, isOkArray(r), `status=${r.status} rows=${r.json?.length ?? 'err'}`);
  }

  // 7. Optional editor positive + negative write test (disabled by default; disposable staging draft ONLY)
  await runOptionalWriteTests();

  console.log(`\nSummary: PASS=${passed} FAIL=${failed} SKIP=${skipped}`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('FATAL:', err instanceof Error ? err.message : 'Unexpected error');
  process.exit(1);
});
