'use client';

import React from 'react';
import Link from 'next/link';
import { Calendar, Heart, MapPin, Sparkles, Wallet } from 'lucide-react';
import { formatINR, type Destination } from '@tripnest/shared';
import { useApp } from './AppProvider';

interface Props {
  destination: Destination;
}

export function DestinationCard({ destination }: Props) {
  const { favouriteSlugs, toggleFavourite } = useApp();
  const isFav = favouriteSlugs.includes(destination.slug);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-forest/35 hover:shadow-md">
      <div className="relative aspect-[16/10] overflow-hidden bg-sage">
        <img
          src={destination.coverImage}
          alt={`${destination.name}, ${destination.stateName}`}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />

        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-forest/90 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
            {destination.stateName}
          </span>
          {destination.isHiddenGem && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber px-2.5 py-1 text-[11px] font-semibold text-forest-dark shadow-sm">
              <Sparkles className="h-3 w-3" />
              Hidden Gem
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            void toggleFavourite(destination);
          }}
          aria-label={isFav ? 'Remove from favourites' : 'Save to favourites'}
          className={`absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-sm transition ${
            isFav ? 'bg-amber text-forest-dark' : 'bg-white/90 text-forest hover:bg-white'
          }`}
        >
          <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
        </button>

        <div className="absolute bottom-3 left-3 right-3">
          <p className="text-[11px] font-medium uppercase tracking-wider text-sand/90">
            {destination.categoryName}
          </p>
          <h3 className="text-xl font-bold tracking-tight text-white">{destination.name}</h3>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <p className="line-clamp-2 text-sm leading-relaxed text-ink-muted">{destination.tagline}</p>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-sage/70 p-2.5 text-xs">
          <div className="flex items-center gap-1.5 text-ink">
            <Wallet className="h-3.5 w-3.5 shrink-0 text-forest" />
            <span className="font-semibold">{formatINR(destination.budgetMin)}+</span>
          </div>
          <div className="flex items-center gap-1.5 text-ink">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-forest" />
            <span>
              {destination.recommendedDaysMin}–{destination.recommendedDaysMax} days
            </span>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-1 text-[11px] text-ink-muted">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-forest/70" />
          <span className="truncate">{destination.attractions.length} curated attractions</span>
        </div>

        <div className="mt-4 flex items-center gap-2 pt-2">
          <Link
            href={`/destinations/${destination.slug}`}
            className="flex-1 rounded-lg border border-line bg-white px-3 py-2 text-center text-xs font-semibold text-forest transition hover:bg-sage"
          >
            Explore Guide
          </Link>
          <Link
            href={`/planner?destination=${destination.slug}`}
            className="flex-1 rounded-lg bg-forest px-3 py-2 text-center text-xs font-semibold text-white transition hover:bg-forest-light"
          >
            Plan Trip
          </Link>
        </div>
      </div>
    </article>
  );
}
