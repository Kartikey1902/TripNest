'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { SEED_DESTINATIONS, type Destination, type SavedTrip, type UserProfile } from '@tripnest/shared';
import {
  deleteRemoteTrip,
  fetchDestinations,
  fetchRemoteTrips,
  loadLocalFavourites,
  loadLocalProfile,
  loadLocalTrips,
  saveLocalDestinations,
  saveLocalFavourites,
  saveLocalProfile,
  saveLocalTrips,
  syncRemoteTrip,
} from '@/lib/repository';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

interface AppContextValue {
  backendMode: 'supabase' | 'demo';
  destinations: Destination[];
  favouriteSlugs: string[];
  savedTrips: SavedTrip[];
  user: UserProfile | null;
  isLoading: boolean;
  toggleFavourite: (destination: Destination) => Promise<void>;
  saveTrip: (trip: SavedTrip) => Promise<SavedTrip>;
  removeTrip: (tripId: string) => Promise<void>;
  updateTrip: (trip: SavedTrip) => void;
  upsertDestination: (dest: Destination) => Promise<void>;
  toggleDestinationStatus: (destId: string) => Promise<void>;
  signInDemo: (profile: UserProfile) => void;
  signOutUser: () => Promise<void>;
  refreshData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [destinations, setDestinations] = useState<Destination[]>(SEED_DESTINATIONS);
  const [favouriteSlugs, setFavouriteSlugs] = useState<string[]>([]);
  const [savedTrips, setSavedTrips] = useState<SavedTrip[]>([]);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const backendMode: 'supabase' | 'demo' = isSupabaseConfigured ? 'supabase' : 'demo';

  const refreshData = useCallback(async () => {
    setIsLoading(true);
    try {
      const dests = await fetchDestinations(true);
      setDestinations(dests);

      const client = getSupabaseClient();
      if (client && isSupabaseConfigured) {
        const {
          data: { session },
        } = await client.auth.getSession();

        if (session?.user) {
          const { data: profileRow } = await client
            .from('profiles')
            .select('*')
            .eq('id', session.user.id)
            .maybeSingle();

          const { data: roleRow, error: roleError } = await client
            .from('admin_roles')
            .select('role')
            .eq('user_id', session.user.id)
            .maybeSingle();

          let isAdminUser = Boolean(roleRow);
          if (roleError) {
            console.warn('admin_roles lookup failed, falling back to is_admin RPC:', roleError.message);
            const { data: rpcAdmin } = await client.rpc('is_admin', {
              check_uid: session.user.id,
            });
            isAdminUser = Boolean(rpcAdmin);
          }

          setUser({
            id: session.user.id,
            fullName: String(profileRow?.full_name ?? session.user.user_metadata?.full_name ?? session.user.email ?? 'Traveller'),
            email: session.user.email ?? '',
            preferredTravelStyle: (profileRow?.preferred_travel_style as UserProfile['preferredTravelStyle']) ?? 'balanced',
            preferredBudgetTier: (profileRow?.preferred_budget_tier as UserProfile['preferredBudgetTier']) ?? 'moderate',
            homeCity: String(profileRow?.home_city ?? 'Kolkata'),
            isAdmin: isAdminUser,
          });

          const { data: favRows } = await client
            .from('user_favourites')
            .select('destinations(slug)')
            .eq('user_id', session.user.id);

          if (favRows) {
            setFavouriteSlugs(
              favRows
                .map((r) => String(((r.destinations as unknown as { slug?: string }) ?? {}).slug ?? ''))
                .filter(Boolean)
            );
          }

          const remoteTrips = await fetchRemoteTrips(session.user.id);
          if (remoteTrips) setSavedTrips(remoteTrips);
        } else {
          setUser(null);
          setFavouriteSlugs(loadLocalFavourites());
          setSavedTrips(loadLocalTrips());
        }
      } else {
        setUser(loadLocalProfile());
        setFavouriteSlugs(loadLocalFavourites());
        setSavedTrips(loadLocalTrips());
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  const toggleFavourite = useCallback(
    async (destination: Destination) => {
      const exists = favouriteSlugs.includes(destination.slug);
      const next = exists
        ? favouriteSlugs.filter((s) => s !== destination.slug)
        : [...favouriteSlugs, destination.slug];

      setFavouriteSlugs(next);
      saveLocalFavourites(next);

      const client = getSupabaseClient();
      if (client && user && isSupabaseConfigured) {
        if (exists) {
          await client
            .from('user_favourites')
            .delete()
            .eq('user_id', user.id)
            .eq('destination_id', destination.id);
        } else {
          await client.from('user_favourites').insert({
            user_id: user.id,
            destination_id: destination.id,
          });
        }
      }
    },
    [favouriteSlugs, user]
  );

  const saveTrip = useCallback(
    async (trip: SavedTrip): Promise<SavedTrip> => {
      let persistedTrip = trip;
      const client = getSupabaseClient();
      if (client && user && isSupabaseConfigured) {
        const remoteId = await syncRemoteTrip(trip, user.id);
        if (remoteId) {
          persistedTrip = { ...trip, id: remoteId, userId: user.id };
        }
      }
      setSavedTrips((prev) => {
        const next = [persistedTrip, ...prev.filter((t) => t.id !== persistedTrip.id)];
        saveLocalTrips(next);
        return next;
      });
      return persistedTrip;
    },
    [user]
  );

  const updateTrip = useCallback((updated: SavedTrip) => {
    setSavedTrips((prev) => {
      const next = prev.map((t) => (t.id === updated.id ? { ...updated, updatedAt: new Date().toISOString() } : t));
      saveLocalTrips(next);
      return next;
    });
  }, []);

  const removeTrip = useCallback(
    async (tripId: string) => {
      setSavedTrips((prev) => {
        const next = prev.filter((t) => t.id !== tripId);
        saveLocalTrips(next);
        return next;
      });
      if (isSupabaseConfigured && user) {
        await deleteRemoteTrip(tripId);
      }
    },
    [user]
  );

  const upsertDestination = useCallback(
    async (dest: Destination) => {
      setDestinations((prev) => {
        const exists = prev.some((d) => d.id === dest.id);
        const next = exists ? prev.map((d) => (d.id === dest.id ? dest : d)) : [dest, ...prev];
        saveLocalDestinations(next);
        return next;
      });

      const client = getSupabaseClient();
      if (client && user?.isAdmin && isSupabaseConfigured) {
        await client.from('destinations').upsert(
          {
            state_id: dest.stateId,
            category_id: dest.categoryId,
            name: dest.name,
            slug: dest.slug,
            tagline: dest.tagline,
            description: dest.description,
            best_time: dest.bestTime,
            budget_min: dest.budgetMin,
            budget_max: dest.budgetMax,
            recommended_days_min: dest.recommendedDaysMin,
            recommended_days_max: dest.recommendedDaysMax,
            latitude: dest.latitude,
            longitude: dest.longitude,
            cover_image: dest.coverImage,
            cover_image_source: dest.coverImageSource,
            travel_tips: dest.travelTips,
            permits_info: dest.permitsInfo ?? null,
            official_source_url: dest.officialSourceUrl ?? null,
            last_checked_at: dest.lastCheckedAt,
            travel_styles: dest.travelStyles,
            nearest_hub: dest.nearestHub,
            is_featured: dest.isFeatured,
            is_hidden_gem: dest.isHiddenGem,
            published_status: dest.publishedStatus,
          },
          { onConflict: 'slug' }
        );
      }
    },
    [user]
  );

  const toggleDestinationStatus = useCallback(
    async (destId: string) => {
      const target = destinations.find((d) => d.id === destId);
      if (!target) return;
      const nextStatus: Destination['publishedStatus'] =
        target.publishedStatus === 'published' ? 'draft' : 'published';
      await upsertDestination({ ...target, publishedStatus: nextStatus });
    },
    [destinations, upsertDestination]
  );

  const signInDemo = useCallback((profile: UserProfile) => {
    setUser(profile);
    saveLocalProfile(profile);
  }, []);

  const signOutUser = useCallback(async () => {
    const client = getSupabaseClient();
    if (client && isSupabaseConfigured) {
      await client.auth.signOut();
    }
    setUser(null);
    saveLocalProfile(null);
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      backendMode,
      destinations,
      favouriteSlugs,
      savedTrips,
      user,
      isLoading,
      toggleFavourite,
      saveTrip,
      removeTrip,
      updateTrip,
      upsertDestination,
      toggleDestinationStatus,
      signInDemo,
      signOutUser,
      refreshData,
    }),
    [
      backendMode,
      destinations,
      favouriteSlugs,
      savedTrips,
      user,
      isLoading,
      toggleFavourite,
      saveTrip,
      removeTrip,
      updateTrip,
      upsertDestination,
      toggleDestinationStatus,
      signInDemo,
      signOutUser,
      refreshData,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
