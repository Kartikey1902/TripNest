import type {
  Accommodation,
  AccommodationCategory,
  AccommodationPriceRange,
  AccommodationStatus,
  PartnerStatus,
  PartnerType,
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
 * Determines whether deleting `deletedImage` should clear the accommodation's cover_image_url.
 * Returns true only when the deleted image matches the active cover URL AND no other
 * remaining gallery row references the exact same URL.
 */
export function shouldClearCoverOnImageDelete(
  coverImageUrl: string | null | undefined,
  deletedImageUrl: string,
  remainingImageUrls: readonly string[]
): boolean {
  if (!coverImageUrl || coverImageUrl !== deletedImageUrl) return false;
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
