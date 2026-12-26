import {
  isValidImagePathOrUrl,
  validateAccommodationImageFile,
  validateAccommodationImageMetadata,
  validateDisplayOrder,
  type Accommodation,
  type AccommodationCategory,
  type AccommodationImage,
  type AccommodationPriceRange,
  type AccommodationStatus,
  type AdminMutationResult,
  type PartnerRecord,
  type PartnerStatus,
  type PartnerType,
} from '@tripnest/shared';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  DEFAULT_SIGNED_URL_TTL_SECONDS,
  createAccommodationImageSignedUrlsCore,
  deleteAccommodationImageCore,
  mapAccommodationImageRowStrict,
  queueManualOrphanStorageCleanupCore,
  uploadAccommodationImageCore,
  type UploadImageResult,
} from '@/lib/accommodationImagesServiceCore';

// Note: Transactional audit logging for public.partners, public.accommodations,
// and public.accommodation_images is enforced by PostgreSQL AFTER triggers
// (public.log_phase_c_audit). Client code never writes duplicate audit rows here.

function mapPartnerRow(row: Record<string, unknown>): PartnerRecord {
  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    partnerType: row.partner_type as PartnerType,
    websiteUrl: row.website_url ? String(row.website_url) : undefined,
    contactName: row.contact_name ? String(row.contact_name) : undefined,
    contactEmail: row.contact_email ? String(row.contact_email) : undefined,
    contactPhone: row.contact_phone ? String(row.contact_phone) : undefined,
    status: row.status as PartnerStatus,
    notes: row.notes ? String(row.notes) : undefined,
    isSampleData: Boolean(row.is_sample_data),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapAccommodationRow(row: Record<string, unknown>): Accommodation {
  return {
    id: String(row.id),
    destinationId: String(row.destination_id),
    partnerId: row.partner_id ? String(row.partner_id) : null,
    name: String(row.name),
    slug: String(row.slug),
    category: row.category as AccommodationCategory,
    addressLine: row.address_line ? String(row.address_line) : undefined,
    locality: row.locality ? String(row.locality) : undefined,
    latitude: row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : null,
    longitude: row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : null,
    description: String(row.description ?? ''),
    amenities: Array.isArray(row.amenities) ? row.amenities.map(String) : [],
    priceRangeLabel: (row.price_range_label as AccommodationPriceRange | null) ?? null,
    indicativePriceMin:
      row.indicative_price_min !== null && row.indicative_price_min !== undefined
        ? Number(row.indicative_price_min)
        : null,
    indicativePriceMax:
      row.indicative_price_max !== null && row.indicative_price_max !== undefined
        ? Number(row.indicative_price_max)
        : null,
    currency: String(row.currency ?? 'INR'),
    bookingProvider: row.booking_provider ? String(row.booking_provider) : undefined,
    externalWebsiteUrl: row.external_website_url ? String(row.external_website_url) : undefined,
    bookingUrl: row.booking_url ? String(row.booking_url) : undefined,
    contactPhone: row.contact_phone ? String(row.contact_phone) : undefined,
    contactEmail: row.contact_email ? String(row.contact_email) : undefined,
    contactAuthorized: Boolean(row.contact_authorized),
    coverImageUrl: row.cover_image_url ? String(row.cover_image_url) : undefined,
    coverImageSource: row.cover_image_source ? String(row.cover_image_source) : undefined,
    listingStatus: row.listing_status as AccommodationStatus,
    isFeatured: Boolean(row.is_featured),
    isSponsored: Boolean(row.is_sponsored),
    isVerified: Boolean(row.is_verified),
    isSampleData: Boolean(row.is_sample_data),
    lastVerifiedAt: row.last_verified_at ? String(row.last_verified_at) : null,
    verifiedSource: row.verified_source ? String(row.verified_source) : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapAccommodationImageRow(row: Record<string, unknown>): AccommodationImage {
  return mapAccommodationImageRowStrict(row);
}

function getClientOrError() {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured) {
    return { client: null, error: 'Supabase is not configured. Live Phase C tables require Supabase.' };
  }
  return { client, error: null };
}

// ---------- Partners (super-admin only via RLS) ----------

export async function fetchPartners(): Promise<AdminMutationResult<PartnerRecord[]>> {
  const { client, error: cfgErr } = getClientOrError();
  if (!client) return { ok: false, error: cfgErr ?? undefined };
  const { data, error } = await client
    .from('partners')
    .select('*')
    .order('name', { ascending: true });
  if (error) return { ok: false, error: error.message };
  return { ok: true, data: (data ?? []).map((r) => mapPartnerRow(r as Record<string, unknown>)) };
}

export interface PartnerInput {
  id?: string;
  name: string;
  slug: string;
  partnerType: PartnerType;
  websiteUrl?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  status: PartnerStatus;
  notes?: string;
  isSampleData: boolean;
}

export async function savePartner(input: PartnerInput): Promise<AdminMutationResult<PartnerRecord>> {
  const { client, error: cfgErr } = getClientOrError();
  if (!client) return { ok: false, error: cfgErr ?? undefined };

  const payload = {
    name: input.name.trim(),
    slug: input.slug.trim(),
    partner_type: input.partnerType,
    website_url: input.websiteUrl?.trim() || null,
    contact_name: input.contactName?.trim() || null,
    contact_email: input.contactEmail?.trim() || null,
    contact_phone: input.contactPhone?.trim() || null,
    status: input.status,
    notes: input.notes?.trim() || null,
    is_sample_data: input.isSampleData,
  };

  if (input.id) {
    const { data, error } = await client
      .from('partners')
      .update(payload)
      .eq('id', input.id)
      .select('*')
      .maybeSingle();
    if (error) return { ok: false, error: error.message };
    if (!data) return { ok: false, error: 'Partner was not updated (permission denied or record not found).' };
    return { ok: true, data: mapPartnerRow(data as Record<string, unknown>) };
  }

  const { data, error } = await client.from('partners').insert(payload).select('*').single();
  if (error || !data) return { ok: false, error: error?.message ?? 'Could not create partner.' };
  return { ok: true, data: mapPartnerRow(data as Record<string, unknown>) };
}

export async function deletePartner(id: string): Promise<AdminMutationResult> {
  const { client, error: cfgErr } = getClientOrError();
  if (!client) return { ok: false, error: cfgErr ?? undefined };
  const { data, error } = await client.from('partners').delete().eq('id', id).select('id');
  if (error) return { ok: false, error: error.message };
  if (!data || data.length === 0) {
    return { ok: false, error: 'Partner was not deleted (permission denied or record not found).' };
  }
  return { ok: true };
}

// ---------- Accommodations (RLS + DB editor guard trigger) ----------

export async function fetchAccommodations(): Promise<AdminMutationResult<Accommodation[]>> {
  const { client, error: cfgErr } = getClientOrError();
  if (!client) return { ok: false, error: cfgErr ?? undefined };
  const { data, error } = await client
    .from('accommodations')
    .select('*')
    .order('updated_at', { ascending: false });
  if (error) return { ok: false, error: error.message };
  return { ok: true, data: (data ?? []).map((r) => mapAccommodationRow(r as Record<string, unknown>)) };
}

export interface AccommodationInput {
  id?: string;
  destinationId: string;
  partnerId?: string | null;
  name: string;
  slug: string;
  category: AccommodationCategory;
  addressLine?: string;
  locality?: string;
  latitude?: number | null;
  longitude?: number | null;
  description: string;
  amenities: string[];
  priceRangeLabel?: AccommodationPriceRange | null;
  indicativePriceMin?: number | null;
  indicativePriceMax?: number | null;
  currency?: string;
  bookingProvider?: string;
  externalWebsiteUrl?: string;
  bookingUrl?: string;
  contactPhone?: string;
  contactEmail?: string;
  contactAuthorized: boolean;
  coverImageUrl?: string;
  coverImageSource?: string;
  listingStatus: AccommodationStatus;
  isFeatured: boolean;
  isSponsored: boolean;
  isVerified: boolean;
  isSampleData: boolean;
  lastVerifiedAt?: string | null;
  verifiedSource?: string;
}

export async function saveAccommodation(
  input: AccommodationInput,
  isSuperAdmin: boolean
): Promise<AdminMutationResult<Accommodation>> {
  const { client, error: cfgErr } = getClientOrError();
  if (!client) return { ok: false, error: cfgErr ?? undefined };

  // Ordinary content fields allowed for both editors and super-admins
  const basePayload: Record<string, unknown> = {
    destination_id: input.destinationId,
    name: input.name.trim(),
    slug: input.slug.trim(),
    category: input.category,
    address_line: input.addressLine?.trim() || null,
    locality: input.locality?.trim() || null,
    latitude: input.latitude ?? null,
    longitude: input.longitude ?? null,
    description: input.description.trim(),
    amenities: input.amenities,
    price_range_label: input.priceRangeLabel ?? null,
    indicative_price_min: input.indicativePriceMin ?? null,
    indicative_price_max: input.indicativePriceMax ?? null,
    currency: (input.currency ?? 'INR').toUpperCase(),
    booking_provider: input.bookingProvider?.trim() || null,
    external_website_url: input.externalWebsiteUrl?.trim() || null,
    booking_url: input.bookingUrl?.trim() || null,
    contact_phone: input.contactPhone?.trim() || null,
    contact_email: input.contactEmail?.trim() || null,
    cover_image_url: input.coverImageUrl?.trim() || null,
    cover_image_source: input.coverImageSource?.trim() || null,
  };

  // Governance & partner fields are sent only by super-admins
  // (DB policies + trigger enforce this even if bypassed client-side)
  if (isSuperAdmin) {
    basePayload.partner_id = input.partnerId || null;
    basePayload.contact_authorized = input.contactAuthorized;
    basePayload.listing_status = input.listingStatus;
    basePayload.is_featured = input.isFeatured;
    basePayload.is_sponsored = input.isSponsored;
    basePayload.is_verified = input.isVerified;
    basePayload.is_sample_data = input.isSampleData;
    basePayload.last_verified_at = input.lastVerifiedAt || null;
    basePayload.verified_source = input.verifiedSource?.trim() || null;
  }

  if (input.id) {
    const { data, error } = await client
      .from('accommodations')
      .update(basePayload)
      .eq('id', input.id)
      .select('*')
      .maybeSingle();
    if (error) return { ok: false, error: error.message };
    if (!data) {
      return {
        ok: false,
        error: 'Accommodation was not updated (permission denied, non-draft editor restriction, or record not found).',
      };
    }
    return { ok: true, data: mapAccommodationRow(data as Record<string, unknown>) };
  }

  const { data, error } = await client
    .from('accommodations')
    .insert(basePayload)
    .select('*')
    .single();
  if (error || !data) {
    return { ok: false, error: error?.message ?? 'Could not create accommodation.' };
  }
  return { ok: true, data: mapAccommodationRow(data as Record<string, unknown>) };
}

export async function deleteAccommodation(id: string): Promise<AdminMutationResult> {
  const { client, error: cfgErr } = getClientOrError();
  if (!client) return { ok: false, error: cfgErr ?? undefined };
  const { data, error } = await client.from('accommodations').delete().eq('id', id).select('id');
  if (error) return { ok: false, error: error.message };
  if (!data || data.length === 0) {
    return {
      ok: false,
      error: 'Accommodation was not deleted (super-admin permission required or record not found).',
    };
  }
  return { ok: true };
}

// ---------- Accommodation Images ----------

export async function fetchAccommodationImages(
  accommodationId: string
): Promise<AdminMutationResult<AccommodationImage[]>> {
  const { client, error: cfgErr } = getClientOrError();
  if (!client) return { ok: false, error: cfgErr ?? undefined };
  const { data, error } = await client
    .from('accommodation_images')
    .select('*')
    .eq('accommodation_id', accommodationId)
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: true })
    .order('id', { ascending: true });
  if (error) return { ok: false, error: error.message };
  try {
    return {
      ok: true,
      data: (data ?? []).map((r) => mapAccommodationImageRow(r as Record<string, unknown>)),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid accommodation image row returned.',
    };
  }
}

export async function addAccommodationImage(input: {
  accommodationId: string;
  imageUrl: string;
  caption: string;
  sourceName: string;
  usageRights: string;
  displayOrder: number;
}): Promise<AdminMutationResult<AccommodationImage>> {
  const trimmedUrl = input.imageUrl.trim();
  if (!isValidImagePathOrUrl(trimmedUrl)) {
    return { ok: false, error: 'Image URL must be a valid root-relative path or http(s) URL.' };
  }
  const metaErr = validateAccommodationImageMetadata({
    sourceName: input.sourceName,
    usageRights: input.usageRights,
    displayOrder: input.displayOrder,
  });
  if (metaErr) return { ok: false, error: metaErr };

  const { client, error: cfgErr } = getClientOrError();
  if (!client) return { ok: false, error: cfgErr ?? undefined };
  const { data, error } = await client
    .from('accommodation_images')
    .insert({
      accommodation_id: input.accommodationId,
      image_url: trimmedUrl,
      caption: input.caption.trim() || null,
      source_name: input.sourceName.trim(),
      usage_rights: input.usageRights.trim(),
      display_order: input.displayOrder,
    })
    .select('*')
    .single();
  if (error || !data) {
    return { ok: false, error: error?.message ?? 'Could not add accommodation image.' };
  }
  try {
    return { ok: true, data: mapAccommodationImageRow(data as Record<string, unknown>) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid accommodation image row returned.',
    };
  }
}

export async function updateAccommodationImage(input: {
  id: string;
  caption: string;
  sourceName: string;
  usageRights: string;
  displayOrder: number;
}): Promise<AdminMutationResult<AccommodationImage>> {
  if (!input.id.trim()) {
    return { ok: false, error: 'Image ID is required.' };
  }
  const metaErr = validateAccommodationImageMetadata({
    sourceName: input.sourceName,
    usageRights: input.usageRights,
    displayOrder: input.displayOrder,
  });
  if (metaErr) return { ok: false, error: metaErr };

  const { client, error: cfgErr } = getClientOrError();
  if (!client) return { ok: false, error: cfgErr ?? undefined };
  const { data, error } = await client
    .from('accommodation_images')
    .update({
      caption: input.caption.trim() || null,
      source_name: input.sourceName.trim(),
      usage_rights: input.usageRights.trim(),
      display_order: input.displayOrder,
    })
    .eq('id', input.id)
    .select('*')
    .maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!data) {
    return { ok: false, error: 'Image was not updated (permission denied or record not found).' };
  }
  try {
    return { ok: true, data: mapAccommodationImageRow(data as Record<string, unknown>) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid accommodation image row returned.',
    };
  }
}

export async function reorderAccommodationImages(
  updates: ReadonlyArray<{ id: string; displayOrder: number }>
): Promise<
  AdminMutationResult<{
    succeededIds: string[];
    failed: Array<{ id: string; error: string }>;
  }>
> {
  if (updates.length === 0) {
    return { ok: true, data: { succeededIds: [], failed: [] } };
  }

  // Validate all items before performing any write
  const seenIds = new Set<string>();
  for (const item of updates) {
    if (!item.id.trim()) {
      return { ok: false, error: 'Every reorder entry requires a valid image ID.' };
    }
    if (seenIds.has(item.id)) {
      return { ok: false, error: 'Duplicate image ID found in reorder request.' };
    }
    seenIds.add(item.id);
    const orderErr = validateDisplayOrder(item.displayOrder);
    if (orderErr) {
      return { ok: false, error: `Invalid display order: ${orderErr}` };
    }
  }

  const { client, error: cfgErr } = getClientOrError();
  if (!client) return { ok: false, error: cfgErr ?? undefined };

  const succeededIds: string[] = [];
  const failed: Array<{ id: string; error: string }> = [];

  for (const item of updates) {
    const { data, error } = await client
      .from('accommodation_images')
      .update({ display_order: item.displayOrder })
      .eq('id', item.id)
      .select('id')
      .maybeSingle();

    if (error) {
      failed.push({ id: item.id, error: error.message });
    } else if (!data) {
      failed.push({
        id: item.id,
        error: 'Image was not updated (permission denied or record not found).',
      });
    } else {
      succeededIds.push(item.id);
    }
  }

  if (failed.length > 0) {
    const summary =
      succeededIds.length > 0
        ? `Partial reorder failure: ${succeededIds.length} updated, ${failed.length} failed (${failed[0].error}). Gallery reloaded to reflect actual order.`
        : `Reorder failed: ${failed[0].error}`;
    return {
      ok: false,
      error: summary,
      data: { succeededIds, failed },
    };
  }

  return { ok: true, data: { succeededIds, failed } };
}

export async function deleteAccommodationImage(
  id: string
): Promise<AdminMutationResult<{ cleanupQueued: boolean }>> {
  const { client, error: cfgErr } = getClientOrError();
  if (!client) return { ok: false, error: cfgErr ?? undefined };
  return deleteAccommodationImageCore(id, async (imageId) => {
    const { data, error } = await client
      .from('accommodation_images')
      .delete()
      .eq('id', imageId)
      .select('id, storage_path');
    return {
      data: (data as Array<{ id: string; storage_path?: string | null }> | null) ?? null,
      error: error ? { message: error.message } : null,
    };
  });
}

export async function uploadAccommodationImage(input: {
  accommodationId: string;
  file: File;
  caption: string;
  sourceName: string;
  usageRights: string;
  displayOrder: number;
}): Promise<
  AdminMutationResult<UploadImageResult> & {
    cleanupQueued?: boolean;
    reconciliationPending?: boolean;
  }
> {
  const { client, error: cfgErr } = getClientOrError();
  if (!client) return { ok: false, error: cfgErr ?? undefined };
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, '');
  if (!baseUrl) {
    return { ok: false, error: 'Supabase URL is not configured.' };
  }

  return uploadAccommodationImageCore(input, {
    edgeFunctionUrl: `${baseUrl}/functions/v1/upload-accommodation-image`,
    getAccessToken: async () => {
      const { data } = await client.auth.getSession();
      return data.session?.access_token ?? null;
    },
    validateFileBytes: (fileInput) => validateAccommodationImageFile(fileInput),
    validateMetadata: (metaInput) => validateAccommodationImageMetadata(metaInput),
  });
}

export async function createAccommodationImageSignedUrls(
  storagePaths: readonly string[],
  ttlSeconds: number = DEFAULT_SIGNED_URL_TTL_SECONDS
): Promise<AdminMutationResult<Record<string, string>>> {
  const { client, error: cfgErr } = getClientOrError();
  if (!client) return { ok: false, error: cfgErr ?? undefined };
  return createAccommodationImageSignedUrlsCore(
    storagePaths,
    async (bucketId, paths, ttl) => {
      const { data, error } = await client.storage
        .from(bucketId)
        .createSignedUrls(paths, ttl);
      return {
        data: (data ?? null) as Array<{ path: string | null; signedUrl: string | null; error?: string | null }> | null,
        error: error ? { message: error.message } : null,
      };
    },
    ttlSeconds
  );
}

export async function queueManualOrphanStorageCleanup(
  storagePath: string
): Promise<AdminMutationResult<{ queueId: string; storagePath: string }>> {
  const { client, error: cfgErr } = getClientOrError();
  if (!client) return { ok: false, error: cfgErr ?? undefined };
  return queueManualOrphanStorageCleanupCore(storagePath, async (fnName, args) => {
    const { data, error } = await client.rpc(fnName, args);
    return {
      data,
      error: error ? { message: error.message } : null,
    };
  });
}

export async function setAccommodationCoverImage(
  accommodationId: string,
  coverImageUrl: string,
  coverImageSource: string
): Promise<AdminMutationResult<Accommodation>> {
  const trimmedUrl = coverImageUrl.trim();
  if (!isValidImagePathOrUrl(trimmedUrl)) {
    return { ok: false, error: 'Cover image URL must be a valid root-relative path or http(s) URL.' };
  }
  const { client, error: cfgErr } = getClientOrError();
  if (!client) return { ok: false, error: cfgErr ?? undefined };
  const { data, error } = await client
    .from('accommodations')
    .update({
      cover_image_url: trimmedUrl,
      cover_image_source: coverImageSource.trim() || null,
    })
    .eq('id', accommodationId)
    .select('*')
    .maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!data) {
    return { ok: false, error: 'Cover image was not updated (permission denied or record not found).' };
  }
  return { ok: true, data: mapAccommodationRow(data as Record<string, unknown>) };
}

export async function clearAccommodationCoverImage(
  accommodationId: string
): Promise<AdminMutationResult<Accommodation>> {
  if (!accommodationId.trim()) {
    return { ok: false, error: 'Accommodation ID is required.' };
  }
  const { client, error: cfgErr } = getClientOrError();
  if (!client) return { ok: false, error: cfgErr ?? undefined };
  const { data, error } = await client
    .from('accommodations')
    .update({
      cover_image_url: null,
      cover_image_source: null,
    })
    .eq('id', accommodationId)
    .select('*')
    .maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!data) {
    return { ok: false, error: 'Cover image was not cleared (permission denied or record not found).' };
  }
  return { ok: true, data: mapAccommodationRow(data as Record<string, unknown>) };
}
