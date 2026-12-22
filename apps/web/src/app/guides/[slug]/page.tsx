import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { SEED_DESTINATIONS, SEO_GUIDES } from '@tripnest/shared';
import { DestinationCard } from '@/components/DestinationCard';

export function generateStaticParams() {
  return SEO_GUIDES.map((g) => ({ slug: g.slug }));
}

export default async function GuideDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = SEO_GUIDES.find((g) => g.slug === slug);
  if (!guide) notFound();

  const matches = SEED_DESTINATIONS.filter(guide.match);

  return (
    <div>
      <section className="relative bg-forest-dark text-white">
        <img
          src={guide.heroImage}
          alt={guide.title}
          className="h-[300px] w-full object-cover opacity-55 sm:h-[340px]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-forest-dark via-forest-dark/50 to-forest-dark/30" />
        <div className="absolute inset-0 flex flex-col justify-between">
          <div className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
            <Link
              href="/guides"
              className="inline-flex items-center gap-1.5 rounded-full bg-black/35 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-sm hover:bg-black/55"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Guides
            </Link>
          </div>
          <div className="mx-auto w-full max-w-7xl px-4 pb-8 sm:px-6 lg:px-8">
            <span className="rounded-full bg-amber px-3 py-1 text-[11px] font-bold text-forest-dark">
              {guide.eyebrow}
            </span>
            <h1 className="font-display mt-3 text-3xl font-bold sm:text-5xl">{guide.title}</h1>
            <p className="mt-2 max-w-2xl text-base text-sand/90">{guide.subtitle}</p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <p className="max-w-3xl text-base leading-relaxed text-ink-muted">{guide.intro}</p>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {matches.map((dest) => (
            <DestinationCard key={dest.id} destination={dest} />
          ))}
        </div>

        <div className="mt-12 rounded-2xl border border-line bg-sand p-6 text-center">
          <p className="text-base font-bold text-forest">
            Want a personalized day-wise itinerary for any of these?
          </p>
          <Link
            href="/planner"
            className="mt-3 inline-flex items-center rounded-xl bg-forest px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest-light"
          >
            Open TripNest Planner
          </Link>
        </div>
      </div>
    </div>
  );
}
