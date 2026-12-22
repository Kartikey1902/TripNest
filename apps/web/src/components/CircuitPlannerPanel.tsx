'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Lock, Plus, Route, Sparkles, Trash2, Users, Wallet, Wand2 } from 'lucide-react';
import {
  CIRCUIT_TEMPLATES,
  EASTERN_INDIA_HUB_CITIES,
  TRAVEL_STYLE_LABELS,
  formatINR,
  generateCircuitPlan,
  type CircuitPlanResult,
  type Destination,
  type TravelStyle,
  type TripPace,
} from '@tripnest/shared';

interface Props {
  destinations: Destination[];
  defaultOrigin: string;
  defaultStyle: TravelStyle;
  isLoggedIn: boolean;
  onRequireLogin: () => void;
}

export function CircuitPlannerPanel({
  destinations,
  defaultOrigin,
  defaultStyle,
  isLoggedIn,
  onRequireLogin,
}: Props) {
  const sortedDestinations = useMemo(
    () => [...destinations].sort((a, b) => a.name.localeCompare(b.name)),
    [destinations]
  );

  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);
  const [startLocation, setStartLocation] = useState('');
  const [totalDays, setTotalDays] = useState<number>(0);
  const [travellerCount, setTravellerCount] = useState<number>(0);
  const [totalBudget, setTotalBudget] = useState<number>(0);
  const [travelStyle, setTravelStyle] = useState<TravelStyle>(defaultStyle || 'balanced');
  const [pace, setPace] = useState<TripPace>('moderate');
  const [addSlug, setAddSlug] = useState('');
  const [result, setResult] = useState<CircuitPlanResult | null>(null);

  const selectedDestinations = useMemo(
    () =>
      selectedSlugs
        .map((slug) => sortedDestinations.find((d) => d.slug === slug))
        .filter((d): d is Destination => Boolean(d)),
    [selectedSlugs, sortedDestinations]
  );

  const availableToAdd = useMemo(
    () => sortedDestinations.filter((d) => !selectedSlugs.includes(d.slug)),
    [sortedDestinations, selectedSlugs]
  );

  const applyTemplate = (templateId: string) => {
    const tpl = CIRCUIT_TEMPLATES.find((c) => c.id === templateId);
    if (!tpl) return;
    const matched = tpl.stops
      .map(
        (stopName) =>
          destinations.find(
            (d) =>
              d.name.toLowerCase().includes(stopName.toLowerCase()) ||
              stopName.toLowerCase().includes(d.name.toLowerCase())
          )?.slug
      )
      .filter((s): s is string => Boolean(s));

    if (matched.length >= 2) {
      setSelectedSlugs(matched.slice(0, 4));
      setStartLocation(tpl.startLocation);
      setTotalDays(Math.max(matched.length, tpl.durationDays));
      setTravellerCount(tpl.travellerCount);
      setTotalBudget(tpl.estimatedBudget);
      setTravelStyle(tpl.travelStyle);
      setPace(tpl.pace);
      setResult(null);
    }
  };

  const handleGenerate = () => {
    if (!isLoggedIn) {
      onRequireLogin();
      return;
    }
    if (selectedDestinations.length < 2) return;
    const plan = generateCircuitPlan({
      stops: selectedDestinations,
      startLocation: startLocation.trim() || 'Delhi',
      totalDays: Math.max(selectedDestinations.length, totalDays || selectedDestinations.length * 2),
      travellerCount: Math.max(1, travellerCount || 2),
      totalBudget: Math.max(1000, totalBudget || 30000),
      travelStyle,
      pace,
    });
    setResult(plan);
  };

  const daysList = useMemo(() => {
    if (!result) return [];
    const grouped = new Map<number, typeof result.itinerary>();
    result.itinerary.forEach((item) => {
      const list = grouped.get(item.dayNumber) ?? [];
      list.push(item);
      grouped.set(item.dayNumber, list);
    });
    return [...grouped.entries()].sort((a, b) => a[0] - b[0]);
  }, [result]);

  return (
    <div className="space-y-8">
      {/* Quick circuit presets */}
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-amber">
          Ready-Made Multi-Stop Circuits
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CIRCUIT_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => applyTemplate(tpl.id)}
              className="rounded-2xl border border-line bg-white p-4 text-left shadow-sm transition hover:border-forest hover:bg-sage/35"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber">
                  {tpl.regionLabel}
                </span>
                <span className="rounded-md bg-sage px-2 py-0.5 text-[10px] font-bold text-forest">
                  {tpl.durationDays}D
                </span>
              </div>
              <p className="mt-1.5 text-sm font-bold text-forest">{tpl.title}</p>
              <p className="mt-1 text-xs text-ink-muted">{tpl.stops.join(' → ')}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Builder form */}
      <div className="rounded-3xl border border-line bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <Route className="h-5 w-5 text-amber" />
          <h2 className="font-display text-2xl font-bold text-forest">
            Build Your Multi-Destination Circuit
          </h2>
        </div>
        <p className="mt-1 text-sm text-ink-muted">
          Chain 2 to 4 stops into one unified itinerary with automatic inter-city transfer hops and
          combined budget estimates.
        </p>

        {/* Stops chips */}
        <div className="mt-5">
          <label className="text-xs font-bold text-forest">Route Stops ({selectedSlugs.length}/4)</label>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {selectedDestinations.map((dest, idx) => (
              <div
                key={dest.slug}
                className="inline-flex items-center gap-2 rounded-full border border-forest/20 bg-sage px-3.5 py-1.5 text-xs font-bold text-forest"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-forest text-[10px] text-white">
                  {idx + 1}
                </span>
                <span>{dest.name}</span>
                {selectedSlugs.length > 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSlugs((prev) => prev.filter((s) => s !== dest.slug));
                      setResult(null);
                    }}
                    className="text-ink-muted hover:text-red-600"
                    aria-label={`Remove ${dest.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
            {selectedSlugs.length < 4 && (
              <div className="flex items-center gap-1.5">
                <select
                  value={addSlug}
                  onChange={(e) => setAddSlug(e.target.value)}
                  className="rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-semibold text-forest"
                >
                  <option value="">+ Add stop…</option>
                  {availableToAdd.map((d) => (
                    <option key={d.slug} value={d.slug}>
                      {d.name} ({d.stateCode})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!addSlug}
                  onClick={() => {
                    if (!addSlug) return;
                    setSelectedSlugs((prev) => [...prev, addSlug]);
                    setAddSlug('');
                    setResult(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-forest px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="text-xs font-bold text-forest">Starting City</label>
            <input
              list="circuit-hubs"
              value={startLocation}
              onChange={(e) => setStartLocation(e.target.value)}
              placeholder="e.g., Delhi, Kolkata"
              className="mt-1.5 w-full rounded-xl border border-line px-3 py-2 text-sm"
            />
            <datalist id="circuit-hubs">
              {EASTERN_INDIA_HUB_CITIES.map((city) => (
                <option key={city} value={city} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="text-xs font-bold text-forest">Total Days</label>
            <input
              type="number"
              min={Math.max(2, selectedSlugs.length)}
              max={14}
              value={totalDays || ''}
              placeholder="e.g., 6"
              onChange={(e) => setTotalDays(e.target.value ? Math.min(14, Number(e.target.value)) : 0)}
              className="mt-1.5 w-full rounded-xl border border-line px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-forest">Travellers</label>
            <input
              type="number"
              min={1}
              max={20}
              value={travellerCount || ''}
              placeholder="e.g., 2"
              onChange={(e) => setTravellerCount(e.target.value ? Math.min(20, Number(e.target.value)) : 0)}
              className="mt-1.5 w-full rounded-xl border border-line px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-forest">Travel Style</label>
            <select
              value={travelStyle}
              onChange={(e) => setTravelStyle(e.target.value as TravelStyle)}
              className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
            >
              {Object.entries(TRAVEL_STYLE_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleGenerate}
            disabled={selectedDestinations.length < 2}
            className="inline-flex items-center gap-2 rounded-xl bg-amber px-6 py-3 text-sm font-bold text-forest-dark shadow-sm hover:brightness-105 disabled:opacity-50"
          >
            {isLoggedIn ? <Wand2 className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            Generate Circuit Plan
          </button>
          {!isLoggedIn && (
            <span className="text-xs text-ink-muted">Sign in required to generate your custom circuit.</span>
          )}
        </div>
      </div>

      {/* Circuit Output */}
      {result && (
        <div className="space-y-6">
          <div className="rounded-3xl bg-forest p-6 text-white sm:p-8">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber px-3 py-1 text-[11px] font-bold text-forest-dark">
              <Sparkles className="h-3 w-3" />
              Multi-Stop Blueprint
            </span>
            <h3 className="font-display mt-3 text-2xl font-bold sm:text-3xl">{result.title}</h3>
            <div className="mt-4 flex flex-wrap gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2">
                <Wallet className="h-4 w-4 text-amber" />
                Est. Total: <strong>{formatINR(result.estimatedTotal)}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2">
                <Users className="h-4 w-4 text-amber" />
                Per Person: <strong>{formatINR(result.perPersonEstimate)}</strong>
              </span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {result.stops.map((s) => (
                <Link
                  key={s.destination.slug}
                  href={`/destinations/${s.destination.slug}`}
                  className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold hover:bg-white/20"
                >
                  {s.destination.name} (Day {s.dayStart}
                  {s.dayEnd > s.dayStart ? `–${s.dayEnd}` : ''})
                </Link>
              ))}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
            <div className="space-y-4">
              {daysList.map(([dayNum, items]) => (
                <div key={dayNum} className="rounded-2xl border border-line bg-white p-5 shadow-sm">
                  <h4 className="text-sm font-extrabold uppercase tracking-wider text-forest">
                    Day {dayNum}
                  </h4>
                  <div className="mt-3 space-y-3">
                    {items.map((item) => (
                      <div key={item.id} className="border-l-2 border-amber pl-3">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-ink-muted">
                          <span>{item.timeSlot}{item.notes ? ` · ${item.notes}` : ''}</span>
                          {item.estimatedCost > 0 && (
                            <span className="text-forest">~{formatINR(item.estimatedCost)}</span>
                          )}
                        </div>
                        <p className="text-sm font-bold text-forest">{item.activityTitle}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                          {item.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
                <h4 className="text-base font-bold text-forest">Combined Indicative Budget</h4>
                <div className="mt-3 divide-y divide-line/60 text-sm">
                  {result.expenses.map((exp) => (
                    <div key={exp.id} className="flex items-start justify-between gap-3 py-2.5">
                      <div>
                        <p className="font-semibold text-forest">{exp.label}</p>
                        <p className="text-[11px] text-ink-muted">{exp.notes}</p>
                      </div>
                      <span className="shrink-0 font-bold text-forest">
                        {formatINR(exp.estimatedAmount)}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="mt-3 rounded-xl bg-amber-soft p-3 text-[11px] leading-relaxed text-forest-dark">
                  {result.disclaimer}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
