export interface AffiliateConfig {
  /** Booking.com Affiliate Partner numeric ID (`&aid=...`) */
  bookingAid?: string;
  /** CueLinks Publisher ID (wraps MakeMyTrip, redBus, Airbnb & flights via linksredirect.com) */
  cuelinksPubId?: string;
  /** Agoda Partners CID (`&cid=...`) */
  agodaCid?: string;
  /** Optional direct redBus affiliate URL (used when approved via Impact/Admitad directly) */
  redbusAffiliateUrl?: string;
}

/**
 * Wraps any clean partner URL through CueLinks when a publisher ID is configured.
 * Returns the direct original URL untouched if no publisher ID is set.
 */
export function wrapWithCuelinks(targetUrl: string, pubId?: string): string {
  const cleanId = pubId?.trim();
  if (!cleanId) return targetUrl;
  return `https://linksredirect.com/?pub_id=${encodeURIComponent(cleanId)}&source=linkkit&url=${encodeURIComponent(targetUrl)}`;
}

/**
 * Returns true if at least one affiliate tracking identifier is active.
 */
export function hasActiveAffiliates(config?: AffiliateConfig): boolean {
  if (!config) return false;
  return Boolean(
    config.bookingAid?.trim() ||
      config.cuelinksPubId?.trim() ||
      config.agodaCid?.trim() ||
      config.redbusAffiliateUrl?.trim()
  );
}
