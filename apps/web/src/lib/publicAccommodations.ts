import {
  isValidSlug,
  mapPublicAccommodationRow,
  sortPublicAccommodations,
} from '@tripnest/shared';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  fetchPublicAccommodationsByDestinationSlugCore,
  type PublicAccommodationsErrorCode,
  type PublicAccommodationsQueryClient,
  type PublicAccommodationsResult,
} from '@/lib/publicAccommodationsServiceCore';

export type { PublicAccommodationsErrorCode, PublicAccommodationsResult };

/**
 * Fetches eligible public accommodations for a destination from `public.public_accommodations`,
 * filtered strictly by `destination_slug`.
 *
 * Intentionally does NOT query `public.accommodations`, `public.partners`, or
 * `public.accommodation_images`. Gallery-image fetching is deferred because
 * `public.accommodation_images` currently exposes table-level SELECT (including
 * Storage metadata columns) to `anon` without a dedicated public view.
 */
export async function fetchPublicAccommodationsByDestinationSlug(
  destinationSlug: string
): Promise<PublicAccommodationsResult> {
  const client = getSupabaseClient();
  const queryClient: PublicAccommodationsQueryClient | null = client
    ? {
        from(relation) {
          return {
            select(columns) {
              return {
                async eq(column, value) {
                  const { data, error } = await client
                    .from(relation)
                    .select(columns)
                    .eq(column, value);
                  return { data, error };
                },
              };
            },
          };
        },
      }
    : null;

  return fetchPublicAccommodationsByDestinationSlugCore(destinationSlug, {
    client: queryClient,
    isConfigured: isSupabaseConfigured,
    isValidSlug,
    mapRow: mapPublicAccommodationRow,
    sortRows: sortPublicAccommodations,
  });
}
