'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Calendar,
  Check,
  Copy,
  Heart,
  Lock,
  Settings,
  Share2,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import {
  EASTERN_INDIA_HUB_CITIES,
  TRAVEL_STYLE_LABELS,
  encodeTripPayload,
  formatINR,
  formatTripAsShareText,
  type TravelStyle,
} from '@tripnest/shared';
import { useApp } from '@/components/AppProvider';
import { DestinationCard } from '@/components/DestinationCard';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

export default function TripsPage() {
  const { backendMode, user, destinations, favouriteSlugs, savedTrips, removeTrip } = useApp();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [homeCity, setHomeCity] = useState('Kolkata');
  const [prefStyle, setPrefStyle] = useState<TravelStyle>('balanced');
  const [prefsSaved, setPrefsSaved] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('tripnest_traveller_prefs_v1');
      if (saved) {
        const parsed = JSON.parse(saved) as { homeCity?: string; preferredStyle?: TravelStyle };
        if (parsed.homeCity) setHomeCity(parsed.homeCity);
        if (parsed.preferredStyle) setPrefStyle(parsed.preferredStyle);
        return;
      }
    } catch {
      // ignore storage errors
    }
    if (user?.homeCity) setHomeCity(user.homeCity);
    if (user?.preferredTravelStyle) setPrefStyle(user.preferredTravelStyle);
  }, [user]);

  const handleSavePrefs = async () => {
    const cleanCity = homeCity.trim() || 'Kolkata';
    try {
      window.localStorage.setItem(
        'tripnest_traveller_prefs_v1',
        JSON.stringify({ homeCity: cleanCity, preferredStyle: prefStyle })
      );
    } catch {
      // ignore
    }
    const client = getSupabaseClient();
    if (client && isSupabaseConfigured && user) {
      await client
        .from('profiles')
        .update({ home_city: cleanCity, preferred_travel_style: prefStyle })
        .eq('id', user.id);
    }
    setPrefsSaved(true);
    setTimeout(() => setPrefsSaved(false), 2000);
  };

  const favDestinations = destinations.filter((d) => favouriteSlugs.includes(d.slug));

  const copyShareLink = async (tripId: string) => {
    const trip = savedTrips.find((t) => t.id === tripId);
    if (!trip) return;
    const encoded = encodeTripPayload(trip);
    const url = `${window.location.origin}/trips/share?data=${encodeURIComponent(encoded)}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(`link-${tripId}`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const copyText = async (tripId: string) => {
    const trip = savedTrips.find((t) => t.id === tripId);
    if (!trip) return;
    await navigator.clipboard.writeText(formatTripAsShareText(trip));
    setCopiedId(`txt-${tripId}`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-forest p-6 text-white sm:flex-row sm:items-end sm:p-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber">
            Personal Travel Hub
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold sm:text-4xl">
            Saved Trips &amp; Favourites
          </h1>
          <p className="mt-2 text-sm text-sand/85">
            {backendMode === 'supabase' && user
              ? `Synced securely to your Supabase account (${user.email}).`
              : 'Stored locally in your browser in demo mode. Connect Supabase Auth to sync across web and Android.'}
          </p>
        </div>
        <Link
          href="/planner"
          className="inline-flex items-center gap-2 rounded-xl bg-amber px-5 py-2.5 text-sm font-bold text-forest-dark hover:brightness-105"
        >
          Plan New Trip
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Saved Trips */}
      <section className="mt-10">
        <h2 className="font-display text-2xl font-bold text-forest">
          Saved Itineraries {user ? `(${savedTrips.length})` : ''}
        </h2>

        {!user ? (
          <div className="mt-4 overflow-hidden rounded-3xl border border-line bg-white shadow-sm">
            <div className="bg-gradient-to-br from-forest to-forest-light p-6 text-white sm:p-8">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber px-3 py-1 text-[11px] font-bold text-forest-dark">
                <Lock className="h-3.5 w-3.5" />
                Login Required
              </span>
              <h3 className="font-display mt-3 text-2xl font-bold">
                Sign in to view your saved itineraries
              </h3>
              <p className="mt-1.5 max-w-xl text-sm text-sand/90">
                Your trip plans are private and protected. Please log in or create a free account to
                check, edit, share, or sync your saved itineraries across web and Android.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href="/auth"
                  className="inline-flex items-center gap-2 rounded-xl bg-amber px-5 py-2.5 text-sm font-bold text-forest-dark hover:brightness-105"
                >
                  Sign In / Create Account
                </Link>
                <Link
                  href="/destinations"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/20"
                >
                  Keep Exploring
                </Link>
              </div>
            </div>
          </div>
        ) : savedTrips.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-line bg-white p-10 text-center">
            <p className="text-base font-bold text-forest">No trips saved yet</p>
            <p className="mt-1 text-sm text-ink-muted">
              Generate a personalized Eastern India plan and click <strong>Save Trip</strong>.
            </p>
            <Link
              href="/planner"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-forest px-5 py-2.5 text-sm font-semibold text-white"
            >
              Open Trip Planner
            </Link>
          </div>
        ) : (
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            {savedTrips.map((trip) => (
              <div
                key={trip.id}
                className="flex flex-col justify-between rounded-2xl border border-line bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="rounded-full bg-sage px-2.5 py-0.5 text-[11px] font-semibold text-forest">
                        {trip.stateName}
                      </span>
                      <h3 className="mt-1.5 text-lg font-bold text-forest">{trip.tripName}</h3>
                      <p className="text-xs text-ink-muted">
                        {trip.startLocation} → {trip.destinationName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void removeTrip(trip.id)}
                      className="rounded-lg border border-line p-2 text-ink-muted hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                      aria-label="Delete trip"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-sage/60 p-3 text-xs">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-forest" />
                      <span>{trip.durationDays} days</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-forest" />
                      <span>{trip.travellerCount} pax</span>
                    </div>
                    <div className="flex items-center gap-1.5 font-semibold text-forest">
                      <Wallet className="h-3.5 w-3.5" />
                      <span>{formatINR(trip.estimatedTotal)}</span>
                    </div>
                  </div>

                  <p className="mt-3 text-xs text-ink-muted">
                    {trip.itinerary.length} planned activities ·{' '}
                    {TRAVEL_STYLE_LABELS[trip.travelStyle]} · Indicative estimate
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-line/70 pt-3">
                  <Link
                    href={`/trips/share?data=${encodeURIComponent(encodeTripPayload(trip))}`}
                    className="rounded-lg bg-forest px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-light"
                  >
                    View Plan
                  </Link>
                  <button
                    type="button"
                    onClick={() => void copyShareLink(trip.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-forest hover:bg-sage"
                  >
                    {copiedId === `link-${trip.id}` ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Share2 className="h-3.5 w-3.5" />
                    )}
                    {copiedId === `link-${trip.id}` ? 'Link Copied' : 'Share Link'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyText(trip.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-forest hover:bg-sage"
                  >
                    {copiedId === `txt-${trip.id}` ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedId === `txt-${trip.id}` ? 'Copied' : 'Copy Text'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Default Traveller Preferences */}
      <section className="mt-14 rounded-3xl border border-line bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <Settings className="h-5 w-5 text-amber" />
          <h2 className="font-display text-xl font-bold text-forest">
            Default Traveller Preferences
          </h2>
        </div>
        <p className="mt-1 text-xs text-ink-muted">
          Saved defaults automatically pre-fill the Trip Planner’s starting city and preferred style.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <label className="text-xs font-bold text-forest">Default Starting City</label>
            <input
              list="pref-hub-cities"
              value={homeCity}
              onChange={(e) => setHomeCity(e.target.value)}
              placeholder="e.g., Delhi, Kolkata, Lucknow"
              className="mt-1.5 w-full rounded-xl border border-line px-3.5 py-2.5 text-sm focus:border-forest focus:outline-none"
            />
            <datalist id="pref-hub-cities">
              {EASTERN_INDIA_HUB_CITIES.map((city) => (
                <option key={city} value={city} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="text-xs font-bold text-forest">Preferred Travel Style</label>
            <select
              value={prefStyle}
              onChange={(e) => setPrefStyle(e.target.value as TravelStyle)}
              className="mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm focus:border-forest focus:outline-none"
            >
              {Object.entries(TRAVEL_STYLE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => void handleSavePrefs()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-forest px-5 py-2.5 text-sm font-bold text-white hover:bg-forest-light"
          >
            {prefsSaved ? <Check className="h-4 w-4 text-amber" /> : null}
            {prefsSaved ? 'Saved!' : 'Save Defaults'}
          </button>
        </div>
      </section>

      {/* Favourite Destinations */}
      <section className="mt-14">
        <div className="flex items-center gap-2">
          <Heart className="h-5 w-5 text-amber fill-amber" />
          <h2 className="font-display text-2xl font-bold text-forest">
            Favourite Destinations ({favDestinations.length})
          </h2>
        </div>

        {favDestinations.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-ink-muted">
            Tap the heart icon on any destination card to bookmark it here.{' '}
            <Link href="/destinations" className="font-semibold text-forest underline">
              Explore destinations →
            </Link>
          </div>
        ) : (
          <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {favDestinations.map((dest) => (
              <DestinationCard key={dest.id} destination={dest} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
