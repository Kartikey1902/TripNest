'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Calendar, Info, Users, Wallet } from 'lucide-react';
import {
  TRAVEL_STYLE_LABELS,
  decodeTripPayload,
  formatINR,
} from '@tripnest/shared';

function SharedTripContent() {
  const searchParams = useSearchParams();
  const data = searchParams.get('data');
  const trip = data ? decodeTripPayload(data) : null;

  if (!trip || !trip.itinerary || !trip.expenses) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-bold text-forest">Shared trip unavailable</h1>
        <p className="mt-2 text-sm text-ink-muted">
          The link appears incomplete or expired. Create a fresh itinerary in the planner.
        </p>
        <Link
          href="/planner"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-forest px-5 py-2.5 text-sm font-semibold text-white"
        >
          Open Trip Planner
        </Link>
      </div>
    );
  }

  const days = [...new Set(trip.itinerary.map((i) => i.dayNumber))].sort((a, b) => a - b);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Link
        href="/trips"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Saved Trips
      </Link>

      <div className="mt-4 rounded-3xl bg-forest p-6 text-white sm:p-8">
        <span className="rounded-full bg-amber px-3 py-1 text-[11px] font-bold text-forest-dark">
          Shared TripNest Itinerary
        </span>
        <h1 className="font-display mt-3 text-3xl font-bold sm:text-4xl">{trip.tripName}</h1>
        <p className="mt-1 text-sm text-sand/85">
          {trip.startLocation} → {trip.destinationName}, {trip.stateName}
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-3 text-xs">
          <div className="flex items-center gap-2 rounded-xl bg-white/10 p-3">
            <Calendar className="h-4 w-4 text-amber" />
            <span>{trip.durationDays} Day(s)</span>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-white/10 p-3">
            <Users className="h-4 w-4 text-amber" />
            <span>{trip.travellerCount} Traveller(s)</span>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-white/10 p-3">
            <Wallet className="h-4 w-4 text-amber" />
            <span className="font-bold">{formatINR(trip.estimatedTotal ?? 0)} est.</span>
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-amber/40 bg-amber-soft p-4 text-xs text-forest-dark flex items-start gap-2">
        <Info className="h-4 w-4 shrink-0 text-amber mt-0.5" />
        <p>
          <strong>Indicative Estimates:</strong> Shared via TripNest (
          {trip.travelStyle ? TRAVEL_STYLE_LABELS[trip.travelStyle] : 'Balanced'}). Verify live
          prices, permits, and schedules before booking.
        </p>
      </div>

      <div className="mt-8 space-y-4">
        <h2 className="font-display text-2xl font-bold text-forest">Day-Wise Schedule</h2>
        {days.map((day) => (
          <div key={day} className="overflow-hidden rounded-2xl border border-line bg-white">
            <div className="border-b border-line bg-sage px-5 py-3 text-sm font-bold text-forest">
              Day {day}
            </div>
            <div className="divide-y divide-line/60">
              {trip.itinerary
                ?.filter((i) => i.dayNumber === day)
                .map((item) => (
                  <div key={item.id} className="flex items-start justify-between gap-3 p-4">
                    <div className="flex gap-3">
                      <span className="rounded-md bg-sand px-2 py-0.5 text-[11px] font-semibold text-forest border border-amber/35">
                        {item.timeSlot}
                      </span>
                      <div>
                        <p className="text-sm font-bold text-forest">{item.activityTitle}</p>
                        <p className="mt-0.5 text-xs text-ink-muted">{item.description}</p>
                      </div>
                    </div>
                    {item.estimatedCost > 0 && (
                      <span className="shrink-0 text-xs font-semibold text-forest">
                        ~{formatINR(item.estimatedCost)}
                      </span>
                    )}
                  </div>
                ))}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 rounded-2xl border border-line bg-white p-6">
        <h2 className="font-display text-2xl font-bold text-forest">
          Indicative Budget Breakdown
        </h2>
        <div className="mt-4 divide-y divide-line/60">
          {trip.expenses.map((exp) => (
            <div key={exp.id} className="flex items-center justify-between py-2.5 text-sm">
              <div>
                <p className="font-semibold text-forest">{exp.label}</p>
                <p className="text-xs text-ink-muted">{exp.notes}</p>
              </div>
              <p className="font-bold text-forest">{formatINR(exp.estimatedAmount)}</p>
            </div>
          ))}
          <div className="flex items-center justify-between pt-3 text-base font-extrabold text-forest">
            <span>Total Estimated</span>
            <span>{formatINR(trip.estimatedTotal ?? 0)}</span>
          </div>
        </div>
      </div>

      <div className="mt-8 text-center">
        <Link
          href={`/planner?destination=${trip.destinationSlug ?? 'darjeeling'}`}
          className="inline-flex items-center gap-2 rounded-xl bg-forest px-6 py-3 text-sm font-semibold text-white hover:bg-forest-light"
        >
          Customize this trip in TripNest Planner
        </Link>
      </div>
    </div>
  );
}

export default function SharedTripPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-ink-muted">
          Loading shared itinerary...
        </div>
      }
    >
      <SharedTripContent />
    </Suspense>
  );
}
