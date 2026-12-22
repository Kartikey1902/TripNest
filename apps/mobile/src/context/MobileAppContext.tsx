import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import {
  SEED_DESTINATIONS,
  type Destination,
  type SavedTrip,
  type UserProfile,
} from '@tripnest/shared';
import { getMobileSupabase, isMobileSupabaseConfigured } from '../lib/supabase';

const KEYS = {
  favs: '@tripnest/favs_v1',
  trips: '@tripnest/trips_v1',
  profile: '@tripnest/profile_v1',
  theme: '@tripnest/theme_v1',
};

export type ThemeMode = 'light' | 'dark' | 'system';

interface MobileAppContextValue {
  backendMode: 'supabase' | 'demo';
  destinations: Destination[];
  favouriteSlugs: string[];
  savedTrips: SavedTrip[];
  user: UserProfile | null;
  themeMode: ThemeMode;
  isDark: boolean;
  setThemeMode: (next: ThemeMode) => Promise<void>;
  toggleFavourite: (dest: Destination) => Promise<void>;
  saveTrip: (trip: SavedTrip) => Promise<void>;
  deleteTrip: (tripId: string) => Promise<void>;
  signInDemo: (profile: UserProfile) => Promise<void>;
  signOut: () => Promise<void>;
  refreshRemote: () => Promise<void>;
}

const MobileAppContext = createContext<MobileAppContextValue | null>(null);

export function MobileAppProvider({ children }: { children: React.ReactNode }) {
  const [destinations, setDestinations] = useState<Destination[]>(SEED_DESTINATIONS);
  const [favouriteSlugs, setFavouriteSlugs] = useState<string[]>([]);
  const [savedTrips, setSavedTrips] = useState<SavedTrip[]>([]);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [themeMode, setThemeModeState] = useState<ThemeMode>('light');
  const systemScheme = useColorScheme();
  const isDark = themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark');

  const setThemeMode = useCallback(async (next: ThemeMode) => {
    setThemeModeState(next);
    await AsyncStorage.setItem(KEYS.theme, next);
  }, []);

  const backendMode: 'supabase' | 'demo' = isMobileSupabaseConfigured ? 'supabase' : 'demo';

  const refreshRemote = useCallback(async () => {
    try {
      const [rawFavs, rawTrips, rawProfile, rawTheme] = await Promise.all([
        AsyncStorage.getItem(KEYS.favs),
        AsyncStorage.getItem(KEYS.trips),
        AsyncStorage.getItem(KEYS.profile),
        AsyncStorage.getItem(KEYS.theme),
      ]);
      if (rawFavs) setFavouriteSlugs(JSON.parse(rawFavs) as string[]);
      if (rawTrips) setSavedTrips(JSON.parse(rawTrips) as SavedTrip[]);
      if (rawProfile) setUser(JSON.parse(rawProfile) as UserProfile);
      if (rawTheme === 'light' || rawTheme === 'dark' || rawTheme === 'system') {
        setThemeModeState(rawTheme);
      }

      const client = getMobileSupabase();
      if (client && isMobileSupabaseConfigured) {
        const {
          data: { session },
        } = await client.auth.getSession();

        if (session?.user) {
          setUser({
            id: session.user.id,
            fullName:
              String(session.user.user_metadata?.full_name ?? session.user.email?.split('@')[0] ?? 'Traveller'),
            email: session.user.email ?? '',
            preferredTravelStyle: 'balanced',
            preferredBudgetTier: 'moderate',
            homeCity: 'Kolkata',
          });

          const { data: favRows } = await client
            .from('user_favourites')
            .select('destinations(slug)')
            .eq('user_id', session.user.id);
          if (favRows) {
            const slugs = favRows
              .map((r) => String(((r.destinations as unknown as { slug?: string }) ?? {}).slug ?? ''))
              .filter(Boolean);
            setFavouriteSlugs(slugs);
            await AsyncStorage.setItem(KEYS.favs, JSON.stringify(slugs));
          }

          const { data: tripRows } = await client
            .from('trips')
            .select('*, destinations(slug, name, states(state_name)), trip_itinerary_items(*), trip_expenses(*)')
            .eq('user_id', session.user.id)
            .order('created_at', { ascending: false });
          if (tripRows) {
            const mapped: SavedTrip[] = tripRows.map((row) => {
              const dest = (row.destinations ?? {}) as Record<string, unknown>;
              const st = (dest.states ?? {}) as Record<string, unknown>;
              const items = Array.isArray(row.trip_itinerary_items)
                ? (row.trip_itinerary_items as Array<Record<string, unknown>>)
                : [];
              const exps = Array.isArray(row.trip_expenses)
                ? (row.trip_expenses as Array<Record<string, unknown>>)
                : [];
              const mappedExps = exps.map((e) => ({
                id: String(e.id),
                category: e.category as SavedTrip['expenses'][number]['category'],
                label: String(e.category).replace(/_/g, ' '),
                estimatedAmount: Number(e.estimated_amount ?? 0),
                perPersonAmount: Math.round(
                  Number(e.estimated_amount ?? 0) / Math.max(1, Number(row.traveller_count ?? 1))
                ),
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
                estimatedTotal: mappedExps.reduce((s, e) => s + e.estimatedAmount, 0),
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
                expenses: mappedExps,
                createdAt: String(row.created_at),
                updatedAt: String(row.updated_at),
              };
            });
            setSavedTrips(mapped);
            await AsyncStorage.setItem(KEYS.trips, JSON.stringify(mapped));
          }
        }

        // Load published destinations when available in Supabase
        const { data } = await client
          .from('destinations')
          .select('*, states(state_code, state_name), categories(slug, category_name), attractions(*)')
          .eq('published_status', 'published');

        if (data && data.length > 0) {
          setDestinations(
            data.map((row) => {
              const st = (row.states ?? {}) as Record<string, unknown>;
              const cat = (row.categories ?? {}) as Record<string, unknown>;
              const rawAttrs = Array.isArray(row.attractions)
                ? (row.attractions as Array<Record<string, unknown>>)
                : [];
              return {
                id: String(row.id),
                stateId: String(row.state_id),
                stateCode: String(st.state_code ?? ''),
                stateName: String(st.state_name ?? ''),
                categoryId: String(row.category_id ?? ''),
                categorySlug: String(cat.slug ?? ''),
                categoryName: String(cat.category_name ?? 'Destination'),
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
                publishedStatus: 'published',
                attractions: rawAttrs.map((a) => ({
                  id: String(a.id),
                  destinationId: String(a.destination_id),
                  name: String(a.name),
                  description: String(a.description ?? ''),
                  category: String(a.category ?? 'Sightseeing'),
                  visitDurationHours: Number(a.visit_duration_hours ?? 2),
                  latitude: Number(a.latitude ?? row.latitude ?? 0),
                  longitude: Number(a.longitude ?? row.longitude ?? 0),
                  entryFeeEstimate: Number(a.entry_fee_estimate ?? 0),
                  bestTimeOfDay: (a.best_time_of_day as 'morning') ?? 'morning',
                  isHiddenGem: Boolean(a.is_hidden_gem),
                })),
              };
            })
          );
        }
      }
    } catch {
      // Keep local seed defaults if storage or network unavailable
    }
  }, []);

  useEffect(() => {
    void refreshRemote();
  }, [refreshRemote]);

  const toggleFavourite = useCallback(
    async (dest: Destination) => {
      const exists = favouriteSlugs.includes(dest.slug);
      const next = exists
        ? favouriteSlugs.filter((s) => s !== dest.slug)
        : [...favouriteSlugs, dest.slug];
      setFavouriteSlugs(next);
      await AsyncStorage.setItem(KEYS.favs, JSON.stringify(next));

      const client = getMobileSupabase();
      if (client && user && isMobileSupabaseConfigured) {
        if (exists) {
          await client
            .from('user_favourites')
            .delete()
            .eq('user_id', user.id)
            .eq('destination_id', dest.id);
        } else {
          await client.from('user_favourites').insert({
            user_id: user.id,
            destination_id: dest.id,
          });
        }
      }
    },
    [favouriteSlugs, user]
  );

  const saveTrip = useCallback(
    async (trip: SavedTrip) => {
      let persisted = trip;
      const client = getMobileSupabase();
      if (client && user && isMobileSupabaseConfigured) {
        const { data: inserted } = await client
          .from('trips')
          .insert({
            user_id: user.id,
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

        if (inserted) {
          const tripId = String(inserted.id);
          persisted = { ...trip, id: tripId, userId: user.id };
          if (trip.itinerary.length > 0) {
            await client.from('trip_itinerary_items').insert(
              trip.itinerary.map((it) => ({
                trip_id: tripId,
                day_number: it.dayNumber,
                attraction_id: null,
                activity_title: it.activityTitle,
                description: it.description,
                time_slot: it.timeSlot,
                estimated_cost: it.estimatedCost,
                sequence_number: it.sequenceNumber,
                notes: it.notes ?? null,
              }))
            );
          }
          if (trip.expenses.length > 0) {
            await client.from('trip_expenses').insert(
              trip.expenses.map((ex) => ({
                trip_id: tripId,
                category: ex.category,
                estimated_amount: ex.estimatedAmount,
                notes: ex.notes,
              }))
            );
          }
        }
      }

      setSavedTrips((prev) => {
        const next = [persisted, ...prev.filter((t) => t.id !== persisted.id)];
        void AsyncStorage.setItem(KEYS.trips, JSON.stringify(next));
        return next;
      });
    },
    [user]
  );

  const deleteTrip = useCallback(
    async (tripId: string) => {
      setSavedTrips((prev) => {
        const next = prev.filter((t) => t.id !== tripId);
        void AsyncStorage.setItem(KEYS.trips, JSON.stringify(next));
        return next;
      });
      const client = getMobileSupabase();
      if (client && user && isMobileSupabaseConfigured) {
        await client.from('trips').delete().eq('id', tripId);
      }
    },
    [user]
  );

  const signInDemo = useCallback(async (profile: UserProfile) => {
    setUser(profile);
    await AsyncStorage.setItem(KEYS.profile, JSON.stringify(profile));
  }, []);

  const signOut = useCallback(async () => {
    const client = getMobileSupabase();
    if (client && isMobileSupabaseConfigured) {
      await client.auth.signOut();
    }
    setUser(null);
    await AsyncStorage.removeItem(KEYS.profile);
  }, []);

  const value = useMemo<MobileAppContextValue>(
    () => ({
      backendMode,
      destinations,
      favouriteSlugs,
      savedTrips,
      user,
      themeMode,
      isDark,
      setThemeMode,
      toggleFavourite,
      saveTrip,
      deleteTrip,
      signInDemo,
      signOut,
      refreshRemote,
    }),
    [
      backendMode,
      destinations,
      favouriteSlugs,
      savedTrips,
      user,
      themeMode,
      isDark,
      setThemeMode,
      toggleFavourite,
      saveTrip,
      deleteTrip,
      signInDemo,
      signOut,
      refreshRemote,
    ]
  );

  return <MobileAppContext.Provider value={value}>{children}</MobileAppContext.Provider>;
}

export function useMobileApp(): MobileAppContextValue {
  const ctx = useContext(MobileAppContext);
  if (!ctx) throw new Error('useMobileApp must be used inside MobileAppProvider');
  return ctx;
}
