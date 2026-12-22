'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Compass,
  GitCompareArrows,
  Map,
  MapPin,
  Route,
  Search,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  CIRCUIT_TEMPLATES,
  MONTH_FULL_LABELS,
  MONTH_LABELS,
  MOOD_COLLECTIONS,
  SEED_FEEDBACK_POSTS,
  SEED_STATES,
  SEED_TRAVEL_VLOGS,
  formatINR,
  getDestinationsForMonth,
  parseNaturalLanguageTripPrompt,
} from '@tripnest/shared';
import { useApp } from '@/components/AppProvider';
import { DestinationCard } from '@/components/DestinationCard';
import { Hero3DShowcase } from '@/components/Hero3DShowcase';

const PROMPT_EXAMPLES = [
  '4-day Meghalaya trip for 2 under 25k with waterfalls',
  '3-day weekend in Darjeeling from Kolkata under 18k',
  'Solo 5-day Sikkim monastery trip on budget',
];

export default function HomePage() {
  const router = useRouter();
  const { destinations } = useApp();
  const [promptInput, setPromptInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedState, setSelectedState] = useState('');
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().getMonth() + 1);

  const published = useMemo(
    () => destinations.filter((d) => d.publishedStatus === 'published'),
    [destinations]
  );
  const featured = useMemo(() => published.filter((d) => d.isFeatured).slice(0, 6), [published]);
  const hiddenGems = useMemo(() => published.filter((d) => d.isHiddenGem).slice(0, 3), [published]);
  const monthPicks = useMemo(
    () => getDestinationsForMonth(published, selectedMonth).slice(0, 3),
    [published, selectedMonth]
  );

  const handleSmartPrompt = (rawText?: string) => {
    const queryText = (rawText ?? promptInput).trim();
    if (!queryText) return;
    const parsed = parseNaturalLanguageTripPrompt(queryText, published);
    const params = new URLSearchParams();
    if (parsed.destinationSlug) params.set('destination', parsed.destinationSlug);
    if (parsed.startLocation) params.set('origin', parsed.startLocation);
    if (parsed.durationDays) params.set('days', String(parsed.durationDays));
    if (parsed.travellerCount) params.set('pax', String(parsed.travellerCount));
    if (parsed.totalBudget) params.set('budget', String(parsed.totalBudget));
    if (parsed.travelStyle) params.set('style', parsed.travelStyle);
    if (parsed.includeHiddenGems) params.set('gems', '1');
    params.set('autostart', '1');
    router.push(`/planner?${params.toString()}`);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (selectedState) params.set('state', selectedState);
    router.push(`/destinations${params.toString() ? `?${params.toString()}` : ''}`);
  };

  return (
    <div>
      {/* Hero Section with Natural-Language Prompt Bar */}
      <section className="relative overflow-hidden bg-forest-dark text-white">
        <img
          src="/images/hero-eastern-india.jpg"
          alt="Misty Himalayan tea estates in Eastern India at golden hour"
          className="absolute inset-0 h-full w-full object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-forest-dark/80 via-forest-dark/60 to-forest-dark/92" />

        <div className="relative mx-auto max-w-7xl px-4 pb-10 pt-14 sm:px-6 sm:pb-14 sm:pt-20 lg:px-8">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber/40 bg-forest/70 px-3.5 py-1 text-xs font-semibold tracking-wide text-amber backdrop-blur-sm">
              <Compass className="h-3.5 w-3.5" />
              East &amp; North India · 7 States · {published.length} Curated Destinations
            </span>
            <h1 className="font-display mt-5 text-4xl font-bold leading-tight tracking-tight text-white sm:text-6xl">
              Discover East &amp; North India.
              <br />
              <span className="text-amber">Plan smarter within your budget.</span>
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-sand/90 sm:text-lg">
              Describe your dream trip in plain English — or browse curated guides, iconic circuits,
              interactive maps, and honest budget estimates in one calm place.
            </p>
          </div>

          {/* Natural-Language Smart Planner Prompt Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSmartPrompt();
            }}
            className="mt-7 grid max-w-3xl gap-2.5 rounded-2xl border border-amber/40 bg-white p-2.5 text-ink shadow-2xl sm:grid-cols-[1fr_auto]"
          >
            <label className="flex items-center gap-2.5 rounded-xl border border-line/60 bg-sage/70 px-3.5 py-3 transition focus-within:border-amber">
              <Wand2 className="h-4 w-4 shrink-0 text-forest" />
              <input
                type="text"
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder='Try: "Plan a 4-day Meghalaya trip for 2 under 25k with waterfalls"'
                className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
              />
            </label>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-forest px-6 py-3 text-sm font-bold text-white transition hover:bg-forest-light"
            >
              <Sparkles className="h-4 w-4 text-amber" />
              Plan My Trip
            </button>
          </form>

          {/* Example Prompt Chips */}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="text-sand/75 font-medium">Try:</span>
            {PROMPT_EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => handleSmartPrompt(ex)}
                className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-sand/95 backdrop-blur-sm transition hover:border-amber hover:bg-amber hover:text-forest-dark"
              >
                “{ex}”
              </button>
            ))}
          </div>

          {/* Quick Search Bar */}
          <form
            onSubmit={handleSearch}
            className="mt-6 flex max-w-xl flex-wrap items-center gap-2 text-xs"
          >
            <div className="flex min-w-[220px] flex-1 items-center gap-2.5 rounded-xl border border-white/25 bg-black/35 px-3.5 py-2.5 backdrop-blur-md transition focus-within:border-amber">
              <Search className="h-4 w-4 shrink-0 text-amber" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Or search places directly..."
                className="w-full bg-transparent text-white placeholder:text-sand/70 focus:outline-none"
              />
            </div>
            <select
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
              className="rounded-xl border border-white/25 bg-black/35 px-3 py-2.5 text-white backdrop-blur-md focus:border-amber focus:outline-none"
            >
              <option value="" className="text-ink">All States</option>
              {SEED_STATES.map((st) => (
                <option key={st.stateCode} value={st.stateCode} className="text-ink">
                  {st.stateName}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="rounded-xl border border-white/30 bg-white/15 px-3.5 py-2 font-semibold text-white hover:bg-white/25"
            >
              Search
            </button>
          </form>

          {/* Seamless 3D Monuments Marquee */}
          <Hero3DShowcase />
        </div>
      </section>

      {/* Interactive Tools Strip: Map, Compare, Guides */}
      <section className="border-b border-line bg-sand">
        <div className="mx-auto grid max-w-7xl gap-4 px-4 py-6 sm:grid-cols-3 sm:px-6 lg:px-8">
          <Link
            href="/map"
            className="group flex items-center gap-3.5 rounded-2xl border border-line bg-white p-4 shadow-sm transition hover:border-forest/40 hover:shadow-md"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sage text-forest transition group-hover:bg-forest group-hover:text-white">
              <Map className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-forest">Interactive Region Map</h2>
              <p className="text-xs text-ink-muted">Explore all {published.length} pinned places</p>
            </div>
          </Link>
          <Link
            href="/compare"
            className="group flex items-center gap-3.5 rounded-2xl border border-line bg-white p-4 shadow-sm transition hover:border-forest/40 hover:shadow-md"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-soft text-forest transition group-hover:bg-forest group-hover:text-white">
              <GitCompareArrows className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-forest">Compare Destinations</h2>
              <p className="text-xs text-ink-muted">Darjeeling vs Gangtok vs Shillong</p>
            </div>
          </Link>
          <Link
            href="/guides"
            className="group flex items-center gap-3.5 rounded-2xl border border-line bg-white p-4 shadow-sm transition hover:border-forest/40 hover:shadow-md"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sage text-forest transition group-hover:bg-forest group-hover:text-white">
              <BookOpen className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-forest">Curated Travel Guides</h2>
              <p className="text-xs text-ink-muted">Budget weekends, seasons &amp; circuits</p>
            </div>
          </Link>
        </div>
      </section>

      {/* Mood-Based Quick Discovery */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber">
          Browse by Vibe
        </p>
        <h2 className="font-display mt-1 text-3xl font-bold text-forest">
          What kind of trip are you craving?
        </h2>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {MOOD_COLLECTIONS.map((mood) => {
            const count = published.filter(mood.filter).length;
            return (
              <Link
                key={mood.id}
                href={mood.href}
                className="group flex items-center justify-between rounded-2xl border border-line bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-forest/35 hover:shadow-md"
              >
                <div className="flex items-center gap-3.5">
                  <span
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl"
                    style={{ backgroundColor: `${mood.accent}18` }}
                  >
                    {mood.emoji}
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-forest group-hover:underline">
                      {mood.title}
                    </h3>
                    <p className="text-xs text-ink-muted">{mood.subtitle}</p>
                  </div>
                </div>
                <span className="rounded-full bg-sage px-2.5 py-1 text-[11px] font-bold text-forest">
                  {count}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Where to Go This Month Picker */}
      <section className="mt-14 border-y border-line bg-sage/60 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-forest">
                <Calendar className="h-3.5 w-3.5 text-amber" />
                Seasonal Discovery
              </span>
              <h2 className="font-display mt-1 text-3xl font-bold text-forest">
                Best Places to Visit in {MONTH_FULL_LABELS[selectedMonth - 1]}
              </h2>
            </div>
            <Link
              href="/destinations"
              className="text-sm font-semibold text-forest hover:underline"
            >
              See full catalog →
            </Link>
          </div>

          <div className="mt-5 flex flex-wrap gap-1.5">
            {MONTH_LABELS.map((lbl, idx) => {
              const m = idx + 1;
              const active = m === selectedMonth;
              return (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => setSelectedMonth(m)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'bg-forest text-white shadow-sm'
                      : 'border border-line bg-white text-ink-muted hover:border-forest/40 hover:text-forest'
                  }`}
                >
                  {lbl}
                </button>
              );
            })}
          </div>

          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {monthPicks.map((dest) => (
              <DestinationCard key={dest.id} destination={dest} />
            ))}
          </div>
        </div>
      </section>

      {/* Multi-Destination Circuit Templates */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-amber">
              <Route className="h-3.5 w-3.5" />
              One-Click Iconic Loops
            </span>
            <h2 className="font-display mt-1 text-3xl font-bold text-forest">
              Popular Circuit Templates
            </h2>
          </div>
        </div>

        <div className="mt-7 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {CIRCUIT_TEMPLATES.map((circuit) => {
            const href = `/planner?destination=${circuit.primarySlug}&origin=${encodeURIComponent(circuit.startLocation)}&days=${circuit.durationDays}&pax=${circuit.travellerCount}&budget=${circuit.estimatedBudget}&style=${circuit.travelStyle}&pace=${circuit.pace}&autostart=1`;
            return (
              <div
                key={circuit.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="relative h-40 overflow-hidden bg-forest-dark">
                  <img
                    src={circuit.coverImage}
                    alt={circuit.title}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                  <span className="absolute left-3 top-3 rounded-full bg-amber px-2.5 py-0.5 text-[10px] font-bold text-forest-dark">
                    {circuit.regionLabel}
                  </span>
                  <h3 className="absolute bottom-3 left-3 right-3 text-lg font-bold text-white">
                    {circuit.title}
                  </h3>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <p className="text-[11px] font-semibold text-forest">
                    {circuit.stops.join(' → ')}
                  </p>
                  <p className="mt-1.5 flex-1 text-xs leading-relaxed text-ink-muted">
                    {circuit.highlight}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-line/70 pt-3">
                    <span className="text-xs font-bold text-forest">
                      ~{formatINR(circuit.estimatedBudget)} ({circuit.travellerCount} pax)
                    </span>
                    <Link
                      href={href}
                      className="inline-flex items-center gap-1 rounded-lg bg-forest px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-light"
                    >
                      Open Plan
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5 Eastern India States */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber">
              Launch Regions
            </p>
            <h2 className="font-display mt-1 text-3xl font-bold text-forest">
              Explore by State
            </h2>
          </div>
          <Link
            href="/destinations"
            className="inline-flex items-center gap-1 text-sm font-semibold text-forest hover:text-forest-light"
          >
            View all {published.length} destinations
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-7 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {SEED_STATES.map((state) => {
            const count = published.filter((d) => d.stateCode === state.stateCode).length;
            return (
              <Link
                key={state.stateCode}
                href={`/destinations?state=${state.stateCode}`}
                className="group relative flex h-60 flex-col justify-end overflow-hidden rounded-2xl border border-line bg-forest-dark p-4 text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <img
                  src={state.heroImage}
                  alt={state.stateName}
                  className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                <div className="relative">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold backdrop-blur-sm">
                    <MapPin className="h-3 w-3" />
                    {count} places
                  </span>
                  <h3 className="mt-2 text-lg font-bold">{state.stateName}</h3>
                  <p className="mt-0.5 line-clamp-2 text-xs text-sand/85">{state.tagline}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured & Hidden Gems */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber">
              Curated Picks
            </p>
            <h2 className="font-display mt-1 text-3xl font-bold text-forest">
              Featured Destinations
            </h2>
          </div>
        </div>
        <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((dest) => (
            <DestinationCard key={dest.id} destination={dest} />
          ))}
        </div>
      </section>

      <section className="mt-16 border-t border-line bg-sand/70 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-forest">
                <Sparkles className="h-3.5 w-3.5 text-amber" />
                Off the beaten path
              </span>
              <h2 className="font-display mt-1 text-3xl font-bold text-forest">
                Lesser-Known Gems Worth the Detour
              </h2>
            </div>
            <Link href="/destinations?gems=1" className="text-sm font-semibold text-forest hover:underline">
              See all hidden gems →
            </Link>
          </div>
          <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {hiddenGems.map((dest) => (
              <DestinationCard key={dest.id} destination={dest} />
            ))}
          </div>
        </div>
      </section>

      {/* Community Feedback & Vlogs Teaser */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber">
              Community Stories
            </p>
            <h2 className="font-display mt-1 text-3xl font-bold text-forest">
              Traveller Feedback &amp; Vlogs
            </h2>
          </div>
          <div className="flex gap-3 text-sm font-semibold">
            <Link href="/community?tab=feedback" className="text-forest hover:underline">
              All Reviews →
            </Link>
            <Link href="/community?tab=vlogs" className="text-forest-light hover:underline">
              Watch Vlogs →
            </Link>
          </div>
        </div>

        <div className="mt-7 grid gap-5 lg:grid-cols-3">
          {SEED_FEEDBACK_POSTS.slice(0, 2).map((fb) => (
            <Link
              key={fb.id}
              href={`/community?tab=feedback&destination=${fb.destinationSlug}`}
              className="flex flex-col justify-between rounded-2xl border border-line bg-white p-5 shadow-sm transition hover:border-forest/40 hover:shadow-md"
            >
              <div>
                <p className="text-xs font-bold text-amber">{'★'.repeat(fb.rating)}</p>
                <h3 className="mt-2 text-base font-bold text-forest">{fb.title}</h3>
                <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-ink-muted">
                  {fb.message}
                </p>
              </div>
              <p className="mt-4 text-xs font-semibold text-forest">
                {fb.authorName} · {fb.destinationName}
              </p>
            </Link>
          ))}

          {SEED_TRAVEL_VLOGS.slice(0, 1).map((vlog) => (
            <Link
              key={vlog.id}
              href={`/community?tab=vlogs&destination=${vlog.destinationSlug}`}
              className="group relative overflow-hidden rounded-2xl border border-line bg-forest-dark shadow-sm"
            >
              <img
                src={vlog.thumbnailUrl}
                alt={vlog.title}
                className="h-full min-h-[210px] w-full object-cover opacity-75 transition duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 text-white">
                <span className="rounded-full bg-amber px-2.5 py-0.5 text-[10px] font-bold text-forest-dark">
                  Featured Vlog · {vlog.durationLabel}
                </span>
                <h3 className="mt-2 text-base font-bold">{vlog.title}</h3>
                <p className="mt-0.5 text-xs text-sand/85">By {vlog.creatorName}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
