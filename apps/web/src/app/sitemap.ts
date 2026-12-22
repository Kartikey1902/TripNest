import type { MetadataRoute } from 'next';
import { SEED_DESTINATIONS, SEO_GUIDES } from '@tripnest/shared';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://tripnest.in';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    '',
    '/destinations',
    '/map',
    '/compare',
    '/guides',
    '/community',
    '/planner',
    '/partner',
    '/privacy',
  ].map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency: path === '' ? 'daily' : 'weekly',
    priority: path === '' ? 1 : path === '/destinations' || path === '/planner' ? 0.9 : 0.7,
  }));

  const destinationRoutes: MetadataRoute.Sitemap = SEED_DESTINATIONS.map((dest) => ({
    url: `${SITE_URL}/destinations/${dest.slug}`,
    lastModified: new Date(dest.lastCheckedAt || now.toISOString()),
    changeFrequency: 'weekly',
    priority: 0.85,
  }));

  const guideRoutes: MetadataRoute.Sitemap = SEO_GUIDES.map((g) => ({
    url: `${SITE_URL}/guides/${g.slug}`,
    lastModified: now,
    changeFrequency: 'monthly',
    priority: 0.75,
  }));

  return [...staticRoutes, ...destinationRoutes, ...guideRoutes];
}
