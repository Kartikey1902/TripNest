'use client';

import React from 'react';
import Link from 'next/link';
import { Compass } from 'lucide-react';
import { useApp } from '@/components/AppProvider';

export function Footer() {
  const { user } = useApp();
  const showAdmin = Boolean(user?.isAdmin);

  return (
    <footer className="mt-20 border-t border-line bg-forest-dark text-sage">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber text-forest-dark">
                <Compass className="h-5 w-5" />
              </span>
              <div>
                <p className="text-lg font-extrabold tracking-tight text-white">TRIPNEST</p>
                <p className="text-xs text-sage/75">Discover. Plan. Explore.</p>
              </div>
            </div>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-sage/80">
              A travel discovery and trip-planning platform launching across Eastern India —
              West Bengal, Sikkim, Odisha, Meghalaya, and Assam. Powered by a shared Supabase
              backend serving both our responsive website and Expo Android app.
            </p>
            <p className="mt-4 rounded-lg border border-amber/35 bg-forest/60 p-3 text-xs leading-relaxed text-sand/90">
              <strong>Indicative Estimates Notice:</strong> TripNest is a discovery and planning
              product first. Budgets, entry fees, and itineraries are indicative and not live
              booking quotes. Always confirm permits, schedules, and prices with official sources.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-amber">
              Explore
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-sage/85">
              <li><Link href="/destinations" className="hover:text-white">All Destinations</Link></li>
              <li><Link href="/destinations?state=WB" className="hover:text-white">West Bengal</Link></li>
              <li><Link href="/destinations?state=SK" className="hover:text-white">Sikkim</Link></li>
              <li><Link href="/destinations?state=OD" className="hover:text-white">Odisha</Link></li>
              <li><Link href="/destinations?state=ML" className="hover:text-white">Meghalaya</Link></li>
              <li><Link href="/destinations?state=AS" className="hover:text-white">Assam</Link></li>
              <li><Link href="/destinations?state=UP" className="hover:text-white">Uttar Pradesh</Link></li>
              <li><Link href="/destinations?state=UK" className="hover:text-white">Uttarakhand</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-amber">
              Platform
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-sage/85">
              <li><Link href="/planner" className="hover:text-white">Trip Planner &amp; Budget</Link></li>
              <li><Link href="/trips" className="hover:text-white">Saved Trips</Link></li>
              <li><Link href="/partner" className="hover:text-white">Partner With Us</Link></li>
              {showAdmin && (
                <li><Link href="/admin" className="hover:text-white">Admin CMS</Link></li>
              )}
              <li><Link href="/auth" className="hover:text-white">Account &amp; Preferences</Link></li>
              <li><Link href="/privacy" className="hover:text-white">Privacy &amp; Disclosures</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-xs text-sage/65 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} TripNest. Built for Eastern India travel discovery.</p>
          <p>Maps via OpenStreetMap · Shared Web &amp; Android architecture</p>
        </div>
      </div>
    </footer>
  );
}
