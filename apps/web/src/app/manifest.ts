import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'TripNest — Discover. Plan. Explore.',
    short_name: 'TripNest',
    description:
      'Discover curated destinations across East & North India, compare routes, and plan day-wise itineraries and indicative budgets.',
    start_url: '/',
    display: 'standalone',
    background_color: '#123c33',
    theme_color: '#123c33',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
      {
        src: '/apple-icon',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  };
}
