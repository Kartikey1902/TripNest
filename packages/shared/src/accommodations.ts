import type {
  Accommodation,
  AccommodationCategory,
  AccommodationImage,
  AccommodationImageExtension,
  AccommodationImageMimeType,
  AccommodationPriceRange,
  AccommodationStatus,
  ExternalAccommodationImage,
  PartnerStatus,
  PartnerType,
  PublicAccommodation,
  PublicAccommodationImage,
  PublicImageSelection,
  StorageAccommodationImage,
} from './types';

export const PARTNER_TYPES: ReadonlyArray<{ value: PartnerType; label: string }> = [
  { value: 'ota', label: 'OTA / Booking Platform' },
  { value: 'direct_hotel', label: 'Direct Hotel' },
  { value: 'direct_homestay', label: 'Direct Homestay' },
  { value: 'resort', label: 'Resort' },
  { value: 'tour_operator', label: 'Tour Operator' },
  { value: 'activity_provider', label: 'Activity Provider' },
  { value: 'local_business', label: 'Local Business' },
];

export const PARTNER_STATUSES: readonly PartnerStatus[] = ['draft', 'active', 'paused', 'archived'];

export const ACCOMMODATION_CATEGORIES: ReadonlyArray<{ value: AccommodationCategory; label: string }> = [
  { value: 'hotel', label: 'Hotel' },
  { value: 'homestay', label: 'Homestay' },
  { value: 'resort', label: 'Resort' },
  { value: 'guesthouse', label: 'Guesthouse' },
  { value: 'hostel', label: 'Hostel' },
  { value: 'boutique_stay', label: 'Boutique Stay' },
  { value: 'eco_lodge', label: 'Eco Lodge' },
  { value: 'camp', label: 'Camp / Glamping' },
];

export const ACCOMMODATION_STATUSES: readonly AccommodationStatus[] = [
  'draft',
  'published',
  'paused',
  'archived',
];

export const ACCOMMODATION_PRICE_RANGES: ReadonlyArray<{
  value: AccommodationPriceRange;
  label: string;
}> = [
  { value: 'budget', label: 'Budget' },
  { value: 'mid_range', label: 'Mid-Range' },
  { value: 'boutique', label: 'Boutique' },
  { value: 'luxury', label: 'Luxury' },
];

export function slugifyCatalogName(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function isValidSlug(value: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

const CONTROL_OR_WHITESPACE_RE = /[\s\u0000-\u001f\u007f]/;
const RAW_AUTHORITY_RE = /^https?:\/\/([^/?#]*)/i;
const STRICT_HOSTNAME_RE =
  /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$/i;
const STRICT_IPV4_RE =
  /^(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])(?:\.(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])){3}$/;
const STRICT_PORT_RE =
  /^(?:[1-9][0-9]{0,3}|[1-5][0-9]{4}|6[0-4][0-9]{3}|65[0-4][0-9]{2}|655[0-2][0-9]|6553[0-5])$/;

/**
 * Validates absolute HTTP/HTTPS URLs using both strict authority checks and the standard
 * URL parser. Intentionally trims leading/trailing whitespace at the application boundary;
 * PostgreSQL CHECK constraints remain strict and reject untrimmed direct DB writes.
 *
 * Parity policy with public.is_valid_http_url(text):
 * - Allows only http: and https: schemes with no embedded credentials.
 * - Rejects bracketed IPv6 URLs, trailing-dot hostnames, consecutive dots, and
 *   hostname labels starting or ending with a hyphen.
 * - Accepts valid domains, localhost, and valid IPv4 addresses.
 * - Explicit ports must be integers from 1 through 65535 (no leading zeros/empty ports).
 * - Rejects whitespace, control characters, backslashes, and protocol-relative URLs.
 */
export function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || CONTROL_OR_WHITESPACE_RE.test(trimmed)) return false;
  if (trimmed.includes('\\') || trimmed.startsWith('//')) return false;

  const authMatch = trimmed.match(RAW_AUTHORITY_RE);
  if (!authMatch || !authMatch[1]) return false;

  const authority = authMatch[1];
  if (authority.includes('@') || authority.includes('[') || authority.includes(']')) {
    return false;
  }

  const colonIdx = authority.indexOf(':');
  let rawHost = authority;
  if (colonIdx !== -1) {
    // Reject multiple colons (malformed authority or unbracketed IPv6)
    if (authority.indexOf(':', colonIdx + 1) !== -1) return false;
    rawHost = authority.slice(0, colonIdx);
    const rawPort = authority.slice(colonIdx + 1);
    if (!STRICT_PORT_RE.test(rawPort)) return false;
  }

  if (!rawHost || !STRICT_HOSTNAME_RE.test(rawHost)) return false;
  if (/^[0-9.]+$/.test(rawHost) && !STRICT_IPV4_RE.test(rawHost)) return false;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
  if (!parsed.hostname || CONTROL_OR_WHITESPACE_RE.test(parsed.hostname)) return false;
  if (parsed.username || parsed.password) return false;
  if (parsed.hostname === '.' || parsed.hostname === '..' || parsed.hostname.includes('..')) {
    return false;
  }
  return true;
}

/**
 * Validates either an absolute HTTP/HTTPS URL or a legitimate root-relative image path
 * (beginning with a single "/"). Intentionally trims at the application boundary;
 * PostgreSQL CHECK constraints remain strict and reject untrimmed direct DB writes.
 * Rejects protocol-relative "//", "/.", bare "/", backslashes, unsupported schemes,
 * and whitespace/control characters.
 */
export function isValidImagePathOrUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || CONTROL_OR_WHITESPACE_RE.test(trimmed)) return false;
  if (trimmed.includes('\\') || trimmed.startsWith('//')) return false;
  if (trimmed.startsWith('/')) {
    return trimmed.length > 1 && !trimmed.startsWith('/.');
  }
  return isValidHttpUrl(trimmed);
}

/**
 * Returns a non-blocking warning if only one of latitude/longitude is provided.
 */
export function getCoordinatePairWarning(
  latitude?: number | null,
  longitude?: number | null
): string | null {
  const hasLat = latitude !== null && latitude !== undefined;
  const hasLng = longitude !== null && longitude !== undefined;
  if (hasLat !== hasLng) {
    return 'Only one coordinate is set. Provide both latitude and longitude, or leave both blank.';
  }
  return null;
}

/**
 * Mirrors the Phase C database CHECK constraints for client-side feedback.
 * Database constraints & triggers remain the authoritative enforcement layer.
 */
export function validateAccommodationGovernance(input: {
  listingStatus: AccommodationStatus;
  isSampleData: boolean;
  isVerified: boolean;
  lastVerifiedAt?: string | null;
  indicativePriceMin?: number | null;
  indicativePriceMax?: number | null;
  latitude?: number | null;
  longitude?: number | null;
}): string | null {
  if (input.listingStatus === 'published' && input.isSampleData) {
    return 'Sample-data listings cannot be published. Keep them as Draft, Paused, or Archived.';
  }
  if (input.listingStatus === 'published' && (!input.isVerified || !input.lastVerifiedAt)) {
    return 'Publishing requires the listing to be verified with a Last Verified date.';
  }

  const hasMin = input.indicativePriceMin !== null && input.indicativePriceMin !== undefined;
  const hasMax = input.indicativePriceMax !== null && input.indicativePriceMax !== undefined;

  if (hasMin) {
    if (!Number.isFinite(input.indicativePriceMin)) {
      return 'Indicative minimum price must be a finite number.';
    }
    if (input.indicativePriceMin! < 0) {
      return 'Indicative minimum price cannot be negative.';
    }
  }
  if (hasMax) {
    if (!Number.isFinite(input.indicativePriceMax)) {
      return 'Indicative maximum price must be a finite number.';
    }
    if (input.indicativePriceMax! < 0) {
      return 'Indicative maximum price cannot be negative.';
    }
  }
  if (hasMin && hasMax && input.indicativePriceMax! < input.indicativePriceMin!) {
    return 'Indicative maximum price must be greater than or equal to the minimum price.';
  }

  if (input.latitude !== null && input.latitude !== undefined) {
    if (!Number.isFinite(input.latitude) || input.latitude < -90 || input.latitude > 90) {
      return 'Latitude must be a finite number between -90 and 90.';
    }
  }
  if (input.longitude !== null && input.longitude !== undefined) {
    if (!Number.isFinite(input.longitude) || input.longitude < -180 || input.longitude > 180) {
      return 'Longitude must be a finite number between -180 and 180.';
    }
  }

  return null;
}

/**
 * Validates non-negative integer display order values for gallery items.
 * Rejects NaN, ±Infinity, negative numbers, and fractional numbers.
 */
export function validateDisplayOrder(value: number): string | null {
  if (!Number.isFinite(value)) {
    return 'Display order must be a finite integer.';
  }
  if (!Number.isInteger(value)) {
    return 'Display order must be a whole number (no decimals).';
  }
  if (value < 0) {
    return 'Display order cannot be negative.';
  }
  return null;
}

/**
 * Validates editable accommodation image metadata before DB writes.
 */
export function validateAccommodationImageMetadata(input: {
  sourceName: string;
  usageRights: string;
  displayOrder: number;
}): string | null {
  if (!input.sourceName.trim()) {
    return 'Source name is required.';
  }
  if (!input.usageRights.trim()) {
    return 'Usage rights are required.';
  }
  return validateDisplayOrder(input.displayOrder);
}

/**
 * Deterministically sorts accommodation gallery images by displayOrder, createdAt, then id.
 */
export function sortAccommodationImages<
  T extends { displayOrder: number; createdAt: string; id: string },
>(images: readonly T[]): T[] {
  return [...images].sort((a, b) => {
    if (a.displayOrder !== b.displayOrder) return a.displayOrder - b.displayOrder;
    const createdCmp = a.createdAt.localeCompare(b.createdAt);
    if (createdCmp !== 0) return createdCmp;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Computes normalized sequential displayOrder updates (0..n-1) when moving one gallery item
 * from `fromIndex` to `toIndex`. Returns null if the move is out of bounds or a no-op.
 */
export function buildReorderedImages<
  T extends { id: string; displayOrder: number; createdAt: string },
>(
  images: readonly T[],
  fromIndex: number,
  toIndex: number
): Array<{ id: string; displayOrder: number }> | null {
  const ordered = sortAccommodationImages(images);
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= ordered.length ||
    toIndex >= ordered.length
  ) {
    return null;
  }
  const [moved] = ordered.splice(fromIndex, 1);
  ordered.splice(toIndex, 0, moved);
  return ordered.map((item, idx) => ({ id: item.id, displayOrder: idx }));
}

/**
 * Determines whether deleting `deletedImageUrl` should clear the accommodation's cover_image_url.
 * Returns true only when the deleted image has a non-empty URL matching the active cover URL
 * AND no other remaining gallery row references the exact same URL.
 * Always returns false for Storage-backed rows (imageUrl = null).
 */
export function shouldClearCoverOnImageDelete(
  coverImageUrl: string | null | undefined,
  deletedImageUrl: string | null | undefined,
  remainingImageUrls: ReadonlyArray<string | null | undefined>
): boolean {
  if (!coverImageUrl || !deletedImageUrl || coverImageUrl !== deletedImageUrl) return false;
  return !remainingImageUrls.some((url) => url === deletedImageUrl);
}

/**
 * Mirrors the public eligibility rule enforced by public.public_accommodations.
 */
export function isAccommodationEligibleForPublic(
  acc: Pick<Accommodation, 'listingStatus' | 'isVerified' | 'isSampleData'>
): boolean {
  return acc.listingStatus === 'published' && acc.isVerified && !acc.isSampleData;
}

// ============================================================================
// Phase C Batch 2C: Pure Accommodation Image File & Path Validators
// (Zero browser or network APIs — usable in shared, web, Node, and Deno tests)
// ============================================================================

export const MAX_ACCOMMODATION_IMAGE_BYTES = 5_242_880; // 5 MiB exact (matches Batch 2B bucket & CHECK)

export const ALLOWED_ACCOMMODATION_IMAGE_MIMES: readonly AccommodationImageMimeType[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
];

export const ALLOWED_ACCOMMODATION_IMAGE_EXTS: readonly AccommodationImageExtension[] = [
  'jpg',
  'png',
  'webp',
  'avif',
];

export const CANONICAL_LOWER_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const CANONICAL_ACCOMMODATION_STORAGE_PATH_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|avif)$/;

const AVIF_BRANDS = new Set(['avif', 'avis']);
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

export interface DetectedImageSignature {
  ext: AccommodationImageExtension;
  mimeType: AccommodationImageMimeType;
}

export type ValidateAccommodationImageFileResult =
  | {
      ok: true;
      ext: AccommodationImageExtension;
      mimeType: AccommodationImageMimeType;
      sizeBytes: number;
    }
  | { ok: false; error: string };

export function isExternalAccommodationImage(
  img: AccommodationImage
): img is ExternalAccommodationImage {
  return img.sourceType === 'url';
}

export function isStorageAccommodationImage(
  img: AccommodationImage
): img is StorageAccommodationImage {
  return img.sourceType === 'storage';
}

export function isCanonicalLowerUuid(value: string): boolean {
  return CANONICAL_LOWER_UUID_RE.test(value);
}

export function isCanonicalAccommodationStoragePath(value: string): boolean {
  return CANONICAL_ACCOMMODATION_STORAGE_PATH_RE.test(value);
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

/**
 * Pure byte-level SVG detector (checks leading BOM, whitespace, XML prolog, and
 * XML/HTML comments within a bounded prefix). Rejects SVG even if renamed to .jpg/.png.
 */
export function looksLikeSvgBytes(bytes: Uint8Array): boolean {
  const sampleLen = Math.min(bytes.length, 512);
  if (sampleLen === 0) return false;

  let start = 0;
  // Skip UTF-8 BOM if present
  if (
    sampleLen >= 3 &&
    bytes[0] === 0xef &&
    bytes[1] === 0xbb &&
    bytes[2] === 0xbf
  ) {
    start = 3;
  }

  let prefix = readAsciiSlice(bytes, start, sampleLen - start).toLowerCase();

  // Bounded strip of leading whitespace, <?xml ...?> prologs, and <!-- ... --> comments
  for (let iter = 0; iter < 16; iter++) {
    prefix = prefix.trimStart();
    if (prefix.startsWith('<?')) {
      const endProlog = prefix.indexOf('?>');
      if (endProlog === -1) return false;
      prefix = prefix.slice(endProlog + 2);
      continue;
    }
    if (prefix.startsWith('<!--')) {
      const endComment = prefix.indexOf('-->');
      if (endComment === -1) return false;
      prefix = prefix.slice(endComment + 3);
      continue;
    }
    break;
  }

  if (prefix.startsWith('<svg')) {
    const next = prefix[4];
    return next === undefined || /[\s>/]/.test(next);
  }
  if (prefix.startsWith('<!doctype svg')) {
    return true;
  }
  return false;
}

/**
 * Pure magic-byte detector for JPEG, PNG, WebP, and AVIF.
 * For AVIF, validates the ISO BMFF `ftyp` box bounds strictly (rejecting zero/extended
 * 64-bit box sizes, boxes exceeding the 5 MiB limit, truncated buffers where
 * `boxSize > bytes.length`, and non-4-byte-aligned brand lists) before accepting
 * `avif` / `avis` as either the major brand or any compatible brand in the full
 * validated `ftyp` box.
 */
export function detectAccommodationImageSignature(
  bytes: Uint8Array
): DetectedImageSignature | null {
  if (bytes.length === 0) return null;
  if (looksLikeSvgBytes(bytes)) return null;

  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: 'jpg', mimeType: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= PNG_SIGNATURE.length &&
    PNG_SIGNATURE.every((b, idx) => bytes[idx] === b)
  ) {
    return { ext: 'png', mimeType: 'image/png' };
  }

  // WebP: RIFF????WEBP
  if (
    bytes.length >= 12 &&
    readAsciiSlice(bytes, 0, 4) === 'RIFF' &&
    readAsciiSlice(bytes, 8, 4) === 'WEBP'
  ) {
    return { ext: 'webp', mimeType: 'image/webp' };
  }

  // AVIF: bounded ISO BMFF `ftyp` box with `avif` or `avis` major/compatible brand
  if (bytes.length >= 16 && readAsciiSlice(bytes, 4, 4) === 'ftyp') {
    const boxSize = readUint32BE(bytes, 0);
    // Reject boxSize 0 (to-EOF), 1 (64-bit largesize), < 16 (truncated header),
    // > MAX_ACCOMMODATION_IMAGE_BYTES (exceeds 5 MiB limit),
    // > bytes.length (truncated buffer), or unaligned brand list.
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

    // Compatible brands start at byte 16; scan the entire validated ftyp box (<= bytes.length and <= 5 MiB).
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

/**
 * Pure validator for accommodation image uploads (used both client-side for UX feedback
 * and server-side in the Edge Function for authoritative enforcement).
 *
 * Rules:
 * - Actual byte length (`bytes.byteLength`) is authoritative and must satisfy
 *   `0 < bytes.byteLength <= 5,242,880` (5 MiB).
 * - Rejects SVG by filename extension (.svg/.svgz), declared MIME, and content sniffing.
 * - Empty declared MIME (`''`, null, undefined) is permitted when bytes prove a supported format.
 * - Non-empty declared MIME must match the detected magic-byte format exactly.
 */
export function validateAccommodationImageFile(input: {
  bytes: Uint8Array;
  fileName?: string;
  declaredMimeType?: string | null;
}): ValidateAccommodationImageFileResult {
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
  if (
    normalizedMime &&
    !(ALLOWED_ACCOMMODATION_IMAGE_MIMES as readonly string[]).includes(normalizedMime)
  ) {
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

/**
 * Builds a canonical lowercase `<accommodation_uuid>/<object_uuid>.<ext>` Storage path
 * matching the Batch 2B database CHECK constraint regex.
 */
export function buildAccommodationStoragePath(
  accommodationId: string,
  objectId: string,
  ext: AccommodationImageExtension
): { ok: true; path: string } | { ok: false; error: string } {
  if (!isCanonicalLowerUuid(accommodationId)) {
    return { ok: false, error: 'Accommodation ID must be a canonical lowercase UUID.' };
  }
  if (!isCanonicalLowerUuid(objectId)) {
    return { ok: false, error: 'Object ID must be a canonical lowercase UUID.' };
  }
  if (!(ALLOWED_ACCOMMODATION_IMAGE_EXTS as readonly string[]).includes(ext)) {
    return { ok: false, error: `Unsupported image extension "${ext}".` };
  }
  return { ok: true, path: `${accommodationId}/${objectId}.${ext}` };
}

// ============================================================================
// Phase D Batch 1: Strict Public Accommodation Contract, Mappers & Helpers
// (URL-backed images only; never exposes private partner/governance/Storage fields)
// ============================================================================

export type MapPublicAccommodationResult =
  | { ok: true; data: PublicAccommodation }
  | { ok: false; error: string };

export type MapPublicAccommodationImageResult =
  | { ok: true; data: PublicAccommodationImage }
  | { ok: false; error: string };

const ACCOMMODATION_CATEGORY_SET = new Set<AccommodationCategory>(
  ACCOMMODATION_CATEGORIES.map((c) => c.value)
);
const ACCOMMODATION_PRICE_RANGE_SET = new Set<AccommodationPriceRange>(
  ACCOMMODATION_PRICE_RANGES.map((p) => p.value)
);
const ISO_CURRENCY_RE = /^[A-Z]{3}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const APPROVED_PUBLIC_IMAGE_PREFIXES = ['/images/'] as const;
const PATH_TRAVERSAL_SEGMENT_RE = /(?:^|\/)\.\.(?:\/|$)/;
const ENCODED_SLASH_OR_BACKSLASH_RE = /%2f|%5c/i;
const PRIVATE_STORAGE_URL_PATH_RE =
  /\/storage\/v1\/(?:object|render\/image)\/(?:authenticated|sign)(?:\/|$)|\/storage\/v1\/(?:object|render\/image)\/(?:public\/)?accommodation-images(?:\/|$)|\/storage\/v1\/.*accommodation-images/i;
const LEADING_SLASH_STORAGE_PATH_RE =
  /^\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|avif)$/i;

const MAX_PATH_DECODE_PASSES = 6;
const PERCENT_ENCODED_BYTE_RE = /%[0-9a-fA-F]{2}/;

function hasUnsafePathPatterns(candidate: string): boolean {
  if (candidate.includes('\\') || CONTROL_OR_WHITESPACE_RE.test(candidate)) return true;
  if (ENCODED_SLASH_OR_BACKSLASH_RE.test(candidate)) return true;
  if (PATH_TRAVERSAL_SEGMENT_RE.test(candidate)) return true;
  if (PRIVATE_STORAGE_URL_PATH_RE.test(candidate)) return true;
  if (LEADING_SLASH_STORAGE_PATH_RE.test(candidate)) return true;
  return false;
}

function hasUnsafePublicImagePath(candidate: string): boolean {
  let current = candidate;
  for (let pass = 0; pass < MAX_PATH_DECODE_PASSES; pass++) {
    if (hasUnsafePathPatterns(current)) return true;

    if (pass > 0 && !PERCENT_ENCODED_BYTE_RE.test(current)) {
      return false;
    }

    let decoded: string;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      // Reject malformed percent-encoding on raw input or mixed valid+malformed multi-encoding
      return true;
    }

    if (decoded === current) return false;
    current = decoded;
  }

  // Reject payloads still changing or carrying percent-encoded bytes after max decode passes
  return hasUnsafePathPatterns(current) || PERCENT_ENCODED_BYTE_RE.test(current);
}

/**
 * Strict URL-only validator for public accommodation cover and gallery images.
 * Does NOT replace Phase C's `isValidImagePathOrUrl()` (used by admin workflows).
 *
 * Allows:
 * - HTTPS absolute URLs (excluding private Supabase Storage endpoints, traversal,
 *   backslashes, credentials, whitespace/control chars, and bare Storage paths).
 * - Approved root-relative public asset paths under `/images/` without traversal,
 *   encoded slashes/backslashes, query/hash suffixes, or Storage path patterns.
 */
export function isValidPublicAccommodationImageUrl(value: string): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || CONTROL_OR_WHITESPACE_RE.test(trimmed)) return false;
  if (trimmed.includes('\\') || trimmed.startsWith('//')) return false;
  if (isCanonicalAccommodationStoragePath(trimmed)) return false;

  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('/.') || trimmed.includes('?') || trimmed.includes('#')) return false;
    if (!APPROVED_PUBLIC_IMAGE_PREFIXES.some((prefix) => trimmed.startsWith(prefix))) return false;
    if (hasUnsafePublicImagePath(trimmed)) return false;
    return trimmed.length > '/images/'.length;
  }

  if (!isValidHttpUrl(trimmed)) return false;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;

  // Check raw unparsed pathname before WHATWG URL dot-segment normalization
  const schemeEnd = trimmed.indexOf('://');
  const afterScheme = schemeEnd >= 0 ? trimmed.slice(schemeEnd + 3) : '';
  const pathStart = afterScheme.search(/[/?#]/);
  const rawInputPath =
    pathStart === -1 ? '/' : afterScheme.slice(pathStart).split(/[?#]/)[0] || '/';

  if (hasUnsafePublicImagePath(rawInputPath) || hasUnsafePublicImagePath(parsed.pathname)) {
    return false;
  }
  return true;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function readRequiredTrimmed(raw: Record<string, unknown>, key: string): string | null {
  const value = raw[key];
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function readOptionalTrimmed(
  raw: Record<string, unknown>,
  key: string
): { ok: true; value: string | null } | { ok: false; error: string } {
  const value = raw[key];
  if (value === null || value === undefined) return { ok: true, value: null };
  if (typeof value !== 'string') {
    return { ok: false, error: `Field "${key}" must be a string or null.` };
  }
  const trimmed = value.trim();
  return { ok: true, value: trimmed.length > 0 ? trimmed : null };
}

function readOptionalUuid(raw: Record<string, unknown>, key: string): string | null {
  const value = readRequiredTrimmed(raw, key);
  if (!value) return null;
  const normalized = value.toLowerCase();
  return isCanonicalLowerUuid(normalized) ? normalized : null;
}

function readOptionalCoordinate(
  raw: Record<string, unknown>,
  key: string,
  min: number,
  max: number
): { ok: true; value: number | null } | { ok: false; error: string } {
  const value = raw[key];
  if (value === null || value === undefined) return { ok: true, value: null };
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    return { ok: false, error: `Field "${key}" must be a finite number between ${min} and ${max}.` };
  }
  return { ok: true, value };
}

function readOptionalNonNegativeInt(
  raw: Record<string, unknown>,
  key: string
): { ok: true; value: number | null } | { ok: false; error: string } {
  const value = raw[key];
  if (value === null || value === undefined) return { ok: true, value: null };
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value) || value < 0) {
    return { ok: false, error: `Field "${key}" must be a non-negative integer or null.` };
  }
  return { ok: true, value };
}

function readOptionalHttpUrl(
  raw: Record<string, unknown>,
  key: string
): { ok: true; value: string | null } | { ok: false; error: string } {
  const parsed = readOptionalTrimmed(raw, key);
  if (!parsed.ok || parsed.value === null) return parsed;
  if (!isValidHttpUrl(parsed.value)) {
    return { ok: false, error: `Field "${key}" must be a valid http(s) URL.` };
  }
  return { ok: true, value: parsed.value };
}

function readOptionalPublicImageUrl(
  raw: Record<string, unknown>,
  key: string
): { ok: true; value: string | null } | { ok: false; error: string } {
  const parsed = readOptionalTrimmed(raw, key);
  if (!parsed.ok || parsed.value === null) return parsed;
  if (!isValidPublicAccommodationImageUrl(parsed.value)) {
    return {
      ok: false,
      error: `Field "${key}" must be an approved public /images/ path or https:// image URL.`,
    };
  }
  return { ok: true, value: parsed.value };
}

function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function readRequiredTimestamp(raw: Record<string, unknown>, key: string): string | null {
  const value = readRequiredTrimmed(raw, key);
  if (!value) return null;
  return Number.isFinite(Date.parse(value)) ? value : null;
}

/**
 * Strictly maps a raw row from public.public_accommodations into PublicAccommodation.
 *
 * Security guarantees:
 * - Rejects ineligible rows (is_verified !== true, or unexpected listing_status !== 'published'
 *   / is_sample_data === true).
 * - Constructs a fresh allowlisted object literal so unexpected private columns (partner_id,
 *   verified_source, is_sample_data, listing_status, storage metadata, etc.) are never exposed.
 * - Masks contact_phone and contact_email to null whenever contact_authorized !== true.
 */
export function mapPublicAccommodationRow(raw: unknown): MapPublicAccommodationResult {
  if (!isPlainRecord(raw)) {
    return { ok: false, error: 'Accommodation row must be a non-null object.' };
  }

  // Defense-in-depth against ineligible rows if a caller ever passes a wider object
  if (
    Object.hasOwn(raw, 'listing_status') &&
    raw.listing_status !== undefined &&
    raw.listing_status !== 'published'
  ) {
    return { ok: false, error: 'Only published accommodations are allowed in the public contract.' };
  }
  if (
    Object.hasOwn(raw, 'is_sample_data') &&
    raw.is_sample_data !== undefined &&
    raw.is_sample_data !== false
  ) {
    return { ok: false, error: 'Sample-data accommodations are not allowed in the public contract.' };
  }
  if (raw.is_verified !== true) {
    return { ok: false, error: 'Only verified accommodations are allowed in the public contract.' };
  }

  const id = readOptionalUuid(raw, 'id');
  if (!id) return { ok: false, error: 'Field "id" must be a valid UUID.' };

  const destinationId = readOptionalUuid(raw, 'destination_id');
  if (!destinationId) return { ok: false, error: 'Field "destination_id" must be a valid UUID.' };

  const destinationSlug = readRequiredTrimmed(raw, 'destination_slug')?.toLowerCase() ?? null;
  if (!destinationSlug || !isValidSlug(destinationSlug)) {
    return { ok: false, error: 'Field "destination_slug" must be a valid slug.' };
  }

  const slug = readRequiredTrimmed(raw, 'slug')?.toLowerCase() ?? null;
  if (!slug || !isValidSlug(slug)) {
    return { ok: false, error: 'Field "slug" must be a valid slug.' };
  }

  const name = readRequiredTrimmed(raw, 'name');
  if (!name) return { ok: false, error: 'Field "name" is required.' };

  const description = readRequiredTrimmed(raw, 'description');
  if (!description) return { ok: false, error: 'Field "description" is required.' };

  if (typeof raw.category !== 'string' || !ACCOMMODATION_CATEGORY_SET.has(raw.category as AccommodationCategory)) {
    return { ok: false, error: 'Field "category" is invalid.' };
  }
  const category = raw.category as AccommodationCategory;

  const addressLine = readOptionalTrimmed(raw, 'address_line');
  if (!addressLine.ok) return addressLine;

  const locality = readOptionalTrimmed(raw, 'locality');
  if (!locality.ok) return locality;

  const latitude = readOptionalCoordinate(raw, 'latitude', -90, 90);
  if (!latitude.ok) return latitude;

  const longitude = readOptionalCoordinate(raw, 'longitude', -180, 180);
  if (!longitude.ok) return longitude;

  let amenities: string[] = [];
  if (raw.amenities !== null && raw.amenities !== undefined) {
    if (!Array.isArray(raw.amenities)) {
      return { ok: false, error: 'Field "amenities" must be an array of strings.' };
    }
    for (const item of raw.amenities) {
      if (typeof item !== 'string') {
        return { ok: false, error: 'Field "amenities" must contain only strings.' };
      }
      const trimmed = item.trim();
      if (trimmed) amenities.push(trimmed);
    }
  }

  let priceRangeLabel: AccommodationPriceRange | null = null;
  if (raw.price_range_label !== null && raw.price_range_label !== undefined) {
    if (typeof raw.price_range_label !== 'string') {
      return { ok: false, error: 'Field "price_range_label" must be a string or null.' };
    }
    const trimmed = raw.price_range_label.trim();
    if (trimmed) {
      if (!ACCOMMODATION_PRICE_RANGE_SET.has(trimmed as AccommodationPriceRange)) {
        return { ok: false, error: 'Field "price_range_label" is invalid.' };
      }
      priceRangeLabel = trimmed as AccommodationPriceRange;
    }
  }

  const priceMin = readOptionalNonNegativeInt(raw, 'indicative_price_min');
  if (!priceMin.ok) return priceMin;

  const priceMax = readOptionalNonNegativeInt(raw, 'indicative_price_max');
  if (!priceMax.ok) return priceMax;

  if (priceMin.value !== null && priceMax.value !== null && priceMax.value < priceMin.value) {
    return { ok: false, error: 'Field "indicative_price_max" must be >= "indicative_price_min".' };
  }

  let currency = 'INR';
  if (raw.currency !== null && raw.currency !== undefined) {
    if (typeof raw.currency !== 'string') {
      return { ok: false, error: 'Field "currency" must be a 3-letter ISO code.' };
    }
    const normalizedCurrency = raw.currency.trim().toUpperCase();
    if (!ISO_CURRENCY_RE.test(normalizedCurrency)) {
      return { ok: false, error: 'Field "currency" must be a 3-letter ISO code.' };
    }
    currency = normalizedCurrency;
  }

  const bookingProvider = readOptionalTrimmed(raw, 'booking_provider');
  if (!bookingProvider.ok) return bookingProvider;

  const externalWebsiteUrl = readOptionalHttpUrl(raw, 'external_website_url');
  if (!externalWebsiteUrl.ok) return externalWebsiteUrl;

  const bookingUrl = readOptionalHttpUrl(raw, 'booking_url');
  if (!bookingUrl.ok) return bookingUrl;

  if (typeof raw.contact_authorized !== 'boolean') {
    return { ok: false, error: 'Field "contact_authorized" must be a boolean.' };
  }
  const contactAuthorized = raw.contact_authorized;

  const rawPhone = readOptionalTrimmed(raw, 'contact_phone');
  if (!rawPhone.ok) return rawPhone;

  const rawEmail = readOptionalTrimmed(raw, 'contact_email');
  if (!rawEmail.ok) return rawEmail;

  // Always mask contact fields unless explicitly authorized for public display
  const contactPhone = contactAuthorized ? rawPhone.value : null;
  const contactEmail = contactAuthorized ? rawEmail.value : null;

  const coverImageUrl = readOptionalPublicImageUrl(raw, 'cover_image_url');
  if (!coverImageUrl.ok) return coverImageUrl;

  const coverImageSource = readOptionalTrimmed(raw, 'cover_image_source');
  if (!coverImageSource.ok) return coverImageSource;

  if (typeof raw.is_featured !== 'boolean') {
    return { ok: false, error: 'Field "is_featured" must be a boolean.' };
  }
  if (typeof raw.is_sponsored !== 'boolean') {
    return { ok: false, error: 'Field "is_sponsored" must be a boolean.' };
  }

  const lastVerifiedAtRaw = readOptionalTrimmed(raw, 'last_verified_at');
  if (!lastVerifiedAtRaw.ok) return lastVerifiedAtRaw;
  if (lastVerifiedAtRaw.value !== null && !isValidIsoDate(lastVerifiedAtRaw.value)) {
    return { ok: false, error: 'Field "last_verified_at" must be a valid YYYY-MM-DD date or null.' };
  }

  const createdAt = readRequiredTimestamp(raw, 'created_at');
  if (!createdAt) return { ok: false, error: 'Field "created_at" must be a valid timestamp.' };

  const updatedAt = readRequiredTimestamp(raw, 'updated_at');
  if (!updatedAt) return { ok: false, error: 'Field "updated_at" must be a valid timestamp.' };

  return {
    ok: true,
    data: {
      id,
      destinationId,
      destinationSlug,
      name,
      slug,
      category,
      addressLine: addressLine.value,
      locality: locality.value,
      latitude: latitude.value,
      longitude: longitude.value,
      description,
      amenities,
      priceRangeLabel,
      indicativePriceMin: priceMin.value,
      indicativePriceMax: priceMax.value,
      currency,
      bookingProvider: bookingProvider.value,
      externalWebsiteUrl: externalWebsiteUrl.value,
      bookingUrl: bookingUrl.value,
      contactPhone,
      contactEmail,
      contactAuthorized,
      coverImageUrl: coverImageUrl.value,
      coverImageSource: coverImageSource.value,
      isFeatured: raw.is_featured,
      isSponsored: raw.is_sponsored,
      isVerified: true,
      lastVerifiedAt: lastVerifiedAtRaw.value,
      createdAt,
      updatedAt,
    },
  };
}

/**
 * Strictly maps a URL-backed public.accommodation_images row into PublicAccommodationImage.
 *
 * Security guarantees:
 * - Rejects Storage-backed rows (any populated storage_path / mime_type / file_size_bytes)
 *   so private Storage paths are never exposed as public image URLs.
 * - Constructs a fresh allowlisted object literal omitting internal fields.
 */
export function mapPublicAccommodationImageRow(raw: unknown): MapPublicAccommodationImageResult {
  if (!isPlainRecord(raw)) {
    return { ok: false, error: 'Accommodation image row must be a non-null object.' };
  }

  const hasStorageMeta =
    (raw.storage_path !== null && raw.storage_path !== undefined) ||
    (raw.mime_type !== null && raw.mime_type !== undefined) ||
    (raw.file_size_bytes !== null && raw.file_size_bytes !== undefined);

  if (hasStorageMeta) {
    return {
      ok: false,
      error: 'Storage-backed accommodation images are not eligible for public URL delivery.',
    };
  }

  const id = readOptionalUuid(raw, 'id');
  if (!id) return { ok: false, error: 'Field "id" must be a valid UUID.' };

  const accommodationId = readOptionalUuid(raw, 'accommodation_id');
  if (!accommodationId) return { ok: false, error: 'Field "accommodation_id" must be a valid UUID.' };

  const imageUrl = readOptionalPublicImageUrl(raw, 'image_url');
  if (!imageUrl.ok) return imageUrl;
  if (!imageUrl.value) {
    return { ok: false, error: 'Public accommodation image requires a valid URL-backed "image_url".' };
  }

  const caption = readOptionalTrimmed(raw, 'caption');
  if (!caption.ok) return caption;

  const sourceName = readRequiredTrimmed(raw, 'source_name');
  if (!sourceName) return { ok: false, error: 'Field "source_name" is required.' };

  const usageRights = readRequiredTrimmed(raw, 'usage_rights');
  if (!usageRights) return { ok: false, error: 'Field "usage_rights" is required.' };

  if (typeof raw.display_order !== 'number') {
    return { ok: false, error: 'Field "display_order" must be a non-negative integer.' };
  }
  const orderErr = validateDisplayOrder(raw.display_order);
  if (orderErr) return { ok: false, error: orderErr };

  const createdAt = readRequiredTimestamp(raw, 'created_at');
  if (!createdAt) return { ok: false, error: 'Field "created_at" must be a valid timestamp.' };

  return {
    ok: true,
    data: {
      id,
      accommodationId,
      imageUrl: imageUrl.value,
      caption: caption.value,
      sourceName,
      usageRights,
      displayOrder: raw.display_order,
      createdAt,
    },
  };
}

/**
 * Deterministic public accommodation sorting (never mutates input):
 * 1. Featured first
 * 2. Sponsored next
 * 3. Name ascending (case-insensitive, then exact code-point, slug, and id tie-breakers)
 */
export function sortPublicAccommodations(
  items: readonly PublicAccommodation[]
): PublicAccommodation[] {
  return [...items].sort((a, b) => {
    if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
    if (a.isSponsored !== b.isSponsored) return a.isSponsored ? -1 : 1;
    const nameCmp = a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
    if (nameCmp !== 0) return nameCmp;
    if (a.name !== b.name) return a.name < b.name ? -1 : 1;
    if (a.slug !== b.slug) return a.slug < b.slug ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

export function sortPublicAccommodationImages(
  images: readonly PublicAccommodationImage[]
): PublicAccommodationImage[] {
  return sortAccommodationImages(images);
}

export function getAccommodationCategoryLabel(category: AccommodationCategory): string {
  const match = ACCOMMODATION_CATEGORIES.find((c) => c.value === category);
  if (match) return match.label;
  return category
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function getAccommodationPriceRangeLabel(
  priceRange: AccommodationPriceRange | null | undefined
): string | null {
  if (!priceRange) return null;
  const match = ACCOMMODATION_PRICE_RANGES.find((p) => p.value === priceRange);
  return match ? match.label : null;
}

function formatCurrencyWhole(amount: number, currency: string): string | null {
  const normalized = currency.trim().toUpperCase();
  if (!ISO_CURRENCY_RE.test(normalized)) return null;
  const locale = normalized === 'INR' ? 'en-IN' : 'en';
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: normalized,
      maximumFractionDigits: 0,
    }).format(Math.round(amount));
  } catch {
    return null;
  }
}

/**
 * Formats an indicative (non-live) price range with an explicit "(indicative)" qualifier.
 * Returns null if values are absent or invalid.
 */
export function formatIndicativePriceRange(
  min: number | null | undefined,
  max: number | null | undefined,
  currency: string = 'INR'
): string | null {
  const hasMin = min !== null && min !== undefined;
  const hasMax = max !== null && max !== undefined;
  if (!hasMin && !hasMax) return null;

  if (hasMin && (typeof min !== 'number' || !Number.isFinite(min) || min < 0)) return null;
  if (hasMax && (typeof max !== 'number' || !Number.isFinite(max) || max < 0)) return null;
  if (hasMin && hasMax && (max as number) < (min as number)) return null;

  if (hasMin && hasMax) {
    const fMin = formatCurrencyWhole(min as number, currency);
    const fMax = formatCurrencyWhole(max as number, currency);
    if (!fMin || !fMax) return null;
    return min === max ? `${fMin} (indicative)` : `${fMin} – ${fMax} (indicative)`;
  }

  if (hasMin) {
    const fMin = formatCurrencyWhole(min as number, currency);
    return fMin ? `From ${fMin} (indicative)` : null;
  }

  const fMax = formatCurrencyWhole(max as number, currency);
  return fMax ? `Up to ${fMax} (indicative)` : null;
}

export function formatAccommodationLocality(
  locality: string | null | undefined,
  addressLine: string | null | undefined
): string | null {
  const cleanLocality = typeof locality === 'string' ? locality.trim() : '';
  if (cleanLocality) return cleanLocality;
  const cleanAddress = typeof addressLine === 'string' ? addressLine.trim() : '';
  return cleanAddress || null;
}

/**
 * Selects the safest valid URL-backed image for a public accommodation card.
 * Never returns Storage paths or editorial placeholder images.
 */
export function selectPublicAccommodationCover(
  accommodation: Pick<PublicAccommodation, 'coverImageUrl' | 'coverImageSource'>,
  galleryImages: readonly PublicAccommodationImage[] = []
): PublicImageSelection | null {
  if (
    typeof accommodation.coverImageUrl === 'string' &&
    isValidPublicAccommodationImageUrl(accommodation.coverImageUrl)
  ) {
    const trimmedSource =
      typeof accommodation.coverImageSource === 'string' && accommodation.coverImageSource.trim()
        ? accommodation.coverImageSource.trim()
        : null;
    return {
      url: accommodation.coverImageUrl.trim(),
      source: trimmedSource,
      caption: null,
    };
  }

  const ordered = sortPublicAccommodationImages(galleryImages);
  for (const img of ordered) {
    if (typeof img.imageUrl === 'string' && isValidPublicAccommodationImageUrl(img.imageUrl)) {
      return {
        url: img.imageUrl.trim(),
        source: img.sourceName.trim() || null,
        caption: img.caption ? img.caption.trim() || null : null,
      };
    }
  }

  return null;
}
