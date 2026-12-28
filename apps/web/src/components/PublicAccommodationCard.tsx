'use client';

import React, { useEffect, useState } from 'react';
import {
  BedDouble,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  formatAccommodationLocality,
  formatIndicativePriceRange,
  getAccommodationCategoryLabel,
  getAccommodationPriceRangeLabel,
  isValidHttpUrl,
  selectPublicAccommodationCover,
  type PublicAccommodation,
} from '@tripnest/shared';
import {
  formatVerifiedDate,
  getAuthorizedContactLinks,
  getPublicAccommodationActionLinks,
  getVisibleAmenities,
} from '@/lib/publicAccommodationView';

interface PublicAccommodationCardProps {
  accommodation: PublicAccommodation;
}

export function PublicAccommodationCard({ accommodation }: PublicAccommodationCardProps) {
  const cover = selectPublicAccommodationCover(accommodation, []);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [cover?.url]);

  const showImage = Boolean(cover && !imageFailed);
  const categoryLabel = getAccommodationCategoryLabel(accommodation.category);
  const localityText = formatAccommodationLocality(
    accommodation.locality,
    accommodation.addressLine
  );
  const showSecondaryAddress = Boolean(
    accommodation.locality?.trim() &&
      accommodation.addressLine?.trim() &&
      accommodation.locality.trim() !== accommodation.addressLine.trim()
  );
  const priceText = formatIndicativePriceRange(
    accommodation.indicativePriceMin,
    accommodation.indicativePriceMax,
    accommodation.currency
  );
  const priceTierLabel = getAccommodationPriceRangeLabel(accommodation.priceRangeLabel);
  const verifiedDate = formatVerifiedDate(accommodation.lastVerifiedAt);
  const { visible: visibleAmenities, hiddenCount } = getVisibleAmenities(
    accommodation.amenities,
    6
  );
  const contactLinks = getAuthorizedContactLinks(accommodation);
  const actionLinks = getPublicAccommodationActionLinks(accommodation, isValidHttpUrl);

  return (
    <article className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition hover:border-forest/35 hover:shadow-md">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-sage/60">
        {showImage && cover ? (
          <>
            <img
              src={cover.url}
              alt={accommodation.name}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/10" />
          </>
        ) : (
          <div
            className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-sage via-sage/75 to-sand/80 px-4 text-center"
            role="img"
            aria-label={`${accommodation.name} — no property photo provided`}
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-white/85 text-forest">
              <BedDouble className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-[11px] font-medium text-ink-muted">No photo provided</span>
          </div>
        )}

        <div className="absolute left-3 right-3 top-3 flex flex-wrap items-center justify-between gap-1.5">
          <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-forest shadow-sm backdrop-blur-sm">
            {categoryLabel}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {accommodation.isFeatured && (
              <span className="inline-flex items-center gap-1 rounded-full bg-forest px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-sm">
                <Sparkles className="h-3 w-3 text-amber" aria-hidden="true" />
                Featured
              </span>
            )}
            {accommodation.isSponsored && (
              <span className="rounded-full border border-amber/70 bg-amber px-2.5 py-0.5 text-[11px] font-bold text-forest-dark shadow-sm">
                Sponsored
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-1 min-w-0 flex-col p-5">
        {showImage && cover?.source && (
          <p className="mb-2 text-[11px] text-ink-muted">Photo credit: {cover.source}</p>
        )}

        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 className="min-w-0 flex-1 break-words text-base font-bold text-forest">
            {accommodation.name}
          </h3>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sage px-2 py-0.5 text-[11px] font-semibold text-forest">
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            Verified
          </span>
        </div>

        {localityText && (
          <p className="mt-1.5 flex items-start gap-1.5 text-xs text-ink-muted">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest/80" aria-hidden="true" />
            <span className="min-w-0 break-words">
              {localityText}
              {showSecondaryAddress && accommodation.addressLine && (
                <span className="block text-[11px] text-ink-muted/90">
                  {accommodation.addressLine}
                </span>
              )}
            </span>
          </p>
        )}

        <p className="mt-3 line-clamp-3 break-words text-sm leading-relaxed text-ink-muted">
          {accommodation.description}
        </p>

        {visibleAmenities.length > 0 && (
          <ul
            aria-label={`Amenities at ${accommodation.name}`}
            className="mt-3 flex flex-wrap gap-1.5"
          >
            {visibleAmenities.map((amenity, idx) => (
              <li
                key={`${amenity}-${idx}`}
                className="rounded-md border border-line bg-sage/55 px-2 py-0.5 text-[11px] font-medium text-forest"
              >
                {amenity}
              </li>
            ))}
            {hiddenCount > 0 && (
              <li className="rounded-md border border-line bg-white px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                +{hiddenCount} more
              </li>
            )}
          </ul>
        )}

        {(priceText || priceTierLabel) && (
          <div className="mt-4 rounded-xl border border-line bg-sand/55 px-3 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {priceTierLabel && (
                <span className="text-[11px] font-bold uppercase tracking-wider text-forest">
                  {priceTierLabel}
                </span>
              )}
              {priceText && (
                <span className="text-xs font-bold text-forest">{priceText}</span>
              )}
            </div>
            <p className="mt-1 text-[11px] text-ink-muted">
              Indicative estimate only — not a live rate or availability guarantee.
            </p>
          </div>
        )}

        {(contactLinks.phone || contactLinks.email) && (
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-muted">
            {contactLinks.phone &&
              (contactLinks.phone.href ? (
                <a
                  href={contactLinks.phone.href}
                  className="inline-flex min-w-0 items-center gap-1 break-all font-medium text-forest hover:underline"
                >
                  <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{contactLinks.phone.display}</span>
                </a>
              ) : (
                <span className="inline-flex min-w-0 items-center gap-1 break-all">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-forest/80" aria-hidden="true" />
                  <span>{contactLinks.phone.display}</span>
                </span>
              ))}

            {contactLinks.email &&
              (contactLinks.email.href ? (
                <a
                  href={contactLinks.email.href}
                  className="inline-flex min-w-0 items-center gap-1 break-all font-medium text-forest hover:underline"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{contactLinks.email.display}</span>
                </a>
              ) : (
                <span className="inline-flex min-w-0 items-center gap-1 break-all">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-forest/80" aria-hidden="true" />
                  <span>{contactLinks.email.display}</span>
                </span>
              ))}
          </div>
        )}

        <div className="mt-auto pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3">
            {verifiedDate ? (
              <span className="text-[11px] text-ink-muted">Verified {verifiedDate}</span>
            ) : (
              <span className="text-[11px] text-ink-muted">Verified listing</span>
            )}

            {actionLinks.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {actionLinks.map((link) => (
                  <a
                    key={link.kind}
                    href={link.href}
                    target="_blank"
                    rel={link.rel}
                    className={
                      link.kind === 'booking'
                        ? 'inline-flex items-center gap-1 rounded-xl bg-forest px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-forest-light'
                        : 'inline-flex items-center gap-1 rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-semibold text-forest transition hover:border-forest hover:bg-sage'
                    }
                  >
                    <span>{link.label}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
