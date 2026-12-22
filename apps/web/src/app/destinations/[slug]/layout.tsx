import type { Metadata } from 'next';
import { SEED_DESTINATIONS, formatINR } from '@tripnest/shared';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const dest = SEED_DESTINATIONS.find((d) => d.slug === slug);

  if (!dest) {
    return {
      title: 'Destination Guide',
      description: 'Explore detailed travel guides across East & North India on TripNest.',
    };
  }

  const title = `${dest.name}, ${dest.stateName} Travel Guide — Best Time, Routes & Budget`;
  const description = `${dest.tagline} Plan ${dest.recommendedDaysMin}–${dest.recommendedDaysMax} days from ${formatINR(dest.budgetMin)} per person. Full itinerary, stays, local food, weather & attractions.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'article',
      images: [
        {
          url: dest.coverImage,
          width: 1200,
          height: 675,
          alt: `${dest.name}, ${dest.stateName}`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [dest.coverImage],
    },
  };
}

export default function DestinationSlugLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
