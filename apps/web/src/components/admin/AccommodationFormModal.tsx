'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Loader2, ShieldCheck, X } from 'lucide-react';
import {
  ACCOMMODATION_CATEGORIES,
  ACCOMMODATION_PRICE_RANGES,
  ACCOMMODATION_STATUSES,
  getCoordinatePairWarning,
  isValidHttpUrl,
  isValidImagePathOrUrl,
  isValidSlug,
  slugifyCatalogName,
  validateAccommodationGovernance,
  type Accommodation,
  type AccommodationCategory,
  type AccommodationPriceRange,
  type AccommodationStatus,
  type Destination,
  type PartnerRecord,
} from '@tripnest/shared';
import { saveAccommodation } from '@/lib/accommodationsAdmin';

interface AccommodationFormModalProps {
  open: boolean;
  initial: Accommodation | null;
  destinations: Destination[];
  partners: PartnerRecord[];
  isSuperAdmin: boolean;
  onClose: () => void;
  onSaved: (acc: Accommodation, isEdit: boolean) => void;
}

export function AccommodationFormModal({
  open,
  initial,
  destinations,
  partners,
  isSuperAdmin,
  onClose,
  onSaved,
}: AccommodationFormModalProps) {
  const isEdit = Boolean(initial);
  const sortedDestinations = useMemo(
    () => [...destinations].sort((a, b) => a.name.localeCompare(b.name)),
    [destinations]
  );

  const [destinationId, setDestinationId] = useState('');
  const [partnerId, setPartnerId] = useState('');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState<AccommodationCategory>('homestay');
  const [locality, setLocality] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [description, setDescription] = useState('');
  const [amenitiesText, setAmenitiesText] = useState('');
  const [priceRangeLabel, setPriceRangeLabel] = useState<string>('');
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [bookingProvider, setBookingProvider] = useState('');
  const [externalWebsiteUrl, setExternalWebsiteUrl] = useState('');
  const [bookingUrl, setBookingUrl] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactAuthorized, setContactAuthorized] = useState(false);
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [coverImageSource, setCoverImageSource] = useState('');
  const [listingStatus, setListingStatus] = useState<AccommodationStatus>('draft');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isSponsored, setIsSponsored] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [isSampleData, setIsSampleData] = useState(false);
  const [lastVerifiedAt, setLastVerifiedAt] = useState('');
  const [verifiedSource, setVerifiedSource] = useState('');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (initial) {
      setDestinationId(initial.destinationId);
      setPartnerId(initial.partnerId ?? '');
      setName(initial.name);
      setSlug(initial.slug);
      setCategory(initial.category);
      setLocality(initial.locality ?? '');
      setAddressLine(initial.addressLine ?? '');
      setLatitude(initial.latitude !== null && initial.latitude !== undefined ? String(initial.latitude) : '');
      setLongitude(initial.longitude !== null && initial.longitude !== undefined ? String(initial.longitude) : '');
      setDescription(initial.description);
      setAmenitiesText(initial.amenities.join(', '));
      setPriceRangeLabel(initial.priceRangeLabel ?? '');
      setPriceMin(
        initial.indicativePriceMin !== null && initial.indicativePriceMin !== undefined
          ? String(initial.indicativePriceMin)
          : ''
      );
      setPriceMax(
        initial.indicativePriceMax !== null && initial.indicativePriceMax !== undefined
          ? String(initial.indicativePriceMax)
          : ''
      );
      setBookingProvider(initial.bookingProvider ?? '');
      setExternalWebsiteUrl(initial.externalWebsiteUrl ?? '');
      setBookingUrl(initial.bookingUrl ?? '');
      setContactPhone(initial.contactPhone ?? '');
      setContactEmail(initial.contactEmail ?? '');
      setContactAuthorized(initial.contactAuthorized);
      setCoverImageUrl(initial.coverImageUrl ?? '');
      setCoverImageSource(initial.coverImageSource ?? '');
      setListingStatus(initial.listingStatus);
      setIsFeatured(initial.isFeatured);
      setIsSponsored(initial.isSponsored);
      setIsVerified(initial.isVerified);
      setIsSampleData(initial.isSampleData);
      setLastVerifiedAt(initial.lastVerifiedAt ?? '');
      setVerifiedSource(initial.verifiedSource ?? '');
    } else {
      setDestinationId(sortedDestinations[0]?.id ?? '');
      setPartnerId('');
      setName('');
      setSlug('');
      setCategory('homestay');
      setLocality('');
      setAddressLine('');
      setLatitude('');
      setLongitude('');
      setDescription('');
      setAmenitiesText('');
      setPriceRangeLabel('');
      setPriceMin('');
      setPriceMax('');
      setBookingProvider('');
      setExternalWebsiteUrl('');
      setBookingUrl('');
      setContactPhone('');
      setContactEmail('');
      setContactAuthorized(false);
      setCoverImageUrl('');
      setCoverImageSource('');
      setListingStatus('draft');
      setIsFeatured(false);
      setIsSponsored(false);
      setIsVerified(false);
      setIsSampleData(false);
      setLastVerifiedAt('');
      setVerifiedSource('');
    }
  }, [open, initial, sortedDestinations]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedName = name.trim();
    const effectiveSlug = isEdit ? slug : slug.trim() || slugifyCatalogName(trimmedName);
    if (!destinationId) {
      setErrorMsg('Please select a destination.');
      return;
    }
    if (!trimmedName) {
      setErrorMsg('Accommodation name is required.');
      return;
    }
    if (!isValidSlug(effectiveSlug)) {
      setErrorMsg('Slug must contain only lowercase letters, numbers, and hyphens.');
      return;
    }
    if (!description.trim()) {
      setErrorMsg('Description is required.');
      return;
    }
    if (externalWebsiteUrl.trim() && !isValidHttpUrl(externalWebsiteUrl)) {
      setErrorMsg('External website URL must start with https:// or http://.');
      return;
    }
    if (bookingUrl.trim() && !isValidHttpUrl(bookingUrl)) {
      setErrorMsg('Booking URL must start with https:// or http://.');
      return;
    }
    if (coverImageUrl.trim() && !isValidImagePathOrUrl(coverImageUrl)) {
      setErrorMsg('Cover image must start with "/", "https://", or "http://".');
      return;
    }

    const rawMin = priceMin.trim() === '' ? null : Number(priceMin);
    const rawMax = priceMax.trim() === '' ? null : Number(priceMax);
    const parsedMin = rawMin === null ? null : Number.isFinite(rawMin) ? Math.round(rawMin) : rawMin;
    const parsedMax = rawMax === null ? null : Number.isFinite(rawMax) ? Math.round(rawMax) : rawMax;
    const parsedLat = latitude.trim() === '' ? null : Number(latitude);
    const parsedLng = longitude.trim() === '' ? null : Number(longitude);

    const govErr = validateAccommodationGovernance({
      listingStatus: isSuperAdmin ? listingStatus : 'draft',
      isSampleData: isSuperAdmin ? isSampleData : false,
      isVerified: isSuperAdmin ? isVerified : false,
      lastVerifiedAt: isSuperAdmin ? lastVerifiedAt || null : null,
      indicativePriceMin: parsedMin,
      indicativePriceMax: parsedMax,
      latitude: parsedLat,
      longitude: parsedLng,
    });
    if (govErr) {
      setErrorMsg(govErr);
      return;
    }

    const amenities = amenitiesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setSaving(true);
    try {
      const res = await saveAccommodation(
        {
          id: initial?.id,
          destinationId,
          partnerId: isSuperAdmin ? partnerId || null : null,
          name: trimmedName,
          slug: effectiveSlug,
          category,
          addressLine,
          locality,
          latitude: parsedLat,
          longitude: parsedLng,
          description,
          amenities,
          priceRangeLabel: (priceRangeLabel || null) as AccommodationPriceRange | null,
          indicativePriceMin: parsedMin,
          indicativePriceMax: parsedMax,
          bookingProvider,
          externalWebsiteUrl,
          bookingUrl,
          contactPhone,
          contactEmail,
          contactAuthorized: isSuperAdmin ? contactAuthorized : false,
          coverImageUrl,
          coverImageSource,
          listingStatus: isSuperAdmin ? listingStatus : 'draft',
          isFeatured: isSuperAdmin ? isFeatured : false,
          isSponsored: isSuperAdmin ? isSponsored : false,
          isVerified: isSuperAdmin ? isVerified : false,
          isSampleData: isSuperAdmin ? isSampleData : false,
          lastVerifiedAt: isSuperAdmin ? lastVerifiedAt || null : null,
          verifiedSource: isSuperAdmin ? verifiedSource : undefined,
        },
        isSuperAdmin
      );

      if (!res.ok || !res.data) {
        setErrorMsg(res.error ?? 'Could not save accommodation.');
        return;
      }
      onSaved(res.data, isEdit);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 p-4 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
    >
      <div className="my-6 w-full max-w-4xl rounded-3xl border border-line bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-bold text-forest">
              {isEdit ? `Edit Accommodation: ${initial?.name}` : 'Create Accommodation'}
            </h2>
            <p className="text-xs text-ink-muted">
              Only enter verified properties. Leave prices/contacts blank if unverified. All changes
              are logged automatically by database trigger.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-ink-muted hover:bg-sage hover:text-forest"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[78vh] space-y-5 overflow-y-auto px-6 py-5 text-xs">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block font-semibold text-forest">Destination *</label>
              <select
                required
                value={destinationId}
                onChange={(e) => setDestinationId(e.target.value)}
                className="w-full rounded-xl border border-line bg-white px-3 py-2 focus:border-forest focus:outline-none"
              >
                {sortedDestinations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.stateCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-forest">Property Name *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-forest">
                Slug {isEdit ? '(locked)' : '*'}
              </label>
              <input
                disabled={isEdit}
                value={isEdit ? slug : slug || slugifyCatalogName(name)}
                onChange={(e) => setSlug(e.target.value)}
                className="w-full rounded-xl border border-line px-3 py-2 disabled:bg-sage/50 focus:border-forest focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-forest">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AccommodationCategory)}
                className="w-full rounded-xl border border-line bg-white px-3 py-2 focus:border-forest focus:outline-none"
              >
                {ACCOMMODATION_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-forest">Locality / Area</label>
              <input
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                placeholder="e.g., Mall Road"
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-forest">Address Line</label>
              <input
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-forest">Description *</label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write factual, verified details only..."
              className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-semibold text-forest">Amenities (comma-separated)</label>
              <input
                value={amenitiesText}
                onChange={(e) => setAmenitiesText(e.target.value)}
                placeholder="Wi-Fi, Breakfast, Mountain view, Hot water"
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-forest">Price Band (optional)</label>
              <select
                value={priceRangeLabel}
                onChange={(e) => setPriceRangeLabel(e.target.value)}
                className="w-full rounded-xl border border-line bg-white px-3 py-2 focus:border-forest focus:outline-none"
              >
                <option value="">Not specified</option>
                {ACCOMMODATION_PRICE_RANGES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-semibold text-forest">Min ₹</label>
                <input
                  type="number"
                  min={0}
                  value={priceMin}
                  onChange={(e) => setPriceMin(e.target.value)}
                  placeholder="blank"
                  className="w-full rounded-xl border border-line px-2 py-2 focus:border-forest focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-forest">Max ₹</label>
                <input
                  type="number"
                  min={0}
                  value={priceMax}
                  onChange={(e) => setPriceMax(e.target.value)}
                  placeholder="blank"
                  className="w-full rounded-xl border border-line px-2 py-2 focus:border-forest focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-semibold text-forest">Booking Provider Label</label>
              <input
                value={bookingProvider}
                onChange={(e) => setBookingProvider(e.target.value)}
                placeholder="e.g., Direct Property"
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-forest">Direct Website URL</label>
              <input
                type="url"
                value={externalWebsiteUrl}
                onChange={(e) => setExternalWebsiteUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-forest">Direct Booking URL</label>
              <input
                type="url"
                value={bookingUrl}
                onChange={(e) => setBookingUrl(e.target.value)}
                placeholder="https://... (no affiliate wrap)"
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block font-semibold text-forest">Latitude</label>
              <input
                type="number"
                step="any"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-forest">Longitude</label>
              <input
                type="number"
                step="any"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-forest">Contact Phone</label>
              <input
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-forest">Contact Email</label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
          </div>

          {(() => {
            const coordWarning = getCoordinatePairWarning(
              latitude.trim() === '' ? null : Number(latitude),
              longitude.trim() === '' ? null : Number(longitude)
            );
            return coordWarning ? (
              <div className="flex items-start gap-2 rounded-xl border border-amber/50 bg-amber-soft px-3.5 py-2 font-semibold text-forest-dark">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber" />
                <span>{coordWarning}</span>
              </div>
            ) : null;
          })()}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-forest">Cover Image Path or URL</label>
              <input
                value={coverImageUrl}
                onChange={(e) => setCoverImageUrl(e.target.value)}
                placeholder="/images/... or https://..."
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-forest">Cover Image Source</label>
              <input
                value={coverImageSource}
                onChange={(e) => setCoverImageSource(e.target.value)}
                placeholder="e.g., Authorized by property owner"
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
          </div>

          {/* Super-admin-only governance section */}
          {isSuperAdmin ? (
            <div className="space-y-3 rounded-2xl border border-forest/20 bg-sage/40 p-4">
              <p className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-forest">
                <ShieldCheck className="h-4 w-4 text-amber" />
                Super-Admin Governance Controls (DB-Enforced)
              </p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block font-semibold text-forest">Listing Status</label>
                  <select
                    value={listingStatus}
                    onChange={(e) => setListingStatus(e.target.value as AccommodationStatus)}
                    className="w-full rounded-xl border border-line bg-white px-3 py-2 capitalize focus:border-forest focus:outline-none"
                  >
                    {ACCOMMODATION_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-forest">Linked Partner</label>
                  <select
                    value={partnerId}
                    onChange={(e) => setPartnerId(e.target.value)}
                    className="w-full rounded-xl border border-line bg-white px-3 py-2 focus:border-forest focus:outline-none"
                  >
                    <option value="">None</option>
                    {partners.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.status})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-forest">Last Verified Date</label>
                  <input
                    type="date"
                    value={lastVerifiedAt}
                    onChange={(e) => setLastVerifiedAt(e.target.value)}
                    className="w-full rounded-xl border border-line bg-white px-3 py-2 focus:border-forest focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-forest">Verification Source</label>
                  <input
                    value={verifiedSource}
                    onChange={(e) => setVerifiedSource(e.target.value)}
                    placeholder="e.g., Owner email"
                    className="w-full rounded-xl border border-line bg-white px-3 py-2 focus:border-forest focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-5 pt-1 font-semibold text-forest">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={isVerified} onChange={(e) => setIsVerified(e.target.checked)} className="accent-forest" />
                  Verified
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={contactAuthorized} onChange={(e) => setContactAuthorized(e.target.checked)} className="accent-forest" />
                  Authorize Public Contact Display
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} className="accent-forest" />
                  Featured
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={isSponsored} onChange={(e) => setIsSponsored(e.target.checked)} className="accent-forest" />
                  Sponsored
                </label>
                <label className="flex items-center gap-2 text-amber">
                  <input type="checkbox" checked={isSampleData} onChange={(e) => setIsSampleData(e.target.checked)} className="accent-amber" />
                  Sample Data (cannot publish)
                </label>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-amber/50 bg-amber-soft px-4 py-3 font-semibold text-forest-dark">
              Editor Mode: Saved strictly as <strong>Draft</strong>. Only super-admins can verify,
              publish, pause, sponsor, feature, link partners, authorize public contacts, or mark
              sample data. Enforced by PostgreSQL RLS and triggers.
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-line bg-white px-4 py-2 font-semibold text-forest hover:bg-sage"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-5 py-2 font-bold text-white hover:bg-forest-light disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {isEdit ? 'Save Changes' : isSuperAdmin ? 'Create Accommodation' : 'Save Draft'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
