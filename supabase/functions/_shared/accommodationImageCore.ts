// ============================================================================
// TripNest — Phase C Batch 2C (C3): Pure Edge Function Core
//            (Zero external npm imports; testable in both Deno and Node)
// ============================================================================

export const ACCOMMODATION_IMAGES_BUCKET = 'accommodation-images' as const;
export const MAX_ACCOMMODATION_IMAGE_BYTES = 5_242_880; // 5 MiB exact
export const MAX_MULTIPART_OVERHEAD_BYTES = 256 * 1024; // 256 KiB envelope headroom
export const MAX_UPLOAD_REQUEST_BYTES =
  MAX_ACCOMMODATION_IMAGE_BYTES + MAX_MULTIPART_OVERHEAD_BYTES;
export const DEFAULT_SIGNED_URL_TTL_SECONDS = 300; // 5 minutes, ephemeral

export type ImageExtension = 'jpg' | 'png' | 'webp' | 'avif';
export type ImageMimeType = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif';

export const ALLOWED_IMAGE_MIMES: readonly ImageMimeType[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
];

export const CANONICAL_LOWER_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const AVIF_BRANDS = new Set(['avif', 'avis']);
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

export function isCanonicalLowerUuid(value: string): boolean {
  return CANONICAL_LOWER_UUID_RE.test(value);
}

export function buildCanonicalStoragePath(
  accommodationId: string,
  objectId: string,
  ext: ImageExtension
): string | null {
  if (!isCanonicalLowerUuid(accommodationId) || !isCanonicalLowerUuid(objectId)) {
    return null;
  }
  return `${accommodationId}/${objectId}.${ext}`;
}

function readAsciiSlice(bytes: Uint8Array, start: number, length: number): string {
  let out = '';
  const end = Math.min(bytes.length, start + length);
  for (let i = start; i < end; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) >>> 0) +
    (bytes[offset + 1] << 16) +
    (bytes[offset + 2] << 8) +
    bytes[offset + 3]
  );
}

export function looksLikeSvgBytes(bytes: Uint8Array): boolean {
  const sampleLen = Math.min(bytes.length, 512);
  if (sampleLen === 0) return false;
  let start = 0;
  if (sampleLen >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    start = 3;
  }
  let prefix = readAsciiSlice(bytes, start, sampleLen - start).toLowerCase();
  for (let iter = 0; iter < 16; iter++) {
    prefix = prefix.trimStart();
    if (prefix.startsWith('<?')) {
      const end = prefix.indexOf('?>');
      if (end === -1) return false;
      prefix = prefix.slice(end + 2);
      continue;
    }
    if (prefix.startsWith('<!--')) {
      const end = prefix.indexOf('-->');
      if (end === -1) return false;
      prefix = prefix.slice(end + 3);
      continue;
    }
    break;
  }
  if (prefix.startsWith('<svg')) {
    const next = prefix[4];
    return next === undefined || /[\s>/]/.test(next);
  }
  return prefix.startsWith('<!doctype svg');
}

export function detectAccommodationImageSignature(
  bytes: Uint8Array
): { ext: ImageExtension; mimeType: ImageMimeType } | null {
  if (bytes.length === 0) return null;
  if (looksLikeSvgBytes(bytes)) return null;

  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: 'jpg', mimeType: 'image/jpeg' };
  }
  if (
    bytes.length >= PNG_SIGNATURE.length &&
    PNG_SIGNATURE.every((b, idx) => bytes[idx] === b)
  ) {
    return { ext: 'png', mimeType: 'image/png' };
  }
  if (
    bytes.length >= 12 &&
    readAsciiSlice(bytes, 0, 4) === 'RIFF' &&
    readAsciiSlice(bytes, 8, 4) === 'WEBP'
  ) {
    return { ext: 'webp', mimeType: 'image/webp' };
  }
  if (bytes.length >= 16 && readAsciiSlice(bytes, 4, 4) === 'ftyp') {
    const boxSize = readUint32BE(bytes, 0);
    if (
      boxSize < 16 ||
      boxSize > MAX_ACCOMMODATION_IMAGE_BYTES ||
      boxSize > bytes.length ||
      (boxSize - 16) % 4 !== 0
    ) {
      return null;
    }
    const majorBrand = readAsciiSlice(bytes, 8, 4);
    if (AVIF_BRANDS.has(majorBrand)) {
      return { ext: 'avif', mimeType: 'image/avif' };
    }
    for (let offset = 16; offset + 4 <= boxSize; offset += 4) {
      const brand = readAsciiSlice(bytes, offset, 4);
      if (AVIF_BRANDS.has(brand)) {
        return { ext: 'avif', mimeType: 'image/avif' };
      }
    }
    return null;
  }
  return null;
}

export function validateAccommodationImageBytes(input: {
  bytes: Uint8Array;
  fileName?: string;
  declaredMimeType?: string | null;
}):
  | { ok: true; ext: ImageExtension; mimeType: ImageMimeType; sizeBytes: number }
  | { ok: false; error: string } {
  const actualSizeBytes = input.bytes.byteLength;
  if (actualSizeBytes === 0) {
    return { ok: false, error: 'Image file must be non-empty.' };
  }
  if (actualSizeBytes > MAX_ACCOMMODATION_IMAGE_BYTES) {
    return {
      ok: false,
      error: `Image file exceeds the ${MAX_ACCOMMODATION_IMAGE_BYTES.toLocaleString('en-US')} byte (5 MiB) limit.`,
    };
  }
  const trimmedName = (input.fileName ?? '').trim().toLowerCase();
  if (trimmedName.endsWith('.svg') || trimmedName.endsWith('.svgz')) {
    return { ok: false, error: 'SVG images are not allowed.' };
  }
  const normalizedMime = (input.declaredMimeType ?? '').trim().toLowerCase();
  if (normalizedMime && (normalizedMime === 'image/svg+xml' || normalizedMime.includes('svg'))) {
    return { ok: false, error: 'SVG images are not allowed.' };
  }
  if (normalizedMime && !(ALLOWED_IMAGE_MIMES as readonly string[]).includes(normalizedMime)) {
    return {
      ok: false,
      error: `Unsupported image type "${normalizedMime}". Allowed: JPEG, PNG, WebP, AVIF.`,
    };
  }
  if (looksLikeSvgBytes(input.bytes)) {
    return { ok: false, error: 'SVG content is not allowed, even if renamed.' };
  }
  const detected = detectAccommodationImageSignature(input.bytes);
  if (!detected) {
    return {
      ok: false,
      error: 'Unsupported or invalid image signature. Allowed formats: JPEG, PNG, WebP, AVIF.',
    };
  }
  if (normalizedMime && normalizedMime !== detected.mimeType) {
    return {
      ok: false,
      error: `Declared MIME type (${normalizedMime}) does not match actual image signature (${detected.mimeType}).`,
    };
  }
  return {
    ok: true,
    ext: detected.ext,
    mimeType: detected.mimeType,
    sizeBytes: actualSizeBytes,
  };
}

export class PayloadTooLargeError extends Error {
  constructor(message = 'Request body exceeds maximum allowed size.') {
    super(message);
    this.name = 'PayloadTooLargeError';
  }
}

/**
 * Reads a ReadableStream strictly up to `maxBytes`, aborting/canceling the stream
 * immediately once the cumulative byte count exceeds `maxBytes`.
 */
export async function readStreamBounded(
  stream: ReadableStream<Uint8Array>,
  maxBytes: number
): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel('Payload exceeds limit').catch(() => {});
        throw new PayloadTooLargeError(
          `Request body exceeded the ${maxBytes.toLocaleString('en-US')} byte limit.`
        );
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

export function timingSafeEqualAscii(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    const ca = i < a.length ? a.charCodeAt(i) : 0;
    const cb = i < b.length ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

function jsonResponse(body: Record<string, unknown>, status: number, corsHeaders: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

export function buildCorsHeaders(allowedOrigin?: string | null): Record<string, string> {
  const origin = allowedOrigin?.trim() || '*';
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
    'access-control-allow-methods': 'POST, OPTIONS',
  };
}

// ============================================================================
// Upload Orchestrator
// ============================================================================

export interface CallerIdentity {
  userId: string;
  accessToken: string;
}

export type StorageUploadOutcome =
  | { ok: true }
  | { ok: false; kind: 'definite_reject' | 'ambiguous'; error: string };

export type MetadataInsertOutcome =
  | { ok: true; row: Record<string, unknown> }
  | { ok: false; kind: 'definite_reject' | 'ambiguous'; error: string };

export interface UploadHandlerDeps {
  allowedOrigin?: string | null;
  authenticateCaller: (bearerToken: string) => Promise<CallerIdentity | null>;
  checkAccommodationEligibility: (
    caller: CallerIdentity,
    accommodationId: string
  ) => Promise<{ allowed: true; isSuperAdmin: boolean } | { allowed: false; status: 403 | 404 | 500; error: string }>;
  createUploadIntent: (input: {
    accommodationId: string;
    storagePath: string;
    mimeType: ImageMimeType;
    fileSizeBytes: number;
    createdBy: string;
  }) => Promise<{ ok: true; intentId: string } | { ok: false; error: string }>;
  markIntentFailedDefinite: (intentId: string, error: string) => Promise<void>;
  abandonIntentAndEnqueue: (intentId: string, error: string) => Promise<{ ok: boolean }>;
  uploadToStorage: (input: {
    bucketId: typeof ACCOMMODATION_IMAGES_BUCKET;
    storagePath: string;
    bytes: Uint8Array;
    contentType: ImageMimeType;
    upsert: false;
  }) => Promise<StorageUploadOutcome>;
  insertImageRowAsCaller: (
    caller: CallerIdentity,
    row: {
      accommodation_id: string;
      image_url: null;
      storage_path: string;
      mime_type: ImageMimeType;
      file_size_bytes: number;
      caption: string | null;
      source_name: string;
      usage_rights: string;
      display_order: number;
    }
  ) => Promise<MetadataInsertOutcome>;
  createSignedPreviewUrl: (
    bucketId: typeof ACCOMMODATION_IMAGES_BUCKET,
    storagePath: string,
    ttlSeconds: number
  ) => Promise<string | null>;
  generateUuid: () => string;
}

export async function handleUploadAccommodationImage(
  req: Request,
  deps: UploadHandlerDeps
): Promise<Response> {
  const corsHeaders = buildCorsHeaders(deps.allowedOrigin);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405, corsHeaders);
  }

  const authHeader = req.headers.get('authorization') ?? '';
  const bearerMatch = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!bearerMatch) {
    return jsonResponse({ error: 'Missing Authorization bearer token.' }, 401, corsHeaders);
  }
  const caller = await deps.authenticateCaller(bearerMatch[1].trim());
  if (!caller) {
    return jsonResponse({ error: 'Invalid or expired authentication token.' }, 401, corsHeaders);
  }

  const contentType = req.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('multipart/form-data')) {
    return jsonResponse({ error: 'Expected multipart/form-data upload.' }, 415, corsHeaders);
  }

  const contentLengthHeader = req.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_UPLOAD_REQUEST_BYTES) {
      return jsonResponse({ error: 'Upload request exceeds maximum allowed size.' }, 413, corsHeaders);
    }
  }

  if (!req.body) {
    return jsonResponse({ error: 'Empty request body.' }, 400, corsHeaders);
  }

  let boundedBytes: Uint8Array;
  try {
    boundedBytes = await readStreamBounded(req.body, MAX_UPLOAD_REQUEST_BYTES);
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      return jsonResponse({ error: err.message }, 413, corsHeaders);
    }
    return jsonResponse({ error: 'Could not read upload stream.' }, 400, corsHeaders);
  }

  let formData: FormData;
  try {
    const bodyCopy = new Uint8Array(boundedBytes.byteLength);
    bodyCopy.set(boundedBytes);
    formData = await new Response(bodyCopy, {
      headers: { 'content-type': contentType },
    }).formData();
  } catch {
    return jsonResponse({ error: 'Malformed multipart/form-data payload.' }, 400, corsHeaders);
  }

  const accommodationId = String(formData.get('accommodationId') ?? '').trim();
  const caption = String(formData.get('caption') ?? '').trim();
  const sourceName = String(formData.get('sourceName') ?? '').trim();
  const usageRights = String(formData.get('usageRights') ?? '').trim();
  const rawOrder = String(formData.get('displayOrder') ?? '').trim();
  const displayOrder = rawOrder ? Number(rawOrder) : Number.NaN;
  const fileEntry = formData.get('file');

  if (!isCanonicalLowerUuid(accommodationId)) {
    return jsonResponse(
      { error: 'accommodationId must be a canonical lowercase UUID.' },
      400,
      corsHeaders
    );
  }
  if (!sourceName) {
    return jsonResponse({ error: 'Source name is required for licensing compliance.' }, 400, corsHeaders);
  }
  if (!usageRights) {
    return jsonResponse({ error: 'Usage rights are required for licensing compliance.' }, 400, corsHeaders);
  }
  if (!Number.isFinite(displayOrder) || !Number.isInteger(displayOrder) || displayOrder < 0) {
    return jsonResponse({ error: 'Display order must be a non-negative integer.' }, 400, corsHeaders);
  }
  if (!(fileEntry instanceof File)) {
    return jsonResponse({ error: 'Image file field "file" is required.' }, 400, corsHeaders);
  }

  // Enforce CMS role & draft/non-sample eligibility server-side before creating any intent or uploading
  const eligibility = await deps.checkAccommodationEligibility(caller, accommodationId);
  if (!eligibility.allowed) {
    return jsonResponse({ error: eligibility.error }, eligibility.status, corsHeaders);
  }

  const fileBytes = new Uint8Array(await fileEntry.arrayBuffer());
  // Multipart FormData serializers (browsers, undici, Deno) rewrite empty File.type to
  // "application/octet-stream". Treat that generic binary marker as absent here so
  // empty File.type uploads remain accepted ONLY when magic bytes prove a supported format.
  const rawPartMime = (fileEntry.type ?? '').trim().toLowerCase();
  const effectiveDeclaredMime =
    rawPartMime === 'application/octet-stream' ? '' : fileEntry.type;
  const validation = validateAccommodationImageBytes({
    bytes: fileBytes,
    fileName: fileEntry.name,
    declaredMimeType: effectiveDeclaredMime,
  });
  if (!validation.ok) {
    const status = fileBytes.byteLength > MAX_ACCOMMODATION_IMAGE_BYTES ? 413 : 400;
    return jsonResponse({ error: validation.error }, status, corsHeaders);
  }

  const objectId = deps.generateUuid().toLowerCase();
  const storagePath = buildCanonicalStoragePath(accommodationId, objectId, validation.ext);
  if (!storagePath) {
    return jsonResponse({ error: 'Could not construct canonical storage path.' }, 500, corsHeaders);
  }

  // 1. Create durable upload intent BEFORE writing to Storage
  const intentRes = await deps.createUploadIntent({
    accommodationId,
    storagePath,
    mimeType: validation.mimeType,
    fileSizeBytes: validation.sizeBytes,
    createdBy: caller.userId,
  });
  if (!intentRes.ok) {
    return jsonResponse({ error: intentRes.error }, 500, corsHeaders);
  }

  // 2. Upload immutable object via service_role (upsert: false, hardcoded bucket)
  const uploadRes = await deps.uploadToStorage({
    bucketId: ACCOMMODATION_IMAGES_BUCKET,
    storagePath,
    bytes: fileBytes,
    contentType: validation.mimeType,
    upsert: false,
  });
  if (!uploadRes.ok) {
    if (uploadRes.kind === 'definite_reject') {
      // Storage definitely rejected before writing -> mark intent failed_definite
      await deps.markIntentFailedDefinite(intentRes.intentId, uploadRes.error).catch(() => {});
      return jsonResponse({ error: uploadRes.error }, 400, corsHeaders);
    }
    // Ambiguous failure (timeout/5xx/network): leave intent 'uploading' for 15-min reconciler
    return jsonResponse(
      {
        error:
          'Upload outcome could not be confirmed. If an object was created, background reconciliation will clean it up after the grace period.',
      },
      502,
      corsHeaders
    );
  }

  // 3. Insert metadata row using the CALLER JWT so auth.uid() audit attribution records the real actor
  const insertRes = await deps.insertImageRowAsCaller(caller, {
    accommodation_id: accommodationId,
    image_url: null,
    storage_path: storagePath,
    mime_type: validation.mimeType,
    file_size_bytes: validation.sizeBytes,
    caption: caption || null,
    source_name: sourceName,
    usage_rights: usageRights,
    display_order: displayOrder,
  });

  if (!insertRes.ok) {
    if (insertRes.kind === 'definite_reject') {
      // Definite DB rejection: atomically abandon intent + enqueue cleanup
      const enqueueRes = await deps
        .abandonIntentAndEnqueue(intentRes.intentId, insertRes.error)
        .catch(() => ({ ok: false }));
      return jsonResponse(
        {
          error: insertRes.error,
          cleanupQueued: enqueueRes.ok,
          reconciliationPending: !enqueueRes.ok,
        },
        403,
        corsHeaders
      );
    }
    // Ambiguous DB timeout/5xx: NEVER enqueue immediate deletion; let 15-min reconciler recheck live rows
    return jsonResponse(
      {
        error:
          'Image upload succeeded, but saving metadata timed out. Please refresh the gallery before retrying; background reconciliation will clean up any unlinked file after the grace period.',
        cleanupQueued: false,
        reconciliationPending: true,
      },
      504,
      corsHeaders
    );
  }

  // 4. Optional ephemeral signed preview URL (300s TTL, NEVER persisted in DB)
  const signedUrl = await deps
    .createSignedPreviewUrl(
      ACCOMMODATION_IMAGES_BUCKET,
      storagePath,
      DEFAULT_SIGNED_URL_TTL_SECONDS
    )
    .catch(() => null);

  return jsonResponse(
    {
      image: insertRes.row,
      signedUrl,
      signedUrlExpiresInSeconds: signedUrl ? DEFAULT_SIGNED_URL_TTL_SECONDS : null,
    },
    201,
    corsHeaders
  );
}

// ============================================================================
// Cleanup Worker / Reconciler Orchestrator
// ============================================================================

export interface ClaimedCleanupItem {
  id: string;
  bucket_id: string;
  storage_path: string;
  reason:
    | 'image_row_deleted'
    | 'upload_intent_abandoned'
    | 'accommodation_deleted_intent'
    | 'manual_orphan_cleanup';
  attempts: number;
  max_attempts: number;
  requested_by: string | null;
}

const VALID_CLEANUP_REASONS = new Set<string>([
  'image_row_deleted',
  'upload_intent_abandoned',
  'accommodation_deleted_intent',
  'manual_orphan_cleanup',
]);

const VALID_COMPLETED_STATUSES = new Set<string>([
  'succeeded',
  'skipped_in_use',
  'pending',
  'failed',
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonNegativeSafeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function parseReconcileExpiredIntentsResult(data: unknown): {
  processed: number;
  enqueued: number;
  resolved_live_row: number;
} {
  if (!isPlainObject(data)) {
    throw new Error('reconcile_expired_storage_upload_intents must return a JSON object.');
  }
  const { processed, enqueued, resolved_live_row } = data;
  if (
    !isNonNegativeSafeInt(processed) ||
    !isNonNegativeSafeInt(enqueued) ||
    !isNonNegativeSafeInt(resolved_live_row)
  ) {
    throw new Error(
      'reconcile_expired_storage_upload_intents returned missing or non-integer counts.'
    );
  }
  return { processed, enqueued, resolved_live_row };
}

export function parseClaimedCleanupBatch(data: unknown): ClaimedCleanupItem[] {
  if (!Array.isArray(data)) {
    throw new Error('claim_storage_cleanup_batch must return an array.');
  }
  const parsed: ClaimedCleanupItem[] = [];
  for (let i = 0; i < data.length; i++) {
    const row = data[i];
    if (!isPlainObject(row)) {
      throw new Error(`claim_storage_cleanup_batch row ${i} is not an object.`);
    }
    const { id, bucket_id, storage_path, reason, attempts, max_attempts, requested_by } = row;
    if (!isNonEmptyString(id)) {
      throw new Error(`claim_storage_cleanup_batch row ${i} has invalid id.`);
    }
    if (!isNonEmptyString(bucket_id)) {
      throw new Error(`claim_storage_cleanup_batch row ${i} has invalid bucket_id.`);
    }
    if (!isNonEmptyString(storage_path)) {
      throw new Error(`claim_storage_cleanup_batch row ${i} has invalid storage_path.`);
    }
    if (typeof reason !== 'string' || !VALID_CLEANUP_REASONS.has(reason)) {
      throw new Error(`claim_storage_cleanup_batch row ${i} has invalid reason.`);
    }
    if (!isNonNegativeSafeInt(attempts)) {
      throw new Error(`claim_storage_cleanup_batch row ${i} has invalid attempts.`);
    }
    if (!isNonNegativeSafeInt(max_attempts) || max_attempts < 1) {
      throw new Error(`claim_storage_cleanup_batch row ${i} has invalid max_attempts.`);
    }
    if (requested_by !== null && !isNonEmptyString(requested_by)) {
      throw new Error(`claim_storage_cleanup_batch row ${i} has invalid requested_by.`);
    }
    parsed.push({
      id,
      bucket_id,
      storage_path,
      reason: reason as ClaimedCleanupItem['reason'],
      attempts,
      max_attempts,
      requested_by,
    });
  }
  return parsed;
}

export function parseCompleteCleanupItemResult(data: unknown): {
  updated: boolean;
  status?: 'succeeded' | 'skipped_in_use' | 'pending' | 'failed';
  reason?: string;
} {
  if (!isPlainObject(data)) {
    throw new Error('complete_storage_cleanup_item must return a JSON object.');
  }
  if (typeof data.updated !== 'boolean') {
    throw new Error('complete_storage_cleanup_item must return boolean "updated".');
  }
  if (data.updated) {
    if (typeof data.status !== 'string' || !VALID_COMPLETED_STATUSES.has(data.status)) {
      throw new Error('complete_storage_cleanup_item returned invalid "status" for updated=true.');
    }
    if (data.retry_in_seconds !== undefined && !isNonNegativeSafeInt(data.retry_in_seconds)) {
      throw new Error('complete_storage_cleanup_item returned invalid "retry_in_seconds".');
    }
    return {
      updated: true,
      status: data.status as 'succeeded' | 'skipped_in_use' | 'pending' | 'failed',
    };
  }
  if (!isNonEmptyString(data.reason)) {
    throw new Error('complete_storage_cleanup_item must return non-empty "reason" for updated=false.');
  }
  return { updated: false, reason: data.reason };
}

export function parsePruneCleanupRecordsResult(data: unknown): {
  pruned_intents: number;
  pruned_queue_items: number;
} {
  if (!isPlainObject(data)) {
    throw new Error('prune_storage_cleanup_records must return a JSON object.');
  }
  const { pruned_intents, pruned_queue_items } = data;
  if (!isNonNegativeSafeInt(pruned_intents) || !isNonNegativeSafeInt(pruned_queue_items)) {
    throw new Error('prune_storage_cleanup_records returned missing or non-integer counts.');
  }
  return { pruned_intents, pruned_queue_items };
}

export function parseLiveImageRowCheck(data: unknown): boolean {
  if (!Array.isArray(data)) {
    throw new Error('accommodation_images live-row check must return an array.');
  }
  for (let i = 0; i < data.length; i++) {
    const row = data[i];
    if (!isPlainObject(row) || !isNonEmptyString(row.id)) {
      throw new Error(`accommodation_images live-row check returned invalid row at index ${i}.`);
    }
  }
  return data.length > 0;
}

export interface CleanupWorkerDeps {
  workerSecret: string | undefined;
  reconcileExpiredIntents: (limit: number) => Promise<{
    processed: number;
    enqueued: number;
    resolved_live_row: number;
  }>;
  claimBatch: (
    leaseOwner: string,
    batchSize: number,
    leaseSeconds: number
  ) => Promise<ClaimedCleanupItem[]>;
  hasLiveImageRow: (storagePath: string) => Promise<boolean>;
  deleteStorageObject: (
    bucketId: typeof ACCOMMODATION_IMAGES_BUCKET,
    storagePath: string
  ) => Promise<{ ok: true; alreadyMissing?: boolean } | { ok: false; error: string }>;
  completeItem: (input: {
    id: string;
    leaseOwner: string;
    outcome: 'succeeded' | 'skipped_in_use' | 'retry_or_fail';
    error?: string;
  }) => Promise<{ updated: boolean; status?: string; reason?: string }>;
  pruneOldRecords?: () => Promise<{ pruned_intents: number; pruned_queue_items: number }>;
  generateWorkerId: () => string;
}

export async function handleProcessStorageCleanup(
  req: Request,
  deps: CleanupWorkerDeps
): Promise<Response> {
  const noCors: Record<string, string> = {};
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405, noCors);
  }

  const configuredSecret = deps.workerSecret?.trim() ?? '';
  if (!configuredSecret) {
    return jsonResponse({ error: 'Cleanup worker is not configured.' }, 503, noCors);
  }

  const providedSecret = (req.headers.get('x-cleanup-worker-secret') ?? '').trim();
  if (!providedSecret || !timingSafeEqualAscii(providedSecret, configuredSecret)) {
    return jsonResponse({ error: 'Unauthorized cleanup worker request.' }, 401, noCors);
  }

  let runPrune = false;
  let batchSize = 10;
  try {
    const raw = await req.text();
    if (raw.trim()) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      runPrune = parsed.prune === true;
      if (typeof parsed.batchSize === 'number' && Number.isFinite(parsed.batchSize)) {
        batchSize = Math.min(50, Math.max(1, Math.trunc(parsed.batchSize)));
      }
    }
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400, noCors);
  }

  const leaseOwner = `worker-${deps.generateWorkerId()}`;

  let reconcile: { processed: number; enqueued: number; resolved_live_row: number };
  try {
    reconcile = await deps.reconcileExpiredIntents(25);
  } catch (err) {
    return jsonResponse(
      {
        error: `Intent reconciliation failed: ${err instanceof Error ? err.message : 'Unexpected error'}`,
      },
      500,
      noCors
    );
  }

  let claimed: ClaimedCleanupItem[];
  try {
    claimed = await deps.claimBatch(leaseOwner, batchSize, 120);
  } catch (err) {
    return jsonResponse(
      {
        error: `Cleanup batch claim failed: ${err instanceof Error ? err.message : 'Unexpected error'}`,
        reconciled: reconcile,
      },
      500,
      noCors
    );
  }

  let succeeded = 0;
  let skippedInUse = 0;
  let retriedOrFailed = 0;
  let failedPermanent = 0;
  let leaseOrCompletionErrors = 0;
  let liveCheckErrors = 0;
  const errors: string[] = [];

  const isCompletionStatusValidForOutcome = (
    outcome: 'succeeded' | 'skipped_in_use' | 'retry_or_fail',
    status: string | undefined
  ): boolean => {
    if (outcome === 'succeeded') return status === 'succeeded';
    if (outcome === 'skipped_in_use') return status === 'skipped_in_use';
    return status === 'pending' || status === 'failed';
  };

  const recordCompletion = async (input: {
    id: string;
    outcome: 'succeeded' | 'skipped_in_use' | 'retry_or_fail';
    error?: string;
  }): Promise<{ ok: boolean; status?: string }> => {
    try {
      const done = await deps.completeItem({
        id: input.id,
        leaseOwner,
        outcome: input.outcome,
        error: input.error,
      });
      if (!done.updated) {
        leaseOrCompletionErrors += 1;
        errors.push(`Lease/completion rejected for ${input.id}: ${done.reason ?? 'not updated'}`);
        return { ok: false };
      }
      if (!isCompletionStatusValidForOutcome(input.outcome, done.status)) {
        leaseOrCompletionErrors += 1;
        errors.push(
          `Completion status mismatch for ${input.id}: requested outcome=${input.outcome}, got status=${done.status ?? '<none>'}`
        );
        return { ok: false };
      }
      return { ok: true, status: done.status };
    } catch (err) {
      leaseOrCompletionErrors += 1;
      errors.push(
        `Completion RPC failed for ${input.id}: ${err instanceof Error ? err.message : 'Unexpected error'}`
      );
      return { ok: false };
    }
  };

  for (const item of claimed) {
    // Hardcoded bucket defense-in-depth (even though DB CHECK also enforces it)
    if (item.bucket_id !== ACCOMMODATION_IMAGES_BUCKET) {
      const comp = await recordCompletion({
        id: item.id,
        outcome: 'retry_or_fail',
        error: 'Rejected unexpected bucket_id outside accommodation-images scope.',
      });
      if (comp.ok) {
        retriedOrFailed += 1;
        if (comp.status === 'failed') failedPermanent += 1;
      }
      continue;
    }

    // Mandatory live-row guard BEFORE any Storage deletion
    let inUse: boolean;
    try {
      inUse = await deps.hasLiveImageRow(item.storage_path);
    } catch (err) {
      liveCheckErrors += 1;
      const msg = err instanceof Error ? err.message : 'Live-row verification failed.';
      errors.push(`Live-row check failed for ${item.id}: ${msg}`);
      const comp = await recordCompletion({
        id: item.id,
        outcome: 'retry_or_fail',
        error: msg,
      });
      if (comp.ok) {
        retriedOrFailed += 1;
        if (comp.status === 'failed') failedPermanent += 1;
      }
      continue;
    }

    if (inUse) {
      const comp = await recordCompletion({
        id: item.id,
        outcome: 'skipped_in_use',
        error: 'Skipped deletion because a live accommodation_images row references this path.',
      });
      if (comp.ok) {
        skippedInUse += 1;
      }
      continue;
    }

    let delRes: { ok: true; alreadyMissing?: boolean } | { ok: false; error: string };
    try {
      delRes = await deps.deleteStorageObject(ACCOMMODATION_IMAGES_BUCKET, item.storage_path);
    } catch (err) {
      delRes = {
        ok: false,
        error: err instanceof Error ? err.message : 'Storage delete threw unexpectedly.',
      };
    }

    if (delRes.ok) {
      const comp = await recordCompletion({
        id: item.id,
        outcome: 'succeeded',
      });
      if (comp.ok) {
        succeeded += 1;
      }
    } else {
      const comp = await recordCompletion({
        id: item.id,
        outcome: 'retry_or_fail',
        error: delRes.error,
      });
      if (comp.ok) {
        retriedOrFailed += 1;
        if (comp.status === 'failed') failedPermanent += 1;
      }
    }
  }

  let pruned: { pruned_intents: number; pruned_queue_items: number } | null = null;
  let pruneError: string | null = null;
  if (runPrune && deps.pruneOldRecords) {
    try {
      pruned = await deps.pruneOldRecords();
    } catch (err) {
      pruneError = err instanceof Error ? err.message : 'Prune RPC failed.';
      errors.push(`Retention prune failed: ${pruneError}`);
    }
  }

  const hasWorkerErrors =
    leaseOrCompletionErrors > 0 || liveCheckErrors > 0 || pruneError !== null;

  return jsonResponse(
    {
      reconciled: reconcile,
      claimed: claimed.length,
      succeeded,
      skippedInUse,
      retriedOrFailed,
      failedPermanent,
      leaseOrCompletionErrors,
      liveCheckErrors,
      pruned,
      pruneError,
      ...(errors.length > 0 ? { errors } : {}),
    },
    hasWorkerErrors ? 500 : 200,
    noCors
  );
}
