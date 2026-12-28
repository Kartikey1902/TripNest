'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, RefreshCw, ShieldCheck } from 'lucide-react';
import { fetchPublicAccommodationsByDestinationSlug } from '@/lib/publicAccommodations';
import {
  getScopedSectionState,
  resolvePublicAccommodationsViewState,
  type ScopedPublicAccommodationsState,
} from '@/lib/publicAccommodationView';
import { PublicAccommodationCard } from './PublicAccommodationCard';

interface PublicAccommodationsSectionProps {
  destinationSlug: string;
  destinationName: string;
}

export function PublicAccommodationsSection({
  destinationSlug,
  destinationName,
}: PublicAccommodationsSectionProps) {
  const [scopedState, setScopedState] = useState<ScopedPublicAccommodationsState | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setScopedState({ destinationSlug, state: { status: 'loading' } });

    fetchPublicAccommodationsByDestinationSlug(destinationSlug)
      .then((result) => {
        if (cancelled) return;
        setScopedState({
          destinationSlug,
          state: resolvePublicAccommodationsViewState(result, destinationName),
        });
      })
      .catch(() => {
        if (cancelled) return;
        setScopedState({
          destinationSlug,
          state: {
            status: 'error',
            message: `We couldn’t load verified stays for ${destinationName} right now. Please try again in a moment.`,
            canRetry: true,
          },
        });
      });

    return () => {
      cancelled = true;
    };
  }, [destinationSlug, destinationName, retryCount]);

  // Synchronously show loading whenever stored state belongs to a different slug.
  const state = getScopedSectionState(scopedState, destinationSlug);

  // Hide ONLY this section when the successful query returns zero eligible stays.
  if (state.status === 'empty') {
    return null;
  }

  return (
    <section
      id="verified-stays"
      aria-labelledby="verified-stays-heading"
      className="scroll-mt-24"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-amber" aria-hidden="true" />
            <h2
              id="verified-stays-heading"
              className="font-display text-2xl font-bold text-forest"
            >
              Verified Stays in {destinationName}
            </h2>
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            Published, verified accommodations linked to this destination. Direct links open in a
            new tab; any prices shown are indicative.
          </p>
        </div>
      </div>

      {state.status === 'loading' && (
        <div
          role="status"
          aria-live="polite"
          aria-busy="true"
          className="mt-5 grid gap-5 sm:grid-cols-2"
        >
          <span className="sr-only">Loading verified stays for {destinationName}…</span>
          {[0, 1].map((idx) => (
            <div
              key={idx}
              aria-hidden="true"
              className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm"
            >
              <div className="aspect-[16/10] w-full animate-pulse bg-sage motion-reduce:animate-none" />
              <div className="space-y-3 p-5">
                <div className="h-5 w-2/3 animate-pulse rounded bg-sage motion-reduce:animate-none" />
                <div className="h-3.5 w-1/2 animate-pulse rounded bg-sage/80 motion-reduce:animate-none" />
                <div className="h-12 w-full animate-pulse rounded bg-sage/70 motion-reduce:animate-none" />
              </div>
            </div>
          ))}
        </div>
      )}

      {state.status === 'error' && (
        <div
          role="alert"
          className="mt-5 flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-amber/50 bg-amber-soft p-5"
        >
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-amber"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold text-forest-dark">
                Unable to load verified stays
              </p>
              <p className="mt-1 text-sm leading-relaxed text-forest-dark/90">
                {state.message}
              </p>
            </div>
          </div>

          {state.canRetry && (
            <button
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-forest/30 bg-white px-3.5 py-2 text-xs font-bold text-forest transition hover:border-forest hover:bg-forest hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Try again
            </button>
          )}
        </div>
      )}

      {state.status === 'ready' && (
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {state.items.map((accommodation) => (
            <PublicAccommodationCard
              key={accommodation.id}
              accommodation={accommodation}
            />
          ))}
        </div>
      )}
    </section>
  );
}
