'use client';

import React, { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { RotateCcw, Search, SlidersHorizontal, Sparkles } from 'lucide-react';
import {
  SEED_CATEGORIES,
  SEED_STATES,
  TRAVEL_STYLE_LABELS,
  filterDestinations,
  type DestinationFilters,
  type TravelStyle,
} from '@tripnest/shared';
import { useApp } from '@/components/AppProvider';
import { DestinationCard } from '@/components/DestinationCard';

function DestinationsContent() {
  const searchParams = useSearchParams();
  const { destinations } = useApp();

  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [stateCode, setStateCode] = useState(searchParams.get('state') ?? '');
  const [categorySlug, setCategorySlug] = useState(searchParams.get('category') ?? '');
  const [travelStyle, setTravelStyle] = useState<TravelStyle | ''>(
    (searchParams.get('style') as TravelStyle) ?? ''
  );
  const [maxBudget, setMaxBudget] = useState<number | null>(null);
  const [maxDays, setMaxDays] = useState<number | null>(null);
  const [hiddenGemsOnly, setHiddenGemsOnly] = useState(searchParams.get('gems') === '1');
  const [sortBy, setSortBy] = useState<DestinationFilters['sortBy']>('featured');

  const results = useMemo(
    () =>
      filterDestinations(destinations, {
        query,
        stateCode,
        categorySlug,
        travelStyle,
        maxBudget,
        maxDays,
        hiddenGemsOnly,
        sortBy,
      }),
    [destinations, query, stateCode, categorySlug, travelStyle, maxBudget, maxDays, hiddenGemsOnly, sortBy]
  );

  const resetAll = () => {
    setQuery('');
    setStateCode('');
    setCategorySlug('');
    setTravelStyle('');
    setMaxBudget(null);
    setMaxDays(null);
    setHiddenGemsOnly(false);
    setSortBy('featured');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-line bg-forest p-6 text-white sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber">
          Destination Discovery
        </p>
        <h1 className="font-display mt-1 text-3xl font-bold sm:text-4xl">
          Explore Eastern India
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-sand/85">
          Filter curated destinations across West Bengal, Sikkim, Odisha, Meghalaya, and Assam by
          budget, duration, category, and travel style. Budgets shown are indicative per-person ranges.
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setStateCode('')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              stateCode === '' ? 'bg-amber text-forest-dark' : 'bg-white/15 text-white hover:bg-white/25'
            }`}
          >
            All States
          </button>
          {SEED_STATES.map((st) => (
            <button
              key={st.stateCode}
              type="button"
              onClick={() => setStateCode(stateCode === st.stateCode ? '' : st.stateCode)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                stateCode === st.stateCode
                  ? 'bg-amber text-forest-dark'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              {st.stateName}
            </button>
          ))}
        </div>
      </div>

      {/* Filters Panel */}
      <div className="mt-6 rounded-2xl border border-line bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-line/70">
          <div className="flex items-center gap-2 text-sm font-semibold text-forest">
            <SlidersHorizontal className="h-4 w-4" />
            Search &amp; Filters
          </div>
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-forest"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search place, attraction, vibe..."
              className="w-full rounded-xl border border-line bg-sage/40 py-2 pl-9 pr-3 text-sm focus:border-forest focus:bg-white focus:outline-none"
            />
          </label>

          <select
            value={categorySlug}
            onChange={(e) => setCategorySlug(e.target.value)}
            className="rounded-xl border border-line bg-white px-3 py-2 text-sm focus:border-forest focus:outline-none"
          >
            <option value="">All Categories</option>
            {SEED_CATEGORIES.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.categoryName}
              </option>
            ))}
          </select>

          <select
            value={travelStyle}
            onChange={(e) => setTravelStyle(e.target.value as TravelStyle | '')}
            className="rounded-xl border border-line bg-white px-3 py-2 text-sm focus:border-forest focus:outline-none"
          >
            <option value="">All Travel Styles</option>
            {Object.entries(TRAVEL_STYLE_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={maxBudget ?? ''}
            onChange={(e) => setMaxBudget(e.target.value ? Number(e.target.value) : null)}
            className="rounded-xl border border-line bg-white px-3 py-2 text-sm focus:border-forest focus:outline-none"
          >
            <option value="">Any Budget</option>
            <option value="6000">Under ₹6,000 / person</option>
            <option value="8500">Under ₹8,500 / person</option>
            <option value="11000">Under ₹11,000 / person</option>
            <option value="15000">Under ₹15,000 / person</option>
          </select>

          <select
            value={maxDays ?? ''}
            onChange={(e) => setMaxDays(e.target.value ? Number(e.target.value) : null)}
            className="rounded-xl border border-line bg-white px-3 py-2 text-sm focus:border-forest focus:outline-none"
          >
            <option value="">Any Duration</option>
            <option value="2">Weekend (1–2 days)</option>
            <option value="3">Up to 3 days</option>
            <option value="4">Up to 4 days</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 pt-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-amber-soft px-3 py-1.5 text-xs font-semibold text-forest-dark">
            <input
              type="checkbox"
              checked={hiddenGemsOnly}
              onChange={(e) => setHiddenGemsOnly(e.target.checked)}
              className="accent-forest"
            />
            <Sparkles className="h-3.5 w-3.5 text-amber" />
            Hidden gems only
          </label>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-ink-muted">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as DestinationFilters['sortBy'])}
              className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-medium text-ink focus:border-forest focus:outline-none"
            >
              <option value="featured">Featured First</option>
              <option value="budget_asc">Lowest Budget</option>
              <option value="budget_desc">Highest Budget</option>
              <option value="duration_asc">Shortest Duration</option>
              <option value="name_asc">Name (A–Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results Header */}
      <div className="mt-6 flex items-center justify-between">
        <p className="text-sm text-ink-muted">
          Showing <strong className="text-forest">{results.length}</strong> destination
          {results.length === 1 ? '' : 's'}
        </p>
      </div>

      {results.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-line bg-white p-12 text-center">
          <p className="text-lg font-bold text-forest">No matching destinations found</p>
          <p className="mt-2 text-sm text-ink-muted">
            Try clearing one of your filters or broadening your budget range.
          </p>
          <button
            type="button"
            onClick={resetAll}
            className="mt-4 rounded-xl bg-forest px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest-light"
          >
            Reset all filters
          </button>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((dest) => (
            <DestinationCard key={dest.id} destination={dest} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function DestinationsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-ink-muted">
          Loading destinations...
        </div>
      }
    >
      <DestinationsContent />
    </Suspense>
  );
}
