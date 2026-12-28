// Pure, dependency-injected core for web public accommodation reads.
// Intentionally free of `@/` path aliases and bare workspace runtime imports so
// it can be typechecked by `@tripnest/web` AND executed directly under Node tests.
//
// Security contract (Phase D Batch 2):
// - Queries ONLY `public.public_accommodations` (never `public.accommodations`,
//   `public.partners`, or `public.accommodation_images`).
// - Uses an explicit 30-column allowlist projection matching the public view.
// - Filters strictly by normalized `destination_slug` (never destination UUID).
// - Maps rows through the shared public mapper and deterministic sorter.
// - Surfaces configuration, validation, response-shape, and query errors explicitly.
// - Does NOT fetch gallery images from `public.accommodation_images` (no dedicated
//   public view or column-level exclusion exists for Storage metadata columns).

import type {
  MapPublicAccommodationResult,
  PublicAccommodation,
} from '@tripnest/shared';

export const PUBLIC_ACCOMMODATIONS_VIEW = 'public_accommodations' as const;

export const PUBLIC_ACCOMMODATIONS_COLUMNS = [
  'id',
  'destination_id',
  'destination_slug',
  'name',
  'slug',
  'category',
  'address_line',
  'locality',
  'latitude',
  'longitude',
  'description',
  'amenities',
  'price_range_label',
  'indicative_price_min',
  'indicative_price_max',
  'currency',
  'booking_provider',
  'external_website_url',
  'booking_url',
  'contact_phone',
  'contact_email',
  'contact_authorized',
  'cover_image_url',
  'cover_image_source',
  'is_featured',
  'is_sponsored',
  'is_verified',
  'last_verified_at',
  'created_at',
  'updated_at',
] as const;

export const PUBLIC_ACCOMMODATIONS_SELECT = PUBLIC_ACCOMMODATIONS_COLUMNS.join(', ');

export type PublicAccommodationsErrorCode =
  | 'invalid_destination_slug'
  | 'not_configured'
  | 'query_error'
  | 'invalid_response';

export type PublicAccommodationsResult =
  | {
      ok: true;
      data: PublicAccommodation[];
      skippedRowCount: number;
    }
  | {
      ok: false;
      code: PublicAccommodationsErrorCode;
      error: string;
    };

export interface PublicAccommodationsQueryResult {
  data: unknown;
  error: { message?: string } | null;
}

export interface PublicAccommodationsQueryClient {
  from(relation: typeof PUBLIC_ACCOMMODATIONS_VIEW): {
    select(columns: string): {
      eq(column: 'destination_slug', value: string): PromiseLike<PublicAccommodationsQueryResult>;
    };
  };
}

export interface FetchPublicAccommodationsCoreDeps {
  client: PublicAccommodationsQueryClient | null;
  isConfigured?: boolean;
  isValidSlug: (slug: string) => boolean;
  mapRow: (raw: unknown) => MapPublicAccommodationResult;
  sortRows: (items: readonly PublicAccommodation[]) => PublicAccommodation[];
}

function getSafeErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error) {
    const trimmed = error.message.trim();
    return trimmed || fallback;
  }
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string') {
      const trimmed = message.trim();
      return trimmed || fallback;
    }
  }
  return fallback;
}

export async function fetchPublicAccommodationsByDestinationSlugCore(
  destinationSlug: string,
  deps: FetchPublicAccommodationsCoreDeps
): Promise<PublicAccommodationsResult> {
  const normalizedSlug = typeof destinationSlug === 'string' ? destinationSlug.trim().toLowerCase() : '';
  if (!normalizedSlug || !deps.isValidSlug(normalizedSlug)) {
    return {
      ok: false,
      code: 'invalid_destination_slug',
      error: 'Destination slug is invalid.',
    };
  }

  if (!deps.client || deps.isConfigured === false) {
    return {
      ok: false,
      code: 'not_configured',
      error: 'Supabase is not configured. Public accommodations cannot be loaded.',
    };
  }

  let response: PublicAccommodationsQueryResult;
  try {
    response = await deps.client
      .from(PUBLIC_ACCOMMODATIONS_VIEW)
      .select(PUBLIC_ACCOMMODATIONS_SELECT)
      .eq('destination_slug', normalizedSlug);
  } catch (err) {
    return {
      ok: false,
      code: 'query_error',
      error: getSafeErrorMessage(err, 'Failed to load public accommodations.'),
    };
  }

  if (!response || typeof response !== 'object') {
    return {
      ok: false,
      code: 'invalid_response',
      error: 'Unexpected response from public_accommodations.',
    };
  }

  if (response.error) {
    return {
      ok: false,
      code: 'query_error',
      error: getSafeErrorMessage(response.error, 'Failed to load public accommodations.'),
    };
  }

  if (!Array.isArray(response.data)) {
    return {
      ok: false,
      code: 'invalid_response',
      error: 'Unexpected response format from public_accommodations.',
    };
  }

  const mappedRows: PublicAccommodation[] = [];
  let skippedRowCount = 0;

  for (const raw of response.data) {
    const mapped = deps.mapRow(raw);
    if (!mapped.ok || mapped.data.destinationSlug !== normalizedSlug) {
      skippedRowCount += 1;
      continue;
    }
    mappedRows.push(mapped.data);
  }

  return {
    ok: true,
    data: deps.sortRows(mappedRows),
    skippedRowCount,
  };
}
