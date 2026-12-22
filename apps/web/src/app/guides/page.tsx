import React from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen } from 'lucide-react';
import { SEED_DESTINATIONS, SEO_GUIDES } from '@tripnest/shared';

export default function GuidesIndexPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-3xl bg-forest p-6 text-white sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber px-3 py-1 text-xs font-bold text-forest-dark">
          <BookOpen className="h-3.5 w-3.5" />
          Editorial Collections
        </span>
        <h1 className="font-display mt-3 text-3xl font-bold sm:text-4xl">
          Curated Eastern India Travel Guides
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-sand/85">
          Focused, search-friendly planning guides built directly from TripNest’s verified curated
          catalogue — budget weekends, state spotlights, hidden gems, and seasonal loops.
        </p>
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {SEO_GUIDES.map((guide) => {
          const count = SEED_DESTINATIONS.filter(guide.match).length;
          return (
            <Link
              key={guide.slug}
              href={`/guides/${guide.slug}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="relative h-48 overflow-hidden bg-forest-dark">
                <img
                  src={guide.heroImage}
                  alt={guide.title}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                <span className="absolute left-3 top-3 rounded-full bg-amber px-2.5 py-0.5 text-[10px] font-bold text-forest-dark">
                  {guide.eyebrow}
                </span>
                <h2 className="absolute bottom-3 left-4 right-4 text-xl font-bold text-white">
                  {guide.title}
                </h2>
              </div>
              <div className="flex flex-1 flex-col p-5">
                <p className="flex-1 text-sm text-ink-muted">{guide.subtitle}</p>
                <div className="mt-4 flex items-center justify-between border-t border-line/70 pt-3 text-xs font-bold text-forest">
                  <span>{count} destinations included</span>
                  <span className="inline-flex items-center gap-1 group-hover:translate-x-0.5 transition">
                    Read Guide
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
