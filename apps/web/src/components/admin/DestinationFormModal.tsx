'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import {
  SEED_CATEGORIES,
  SEED_STATES,
  type AdminMutationResult,
  type Destination,
  type PublishedStatus,
  type TravelStyle,
} from '@tripnest/shared';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ALL_STYLES: TravelStyle[] = [
  'budget',
  'balanced',
  'comfort',
  'luxury',
  'adventure',
  'nature',
  'heritage',
  'spiritual',
  'weekend',
];

interface DestinationFormModalProps {
  open: boolean;
  initialDestination: Destination | null;
  onClose: () => void;
  onSave: (
    dest: Destination,
    mode: 'create' | 'update',
    auditAction?: string
  ) => Promise<AdminMutationResult<Destination>>;
  onSaved: (dest: Destination, mode: 'create' | 'update') => void;
}

export function DestinationFormModal({
  open,
  initialDestination,
  onClose,
  onSave,
  onSaved,
}: DestinationFormModalProps) {
  const isEdit = Boolean(initialDestination);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [stateCode, setStateCode] = useState('WB');
  const [categorySlug, setCategorySlug] = useState('hill-stations');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [bestTime, setBestTime] = useState('October to March');
  const [bestMonths, setBestMonths] = useState<number[]>([10, 11, 12, 1, 2, 3]);
  const [budgetMin, setBudgetMin] = useState(6500);
  const [budgetMax, setBudgetMax] = useState(14500);
  const [daysMin, setDaysMin] = useState(2);
  const [daysMax, setDaysMax] = useState(3);
  const [latitude, setLatitude] = useState(25.5);
  const [longitude, setLongitude] = useState(88.5);
  const [nearestHub, setNearestHub] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [coverImageSource, setCoverImageSource] = useState('');
  const [permitsInfo, setPermitsInfo] = useState('');
  const [officialSourceUrl, setOfficialSourceUrl] = useState('');
  const [lastCheckedAt, setLastCheckedAt] = useState(new Date().toISOString().slice(0, 10));
  const [travelTipsText, setTravelTipsText] = useState('');
  const [travelStyles, setTravelStyles] = useState<TravelStyle[]>(['nature', 'balanced']);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isHiddenGem, setIsHiddenGem] = useState(false);
  const [publishedStatus, setPublishedStatus] = useState<PublishedStatus>('draft');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (initialDestination) {
      setName(initialDestination.name);
      setSlug(initialDestination.slug);
      setStateCode(initialDestination.stateCode);
      setCategorySlug(initialDestination.categorySlug);
      setTagline(initialDestination.tagline);
      setDescription(initialDestination.description);
      setBestTime(initialDestination.bestTime);
      setBestMonths(initialDestination.bestMonths ?? []);
      setBudgetMin(initialDestination.budgetMin);
      setBudgetMax(initialDestination.budgetMax);
      setDaysMin(initialDestination.recommendedDaysMin);
      setDaysMax(initialDestination.recommendedDaysMax);
      setLatitude(initialDestination.latitude);
      setLongitude(initialDestination.longitude);
      setNearestHub(initialDestination.nearestHub);
      setCoverImage(initialDestination.coverImage);
      setCoverImageSource(initialDestination.coverImageSource);
      setPermitsInfo(initialDestination.permitsInfo ?? '');
      setOfficialSourceUrl(initialDestination.officialSourceUrl ?? '');
      setLastCheckedAt(initialDestination.lastCheckedAt || new Date().toISOString().slice(0, 10));
      setTravelTipsText((initialDestination.travelTips ?? []).join('\n'));
      setTravelStyles(initialDestination.travelStyles ?? []);
      setIsFeatured(initialDestination.isFeatured);
      setIsHiddenGem(initialDestination.isHiddenGem);
      setPublishedStatus(initialDestination.publishedStatus);
    } else {
      setName('');
      setSlug('');
      setStateCode('WB');
      setCategorySlug('hill-stations');
      setTagline('');
      setDescription('');
      setBestTime('October to March');
      setBestMonths([10, 11, 12, 1, 2, 3]);
      setBudgetMin(6500);
      setBudgetMax(14500);
      setDaysMin(2);
      setDaysMax(3);
      setLatitude(25.5);
      setLongitude(88.5);
      setNearestHub('');
      setCoverImage('');
      setCoverImageSource('');
      setPermitsInfo('');
      setOfficialSourceUrl('');
      setLastCheckedAt(new Date().toISOString().slice(0, 10));
      setTravelTipsText('Confirm local transit timings and seasonal weather advisories.');
      setTravelStyles(['nature', 'balanced']);
      setIsFeatured(false);
      setIsHiddenGem(true);
      setPublishedStatus('draft');
    }
  }, [open, initialDestination]);

  if (!open) return null;

  const toggleMonth = (m: number) => {
    setBestMonths((prev) =>
      prev.includes(m) ? prev.filter((item) => item !== m) : [...prev, m].sort((a, b) => a - b)
    );
  };

  const toggleStyle = (style: TravelStyle) => {
    setTravelStyles((prev) =>
      prev.includes(style) ? prev.filter((item) => item !== style) : [...prev, style]
    );
  };

  const generatedSlug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedName = name.trim();
    const effectiveSlug = isEdit ? slug : slug.trim() || generatedSlug;
    if (!trimmedName) {
      setErrorMsg('Destination name is required.');
      return;
    }
    if (!effectiveSlug) {
      setErrorMsg('A valid URL slug is required.');
      return;
    }
    if (budgetMin < 0 || budgetMax < budgetMin) {
      setErrorMsg('Max budget must be greater than or equal to min budget.');
      return;
    }
    if (daysMin < 1 || daysMax < daysMin) {
      setErrorMsg('Recommended max days must be at least min days (minimum 1).');
      return;
    }
    if (Number.isNaN(latitude) || Number.isNaN(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      setErrorMsg('Please enter valid latitude (-90 to 90) and longitude (-180 to 180).');
      return;
    }

    const trimmedCover = coverImage.trim();
    if (trimmedCover && !/^(\/|https?:\/\/)/i.test(trimmedCover)) {
      setErrorMsg('Cover image URL must start with "/", "https://", or "http://".');
      return;
    }

    const trimmedOfficial = officialSourceUrl.trim();
    if (trimmedOfficial && !/^https?:\/\//i.test(trimmedOfficial)) {
      setErrorMsg('Official source URL must start with "https://" or "http://".');
      return;
    }

    const state = SEED_STATES.find((s) => s.stateCode === stateCode) ?? SEED_STATES[0];
    const cat = SEED_CATEGORIES.find((c) => c.slug === categorySlug) ?? SEED_CATEGORIES[0];

    const payload: Destination = {
      id: initialDestination?.id ?? `dest-${effectiveSlug}-${Date.now().toString(36)}`,
      stateId:
        initialDestination && initialDestination.stateCode === state.stateCode
          ? initialDestination.stateId
          : state.id,
      stateCode: state.stateCode,
      stateName: state.stateName,
      categoryId:
        initialDestination && initialDestination.categorySlug === cat.slug
          ? initialDestination.categoryId
          : cat.id,
      categorySlug: cat.slug,
      categoryName: cat.categoryName,
      name: trimmedName,
      slug: effectiveSlug,
      tagline: tagline.trim() || `Explore the peaceful charm of ${trimmedName}`,
      description:
        description.trim() ||
        `Curated destination managed via TripNest Admin CMS. Add verified attractions, permit advisories, and licensed imagery before publishing.`,
      bestTime: bestTime.trim() || 'October to March',
      bestMonths: bestMonths.length > 0 ? bestMonths : [10, 11, 12, 1, 2, 3],
      budgetMin: Math.round(budgetMin),
      budgetMax: Math.round(budgetMax),
      recommendedDaysMin: Math.round(daysMin),
      recommendedDaysMax: Math.round(daysMax),
      latitude,
      longitude,
      coverImage: trimmedCover || state.heroImage,
      coverImageSource:
        coverImageSource.trim() || 'TripNest State Editorial Fallback (Update with licensed photo)',
      travelTips: travelTipsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      permitsInfo: permitsInfo.trim() || undefined,
      officialSourceUrl: trimmedOfficial || undefined,
      lastCheckedAt: lastCheckedAt || new Date().toISOString().slice(0, 10),
      travelStyles: travelStyles.length > 0 ? travelStyles : ['balanced'],
      nearestHub: nearestHub.trim() || `${state.stateName} regional hub`,
      isFeatured,
      isHiddenGem,
      publishedStatus,
      attractions: initialDestination?.attractions ?? [],
      images: initialDestination?.images,
    };

    const mode: 'create' | 'update' = isEdit ? 'update' : 'create';
    let auditAction: string | undefined;
    if (isEdit && initialDestination && initialDestination.publishedStatus !== publishedStatus) {
      auditAction =
        publishedStatus === 'archived'
          ? 'destination.archive'
          : publishedStatus === 'published'
            ? 'destination.publish'
            : 'destination.unpublish';
    }

    setSaving(true);
    try {
      const res = await onSave(payload, mode, auditAction);
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Could not save destination. Please try again.');
        return;
      }
      onSaved(res.data ?? payload, mode);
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
      aria-labelledby="dest-modal-title"
    >
      <div className="my-6 w-full max-w-4xl rounded-3xl border border-line bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <h2 id="dest-modal-title" className="font-display text-xl font-bold text-forest">
              {isEdit ? `Edit Destination: ${initialDestination?.name}` : 'Create New Destination'}
            </h2>
            <p className="text-xs text-ink-muted">
              All changes are validated and recorded in <code>public.admin_audit_logs</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-ink-muted hover:bg-sage hover:text-forest"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[78vh] space-y-5 overflow-y-auto px-6 py-5 text-sm">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">Destination Name *</label>
              <input
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Zuluk"
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">
                URL Slug {isEdit ? '(locked)' : '*'}
              </label>
              <input
                type="text"
                disabled={isEdit}
                value={isEdit ? slug : slug || generatedSlug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="auto-generated"
                className="w-full rounded-xl border border-line px-3 py-2 disabled:bg-sage/50 disabled:text-ink-muted focus:border-forest focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">Publication Status</label>
              <select
                value={publishedStatus}
                onChange={(e) => setPublishedStatus(e.target.value as PublishedStatus)}
                className="w-full rounded-xl border border-line bg-white px-3 py-2 focus:border-forest focus:outline-none"
              >
                <option value="draft">Draft (Hidden from public)</option>
                <option value="published">Published (Live)</option>
                <option value="archived">Archived (Hidden, preserves trips)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">State / Region</label>
              <select
                value={stateCode}
                onChange={(e) => setStateCode(e.target.value)}
                className="w-full rounded-xl border border-line bg-white px-3 py-2 focus:border-forest focus:outline-none"
              >
                {SEED_STATES.map((s) => (
                  <option key={s.stateCode} value={s.stateCode}>
                    {s.stateName} ({s.stateCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">Category</label>
              <select
                value={categorySlug}
                onChange={(e) => setCategorySlug(e.target.value)}
                className="w-full rounded-xl border border-line bg-white px-3 py-2 focus:border-forest focus:outline-none"
              >
                {SEED_CATEGORIES.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.categoryName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">Last Checked Date</label>
              <input
                type="date"
                value={lastCheckedAt}
                onChange={(e) => setLastCheckedAt(e.target.value)}
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">Short Tagline</label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="One-line highlight"
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">Best Season Label</label>
              <input
                type="text"
                value={bestTime}
                onChange={(e) => setBestTime(e.target.value)}
                placeholder="e.g., October to March"
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-forest">Overview Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write an honest, accurate destination overview..."
              className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">Min Budget (₹/person)</label>
              <input
                type="number"
                min={0}
                value={budgetMin}
                onChange={(e) => setBudgetMin(Number(e.target.value))}
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">Max Budget (₹/person)</label>
              <input
                type="number"
                min={0}
                value={budgetMax}
                onChange={(e) => setBudgetMax(Number(e.target.value))}
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">Min Days</label>
              <input
                type="number"
                min={1}
                value={daysMin}
                onChange={(e) => setDaysMin(Number(e.target.value))}
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">Max Days</label>
              <input
                type="number"
                min={1}
                value={daysMax}
                onChange={(e) => setDaysMax(Number(e.target.value))}
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">Latitude</label>
              <input
                type="number"
                step="any"
                value={latitude}
                onChange={(e) => setLatitude(Number(e.target.value))}
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">Longitude</label>
              <input
                type="number"
                step="any"
                value={longitude}
                onChange={(e) => setLongitude(Number(e.target.value))}
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">Nearest Hub</label>
              <input
                type="text"
                value={nearestHub}
                onChange={(e) => setNearestHub(e.target.value)}
                placeholder="e.g., NJP / Bagdogra (IXB)"
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">Cover Image Path or URL</label>
              <input
                type="text"
                value={coverImage}
                onChange={(e) => setCoverImage(e.target.value)}
                placeholder="/images/darjeeling.jpg or https://..."
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">Cover Image Source / Attribution</label>
              <input
                type="text"
                value={coverImageSource}
                onChange={(e) => setCoverImageSource(e.target.value)}
                placeholder="e.g., Original TripNest Editorial"
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
          </div>

          {coverImage.trim() && (
            <div className="flex items-center gap-3 rounded-xl border border-line bg-sage/30 p-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={coverImage.trim()}
                alt="Cover preview"
                className="h-14 w-24 rounded-lg object-cover"
              />
              <div className="min-w-0 text-xs">
                <p className="font-semibold text-forest">Cover Preview</p>
                <p className="truncate text-ink-muted">{coverImageSource || 'No source attribution yet'}</p>
              </div>
            </div>
          )}

          <div>
            <span className="mb-1.5 block text-xs font-semibold text-forest">Best Months</span>
            <div className="flex flex-wrap gap-1.5">
              {MONTHS.map((label, idx) => {
                const m = idx + 1;
                const active = bestMonths.includes(m);
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleMonth(m)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      active
                        ? 'bg-forest text-white'
                        : 'border border-line bg-white text-ink-muted hover:bg-sage'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold text-forest">Travel Styles</span>
            <div className="flex flex-wrap gap-1.5">
              {ALL_STYLES.map((style) => {
                const active = travelStyles.includes(style);
                return (
                  <button
                    key={style}
                    type="button"
                    onClick={() => toggleStyle(style)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition ${
                      active
                        ? 'bg-amber text-forest-dark'
                        : 'border border-line bg-white text-ink-muted hover:bg-sage'
                    }`}
                  >
                    {style}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">Permits / Entry Advisory</label>
              <input
                type="text"
                value={permitsInfo}
                onChange={(e) => setPermitsInfo(e.target.value)}
                placeholder="e.g., ILP / PAP required for protected zones"
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest">Official Tourism Source URL</label>
              <input
                type="url"
                value={officialSourceUrl}
                onChange={(e) => setOfficialSourceUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-forest">
              Travel Tips (one per line)
            </label>
            <textarea
              rows={2}
              value={travelTipsText}
              onChange={(e) => setTravelTipsText(e.target.value)}
              placeholder="Carry light woollens after sunset..."
              className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-1">
            <label className="flex items-center gap-2 text-xs font-semibold text-forest">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="accent-forest"
              />
              Featured Destination
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold text-forest">
              <input
                type="checkbox"
                checked={isHiddenGem}
                onChange={(e) => setIsHiddenGem(e.target.checked)}
                className="accent-forest"
              />
              Hidden Gem
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-xl border border-line bg-white px-4 py-2 text-xs font-semibold text-forest hover:bg-sage"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-5 py-2 text-xs font-bold text-white hover:bg-forest-light disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {isEdit ? 'Save Changes' : 'Create Destination'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
