import {
  SEED_CATEGORIES,
  SEED_DESTINATIONS,
  SEED_STATES,
  type Attraction,
  type Category,
  type Destination,
  type SavedTrip,
  type StateRegion,
  type UserProfile,
} from '@tripnest/shared';
import { getSupabaseClient, isSupabaseConfigured } from './supabase';

const STORAGE_KEYS = {
  favourites: 'tripnest_favourites_v1',
  trips: 'tripnest_saved_trips_v1',
  destinations: 'tripnest_admin_destinations_v1',
  profile: 'tripnest_demo_profile_v1',
};

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function getInitialStates(): StateRegion[] {
  return SEED_STATES;
}

export function getInitialCategories(): Category[] {
  return SEED_CATEGORIES;
}

function mapSupabaseDestination(row: Record<string, unknown>): Destination {
  const state = (row.states ?? {}) as Record<string, unknown>;
  const category = (row.categories ?? {}) as Record<string, unknown>;
  const rawAttractions = Array.isArray(row.attractions)
    ? (row.attractions as Array<Record<string, unknown>>)
    : [];

  const attractions: Attraction[] = rawAttractions.map((a) => ({
    id: String(a.id),
    destinationId: String(a.destination_id),
    name: String(a.name),
    description: String(a.description ?? ''),
    category: String(a.category ?? 'Sightseeing'),
    visitDurationHours: Number(a.visit_duration_hours ?? 2),
    latitude: Number(a.latitude ?? row.latitude ?? 0),
    longitude: Number(a.longitude ?? row.longitude ?? 0),
    entryFeeEstimate: Number(a.entry_fee_estimate ?? 0),
    bestTimeOfDay: (a.best_time_of_day as Attraction['bestTimeOfDay']) ?? 'morning',
    isHiddenGem: Boolean(a.is_hidden_gem),
  }));

  return {
    id: String(row.id),
    stateId: String(row.state_id),
    stateCode: String(state.state_code ?? ''),
    stateName: String(state.state_name ?? ''),
    categoryId: String(row.category_id ?? ''),
    categorySlug: String(category.slug ?? ''),
    categoryName: String(category.category_name ?? 'Destination'),
    name: String(row.name),
    slug: String(row.slug),
    tagline: String(row.tagline ?? ''),
    description: String(row.description ?? ''),
    bestTime: String(row.best_time ?? ''),
    bestMonths: Array.isArray(row.best_months) ? (row.best_months as number[]) : [],
    budgetMin: Number(row.budget_min ?? 0),
    budgetMax: Number(row.budget_max ?? 0),
    recommendedDaysMin: Number(row.recommended_days_min ?? 2),
    recommendedDaysMax: Number(row.recommended_days_max ?? 4),
    latitude: Number(row.latitude ?? 0),
    longitude: Number(row.longitude ?? 0),
    coverImage: String(row.cover_image ?? '/images/hero-eastern-india.jpg'),
    coverImageSource: String(row.cover_image_source ?? 'TripNest Editorial'),
    travelTips: Array.isArray(row.travel_tips) ? (row.travel_tips as string[]) : [],
    permitsInfo: row.permits_info ? String(row.permits_info) : undefined,
    officialSourceUrl: row.official_source_url ? String(row.official_source_url) : undefined,
    lastCheckedAt: String(row.last_checked_at ?? '2026-12-15'),
    travelStyles: Array.isArray(row.travel_styles)
      ? (row.travel_styles as Destination['travelStyles'])
      : ['balanced'],
    nearestHub: String(row.nearest_hub ?? ''),
    isFeatured: Boolean(row.is_featured),
    isHiddenGem: Boolean(row.is_hidden_gem),
    publishedStatus: (row.published_status as Destination['publishedStatus']) ?? 'published',
    attractions,
  };
}

export async function fetchDestinations(includeUnpublished = false): Promise<Destination[]> {
  const client = getSupabaseClient();
  if (client && isSupabaseConfigured) {
    let query = client
      .from('destinations')
      .select('*, states(state_code, state_name), categories(slug, category_name), attractions(*)');
    if (!includeUnpublished) {
      query = query.eq('published_status', 'published');
    }
    const { data, error } = await query.order('is_featured', { ascending: false });
    if (!error && data && data.length > 0) {
      return data.map((row) => mapSupabaseDestination(row as Record<string, unknown>));
    }
  }

  // Fallback / Demo mode using curated local seed + any local admin changes
  if (canUseStorage()) {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEYS.destinations);
      if (saved) {
        const parsed = JSON.parse(saved) as Destination[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return includeUnpublished
            ? parsed
            : parsed.filter((d) => d.publishedStatus === 'published');
        }
      }
    } catch {
      // ignore corrupted storage
    }
  }
  return includeUnpublished
    ? SEED_DESTINATIONS
    : SEED_DESTINATIONS.filter((d) => d.publishedStatus === 'published');
}

export function saveLocalDestinations(destinations: Destination[]): void {
  if (!canUseStorage()) return;
  window.localStorage.setItem(STORAGE_KEYS.destinations, JSON.stringify(destinations));
}

export function loadLocalFavourites(): string[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.favourites);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalFavourites(ids: string[]): void {
  if (!canUseStorage()) return;
  window.localStorage.setItem(STORAGE_KEYS.favourites, JSON.stringify(ids));
}

export function loadLocalTrips(): SavedTrip[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.trips);
    return raw ? (JSON.parse(raw) as SavedTrip[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalTrips(trips: SavedTrip[]): void {
  if (!canUseStorage()) return;
  window.localStorage.setItem(STORAGE_KEYS.trips, JSON.stringify(trips));
}

export function loadLocalProfile(): UserProfile | null {
  if (!canUseStorage()) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.profile);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

export function saveLocalProfile(profile: UserProfile | null): void {
  if (!canUseStorage()) return;
  if (!profile) {
    window.localStorage.removeItem(STORAGE_KEYS.profile);
  } else {
    window.localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
  }
}

export async function syncRemoteTrip(trip: SavedTrip, userId: string): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data: inserted, error } = await client
    .from('trips')
    .insert({
      user_id: userId,
      trip_name: trip.tripName,
      start_location: trip.startLocation,
      destination_id: trip.destinationId,
      start_date: trip.startDate ?? null,
      end_date: trip.endDate ?? null,
      duration_days: trip.durationDays,
      traveller_count: trip.travellerCount,
      budget: trip.budget,
      travel_style: trip.travelStyle,
      pace: trip.pace,
      notes: trip.notes ?? null,
      is_shared: trip.isShared,
      share_slug: trip.shareSlug,
    })
    .select('id')
    .single();

  if (error || !inserted) return null;

  const tripId = String(inserted.id);

  if (trip.itinerary.length > 0) {
    await client.from('trip_itinerary_items').insert(
      trip.itinerary.map((item) => ({
        trip_id: tripId,
        day_number: item.dayNumber,
        attraction_id: null,
        activity_title: item.activityTitle,
        description: item.description,
        time_slot: item.timeSlot,
        estimated_cost: item.estimatedCost,
        sequence_number: item.sequenceNumber,
        notes: item.notes ?? null,
      }))
    );
  }

  if (trip.expenses.length > 0) {
    await client.from('trip_expenses').insert(
      trip.expenses.map((exp) => ({
        trip_id: tripId,
        category: exp.category,
        estimated_amount: exp.estimatedAmount,
        notes: exp.notes,
      }))
    );
  }

  return tripId;
}

export async function fetchRemoteTrips(userId: string): Promise<SavedTrip[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client
    .from('trips')
    .select('*, destinations(slug, name, states(state_name)), trip_itinerary_items(*), trip_expenses(*)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error || !data) return null;

  return data.map((row) => {
    const dest = (row.destinations ?? {}) as Record<string, unknown>;
    const st = (dest.states ?? {}) as Record<string, unknown>;
    const items = Array.isArray(row.trip_itinerary_items)
      ? (row.trip_itinerary_items as Array<Record<string, unknown>>)
      : [];
    const exps = Array.isArray(row.trip_expenses)
      ? (row.trip_expenses as Array<Record<string, unknown>>)
      : [];

    const mappedExpenses = exps.map((e) => ({
      id: String(e.id),
      category: e.category as SavedTrip['expenses'][number]['category'],
      label: String(e.category).replace(/_/g, ' '),
      estimatedAmount: Number(e.estimated_amount ?? 0),
      perPersonAmount: Math.round(Number(e.estimated_amount ?? 0) / Math.max(1, Number(row.traveller_count ?? 1))),
      notes: String(e.notes ?? ''),
    }));

    return {
      id: String(row.id),
      userId: String(row.user_id),
      tripName: String(row.trip_name),
      startLocation: String(row.start_location),
      destinationId: String(row.destination_id),
      destinationSlug: String(dest.slug ?? ''),
      destinationName: String(dest.name ?? ''),
      stateName: String(st.state_name ?? ''),
      startDate: row.start_date ? String(row.start_date) : undefined,
      endDate: row.end_date ? String(row.end_date) : undefined,
      durationDays: Number(row.duration_days),
      travellerCount: Number(row.traveller_count),
      budget: Number(row.budget),
      estimatedTotal: mappedExpenses.reduce((s, e) => s + e.estimatedAmount, 0),
      travelStyle: row.travel_style as SavedTrip['travelStyle'],
      pace: row.pace as SavedTrip['pace'],
      notes: row.notes ? String(row.notes) : undefined,
      isShared: Boolean(row.is_shared),
      shareSlug: String(row.share_slug ?? row.id),
      itinerary: items
        .map((it) => ({
          id: String(it.id),
          dayNumber: Number(it.day_number),
          attractionId: it.attraction_id ? String(it.attraction_id) : null,
          activityTitle: String(it.activity_title),
          description: String(it.description ?? ''),
          timeSlot: (it.time_slot as SavedTrip['itinerary'][number]['timeSlot']) ?? 'Morning',
          estimatedCost: Number(it.estimated_cost ?? 0),
          sequenceNumber: Number(it.sequence_number ?? 0),
          notes: it.notes ? String(it.notes) : undefined,
        }))
        .sort((a, b) => a.dayNumber - b.dayNumber || a.sequenceNumber - b.sequenceNumber),
      expenses: mappedExpenses,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  });
}

export async function deleteRemoteTrip(tripId: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  await client.from('trips').delete().eq('id', tripId);
}
