// Pure view-model and state helpers for destination-page public accommodations.
// Intentionally free of `@/` aliases and bare workspace runtime imports so it can
// be typechecked by `@tripnest/web` AND executed directly under Node tests.

import type { PublicAccommodation } from '@tripnest/shared';
import type { PublicAccommodationsResult } from './publicAccommodationsServiceCore.ts';

export type PublicAccommodationsViewState =
  | {
      status: 'ready';
      items: PublicAccommodation[];
      skippedRowCount: number;
    }
  | {
      status: 'empty';
      skippedRowCount: number;
    }
  | {
      status: 'error';
      message: string;
      canRetry: boolean;
    };

export type PublicAccommodationsSectionState =
  | { status: 'loading' }
  | PublicAccommodationsViewState;

export interface ScopedPublicAccommodationsState {
  destinationSlug: string;
  state: PublicAccommodationsSectionState;
}

const LOADING_SECTION_STATE: PublicAccommodationsSectionState = { status: 'loading' };

/**
 * Returns the stored section state only when it belongs to the active destination slug.
 * Prevents stale cards, errors, or empty states from flashing during client-side navigation.
 */
export function getScopedSectionState(
  scoped: ScopedPublicAccommodationsState | null,
  currentDestinationSlug: string
): PublicAccommodationsSectionState {
  if (!scoped || scoped.destinationSlug !== currentDestinationSlug) {
    return LOADING_SECTION_STATE;
  }
  return scoped.state;
}

export interface AuthorizedContactLinks {
  phone: { display: string; href: string | null } | null;
  email: { display: string; href: string | null } | null;
}

export interface AccommodationActionLink {
  kind: 'booking' | 'website';
  label: string;
  href: string;
  rel: string;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SAFE_PHONE_RE = /^\+?[0-9][0-9\s().-]{4,}$/;
const SAFE_EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

/**
 * Maps Batch 2's explicit result union into distinct UI states.
 * Guarantees query/configuration/response errors are NEVER collapsed into `empty`.
 */
export function resolvePublicAccommodationsViewState(
  result: PublicAccommodationsResult,
  destinationName: string
): PublicAccommodationsViewState {
  if (!result.ok) {
    if (result.code === 'not_configured') {
      return {
        status: 'error',
        message: 'Verified stay listings are currently unavailable.',
        canRetry: false,
      };
    }
    if (result.code === 'invalid_destination_slug') {
      return {
        status: 'error',
        message: `Verified stay listings couldn’t be requested for ${destinationName}.`,
        canRetry: false,
      };
    }
    return {
      status: 'error',
      message: `We couldn’t load verified stays for ${destinationName} right now. Please try again in a moment.`,
      canRetry: true,
    };
  }

  if (result.data.length === 0) {
    return {
      status: 'empty',
      skippedRowCount: result.skippedRowCount,
    };
  }

  return {
    status: 'ready',
    items: result.data,
    skippedRowCount: result.skippedRowCount,
  };
}

/**
 * Formats YYYY-MM-DD verification dates in UTC to avoid SSR/client timezone drift.
 */
export function formatVerifiedDate(isoDate: string | null | undefined): string | null {
  if (typeof isoDate !== 'string') return null;
  const trimmed = isoDate.trim();
  if (!ISO_DATE_RE.test(trimmed)) return null;

  const [year, month, day] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

/**
 * Exposes contact details ONLY when `contactAuthorized === true`, and only emits
 * `tel:` / `mailto:` hrefs for safe values.
 */
export function getAuthorizedContactLinks(
  accommodation: Pick<PublicAccommodation, 'contactAuthorized' | 'contactPhone' | 'contactEmail'>
): AuthorizedContactLinks {
  if (accommodation.contactAuthorized !== true) {
    return { phone: null, email: null };
  }

  let phone: AuthorizedContactLinks['phone'] = null;
  if (typeof accommodation.contactPhone === 'string') {
    const display = accommodation.contactPhone.trim();
    if (display) {
      const href = SAFE_PHONE_RE.test(display)
        ? `tel:${display.replace(/[\s().-]/g, '')}`
        : null;
      phone = { display, href };
    }
  }

  let email: AuthorizedContactLinks['email'] = null;
  if (typeof accommodation.contactEmail === 'string') {
    const display = accommodation.contactEmail.trim();
    if (display) {
      const href = SAFE_EMAIL_RE.test(display) ? `mailto:${display}` : null;
      email = { display, href };
    }
  }

  return { phone, email };
}

/**
 * Builds direct external booking/website links without affiliate tracking or mutations.
 */
export function getPublicAccommodationActionLinks(
  accommodation: Pick<
    PublicAccommodation,
    'bookingUrl' | 'bookingProvider' | 'externalWebsiteUrl' | 'isSponsored'
  >,
  isValidUrl: (url: string) => boolean
): AccommodationActionLink[] {
  const links: AccommodationActionLink[] = [];
  const rel = accommodation.isSponsored
    ? 'noopener noreferrer sponsored'
    : 'noopener noreferrer';

  const bookingUrl =
    typeof accommodation.bookingUrl === 'string' && isValidUrl(accommodation.bookingUrl)
      ? accommodation.bookingUrl.trim()
      : null;

  if (bookingUrl) {
    const provider =
      typeof accommodation.bookingProvider === 'string' && accommodation.bookingProvider.trim()
        ? accommodation.bookingProvider.trim()
        : null;
    links.push({
      kind: 'booking',
      label: provider ? `Book via ${provider}` : 'Booking Link',
      href: bookingUrl,
      rel,
    });
  }

  const websiteUrl =
    typeof accommodation.externalWebsiteUrl === 'string' &&
    isValidUrl(accommodation.externalWebsiteUrl)
      ? accommodation.externalWebsiteUrl.trim()
      : null;

  if (websiteUrl && websiteUrl !== bookingUrl) {
    links.push({
      kind: 'website',
      label: 'Website',
      href: websiteUrl,
      rel,
    });
  }

  return links;
}

export function getVisibleAmenities(
  amenities: readonly string[],
  maxVisible: number = 6
): { visible: string[]; hiddenCount: number } {
  const safeMax = Math.max(0, Math.floor(maxVisible));
  const cleaned = amenities
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);
  return {
    visible: cleaned.slice(0, safeMax),
    hiddenCount: Math.max(0, cleaned.length - safeMax),
  };
}
