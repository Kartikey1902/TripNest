'use client';

import React, { use } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Bus,
  Calendar,
  ChevronDown,
  Clock,
  ExternalLink,
  GitCompareArrows,
  Heart,
  HelpCircle,
  Info,
  MapPin,
  Navigation,
  Plane,
  Route,
  ShieldCheck,
  Sparkles,
  Sun,
  Train,
  Utensils,
  Wallet,
} from 'lucide-react';
import {
  DESTINATION_FOODS,
  MONTH_FULL_LABELS,
  TRAVEL_STYLE_LABELS,
  formatINR,
  getAttractionImage,
  getDestinationFullGuide,
  getFoodImage,
  getGoogleMapsDirectionsUrl,
  getRelatedDestinations,
  getSeasonalStatus,
  getStayAreaImage,
  getStayPartnerLinks,
} from '@tripnest/shared';
import { useApp } from '@/components/AppProvider';
import { MapEmbed } from '@/components/MapEmbed';
import { DestinationCard } from '@/components/DestinationCard';
import { PackingChecklist } from '@/components/PackingChecklist';
import { PublicAccommodationsSection } from '@/components/PublicAccommodationsSection';
import { WeatherWidget } from '@/components/WeatherWidget';
import { WEB_AFFILIATE_CONFIG } from '@/lib/affiliates';

export default function DestinationDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const { destinations, favouriteSlugs, toggleFavourite } = useApp();

  const destination = destinations.find((d) => d.slug === slug);

  if (!destination) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-bold text-forest">Destination not found</h1>
        <p className="mt-3 text-sm text-ink-muted">
          We couldn’t locate this destination in our curated TripNest catalogue.
        </p>
        <Link
          href="/destinations"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-forest px-5 py-2.5 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Destinations
        </Link>
      </div>
    );
  }

  const isFav = favouriteSlugs.includes(destination.slug);
  const related = getRelatedDestinations(destinations, destination, 3);
  const currentMonth = new Date().getMonth() + 1;
  const seasonal = getSeasonalStatus(destination, currentMonth);
  const foods = DESTINATION_FOODS[destination.slug] ?? [];
  const fullGuide = getDestinationFullGuide(destination.slug);
  const stayLinks = getStayPartnerLinks(
    destination.name,
    destination.stateName,
    WEB_AFFILIATE_CONFIG
  );

  const navLinks = [
    { href: '#overview', label: 'Overview' },
    ...(fullGuide ? [{ href: '#how-to-reach', label: 'How to Reach' }] : []),
    ...(fullGuide && fullGuide.suggestedSchedule.length > 0
      ? [{ href: '#day-plan', label: 'Day-by-Day Plan' }]
      : []),
    ...(fullGuide && fullGuide.whereToStay.length > 0
      ? [{ href: '#where-to-stay', label: 'Where to Stay' }]
      : []),
    ...(fullGuide ? [{ href: '#seasons-budget', label: 'Seasons & Budget' }] : []),
    { href: '#attractions', label: 'Attractions' },
    ...(fullGuide && (fullGuide.localEtiquette.length > 0 || fullGuide.faqs.length > 0)
      ? [{ href: '#etiquette-faqs', label: 'Etiquette & FAQs' }]
      : []),
    { href: '#checklist', label: 'Checklist' },
  ];

  return (
    <div>
      {/* Hero Banner */}
      <section className="relative bg-forest-dark text-white">
        <img
          src={destination.coverImage}
          alt={`${destination.name}, ${destination.stateName}`}
          className="h-[360px] w-full object-cover opacity-65 sm:h-[420px]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-forest-dark via-forest-dark/40 to-forest-dark/25" />

        <div className="absolute inset-0 flex flex-col justify-between">
          <div className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
            <Link
              href="/destinations"
              className="inline-flex items-center gap-1.5 rounded-full bg-black/35 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-sm hover:bg-black/55"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Destinations
            </Link>
          </div>

          <div className="mx-auto w-full max-w-7xl px-4 pb-8 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-forest px-3 py-1 text-xs font-semibold text-white">
                {destination.stateName}
              </span>
              <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
                {destination.categoryName}
              </span>
              {destination.isHiddenGem && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber px-3 py-1 text-xs font-semibold text-forest-dark">
                  <Sparkles className="h-3 w-3" />
                  Hidden Gem
                </span>
              )}
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold backdrop-blur-sm ${
                  seasonal.status === 'Peak'
                    ? 'bg-emerald-500/90 text-white'
                    : seasonal.status === 'Good'
                      ? 'bg-amber/90 text-forest-dark'
                      : 'bg-black/45 text-sand'
                }`}
              >
                {MONTH_FULL_LABELS[currentMonth - 1]}: {seasonal.status} Season
              </span>
            </div>

            <div className="mt-3 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h1 className="font-display text-4xl font-bold sm:text-5xl">
                  {destination.name}
                </h1>
                <p className="mt-2 max-w-2xl text-base text-sand/90">{destination.tagline}</p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => void toggleFavourite(destination)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                    isFav
                      ? 'bg-amber text-forest-dark'
                      : 'border border-white/30 bg-white/15 text-white backdrop-blur-sm hover:bg-white/25'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                  {isFav ? 'Saved' : 'Save'}
                </button>
                <Link
                  href={`/compare?a=${destination.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/30 bg-white/15 px-3.5 py-2.5 text-sm font-semibold text-white backdrop-blur-sm hover:bg-white/25"
                >
                  <GitCompareArrows className="h-4 w-4" />
                  Compare
                </Link>
                <Link
                  href={`/planner?destination=${destination.slug}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber px-5 py-2.5 text-sm font-bold text-forest-dark shadow-sm hover:brightness-105"
                >
                  Plan Trip Here
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section Jump Nav */}
      <div className="border-b border-line bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-3 sm:px-6 lg:px-8">
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="shrink-0 rounded-full border border-line bg-sage/60 px-3.5 py-1.5 text-xs font-semibold text-forest transition hover:border-forest hover:bg-forest hover:text-white"
            >
              {item.label}
            </a>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
          {/* Main Content */}
          <div className="space-y-12">
            {/* Key Snapshot Cards */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-line bg-white p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-ink-muted">
                  <Calendar className="h-4 w-4 text-forest" />
                  Best Time
                </div>
                <p className="mt-1.5 text-sm font-bold text-forest">{destination.bestTime}</p>
              </div>
              <div className="rounded-2xl border border-line bg-white p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-ink-muted">
                  <Clock className="h-4 w-4 text-forest" />
                  Ideal Duration
                </div>
                <p className="mt-1.5 text-sm font-bold text-forest">
                  {destination.recommendedDaysMin}–{destination.recommendedDaysMax} days
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-white p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-ink-muted">
                  <Wallet className="h-4 w-4 text-forest" />
                  Indicative Cost*
                </div>
                <p className="mt-1.5 text-sm font-bold text-forest">
                  {formatINR(destination.budgetMin)} – {formatINR(destination.budgetMax)}
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-white p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-ink-muted">
                  <Train className="h-4 w-4 text-forest" />
                  Nearest Hub
                </div>
                <p className="mt-1.5 text-xs font-bold leading-snug text-forest">
                  {destination.nearestHub}
                </p>
              </div>
            </div>

            {/* Live 5-Day Weather Forecast */}
            <WeatherWidget
              latitude={destination.latitude}
              longitude={destination.longitude}
              destinationName={destination.name}
            />

            {/* Overview */}
            <section id="overview" className="scroll-mt-24">
              <h2 className="font-display text-2xl font-bold text-forest">
                Complete Guide to {destination.name}
              </h2>
              <div className="mt-3 space-y-4 text-base leading-relaxed text-ink-muted">
                {fullGuide ? (
                  fullGuide.overviewParagraphs.map((para, idx) => <p key={idx}>{para}</p>)
                ) : (
                  <p>{destination.description}</p>
                )}
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                {destination.travelStyles.map((style) => (
                  <span
                    key={style}
                    className="rounded-full border border-line bg-sage px-3 py-1 text-xs font-medium text-forest"
                  >
                    {TRAVEL_STYLE_LABELS[style]}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-[11px] text-ink-muted">
                Image attribution: {destination.coverImageSource}
              </p>
            </section>

            {/* Permits Warning (when applicable) */}
            {destination.permitsInfo && (
              <section className="rounded-2xl border border-amber/50 bg-amber-soft p-5">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber" />
                  <div>
                    <h3 className="text-sm font-bold text-forest-dark">
                      Permit &amp; Official Entry Advisory
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-forest-dark/90">
                      {destination.permitsInfo}
                    </p>
                    {destination.officialSourceUrl && (
                      <a
                        href={destination.officialSourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-forest underline"
                      >
                        Check official tourism portal
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* How to Reach */}
            {fullGuide && (
              <section id="how-to-reach" className="scroll-mt-24">
                <div className="flex items-center gap-2">
                  <Route className="h-5 w-5 text-amber" />
                  <h2 className="font-display text-2xl font-bold text-forest">
                    How to Reach {destination.name}
                  </h2>
                </div>
                <p className="mt-1 text-sm text-ink-muted">
                  Practical airport, railhead, and highway connections from major cities.
                </p>
                <div className="mt-5 grid gap-4 md:grid-cols-3">
                  <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
                    <div className="flex items-center gap-2 text-sm font-bold text-forest">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sage text-forest">
                        <Plane className="h-4 w-4" />
                      </span>
                      By Air
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                      {fullGuide.howToReach.air}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
                    <div className="flex items-center gap-2 text-sm font-bold text-forest">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sage text-forest">
                        <Train className="h-4 w-4" />
                      </span>
                      By Train
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                      {fullGuide.howToReach.train}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
                    <div className="flex items-center gap-2 text-sm font-bold text-forest">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sage text-forest">
                        <Bus className="h-4 w-4" />
                      </span>
                      By Road
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                      {fullGuide.howToReach.road}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* Suggested Day-by-Day Plan */}
            {fullGuide && fullGuide.suggestedSchedule.length > 0 && (
              <section id="day-plan" className="scroll-mt-24">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-forest">
                      Suggested Day-by-Day Itinerary
                    </h2>
                    <p className="mt-1 text-sm text-ink-muted">
                      A balanced pacing blueprint you can customise inside the Trip Planner.
                    </p>
                  </div>
                  <Link
                    href={`/planner?destination=${destination.slug}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sage px-3.5 py-2 text-xs font-bold text-forest hover:bg-forest hover:text-white"
                  >
                    Customise Plan
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <div className="mt-5 space-y-4">
                  {fullGuide.suggestedSchedule.map((item, idx) => (
                    <div
                      key={item.day}
                      className="flex gap-4 rounded-2xl border border-line bg-white p-5 shadow-sm"
                    >
                      <div className="flex flex-col items-center">
                        <span className="flex h-9 min-w-[64px] items-center justify-center rounded-xl bg-forest px-2.5 text-xs font-bold text-white">
                          {item.day}
                        </span>
                        {idx < fullGuide.suggestedSchedule.length - 1 && (
                          <div className="mt-2 h-full w-px bg-line" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-base font-bold text-forest">{item.title}</h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{item.plan}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Where to Stay */}
            {fullGuide && fullGuide.whereToStay.length > 0 && (
              <section id="where-to-stay" className="scroll-mt-24">
                <div className="flex items-center gap-2">
                  <BedDouble className="h-5 w-5 text-amber" />
                  <h2 className="font-display text-2xl font-bold text-forest">
                    Best Areas to Stay
                  </h2>
                </div>
                <p className="mt-1 text-sm text-ink-muted">
                  Neighbourhood breakdown to match your trip style and transit needs.
                </p>
                <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {fullGuide.whereToStay.map((stay, idx) => (
                    <div
                      key={stay.area}
                      className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition hover:shadow-md"
                    >
                      <div className="relative h-36 w-full overflow-hidden bg-sage/40">
                        <img
                          src={getStayAreaImage(destination, stay.area, stay.bestFor, idx)}
                          alt={`${stay.area}, ${destination.name}`}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-500 hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                        <span className="absolute bottom-2.5 left-3 inline-block rounded-full bg-amber px-2.5 py-0.5 text-[11px] font-bold text-forest-dark shadow-sm">
                          {stay.bestFor}
                        </span>
                      </div>
                      <div className="p-4">
                        <h3 className="text-base font-bold text-forest">{stay.area}</h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{stay.note}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-sage/45 p-4">
                  <span className="mr-1 text-xs font-bold text-forest">Check Stays:</span>
                  {stayLinks.map((link) => (
                    <a
                      key={link.id}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                      className="inline-flex items-center gap-1 rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-semibold text-forest transition hover:border-forest hover:bg-forest hover:text-white"
                    >
                      {link.label}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                  <span className="w-full text-[11px] text-ink-muted">
                    Partner search links open in a new tab at no extra cost. Prices are set by each platform.
                  </span>
                </div>
              </section>
            )}

            {/* Verified Public Accommodations (Batch 3: hidden when successful query is empty) */}
            <PublicAccommodationsSection
              destinationSlug={destination.slug}
              destinationName={destination.name}
            />

            {/* Seasons & Budget Tiers */}
            {fullGuide && (
              <section id="seasons-budget" className="scroll-mt-24 space-y-6">
                {fullGuide.seasonBreakdown.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2">
                      <Sun className="h-5 w-5 text-amber" />
                      <h2 className="font-display text-2xl font-bold text-forest">
                        Season-by-Season Weather Guide
                      </h2>
                    </div>
                    <div className="mt-4 grid gap-4 sm:grid-cols-3">
                      {fullGuide.seasonBreakdown.map((s) => (
                        <div
                          key={s.season}
                          className="rounded-2xl border border-line bg-sand/55 p-5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-bold text-forest">{s.season}</h3>
                            <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-forest">
                              {s.months}
                            </span>
                          </div>
                          <p className="mt-2 text-sm leading-relaxed text-ink-muted">{s.note}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="rounded-2xl border border-line bg-white p-6 shadow-sm">
                  <div className="flex items-center gap-2">
                    <Wallet className="h-5 w-5 text-forest" />
                    <h3 className="font-display text-xl font-bold text-forest">
                      Typical Daily Budget Tiers (Per Person)*
                    </h3>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-line bg-sage/45 p-4">
                      <p className="text-xs font-bold uppercase tracking-wider text-forest">
                        Budget
                      </p>
                      <p className="mt-1.5 text-sm leading-relaxed text-ink">
                        {fullGuide.budgetTiers.budget}
                      </p>
                    </div>
                    <div className="rounded-xl border border-amber/50 bg-amber-soft/70 p-4">
                      <p className="text-xs font-bold uppercase tracking-wider text-forest-dark">
                        Mid-Range
                      </p>
                      <p className="mt-1.5 text-sm leading-relaxed text-forest-dark">
                        {fullGuide.budgetTiers.midRange}
                      </p>
                    </div>
                    <div className="rounded-xl border border-forest/25 bg-forest p-4 text-white">
                      <p className="text-xs font-bold uppercase tracking-wider text-amber">
                        Comfort
                      </p>
                      <p className="mt-1.5 text-sm leading-relaxed text-sand">
                        {fullGuide.budgetTiers.comfort}
                      </p>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Attractions */}
            <section id="attractions" className="scroll-mt-24">
              <h2 className="font-display text-2xl font-bold text-forest">
                Key Attractions &amp; Experiences
              </h2>
              <p className="mt-1 text-xs text-ink-muted">
                Entry fees below are indicative Indian-resident estimates (last reviewed{' '}
                {destination.lastCheckedAt}).
              </p>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {destination.attractions.map((attr, idx) => (
                  <div
                    key={attr.id}
                    className="flex flex-col justify-between overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition hover:shadow-md"
                  >
                    <div>
                      <div className="relative h-44 w-full overflow-hidden bg-sage/40">
                        <img
                          src={getAttractionImage(destination, attr, idx)}
                          alt={attr.name}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-500 hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/15" />
                        <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
                          <span className="rounded-md bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-forest shadow-sm backdrop-blur-sm">
                            {attr.category}
                          </span>
                          <span className="rounded-md bg-black/55 px-2 py-0.5 text-[11px] font-medium capitalize text-white backdrop-blur-sm">
                            Best: {attr.bestTimeOfDay}
                          </span>
                        </div>
                      </div>
                      <div className="p-5 pb-3">
                        <h3 className="text-base font-bold text-forest">
                          {attr.name}
                          {attr.isHiddenGem && (
                            <Sparkles className="ml-1.5 inline h-3.5 w-3.5 text-amber" />
                          )}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                          {attr.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-line/70 px-5 py-3 text-xs">
                      <span className="text-ink-muted">
                        ~{attr.visitDurationHours} hr ·{' '}
                        <strong className="text-forest">
                          {attr.entryFeeEstimate === 0
                            ? 'Free / Nominal'
                            : `~${formatINR(attr.entryFeeEstimate)}`}
                        </strong>
                      </span>
                      <a
                        href={getGoogleMapsDirectionsUrl(attr.latitude, attr.longitude, attr.name)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-forest hover:underline"
                      >
                        <Navigation className="h-3 w-3" />
                        Route
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Map */}
            <section>
              <h2 className="font-display mb-3 text-2xl font-bold text-forest">
                Map &amp; Navigation
              </h2>
              <MapEmbed
                latitude={destination.latitude}
                longitude={destination.longitude}
                title={`${destination.name}, ${destination.stateName}`}
              />
            </section>

            {/* Must-Try Local Dishes */}
            {foods.length > 0 && (
              <section>
                <h2 className="font-display flex items-center gap-2 text-2xl font-bold text-forest">
                  <Utensils className="h-5 w-5 text-amber" />
                  Must-Try Local Dishes
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {foods.map((dish) => (
                    <div
                      key={dish}
                      className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition hover:shadow-md"
                    >
                      <div className="h-32 w-full overflow-hidden bg-sand/70">
                        <img
                          src={getFoodImage(dish)}
                          alt={dish}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-500 hover:scale-105"
                        />
                      </div>
                      <div className="px-3.5 py-3 text-sm font-semibold leading-snug text-forest">
                        {dish}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Local Etiquette & FAQs */}
            {fullGuide && (fullGuide.localEtiquette.length > 0 || fullGuide.faqs.length > 0) && (
              <section id="etiquette-faqs" className="scroll-mt-24 space-y-6">
                {fullGuide.localEtiquette.length > 0 && (
                  <div className="rounded-2xl border border-forest/20 bg-sage/55 p-6">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-5 w-5 text-forest" />
                      <h2 className="font-display text-xl font-bold text-forest">
                        Local Etiquette &amp; On-Ground Notes
                      </h2>
                    </div>
                    <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-ink">
                      {fullGuide.localEtiquette.map((note, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber" />
                          <span>{note}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {fullGuide.faqs.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2">
                      <HelpCircle className="h-5 w-5 text-amber" />
                      <h2 className="font-display text-2xl font-bold text-forest">
                        Frequently Asked Questions
                      </h2>
                    </div>
                    <div className="mt-4 space-y-3">
                      {fullGuide.faqs.map((faq) => (
                        <details
                          key={faq.q}
                          className="group rounded-2xl border border-line bg-white p-5 shadow-sm"
                        >
                          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-forest">
                            <span>{faq.q}</span>
                            <ChevronDown className="h-4 w-4 shrink-0 text-amber transition-transform group-open:rotate-180" />
                          </summary>
                          <p className="mt-3 text-sm leading-relaxed text-ink-muted">{faq.a}</p>
                        </details>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Interactive Packing & Permit Checklist */}
            <section id="checklist" className="scroll-mt-24">
              <PackingChecklist destination={destination} />
            </section>
          </div>

          {/* Sidebar */}
          <aside className="space-y-6">
            <div className="rounded-2xl border border-line bg-sand p-6">
              <h3 className="text-base font-bold text-forest">Plan this trip</h3>
              <p className="mt-1.5 text-sm text-ink-muted">
                Generate a practical day-wise itinerary and 6-category budget breakdown tailored to
                your group size and starting city.
              </p>
              <Link
                href={`/planner?destination=${destination.slug}`}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 py-3 text-sm font-semibold text-white hover:bg-forest-light"
              >
                Open Trip Planner
                <ArrowRight className="h-4 w-4" />
              </Link>
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber/35 bg-white p-3 text-[11px] leading-relaxed text-ink-muted">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber" />
                <span>
                  *Per-person indicative estimate excludes live surge pricing, flights, and personal
                  shopping. Data last checked {destination.lastCheckedAt}.
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-white p-6">
              <h3 className="text-base font-bold text-forest">Practical Travel Tips</h3>
              <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-ink-muted">
                {destination.travelTips.map((tip, i) => (
                  <li key={i} className="flex gap-2">
                    <MapPin className="mt-1 h-3.5 w-3.5 shrink-0 text-amber" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>

            {destination.officialSourceUrl && (
              <div className="rounded-2xl border border-line bg-white p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Official Source
                </p>
                <a
                  href={destination.officialSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-forest hover:underline"
                >
                  {destination.stateName} Official Tourism
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>
            )}

            <div className="rounded-2xl border border-line bg-sage/60 p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-forest">
                Community
              </p>
              <p className="mt-1.5 text-xs text-ink-muted">
                Read traveller feedback or watch vlogs from {destination.name}.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  href={`/community?tab=feedback&destination=${destination.slug}`}
                  className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-forest border border-line hover:bg-sand"
                >
                  Reviews
                </Link>
                <Link
                  href={`/community?tab=vlogs&destination=${destination.slug}`}
                  className="rounded-lg bg-forest px-3 py-1.5 text-xs font-bold text-white hover:bg-forest-light"
                >
                  Watch Vlogs
                </Link>
              </div>
            </div>
          </aside>
        </div>

        {/* Related Destinations */}
        <section className="mt-16 border-t border-line pt-12">
          <h2 className="font-display text-2xl font-bold text-forest">
            Nearby &amp; Similar Destinations
          </h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <DestinationCard key={item.id} destination={item} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
