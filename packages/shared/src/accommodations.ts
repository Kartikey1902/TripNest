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

export function isValidHttpUrl(value: string): boolean {
  return /^https?:\/\/.+/i.test(value.trim());
}

export function isValidImagePathOrUrl(value: string): boolean {
  return /^(\/|https?:\/\/).+/i.test(value.trim());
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
}): string | null {
  if (input.listingStatus === 'published' && input.isSampleData) {
    return 'Sample-data listings cannot be published. Keep them as Draft, Paused, or Archived.';
  }
  if (input.listingStatus === 'published' && (!input.isVerified || !input.lastVerifiedAt)) {
    return 'Publishing requires the listing to be verified with a Last Verified date.';
  }
  if (
    input.indicativePriceMin !== null &&
    input.indicativePriceMin !== undefined &&
    input.indicativePriceMin < 0
  ) {
    return 'Indicative minimum price cannot be negative.';
  }
  if (
    input.indicativePriceMin !== null &&
    input.indicativePriceMin !== undefined &&
    input.indicativePriceMax !== null &&
    input.indicativePriceMax !== undefined &&
    input.indicativePriceMax < input.indicativePriceMin
  ) {
    return 'Indicative maximum price must be greater than or equal to the minimum price.';
  }
  return null;
}

/**
 * Mirrors the public eligibility rule enforced by public.public_accommodations.
 */
export function isAccommodationEligibleForPublic(
  acc: Pick<Accommodation, 'listingStatus' | 'isVerified' | 'isSampleData'>
): boolean {
  return acc.listingStatus === 'published' && acc.isVerified && !acc.isSampleData;
}
