'use client';

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowRight, MapPin, Navigation, Sparkles, Wallet } from 'lucide-react';
import {
  SEED_CATEGORIES,
  SEED_STATES,
  formatINR,
  getGoogleMapsDirectionsUrl,
} from '@tripnest/shared';
import { useApp } from '@/components/AppProvider';
import { MapEmbed } from '@/components/MapEmbed';

const InteractiveLeafletMap = dynamic(
  () => import('@/components/InteractiveLeafletMap'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[480px] items-center justify-center rounded-2xl border border-forest/15 bg-sage/40 text-sm font-semibold text-forest sm:h-[540px]">
        Loading interactive map…
      </div>
    ),
  }
);

const CAT_COLORS: Record<string, string> = {
  'hill-stations': '#1e5a4d',
  'beaches-coast': '#0ea5a4',
  'heritage-culture': '#b45309',
  'nature-wildlife': '#3f6212',
  'waterfalls-valleys': '#0369a1',
  spiritual: '#7c2d12',
  'islands-riverine': '#4338ca',
};

export default function MapExplorerPage() {
  const { destinations } = useApp();
  const [stateFilter, setStateFilter] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [gemsOnly, setGemsOnly] = useState(false);

  const visible = useMemo(
    () =>
      destinations.filter(
        (d) =>
          d.publishedStatus === 'published' &&
          (!stateFilter || d.stateCode === stateFilter) &&
          (!catFilter || d.categorySlug === catFilter) &&
          (!gemsOnly || d.isHiddenGem)
      ),
    [destinations, stateFilter, catFilter, gemsOnly]
  );

  const [selectedSlug, setSelectedSlug] = useState('darjeeling');
  const selected = visible.find((d) => d.slug === selectedSlug) ?? visible[0];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-3xl bg-forest p-6 text-white sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber">
          Spatial Discovery
        </p>
        <h1 className="font-display mt-1 text-3xl font-bold sm:text-4xl">
          Interactive India Map Explorer
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-sand/85">
          Zoom, pan, and tap any live OpenStreetMap pin across all 7 states to view photo popups,
          indicative budgets, and jump straight into guides or route planning.
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setStateFilter('')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
              stateFilter === '' ? 'bg-amber text-forest-dark' : 'bg-white/15 text-white hover:bg-white/25'
            }`}
          >
            All States ({destinations.length})
          </button>
          {SEED_STATES.map((st) => (
            <button
              key={st.stateCode}
              type="button"
              onClick={() => setStateFilter(stateFilter === st.stateCode ? '' : st.stateCode)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                stateFilter === st.stateCode ? 'bg-amber text-forest-dark' : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              {st.stateName}
            </button>
          ))}
        </div>
      </div>

      {/* Category Legend & Filter */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {SEED_CATEGORIES.map((cat) => {
          const active = catFilter === cat.slug;
          const color = CAT_COLORS[cat.slug] ?? '#123c33';
          return (
            <button
              key={cat.slug}
              type="button"
              onClick={() => setCatFilter(active ? '' : cat.slug)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'border-forest bg-forest text-white'
                  : 'border-line bg-white text-ink-muted hover:border-forest/40'
              }`}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
              {cat.categoryName}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setGemsOnly((v) => !v)}
          className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold ${
            gemsOnly ? 'border-amber bg-amber text-forest-dark' : 'border-line bg-amber-soft text-forest-dark'
          }`}
        >
          <Sparkles className="h-3 w-3" />
          Hidden Gems
        </button>
      </div>

      {/* Main Split: Coordinate Canvas + Selected Detail Card */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        <div className="relative overflow-hidden rounded-3xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-ink-muted">
            <span>Live OpenStreetMap Explorer ({visible.length} destinations)</span>
            <span>Scroll to zoom · Tap pins for photo previews</span>
          </div>
          <InteractiveLeafletMap
            destinations={visible}
            selectedSlug={selected?.slug ?? ''}
            onSelect={setSelectedSlug}
            categoryColors={CAT_COLORS}
          />
        </div>

        {/* Selected Destination Preview */}
        <div className="space-y-4">
          {selected ? (
            <>
              <div className="overflow-hidden rounded-3xl border border-line bg-white shadow-sm">
                <div className="relative h-48">
                  <img
                    src={selected.coverImage}
                    alt={selected.name}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 text-white">
                    <span className="text-[11px] font-semibold text-amber">
                      {selected.stateName} · {selected.categoryName}
                    </span>
                    <h2 className="text-2xl font-bold">{selected.name}</h2>
                  </div>
                </div>
                <div className="p-5">
                  <p className="text-sm text-ink-muted">{selected.tagline}</p>
                  <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-xl bg-sage/70 p-2.5">
                      <p className="text-ink-muted">Indicative Budget</p>
                      <p className="mt-0.5 flex items-center gap-1 font-bold text-forest">
                        <Wallet className="h-3.5 w-3.5" />
                        {formatINR(selected.budgetMin)}+
                      </p>
                    </div>
                    <div className="rounded-xl bg-sand p-2.5">
                      <p className="text-ink-muted">Coordinates</p>
                      <p className="mt-0.5 flex items-center gap-1 font-bold text-forest">
                        <MapPin className="h-3.5 w-3.5" />
                        {selected.latitude.toFixed(2)}°N, {selected.longitude.toFixed(2)}°E
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link
                      href={`/destinations/${selected.slug}`}
                      className="flex-1 rounded-xl border border-line px-3.5 py-2.5 text-center text-xs font-semibold text-forest hover:bg-sage"
                    >
                      Open Guide
                    </Link>
                    <Link
                      href={`/planner?destination=${selected.slug}`}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-forest px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-forest-light"
                    >
                      Plan Trip
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <a
                      href={getGoogleMapsDirectionsUrl(selected.latitude, selected.longitude, selected.name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center rounded-xl border border-line p-2.5 text-forest hover:bg-sage"
                      title="Open directions"
                    >
                      <Navigation className="h-4 w-4" />
                    </a>
                  </div>
                </div>
              </div>

              <MapEmbed
                latitude={selected.latitude}
                longitude={selected.longitude}
                title={selected.name}
              />
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center text-sm text-ink-muted">
              No destinations match those map filters.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
