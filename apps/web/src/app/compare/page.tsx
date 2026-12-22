'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, GitCompareArrows, Sparkles } from 'lucide-react';
import { DESTINATION_FOODS, formatINR } from '@tripnest/shared';
import { useApp } from '@/components/AppProvider';

const PRESETS = [
  { label: 'Darjeeling vs Gangtok vs Shillong', a: 'darjeeling', b: 'gangtok', c: 'shillong' },
  { label: 'Digha vs Mandarmani vs Puri', a: 'digha', b: 'mandarmani', c: 'puri' },
  { label: 'Kaziranga vs Sundarbans vs Chilika', a: 'kaziranga', b: 'sundarbans', c: 'chilika-lake' },
];

function CompareContent() {
  const searchParams = useSearchParams();
  const { destinations } = useApp();
  const published = destinations.filter((d) => d.publishedStatus === 'published');

  const [slugA, setSlugA] = useState(searchParams.get('a') ?? 'darjeeling');
  const [slugB, setSlugB] = useState(searchParams.get('b') ?? 'gangtok');
  const [slugC, setSlugC] = useState(searchParams.get('c') ?? 'shillong');

  const selected = [slugA, slugB, slugC]
    .map((s) => published.find((d) => d.slug === s))
    .filter((d): d is NonNullable<typeof d> => Boolean(d));

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-3xl bg-forest p-6 text-white sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber px-3 py-1 text-xs font-bold text-forest-dark">
          <GitCompareArrows className="h-3.5 w-3.5" />
          Side-by-Side Comparison
        </span>
        <h1 className="font-display mt-3 text-3xl font-bold sm:text-4xl">
          Compare Destinations
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-sand/85">
          Torn between two mountain towns or coastal getaways? Compare indicative budgets, best
          seasons, permits, transit hubs, local food, and highlights at a glance.
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setSlugA(p.a);
                setSlugB(p.b);
                setSlugC(p.c);
              }}
              className="rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber hover:text-forest-dark"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Pickers */}
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Destination 1', value: slugA, onChange: setSlugA },
          { label: 'Destination 2', value: slugB, onChange: setSlugB },
          { label: 'Destination 3', value: slugC, onChange: setSlugC },
        ].map((picker) => (
          <div key={picker.label} className="rounded-2xl border border-line bg-white p-3.5">
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              {picker.label}
            </label>
            <select
              value={picker.value}
              onChange={(e) => picker.onChange(e.target.value)}
              className="w-full rounded-xl border border-line bg-sage/40 px-3 py-2 text-sm font-semibold text-forest focus:border-forest focus:outline-none"
            >
              {published.map((d) => (
                <option key={d.slug} value={d.slug}>
                  {d.name} ({d.stateName})
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>

      {/* Comparison Matrix */}
      <div className="mt-6 overflow-x-auto rounded-3xl border border-line bg-white shadow-sm">
        <table className="min-w-full table-fixed divide-y divide-line text-sm">
          <thead>
            <tr>
              <th className="w-40 bg-sage p-4 text-left text-xs font-extrabold uppercase tracking-wider text-forest">
                Compare
              </th>
              {selected.map((dest) => (
                <th key={dest.id} className="p-4 text-left align-top">
                  <div className="overflow-hidden rounded-2xl border border-line">
                    <img
                      src={dest.coverImage}
                      alt={dest.name}
                      className="h-32 w-full object-cover"
                    />
                    <div className="bg-sand/50 p-3">
                      <p className="text-[11px] font-semibold text-amber">{dest.stateName}</p>
                      <p className="text-lg font-bold text-forest">{dest.name}</p>
                    </div>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            <tr>
              <td className="bg-sage/40 p-4 font-bold text-forest">Indicative Budget</td>
              {selected.map((d) => (
                <td key={d.id} className="p-4 font-bold text-forest">
                  {formatINR(d.budgetMin)} – {formatINR(d.budgetMax)}
                  <span className="block text-[11px] font-normal text-ink-muted">per person</span>
                </td>
              ))}
            </tr>
            <tr>
              <td className="bg-sage/40 p-4 font-bold text-forest">Ideal Duration</td>
              {selected.map((d) => (
                <td key={d.id} className="p-4 text-ink">
                  {d.recommendedDaysMin}–{d.recommendedDaysMax} days
                </td>
              ))}
            </tr>
            <tr>
              <td className="bg-sage/40 p-4 font-bold text-forest">Best Season</td>
              {selected.map((d) => (
                <td key={d.id} className="p-4 text-ink">{d.bestTime}</td>
              ))}
            </tr>
            <tr>
              <td className="bg-sage/40 p-4 font-bold text-forest">Category &amp; Vibe</td>
              {selected.map((d) => (
                <td key={d.id} className="p-4">
                  <span className="rounded-full bg-sage px-2.5 py-0.5 text-xs font-semibold text-forest">
                    {d.categoryName}
                  </span>
                  {d.isHiddenGem && (
                    <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-amber-soft px-2 py-0.5 text-[11px] font-bold text-forest-dark">
                      <Sparkles className="h-3 w-3 text-amber" />
                      Hidden Gem
                    </span>
                  )}
                </td>
              ))}
            </tr>
            <tr>
              <td className="bg-sage/40 p-4 font-bold text-forest">Nearest Hub</td>
              {selected.map((d) => (
                <td key={d.id} className="p-4 text-xs text-ink-muted">{d.nearestHub}</td>
              ))}
            </tr>
            <tr>
              <td className="bg-sage/40 p-4 font-bold text-forest">Permit Needed?</td>
              {selected.map((d) => (
                <td key={d.id} className="p-4 text-xs">
                  {d.permitsInfo ? (
                    <span className="rounded-md bg-amber-soft px-2 py-1 font-semibold text-forest-dark">
                      Yes — check official permit rules
                    </span>
                  ) : (
                    <span className="rounded-md bg-emerald-50 px-2 py-1 font-semibold text-emerald-800">
                      No special permit required
                    </span>
                  )}
                </td>
              ))}
            </tr>
            <tr>
              <td className="bg-sage/40 p-4 font-bold text-forest">Must-Try Food</td>
              {selected.map((d) => (
                <td key={d.id} className="p-4 text-xs text-ink-muted">
                  {(DESTINATION_FOODS[d.slug] ?? []).join(' · ')}
                </td>
              ))}
            </tr>
            <tr>
              <td className="bg-sage/40 p-4 font-bold text-forest">Top Highlights</td>
              {selected.map((d) => (
                <td key={d.id} className="p-4 text-xs text-ink-muted">
                  <ul className="list-disc space-y-1 pl-4">
                    {d.attractions.slice(0, 3).map((a) => (
                      <li key={a.id}>{a.name}</li>
                    ))}
                  </ul>
                </td>
              ))}
            </tr>
            <tr>
              <td className="bg-sage/40 p-4 font-bold text-forest">Next Step</td>
              {selected.map((d) => (
                <td key={d.id} className="p-4">
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/planner?destination=${d.slug}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-forest px-3 py-2 text-xs font-semibold text-white hover:bg-forest-light"
                    >
                      Plan {d.name}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <Link
                      href={`/destinations/${d.slug}`}
                      className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-forest hover:bg-sage"
                    >
                      Guide
                    </Link>
                  </div>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-ink-muted">
          Loading comparison matrix...
        </div>
      }
    >
      <CompareContent />
    </Suspense>
  );
}
