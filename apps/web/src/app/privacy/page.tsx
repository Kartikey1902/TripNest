import React from 'react';
import Link from 'next/link';

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber">
        Trust &amp; Governance
      </p>
      <h1 className="font-display mt-2 text-3xl font-bold text-forest sm:text-4xl">
        Privacy Notice, Disclaimers &amp; Disclosures
      </h1>
      <p className="mt-2 text-sm text-ink-muted">
        Aligned with Sections 8 &amp; 9 of the TripNest Project Master Synopsis.
      </p>

      <div className="mt-8 space-y-6 rounded-2xl border border-line bg-white p-6 text-sm leading-relaxed text-ink-muted shadow-sm sm:p-8">
        <section>
          <h2 className="text-base font-bold text-forest">1. Indicative Estimates Disclaimer</h2>
          <p className="mt-2">
            TripNest is a travel discovery and planning platform first. Budget breakdowns, entry
            fees, travel durations, and itineraries are generated from curated data and rule-based
            calculations for planning purposes only. They do <strong>not</strong> represent live
            hotel availability, transport fares, ticket prices, or verified schedules. Always confirm
            details and official permit rules before booking.
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-forest">2. Privacy &amp; Data Minimization</h2>
          <p className="mt-2">
            We collect only the information required to provide accounts, saved favourites, and
            saved itineraries (name, email, home city, and travel preferences). When Supabase is
            connected, user-owned tables are protected by PostgreSQL Row Level Security (RLS), and
            private trips remain visible only to their owner unless explicitly shared.
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-forest">3. Advertising &amp; Affiliate Disclosure</h2>
          <p className="mt-2">
            TripNest is free to explore and plan with. Some outbound booking links (for example
            Booking.com, Agoda, MakeMyTrip, Airbnb, redBus, or flight search partners) may include
            affiliate tracking identifiers — meaning TripNest may earn a small referral commission
            at <strong>zero extra cost to you</strong> if you complete a booking. Official Indian
            Railways (IRCTC) links remain direct and non-affiliate. Partner relationships never
            change our indicative estimates or editorial rankings.
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-forest">4. Imagery &amp; Map Attribution</h2>
          <p className="mt-2">
            Initial editorial destination artwork in this repository is original and royalty-free.
            Any third-party photography added through the Admin CMS must store usage rights and
            source attribution records in <code>public.destination_images</code>. Map embeds and
            coordinates credit OpenStreetMap contributors.
          </p>
        </section>

        <div className="pt-2">
          <Link
            href="/destinations"
            className="text-sm font-semibold text-forest underline hover:text-forest-light"
          >
            ← Back to exploring East &amp; North India
          </Link>
        </div>
      </div>
    </div>
  );
}
