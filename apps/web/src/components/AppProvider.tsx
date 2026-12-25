'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  SEED_DESTINATIONS,
  type AdminMutationResult,
  type Destination,
  type DestinationImage,
  type SavedTrip,
  type UserProfile,
} from '@tripnest/shared';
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
  upsertDestination: (
    dest: Destination,
    mode?: 'create' | 'update',
    auditAction?: string
  ) => Promise<AdminMutationResult<Destination>>;
  deleteDestination: (destId: string) => Promise<AdminMutationResult>;
  toggleDestinationStatus: (destId: string) => Promise<AdminMutationResult>;
  fetchDestinationImages: (destId: string) => Promise<AdminMutationResult<DestinationImage[]>>;
  addDestinationImage: (
    image: Omit<DestinationImage, 'id'>
  ) => Promise<AdminMutationResult<DestinationImage>>;
  deleteDestinationImage: (imageId: string, destinationId: string) => Promise<AdminMutationResult>;
  logAdminAudit: (
    action: string,
    entityType: string,
    entityId: string | null,
    details?: Record<string, unknown>
  ) => Promise<AdminMutationResult>;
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

          let detectedRole: UserProfile['adminRole'] = null;
          if (roleRow?.role === 'admin' || roleRow?.role === 'editor') {
            detectedRole = roleRow.role;
          } else if (roleError) {
            console.warn('admin_roles lookup failed, falling back to RPC:', roleError.message);
            const { data: rpcSuper } = await client.rpc('is_super_admin', {
              check_uid: session.user.id,
            });
            if (rpcSuper) {
              detectedRole = 'admin';
            } else {
              const { data: rpcAdmin } = await client.rpc('is_admin', {
                check_uid: session.user.id,
              });
              detectedRole = rpcAdmin ? 'editor' : null;
            }
          }

          setUser({
            id: session.user.id,
            fullName: String(profileRow?.full_name ?? session.user.user_metadata?.full_name ?? session.user.email ?? 'Traveller'),
            email: session.user.email ?? '',
            preferredTravelStyle: (profileRow?.preferred_travel_style as UserProfile['preferredTravelStyle']) ?? 'balanced',
            preferredBudgetTier: (profileRow?.preferred_budget_tier as UserProfile['preferredBudgetTier']) ?? 'moderate',
            homeCity: String(profileRow?.home_city ?? 'Kolkata'),
            isAdmin: Boolean(detectedRole),
            adminRole: detectedRole,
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

  const logAdminAudit = useCallback(
    async (
      action: string,
      entityType: string,
      entityId: string | null,
      details: Record<string, unknown> = {}
    ): Promise<AdminMutationResult> => {
      const client = getSupabaseClient();
      if (!client || !isSupabaseConfigured) return { ok: true };
      if (!user?.isAdmin) {
        return { ok: false, error: 'Admin or editor role required to write audit logs.' };
      }
      const { error } = await client.from('admin_audit_logs').insert({
        admin_user_id: user.id,
        action,
        entity_type: entityType,
        entity_id: entityId,
        details,
      });
      if (error) {
        console.warn('Audit log write failed:', error.message);
        return { ok: false, error: error.message };
      }
      return { ok: true };
    },
    [user]
  );

  const upsertDestination = useCallback(
    async (
      dest: Destination,
      mode: 'create' | 'update' = 'update',
      auditAction?: string
    ): Promise<AdminMutationResult<Destination>> => {
      const client = getSupabaseClient();
      if (client && isSupabaseConfigured) {
        if (!user?.isAdmin) {
          return { ok: false, error: 'Admin or editor role required to modify destinations.' };
        }

        // Resolve real UUIDs for state_id and category_id (seed IDs like 'state-wb' are not UUIDs)
        let resolvedStateId = dest.stateId;
        if (!/^[0-9a-f-]{36}$/i.test(resolvedStateId)) {
          const { data: stateRow, error: stateErr } = await client
            .from('states')
            .select('id')
            .eq('state_code', dest.stateCode)
            .maybeSingle();
          if (stateErr || !stateRow?.id) {
            return {
              ok: false,
              error: stateErr?.message ?? `Could not resolve state UUID for ${dest.stateCode}.`,
            };
          }
          resolvedStateId = String(stateRow.id);
        }

        let resolvedCategoryId: string | null = dest.categoryId || null;
        if (resolvedCategoryId && !/^[0-9a-f-]{36}$/i.test(resolvedCategoryId)) {
          const { data: catRow, error: catErr } = await client
            .from('categories')
            .select('id')
            .eq('slug', dest.categorySlug)
            .maybeSingle();
          if (catErr) {
            return { ok: false, error: catErr.message };
          }
          resolvedCategoryId = catRow?.id ? String(catRow.id) : null;
        }

        const payload = {
          state_id: resolvedStateId,
          category_id: resolvedCategoryId,
          name: dest.name,
          slug: dest.slug,
          tagline: dest.tagline,
          description: dest.description,
          best_time: dest.bestTime,
          best_months: dest.bestMonths,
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
        };

        const { data: savedRow, error } = await client
          .from('destinations')
          .upsert(payload, { onConflict: 'slug' })
          .select('id, slug')
          .single();

        if (error || !savedRow) {
          return { ok: false, error: error?.message ?? 'Failed to save destination in Supabase.' };
        }

        const persisted: Destination = {
          ...dest,
          id: String(savedRow.id),
          stateId: resolvedStateId,
          categoryId: resolvedCategoryId ?? '',
        };

        setDestinations((prev) => {
          const exists = prev.some((d) => d.id === persisted.id || d.slug === persisted.slug);
          const next = exists
            ? prev.map((d) => (d.id === persisted.id || d.slug === persisted.slug ? persisted : d))
            : [persisted, ...prev];
          saveLocalDestinations(next);
          return next;
        });

        await logAdminAudit(
          auditAction ?? (mode === 'create' ? 'destination.create' : 'destination.update'),
          'destination',
          persisted.id,
          { slug: persisted.slug, name: persisted.name, published_status: persisted.publishedStatus }
        );

        return { ok: true, data: persisted };
      }

      // Demo mode fallback
      setDestinations((prev) => {
        const exists = prev.some((d) => d.id === dest.id);
        const next = exists ? prev.map((d) => (d.id === dest.id ? dest : d)) : [dest, ...prev];
        saveLocalDestinations(next);
        return next;
      });
      return { ok: true, data: dest };
    },
    [user, logAdminAudit]
  );

  const deleteDestination = useCallback(
    async (destId: string): Promise<AdminMutationResult> => {
      const target = destinations.find((d) => d.id === destId);
      const client = getSupabaseClient();
      if (client && isSupabaseConfigured) {
        if (!user?.isAdmin) {
          return { ok: false, error: 'Admin or editor role required to delete destinations.' };
        }
        const { data: deletedRows, error } = await client
          .from('destinations')
          .delete()
          .eq('id', destId)
          .select('id');
        if (error) {
          if (error.code === '23503') {
            return {
              ok: false,
              error:
                'Cannot delete because saved user trips reference this destination. Set its status to "archived" or "draft" instead.',
            };
          }
          return { ok: false, error: error.message };
        }
        if (!deletedRows || deletedRows.length === 0) {
          return {
            ok: false,
            error: 'Destination was not deleted (permission denied or record not found).',
          };
        }
        await logAdminAudit('destination.delete', 'destination', destId, {
          slug: target?.slug,
          name: target?.name,
        });
      }

      setDestinations((prev) => {
        const next = prev.filter((d) => d.id !== destId);
        saveLocalDestinations(next);
        return next;
      });
      return { ok: true };
    },
    [destinations, user, logAdminAudit]
  );

  const toggleDestinationStatus = useCallback(
    async (destId: string): Promise<AdminMutationResult> => {
      const target = destinations.find((d) => d.id === destId);
      if (!target) return { ok: false, error: 'Destination not found.' };
      const nextStatus: Destination['publishedStatus'] =
        target.publishedStatus === 'published' ? 'draft' : 'published';
      const action = nextStatus === 'published' ? 'destination.publish' : 'destination.unpublish';
      const result = await upsertDestination({ ...target, publishedStatus: nextStatus }, 'update', action);
      return result.ok ? { ok: true } : { ok: false, error: result.error };
    },
    [destinations, upsertDestination]
  );

  const fetchDestinationImages = useCallback(
    async (destId: string): Promise<AdminMutationResult<DestinationImage[]>> => {
      const client = getSupabaseClient();
      if (!client || !isSupabaseConfigured) {
        const dest = destinations.find((d) => d.id === destId);
        return {
          ok: true,
          data: dest
            ? [
                {
                  id: `demo-img-${dest.id}`,
                  destinationId: dest.id,
                  imageUrl: dest.coverImage,
                  caption: `${dest.name} cover image`,
                  displayOrder: 0,
                  sourceName: dest.coverImageSource,
                  usageRights: 'Demo / Original editorial',
                },
              ]
            : [],
        };
      }
      const { data, error } = await client
        .from('destination_images')
        .select('*')
        .eq('destination_id', destId)
        .order('display_order', { ascending: true });
      if (error) return { ok: false, error: error.message };
      const mapped: DestinationImage[] = (data ?? []).map((row) => ({
        id: String(row.id),
        destinationId: String(row.destination_id),
        imageUrl: String(row.image_url),
        caption: String(row.caption ?? ''),
        displayOrder: Number(row.display_order ?? 0),
        sourceName: String(row.source_name ?? ''),
        usageRights: String(row.usage_rights ?? ''),
      }));
      return { ok: true, data: mapped };
    },
    [destinations]
  );

  const addDestinationImage = useCallback(
    async (
      image: Omit<DestinationImage, 'id'>
    ): Promise<AdminMutationResult<DestinationImage>> => {
      const client = getSupabaseClient();
      if (!client || !isSupabaseConfigured) {
        return {
          ok: true,
          data: { ...image, id: `demo-img-${Date.now()}` },
        };
      }
      if (!user?.isAdmin) {
        return { ok: false, error: 'Admin or editor role required to manage images.' };
      }
      const { data, error } = await client
        .from('destination_images')
        .insert({
          destination_id: image.destinationId,
          image_url: image.imageUrl,
          caption: image.caption,
          display_order: image.displayOrder,
          source_name: image.sourceName,
          usage_rights: image.usageRights,
        })
        .select('*')
        .single();
      if (error || !data) {
        return { ok: false, error: error?.message ?? 'Could not add destination image.' };
      }
      await logAdminAudit('destination_image.create', 'destination_image', String(data.id), {
        destination_id: image.destinationId,
        image_url: image.imageUrl,
        source_name: image.sourceName,
      });
      return {
        ok: true,
        data: {
          id: String(data.id),
          destinationId: String(data.destination_id),
          imageUrl: String(data.image_url),
          caption: String(data.caption ?? ''),
          displayOrder: Number(data.display_order ?? 0),
          sourceName: String(data.source_name ?? ''),
          usageRights: String(data.usage_rights ?? ''),
        },
      };
    },
    [user, logAdminAudit]
  );

  const deleteDestinationImage = useCallback(
    async (imageId: string, destinationId: string): Promise<AdminMutationResult> => {
      const client = getSupabaseClient();
      if (!client || !isSupabaseConfigured) return { ok: true };
      if (!user?.isAdmin) {
        return { ok: false, error: 'Admin or editor role required to delete images.' };
      }
      const { data: deletedRows, error } = await client
        .from('destination_images')
        .delete()
        .eq('id', imageId)
        .select('id');
      if (error) return { ok: false, error: error.message };
      if (!deletedRows || deletedRows.length === 0) {
        return {
          ok: false,
          error: 'Image was not deleted (permission denied or record not found).',
        };
      }
      await logAdminAudit('destination_image.delete', 'destination_image', imageId, {
        destination_id: destinationId,
      });
      return { ok: true };
    },
    [user, logAdminAudit]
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
      deleteDestination,
      toggleDestinationStatus,
      fetchDestinationImages,
      addDestinationImage,
      deleteDestinationImage,
      logAdminAudit,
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
      deleteDestination,
      toggleDestinationStatus,
      fetchDestinationImages,
      addDestinationImage,
      deleteDestinationImage,
      logAdminAudit,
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
