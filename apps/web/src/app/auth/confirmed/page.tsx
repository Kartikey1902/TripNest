'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { CheckCircle2, Compass, Laptop, Smartphone } from 'lucide-react';
import { useApp } from '@/components/AppProvider';

export default function EmailConfirmedPage() {
  const { refreshData } = useApp();

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center px-4 py-16 text-center sm:px-6">
      <div className="w-full overflow-hidden rounded-3xl border border-line bg-white shadow-lg">
        <div className="bg-gradient-to-br from-forest to-forest-light p-8 text-white">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber text-forest-dark shadow-md">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h1 className="font-display mt-4 text-3xl font-bold">Email Verified!</h1>
          <p className="mt-2 text-sm text-sand/90">
            Your TripNest account is now confirmed across all your devices.
          </p>
        </div>

        <div className="space-y-5 p-7">
          <div className="grid gap-3 text-left sm:grid-cols-2">
            <div className="rounded-2xl border border-line bg-sage/60 p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-forest">
                <Laptop className="h-4 w-4 text-amber" />
                Signed up on a laptop?
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                You can close this phone screen, return to your laptop tab, and click{' '}
                <strong className="text-forest">Sign In</strong> right away.
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-sand/70 p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-forest">
                <Smartphone className="h-4 w-4 text-amber" />
                Continuing on mobile?
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                Sign in below to plan trips, compare routes, and sync saved itineraries.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href="/auth"
              className="inline-flex items-center gap-2 rounded-xl bg-forest px-6 py-3 text-sm font-bold text-white hover:bg-forest-light"
            >
              Go to Sign In
            </Link>
            <Link
              href="/destinations"
              className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-6 py-3 text-sm font-semibold text-forest hover:bg-sage"
            >
              <Compass className="h-4 w-4 text-amber" />
              Explore Destinations
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
