// Pure, dependency-injected core for web accommodation image operations.
// Intentionally free of `@/` path aliases and bare workspace runtime imports so
// it can be typechecked by `@tripnest/web` AND executed directly under Node tests.

import type {
  AccommodationImage,
  AccommodationImageMimeType,
  AdminMutationResult,
} from '@tripnest/shared';

export const ACCOMMODATION_IMAGES_BUCKET = 'accommodation-images' as const;
export const DEFAULT_SIGNED_URL_TTL_SECONDS = 300;
export const SIGNED_PREVIEW_REFRESH_BUFFER_MS = 30_000;
export const MAX_ACCOMMODATION_IMAGE_BYTES = 5_242_880; // 5 MiB exact

export interface SignedPreviewEntry {
  url: string;
  expiresAtMs: number;
}

export function isSignedPreviewValid(
  entry: SignedPreviewEntry | undefined,
  nowMs: number = Date.now(),
  bufferMs: number = SIGNED_PREVIEW_REFRESH_BUFFER_MS
): boolean {
  if (!entry || !entry.url) return false;
  return entry.expiresAtMs - bufferMs > nowMs;
}

export function getStoragePathsNeedingSigning(
  storagePaths: readonly string[],
  cache: Readonly<Record<string, SignedPreviewEntry | undefined>>,
  nowMs: number = Date.now(),
  bufferMs: number = SIGNED_PREVIEW_REFRESH_BUFFER_MS
): string[] {
  const needed = new Set<string>();
  for (const raw of storagePaths) {
    const path = raw.trim();
    if (!path) continue;
    if (!isSignedPreviewValid(cache[path], nowMs, bufferMs)) {
      needed.add(path);
    }
  }
  return Array.from(needed);
}

export function buildSignedPreviewEntries(
  urlsByPath: Readonly<Record<string, string>>,
  ttlSeconds: number = DEFAULT_SIGNED_URL_TTL_SECONDS,
  nowMs: number = Date.now()
): Record<string, SignedPreviewEntry> {
  const safeTtlMs = Math.max(1, ttlSeconds) * 1000;
  const out: Record<string, SignedPreviewEntry> = {};
  for (const [path, url] of Object.entries(urlsByPath)) {
    if (path && url) {
      out[path] = { url, expiresAtMs: nowMs + safeTtlMs };
    }
  }
  return out;
}

export function getNextSignedPreviewRefreshDelayMs(
  cache: Readonly<Record<string, SignedPreviewEntry | undefined>>,
  nowMs: number = Date.now(),
  bufferMs: number = SIGNED_PREVIEW_REFRESH_BUFFER_MS,
  excludedPaths?: ReadonlySet<string> | Readonly<Record<string, unknown>>
): number | null {
  const isExcluded = (path: string): boolean => {
    if (!excludedPaths) return false;
    if (excludedPaths instanceof Set) return excludedPaths.has(path);
    return Boolean((excludedPaths as Readonly<Record<string, unknown>>)[path]);
  };

  let earliestMs: number | null = null;
  for (const [path, entry] of Object.entries(cache)) {
    if (isExcluded(path)) continue;
    if (!entry || !entry.url) continue;
    const refreshAt = entry.expiresAtMs - bufferMs;
    const delay = refreshAt - nowMs;
    if (earliestMs === null || delay < earliestMs) {
      earliestMs = delay;
    }
  }
  if (earliestMs === null) return null;
  return Math.max(1000, earliestMs);
}

/**
 * Returns storage paths eligible for signing ONLY when the loaded gallery
 * belongs to the currently active accommodation ID (prevents signing stale
 * paths during accommodation switches).
 */
export function getOwnedGalleryStoragePaths(input: {
  activeAccommodationId: string | null;
  galleryOwnerId: string | null;
  images: ReadonlyArray<AccommodationImage>;
}): string[] {
  if (!input.activeAccommodationId || input.galleryOwnerId !== input.activeAccommodationId) {
    return [];
  }
  const paths: string[] = [];
  for (const img of input.images) {
    if (img.sourceType === 'storage' && img.accommodationId === input.activeAccommodationId) {
      paths.push(img.storagePath);
    }
  }
  return paths;
}

/**
 * Guards asynchronous signed-URL responses so late responses from a previous
 * accommodation or closed/superseded modal view can never repopulate state.
 */
export function shouldApplySignedPreviewResult(input: {
  requestOwnerId: string;
  activeOwnerId: string | null;
  requestGen: number;
  activeGen: number;
}): boolean {
  return (
    Boolean(input.activeOwnerId) &&
    input.requestOwnerId === input.activeOwnerId &&
    input.requestGen === input.activeGen
  );
}

/**
 * Only allow adding (upload or External URL) once the full gallery for the
 * active accommodation has successfully loaded — prevents reporting success
 * while the newly added item is hidden behind a loading/failed gallery view.
 */
export function canAddImageToGallery(input: {
  activeAccommodationId: string | null;
  galleryOwnerId: string | null;
  loading: boolean;
}): boolean {
  return (
    Boolean(input.activeAccommodationId) &&
    !input.loading &&
    input.galleryOwnerId === input.activeAccommodationId
  );
}

/**
 * Filters a batch of signed-preview paths down to only those for which the
 * completing request is still the latest sequence issued for each path.
 */
export function filterCurrentSignedPreviewPaths(
  paths: readonly string[],
  requestSeqByPath: ReadonlyMap<string, number>,
  latestSeqByPath: ReadonlyMap<string, number>
): string[] {
  return paths.filter(
    (p) =>
      requestSeqByPath.has(p) &&
      latestSeqByPath.get(p) === requestSeqByPath.get(p)
  );
}

/**
 * Applies a current signed-preview result onto existing caches for ONLY the
 * current paths, clearing any stale signing error on paths that succeeded.
 */
export function applyCurrentSignedPreviewUpdate(input: {
  currentPaths: readonly string[];
  freshEntries: Readonly<Record<string, SignedPreviewEntry>>;
  prevPreviews: Readonly<Record<string, SignedPreviewEntry>>;
  prevErrors: Readonly<Record<string, string>>;
  errorMessage?: string;
}): {
  nextPreviews: Record<string, SignedPreviewEntry>;
  nextErrors: Record<string, string>;
} {
  const nextPreviews: Record<string, SignedPreviewEntry> = { ...input.prevPreviews };
  const nextErrors: Record<string, string> = { ...input.prevErrors };

  for (const path of input.currentPaths) {
    const fresh = input.freshEntries[path];
    if (fresh && fresh.url) {
      nextPreviews[path] = fresh;
      delete nextErrors[path];
    } else {
      nextErrors[path] = input.errorMessage ?? 'Preview URL unavailable for this storage object.';
    }
  }

  return { nextPreviews, nextErrors };
}

/**
 * Normalizes an unexpected gallery-load rejection into an explicit failure result
 * without swallowing the error or returning a partial/empty success.
 */
export async function loadGallerySafely<T>(
  fetcher: () => Promise<AdminMutationResult<T[]>>
): Promise<AdminMutationResult<T[]>> {
  try {
    const res = await fetcher();
    if (!res.ok) {
      return {
        ok: false,
        error: res.error?.trim() || 'Could not load gallery images.',
      };
    }
    return res;
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error && err.message.trim()
          ? err.message
          : 'Could not load gallery images.',
    };
  }
}

/**
 * Formats an upload failure result into an explicit user-facing message that
 * accurately communicates queued cleanup or pending background reconciliation.
 */
export function formatUploadFailureMessage(result: {
  error?: string;
  cleanupQueued?: boolean;
  reconciliationPending?: boolean;
}): string {
  const base = result.error?.trim() || 'Could not upload image.';
  if (result.cleanupQueued) {
    return `${base} Cleanup of the uploaded storage file has been queued.`;
  }
  if (result.reconciliationPending) {
    return `${base} Background reconciliation is pending — please refresh the gallery before retrying.`;
  }
  return base;
}
const CANONICAL_STORAGE_PATH_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|avif)$/;
const EXT_TO_MIME: Record<string, AccommodationImageMimeType> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
};
const ALLOWED_MIMES = new Set<string>(Object.values(EXT_TO_MIME));

/**
 * Strictly maps a DB row into the discriminated `AccommodationImage` union.
 * Rejects contradictory or incomplete source/metadata combinations loudly.
 */
export function mapAccommodationImageRowStrict(
  row: Record<string, unknown>
): AccommodationImage {
  const id = String(row.id ?? '').trim();
  const accommodationId = String(row.accommodation_id ?? '').trim();
  if (!id || !accommodationId) {
    throw new Error('Accommodation image row is missing id or accommodation_id.');
  }

  const rawDisplayOrder = row.display_order;
  const displayOrder =
    rawDisplayOrder === null || rawDisplayOrder === undefined || rawDisplayOrder === ''
      ? Number.NaN
      : typeof rawDisplayOrder === 'number'
        ? rawDisplayOrder
        : typeof rawDisplayOrder === 'string'
          ? Number(rawDisplayOrder.trim())
          : Number.NaN;
  if (!Number.isFinite(displayOrder) || !Number.isInteger(displayOrder) || displayOrder < 0) {
    throw new Error(
      `Invalid accommodation_images row (${id}): display_order must be a non-negative integer.`
    );
  }

  const rawImageUrl =
    typeof row.image_url === 'string' && row.image_url.trim() ? row.image_url.trim() : null;
  const rawStoragePath =
    typeof row.storage_path === 'string' && row.storage_path.trim()
      ? row.storage_path.trim()
      : null;

  const base = {
    id,
    accommodationId,
    caption: String(row.caption ?? ''),
    sourceName: String(row.source_name ?? ''),
    usageRights: String(row.usage_rights ?? ''),
    displayOrder,
    createdAt: String(row.created_at ?? ''),
  };

  if (rawImageUrl && rawStoragePath) {
    throw new Error(
      `Invalid accommodation_images row (${id}): both image_url and storage_path are populated.`
    );
  }
  if (!rawImageUrl && !rawStoragePath) {
    throw new Error(
      `Invalid accommodation_images row (${id}): neither image_url nor storage_path is populated.`
    );
  }

  if (rawImageUrl) {
    if (row.mime_type != null || row.file_size_bytes != null) {
      throw new Error(
        `Invalid URL-backed accommodation_images row (${id}): storage metadata must be null.`
      );
    }
    return {
      ...base,
      sourceType: 'url',
      imageUrl: rawImageUrl,
      storagePath: null,
      mimeType: null,
      fileSizeBytes: null,
    };
  }

  if (!CANONICAL_STORAGE_PATH_RE.test(rawStoragePath!)) {
    throw new Error(
      `Invalid storage-backed accommodation_images row (${id}): storage_path is not canonical.`
    );
  }
  const folderUuid = rawStoragePath!.split('/')[0];
  if (folderUuid !== accommodationId) {
    throw new Error(
      `Invalid storage-backed accommodation_images row (${id}): storage_path folder does not match accommodation_id.`
    );
  }

  const ext = rawStoragePath!.slice(rawStoragePath!.lastIndexOf('.') + 1);
  const expectedMime = EXT_TO_MIME[ext];
  const mimeType = typeof row.mime_type === 'string' ? row.mime_type.trim() : '';
  const rawSize = row.file_size_bytes;
  const fileSizeBytes = typeof rawSize === 'number' ? rawSize : Number(rawSize);

  if (!ALLOWED_MIMES.has(mimeType) || mimeType !== expectedMime) {
    throw new Error(
      `Invalid storage-backed accommodation_images row (${id}): mime_type "${mimeType}" does not match path extension ".${ext}".`
    );
  }
  if (
    !Number.isFinite(fileSizeBytes) ||
    !Number.isInteger(fileSizeBytes) ||
    fileSizeBytes <= 0 ||
    fileSizeBytes > MAX_ACCOMMODATION_IMAGE_BYTES
  ) {
    throw new Error(
      `Invalid storage-backed accommodation_images row (${id}): file_size_bytes must be an integer between 1 and ${MAX_ACCOMMODATION_IMAGE_BYTES}.`
    );
  }

  return {
    ...base,
    sourceType: 'storage',
    imageUrl: null,
    storagePath: rawStoragePath!,
    mimeType: mimeType as AccommodationImageMimeType,
    fileSizeBytes,
  };
}

export interface UploadImageResult {
  image: AccommodationImage;
  signedUrl: string | null;
  signedUrlExpiresInSeconds: number | null;
}

export interface UploadImageCoreDeps {
  edgeFunctionUrl: string;
  getAccessToken: () => Promise<string | null>;
  validateFileBytes: (input: {
    bytes: Uint8Array;
    fileName?: string;
    declaredMimeType?: string | null;
  }) => { ok: true } | { ok: false; error: string };
  validateMetadata: (input: {
    sourceName: string;
    usageRights: string;
    displayOrder: number;
  }) => string | null;
  fetchImpl?: typeof fetch;
}

/**
 * UX pre-validates actual file bytes client-side, then uploads via the authoritative
 * `upload-accommodation-image` Edge Function (never directly to Storage from the browser).
 */
export async function uploadAccommodationImageCore(
  input: {
    accommodationId: string;
    file: File;
    caption: string;
    sourceName: string;
    usageRights: string;
    displayOrder: number;
  },
  deps: UploadImageCoreDeps
): Promise<
  AdminMutationResult<UploadImageResult> & {
    cleanupQueued?: boolean;
    reconciliationPending?: boolean;
  }
> {
  if (!input.accommodationId.trim()) {
    return { ok: false, error: 'Accommodation ID is required.' };
  }
  const metaErr = deps.validateMetadata({
    sourceName: input.sourceName,
    usageRights: input.usageRights,
    displayOrder: input.displayOrder,
  });
  if (metaErr) return { ok: false, error: metaErr };

  // Fail fast on declared file size BEFORE buffering bytes into memory via arrayBuffer().
  const declaredSize = input.file.size;
  if (!Number.isFinite(declaredSize) || !Number.isInteger(declaredSize) || declaredSize <= 0) {
    return { ok: false, error: 'Image file must be non-empty.' };
  }
  if (declaredSize > MAX_ACCOMMODATION_IMAGE_BYTES) {
    return {
      ok: false,
      error: `Image file exceeds the ${MAX_ACCOMMODATION_IMAGE_BYTES.toLocaleString('en-US')} byte (5 MiB) limit.`,
    };
  }

  const bytes = new Uint8Array(await input.file.arrayBuffer());
  const fileCheck = deps.validateFileBytes({
    bytes,
    fileName: input.file.name,
    declaredMimeType: input.file.type,
  });
  if (!fileCheck.ok) {
    return { ok: false, error: fileCheck.error };
  }

  const accessToken = await deps.getAccessToken();
  if (!accessToken) {
    return { ok: false, error: 'Authentication required to upload accommodation images.' };
  }

  const form = new FormData();
  form.set('accommodationId', input.accommodationId);
  form.set('file', input.file);
  form.set('caption', input.caption.trim());
  form.set('sourceName', input.sourceName.trim());
  form.set('usageRights', input.usageRights.trim());
  form.set('displayOrder', String(input.displayOrder));

  const fetchFn = deps.fetchImpl ?? fetch;
  let resp: Response;
  try {
    resp = await fetchFn(deps.edgeFunctionUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: form,
    });
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Upload request failed: ${err.message}`
          : 'Network error while uploading image.',
      reconciliationPending: true,
    };
  }

  let payload: Record<string, unknown> = {};
  try {
    payload = (await resp.json()) as Record<string, unknown>;
  } catch {
    payload = {};
  }

  if (!resp.ok) {
    return {
      ok: false,
      error:
        typeof payload.error === 'string' && payload.error.trim()
          ? payload.error
          : `Image upload failed (HTTP ${resp.status}).`,
      cleanupQueued: payload.cleanupQueued === true,
      reconciliationPending: payload.reconciliationPending === true,
    };
  }

  if (!payload.image || typeof payload.image !== 'object') {
    return {
      ok: false,
      error: 'Upload succeeded, but server did not return image metadata.',
      reconciliationPending: true,
    };
  }

  try {
    const mapped = mapAccommodationImageRowStrict(payload.image as Record<string, unknown>);
    return {
      ok: true,
      data: {
        image: mapped,
        signedUrl: typeof payload.signedUrl === 'string' ? payload.signedUrl : null,
        signedUrlExpiresInSeconds:
          typeof payload.signedUrlExpiresInSeconds === 'number'
            ? payload.signedUrlExpiresInSeconds
            : null,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Server returned invalid image metadata.',
    };
  }
}

export interface SignedUrlItem {
  path: string | null;
  signedUrl: string | null;
  error?: string | null;
}

/**
 * Generates ephemeral 300-second signed preview URLs for Storage-backed images.
 * Never persists signed URLs to any database table.
 */
export async function createAccommodationImageSignedUrlsCore(
  storagePaths: readonly string[],
  createSignedUrls: (
    bucketId: typeof ACCOMMODATION_IMAGES_BUCKET,
    paths: string[],
    ttlSeconds: number
  ) => Promise<{ data: SignedUrlItem[] | null; error: { message: string } | null }>,
  ttlSeconds: number = DEFAULT_SIGNED_URL_TTL_SECONDS
): Promise<AdminMutationResult<Record<string, string>>> {
  const uniquePaths = Array.from(new Set(storagePaths.map((p) => p.trim()).filter(Boolean)));
  if (uniquePaths.length === 0) {
    return { ok: true, data: {} };
  }

  const { data, error } = await createSignedUrls(
    ACCOMMODATION_IMAGES_BUCKET,
    uniquePaths,
    ttlSeconds
  );
  if (error) {
    return { ok: false, error: error.message };
  }

  const urlsByPath: Record<string, string> = {};
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) {
      urlsByPath[item.path] = item.signedUrl;
    }
  }
  return { ok: true, data: urlsByPath };
}

/**
 * Deletes only the `public.accommodation_images` DB row.
 * Direct browser Storage deletion is intentionally prohibited in C3; an AFTER DELETE
 * trigger enqueues the Storage object for background cleanup when `storage_path` is set.
 */
export async function deleteAccommodationImageCore(
  id: string,
  deleteDbRow: (
    imageId: string
  ) => Promise<{ data: Array<{ id: string; storage_path?: string | null }> | null; error: { message: string } | null }>
): Promise<AdminMutationResult<{ cleanupQueued: boolean }>> {
  if (!id.trim()) {
    return { ok: false, error: 'Image ID is required.' };
  }
  const { data, error } = await deleteDbRow(id);
  if (error) return { ok: false, error: error.message };
  if (!data || data.length === 0) {
    return { ok: false, error: 'Image was not deleted (permission denied or record not found).' };
  }
  const deletedRow = data[0];
  return {
    ok: true,
    data: { cleanupQueued: Boolean(deletedRow.storage_path) },
  };
}

export async function queueManualOrphanStorageCleanupCore(
  storagePath: string,
  callRpc: (
    fnName: 'queue_manual_orphan_storage_cleanup',
    args: { p_storage_path: string }
  ) => Promise<{ data: unknown; error: { message: string } | null }>
): Promise<AdminMutationResult<{ queueId: string; storagePath: string }>> {
  const trimmed = storagePath.trim();
  if (!trimmed) {
    return { ok: false, error: 'Storage path is required.' };
  }
  const { data, error } = await callRpc('queue_manual_orphan_storage_cleanup', {
    p_storage_path: trimmed,
  });
  if (error) return { ok: false, error: error.message };
  const d = (data ?? {}) as Record<string, unknown>;
  return {
    ok: true,
    data: {
      queueId: String(d.queue_id ?? ''),
      storagePath: String(d.storage_path ?? trimmed),
    },
  };
}
