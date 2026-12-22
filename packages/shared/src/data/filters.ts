import type { Destination, DestinationFilters } from '../types';

export function filterDestinations(
  destinations: Destination[],
  filters: DestinationFilters
): Destination[] {
  const query = filters.query?.trim().toLowerCase() ?? '';

  const filtered = destinations.filter((dest) => {
    if (!filters.includeUnpublished && dest.publishedStatus !== 'published') {
      return false;
    }

    if (filters.stateCode && dest.stateCode !== filters.stateCode) {
      return false;
    }

    if (filters.categorySlug && dest.categorySlug !== filters.categorySlug) {
      return false;
    }

    if (filters.travelStyle && !dest.travelStyles.includes(filters.travelStyle)) {
      return false;
    }

    if (filters.hiddenGemsOnly && !dest.isHiddenGem) {
      return false;
    }

    if (
      typeof filters.maxBudget === 'number' &&
      filters.maxBudget > 0 &&
      dest.budgetMin > filters.maxBudget
    ) {
      return false;
    }

    if (
      typeof filters.maxDays === 'number' &&
      filters.maxDays > 0 &&
      dest.recommendedDaysMin > filters.maxDays
    ) {
      return false;
    }

    if (query) {
      const haystack = [
        dest.name,
        dest.tagline,
        dest.stateName,
        dest.categoryName,
        dest.description,
        ...dest.attractions.map((a) => `${a.name} ${a.category}`),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }

    return true;
  });

  const sortBy = filters.sortBy ?? 'featured';
  return [...filtered].sort((a, b) => {
    switch (sortBy) {
      case 'budget_asc':
        return a.budgetMin - b.budgetMin;
      case 'budget_desc':
        return b.budgetMax - a.budgetMax;
      case 'duration_asc':
        return a.recommendedDaysMin - b.recommendedDaysMin;
      case 'name_asc':
        return a.name.localeCompare(b.name);
      case 'featured':
      default:
        if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
        return a.name.localeCompare(b.name);
    }
  });
}

export function getDestinationBySlug(
  destinations: Destination[],
  slug: string
): Destination | undefined {
  return destinations.find((d) => d.slug === slug);
}

export function getRelatedDestinations(
  destinations: Destination[],
  current: Destination,
  limit = 3
): Destination[] {
  return destinations
    .filter((d) => d.id !== current.id && d.publishedStatus === 'published')
    .sort((a, b) => {
      const aScore = (a.stateCode === current.stateCode ? 2 : 0) + (a.categorySlug === current.categorySlug ? 1 : 0);
      const bScore = (b.stateCode === current.stateCode ? 2 : 0) + (b.categorySlug === current.categorySlug ? 1 : 0);
      return bScore - aScore;
    })
    .slice(0, limit);
}
