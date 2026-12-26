'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ImageOff,
  ImagePlus,
  Loader2,
  Pencil,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildReorderedImages,
  isValidImagePathOrUrl,
  shouldClearCoverOnImageDelete,
  sortAccommodationImages,
  validateAccommodationImageMetadata,
  type Accommodation,
  type AccommodationImage,
} from '@tripnest/shared';
import {
  addAccommodationImage,
  clearAccommodationCoverImage,
  deleteAccommodationImage,
  fetchAccommodationImages,
  reorderAccommodationImages,
  setAccommodationCoverImage,
  updateAccommodationImage,
} from '@/lib/accommodationsAdmin';

interface AccommodationImagesModalProps {
  accommodation: Accommodation | null;
  canEditImages: boolean;
  onClose: () => void;
  onCoverUpdated: (updated: Accommodation) => void;
  onNotify: (msg: string, tone: 'success' | 'error') => void;
}

function parseStrictOrderText(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  return Number(trimmed);
}

export function AccommodationImagesModal({
  accommodation,
  canEditImages,
  onClose,
  onCoverUpdated,
  onNotify,
}: AccommodationImagesModalProps) {
  const [images, setImages] = useState<AccommodationImage[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [brokenImageIds, setBrokenImageIds] = useState<Set<string>>(() => new Set());

  // Add form fields
  const [imageUrl, setImageUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [usageRights, setUsageRights] = useState('');
  const [displayOrderText, setDisplayOrderText] = useState('0');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCaption, setEditCaption] = useState('');
  const [editSourceName, setEditSourceName] = useState('');
  const [editUsageRights, setEditUsageRights] = useState('');
  const [editDisplayOrderText, setEditDisplayOrderText] = useState('0');
  const [editError, setEditError] = useState<string | null>(null);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<AccommodationImage | null>(null);

  // Separate lifecycle guards:
  // - viewGenRef tracks the active modal view (changes on accommodation switch, close, or unmount).
  // - requestSeqRef tracks individual gallery fetch requests so rapid reloads stay ordered.
  const viewGenRef = useRef(0);
  const requestSeqRef = useRef(0);
  const accommodationId = accommodation?.id ?? null;

  const isViewActive = useCallback((gen: number) => viewGenRef.current === gen, []);

  const resetAllTransientState = useCallback(() => {
    setImages([]);
    setLoading(false);
    setBusyId(null);
    setReordering(false);
    setSubmitting(false);
    setErrorMsg(null);
    setSuccessMsg(null);
    setBrokenImageIds(new Set());
    setImageUrl('');
    setCaption('');
    setSourceName('');
    setUsageRights('');
    setDisplayOrderText('0');
    setEditingId(null);
    setEditCaption('');
    setEditSourceName('');
    setEditUsageRights('');
    setEditDisplayOrderText('0');
    setEditError(null);
    setDeleteTarget(null);
  }, []);

  const load = useCallback(
    async (targetId: string, expectedGen: number = viewGenRef.current) => {
      if (!isViewActive(expectedGen)) return;
      const seq = ++requestSeqRef.current;
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetchAccommodationImages(targetId);
        // Ignore stale responses if the view closed/switched or a newer fetch started
        if (seq !== requestSeqRef.current || !isViewActive(expectedGen)) return;
        if (!res.ok) {
          setErrorMsg(res.error ?? 'Could not load gallery images.');
          setImages([]);
        } else {
          const sorted = sortAccommodationImages(res.data ?? []);
          setImages(sorted);
          setBrokenImageIds(new Set());
          setDisplayOrderText(String(sorted.length));
        }
      } finally {
        if (seq === requestSeqRef.current && isViewActive(expectedGen)) {
          setLoading(false);
        }
      }
    },
    [isViewActive]
  );

  useEffect(() => {
    const nextGen = ++viewGenRef.current;
    requestSeqRef.current += 1;
    resetAllTransientState();
    if (accommodationId) {
      void load(accommodationId, nextGen);
    }
    return () => {
      viewGenRef.current += 1;
      requestSeqRef.current += 1;
    };
  }, [accommodationId, load, resetAllTransientState]);

  const orderedImages = useMemo(() => sortAccommodationImages(images), [images]);

  const deleteClearsCover = useMemo(() => {
    if (!deleteTarget || !accommodation) return false;
    const remainingUrls = orderedImages
      .filter((item) => item.id !== deleteTarget.id)
      .map((item) => item.imageUrl);
    return shouldClearCoverOnImageDelete(
      accommodation.coverImageUrl,
      deleteTarget.imageUrl,
      remainingUrls
    );
  }, [deleteTarget, accommodation, orderedImages]);

  if (!accommodation) return null;

  const markBroken = (id: string) => {
    setBrokenImageIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedUrl = imageUrl.trim();
    if (!isValidImagePathOrUrl(trimmedUrl)) {
      setErrorMsg('Image URL must be a valid root-relative path or http(s) URL.');
      return;
    }
    const parsedOrder = parseStrictOrderText(displayOrderText);
    const metaErr = validateAccommodationImageMetadata({
      sourceName,
      usageRights,
      displayOrder: parsedOrder,
    });
    if (metaErr) {
      setErrorMsg(metaErr);
      return;
    }

    const gen = viewGenRef.current;
    const activeStayId = accommodation.id;
    const activeStayName = accommodation.name;
    const nextOrderEstimate = orderedImages.length + 1;
    setSubmitting(true);
    try {
      const res = await addAccommodationImage({
        accommodationId: activeStayId,
        imageUrl: trimmedUrl,
        caption,
        sourceName,
        usageRights,
        displayOrder: parsedOrder,
      });
      if (!isViewActive(gen)) return;
      if (!res.ok || !res.data) {
        setErrorMsg(res.error ?? 'Could not add image.');
        return;
      }
      setImages((prev) => sortAccommodationImages([...prev, res.data!]));
      setImageUrl('');
      setCaption('');
      setSourceName('');
      setUsageRights('');
      setDisplayOrderText(String(nextOrderEstimate));
      setSuccessMsg('Image added and logged by database trigger.');
      onNotify(`Added image to "${activeStayName}".`, 'success');
    } finally {
      if (isViewActive(gen)) {
        setSubmitting(false);
      }
    }
  };

  const startEdit = (img: AccommodationImage) => {
    setEditingId(img.id);
    setEditCaption(img.caption);
    setEditSourceName(img.sourceName);
    setEditUsageRights(img.usageRights);
    setEditDisplayOrderText(String(img.displayOrder));
    setEditError(null);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent, img: AccommodationImage) => {
    e.preventDefault();
    setEditError(null);
    setErrorMsg(null);
    setSuccessMsg(null);

    const parsedOrder = parseStrictOrderText(editDisplayOrderText);
    const metaErr = validateAccommodationImageMetadata({
      sourceName: editSourceName,
      usageRights: editUsageRights,
      displayOrder: parsedOrder,
    });
    if (metaErr) {
      setEditError(metaErr);
      return;
    }

    const gen = viewGenRef.current;
    const activeStayName = accommodation.name;
    setBusyId(img.id);
    try {
      const res = await updateAccommodationImage({
        id: img.id,
        caption: editCaption,
        sourceName: editSourceName,
        usageRights: editUsageRights,
        displayOrder: parsedOrder,
      });
      if (!isViewActive(gen)) return;
      if (!res.ok || !res.data) {
        setEditError(res.error ?? 'Could not update image metadata.');
        return;
      }
      setImages((prev) =>
        sortAccommodationImages(prev.map((item) => (item.id === res.data!.id ? res.data! : item)))
      );
      setEditingId(null);
      setSuccessMsg('Image metadata updated and logged by database trigger.');
      onNotify(`Updated image details on "${activeStayName}".`, 'success');
    } finally {
      if (isViewActive(gen)) {
        setBusyId(null);
      }
    }
  };

  const handleMove = async (fromIndex: number, toIndex: number) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    const updates = buildReorderedImages(orderedImages, fromIndex, toIndex);
    if (!updates) return;

    const gen = viewGenRef.current;
    const activeStayId = accommodation.id;
    const activeStayName = accommodation.name;
    setReordering(true);
    try {
      const res = await reorderAccommodationImages(updates);
      if (!isViewActive(gen)) return;
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Could not reorder images.');
        // Reload from DB so UI never displays a misleading order after partial failure
        await load(activeStayId, gen);
        return;
      }
      const orderById = new Map(updates.map((u) => [u.id, u.displayOrder]));
      setImages((prev) =>
        sortAccommodationImages(
          prev.map((item) => ({
            ...item,
            displayOrder: orderById.get(item.id) ?? item.displayOrder,
          }))
        )
      );
      setSuccessMsg('Gallery order updated.');
      onNotify(`Reordered images for "${activeStayName}".`, 'success');
    } finally {
      if (isViewActive(gen)) {
        setReordering(false);
      }
    }
  };

  const handleSetCover = async (img: AccommodationImage) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!img.imageUrl) {
      setErrorMsg('Managed storage uploads cannot be set as a URL cover until Phase 2C-3/D.');
      return;
    }
    const gen = viewGenRef.current;
    const activeStayId = accommodation.id;
    const activeStayName = accommodation.name;
    setBusyId(img.id);
    try {
      const res = await setAccommodationCoverImage(
        activeStayId,
        img.imageUrl,
        img.sourceName
      );
      // Parent callback keys strictly by updated.id, so legitimate DB updates stay safe
      if (res.ok && res.data) {
        onCoverUpdated(res.data);
      }
      if (!isViewActive(gen)) return;
      if (!res.ok || !res.data) {
        setErrorMsg(res.error ?? 'Could not update cover image.');
        return;
      }
      setSuccessMsg('Updated cover image.');
      onNotify(`Updated cover image for "${activeStayName}".`, 'success');
    } finally {
      if (isViewActive(gen)) {
        setBusyId(null);
      }
    }
  };

  const handleClearCover = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const gen = viewGenRef.current;
    const activeStayId = accommodation.id;
    const activeStayName = accommodation.name;
    setBusyId('__cover__');
    try {
      const res = await clearAccommodationCoverImage(activeStayId);
      // Parent callback keys strictly by updated.id, so legitimate DB updates stay safe
      if (res.ok && res.data) {
        onCoverUpdated(res.data);
      }
      if (!isViewActive(gen)) return;
      if (!res.ok || !res.data) {
        setErrorMsg(res.error ?? 'Could not clear cover image.');
        return;
      }
      setSuccessMsg('Cleared accommodation cover image.');
      onNotify(`Cleared cover image for "${activeStayName}".`, 'success');
    } finally {
      if (isViewActive(gen)) {
        setBusyId(null);
      }
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const gen = viewGenRef.current;
    const activeStayId = accommodation.id;
    const activeStayName = accommodation.name;
    const target = deleteTarget;
    const shouldClear = deleteClearsCover;

    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyId(target.id);
    try {
      const delRes = await deleteAccommodationImage(target.id);
      if (!delRes.ok) {
        if (!isViewActive(gen)) return;
        setErrorMsg(delRes.error ?? 'Could not delete image.');
        setDeleteTarget(null);
        return;
      }

      if (isViewActive(gen)) {
        setImages((prev) => prev.filter((item) => item.id !== target.id));
        if (editingId === target.id) {
          setEditingId(null);
          setEditError(null);
        }
        setDeleteTarget(null);
      }

      if (shouldClear) {
        const clearRes = await clearAccommodationCoverImage(activeStayId);
        // Parent callback keys strictly by updated.id, so keep DB cover state in sync even if modal changed
        if (clearRes.ok && clearRes.data) {
          onCoverUpdated(clearRes.data);
        }
        if (!clearRes.ok || !clearRes.data) {
          const msg = `Image was deleted on "${activeStayName}", but clearing the cover image failed: ${clearRes.error ?? 'Unknown error'}. Please clear or set a new cover manually.`;
          if (isViewActive(gen)) {
            setErrorMsg(msg);
          }
          onNotify(msg, 'error');
          return;
        }
        if (!isViewActive(gen)) return;
        setSuccessMsg('Removed image from gallery and cleared the accommodation cover image.');
        onNotify(
          `Deleted image and cleared cover for "${activeStayName}".`,
          'success'
        );
        return;
      }

      if (!isViewActive(gen)) return;
      const queuedNote = delRes.data?.cleanupQueued
        ? ' Storage cleanup has been queued.'
        : '';
      setSuccessMsg(`Removed image from gallery.${queuedNote}`);
      onNotify(`Deleted image from "${activeStayName}".${queuedNote}`, 'success');
    } finally {
      if (isViewActive(gen)) {
        setBusyId(null);
      }
    }
  };

  const isBusyAny = submitting || reordering || busyId !== null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 p-4 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
    >
      <div className="my-6 w-full max-w-3xl rounded-3xl border border-line bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-bold text-forest">
              Gallery: {accommodation.name}
            </h2>
            <p className="text-xs text-ink-muted">
              Images are visible publicly only when this stay is published, verified, and non-sample.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-ink-muted hover:bg-sage hover:text-forest"
            aria-label="Close gallery modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[78vh] space-y-5 overflow-y-auto px-6 py-5">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {accommodation.coverImageUrl && canEditImages && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-sand/40 px-3.5 py-2.5 text-xs">
              <span className="flex items-center gap-1.5 text-ink-muted">
                <Star className="h-3.5 w-3.5 text-amber" />
                Active cover image set for this stay.
              </span>
              <button
                type="button"
                disabled={isBusyAny}
                onClick={() => void handleClearCover()}
                className="rounded-lg border border-line bg-white px-2.5 py-1 text-[11px] font-semibold text-forest hover:bg-sage disabled:opacity-50"
              >
                {busyId === '__cover__' ? 'Clearing...' : 'Clear Cover'}
              </button>
            </div>
          )}

          {canEditImages ? (
            <form
              onSubmit={handleAdd}
              className="space-y-3 rounded-2xl border border-line bg-sage/30 p-4 text-xs"
            >
              <h3 className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-forest">
                <ImagePlus className="h-4 w-4 text-amber" />
                Add Licensed Image
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="Image URL (/images/... or https://...)"
                  className="w-full rounded-xl border border-line bg-white px-3 py-2 focus:border-forest focus:outline-none sm:col-span-2"
                />
                <input
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Short caption"
                  className="w-full rounded-xl border border-line bg-white px-3 py-2 focus:border-forest focus:outline-none"
                />
                <input
                  type="number"
                  min={0}
                  step={1}
                  required
                  value={displayOrderText}
                  onChange={(e) => setDisplayOrderText(e.target.value)}
                  placeholder="Display order"
                  className="w-full rounded-xl border border-line bg-white px-3 py-2 focus:border-forest focus:outline-none"
                />
                <input
                  required
                  value={sourceName}
                  onChange={(e) => setSourceName(e.target.value)}
                  placeholder="Source (e.g., Owner provided / Wikimedia)"
                  className="w-full rounded-xl border border-line bg-white px-3 py-2 focus:border-forest focus:outline-none"
                />
                <input
                  required
                  value={usageRights}
                  onChange={(e) => setUsageRights(e.target.value)}
                  placeholder="Usage rights (e.g., Authorized by owner / CC BY-SA)"
                  className="w-full rounded-xl border border-line bg-white px-3 py-2 focus:border-forest focus:outline-none"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isBusyAny}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 font-bold text-white hover:bg-forest-light disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Add Image
                </button>
              </div>
            </form>
          ) : (
            <div className="rounded-xl border border-amber/50 bg-amber-soft px-4 py-3 text-xs font-semibold text-forest-dark">
              Read-only: Editors can only modify gallery images on draft, non-sample accommodations.
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-8 text-xs text-ink-muted">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading images...
            </div>
          ) : orderedImages.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line p-6 text-center text-xs text-ink-muted">
              No gallery images yet.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {orderedImages.map((img, idx) => {
                const isCover = Boolean(
                  accommodation.coverImageUrl &&
                    img.imageUrl &&
                    accommodation.coverImageUrl === img.imageUrl
                );
                const isBroken = brokenImageIds.has(img.id);
                const isEditingThis = editingId === img.id;

                return (
                  <div
                    key={img.id}
                    className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm"
                  >
                    <div className="relative aspect-[16/10] bg-sage">
                      {!img.imageUrl ? (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-1 px-3 text-center text-ink-muted">
                          <ImageOff className="h-6 w-6" />
                          <span className="text-[11px] font-semibold">
                            Private storage image (signed preview in Phase 2C-3)
                          </span>
                          <span className="max-w-full truncate font-mono text-[10px]">
                            {img.storagePath}
                          </span>
                        </div>
                      ) : isBroken ? (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-1 px-3 text-center text-ink-muted">
                          <ImageOff className="h-6 w-6" />
                          <span className="text-[11px] font-semibold">Image failed to load</span>
                          <span className="max-w-full truncate font-mono text-[10px]">
                            {img.imageUrl}
                          </span>
                        </div>
                      ) : (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={img.imageUrl}
                            alt={img.caption || accommodation.name}
                            onError={() => markBroken(img.id)}
                            className="h-full w-full object-cover"
                          />
                        </>
                      )}
                      {isCover && (
                        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-amber px-2.5 py-0.5 text-[10px] font-bold text-forest-dark">
                          <Star className="h-3 w-3" /> Cover
                        </span>
                      )}
                    </div>

                    <div className="space-y-2 p-3 text-xs">
                      {isEditingThis ? (
                        <form onSubmit={(e) => void handleSaveEdit(e, img)} className="space-y-2">
                          {editError && (
                            <div className="flex items-start gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-[11px] font-semibold text-red-800">
                              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                              <span>{editError}</span>
                            </div>
                          )}
                          <div>
                            <label className="mb-0.5 block text-[10px] font-semibold text-forest">
                              Caption
                            </label>
                            <input
                              value={editCaption}
                              onChange={(e) => setEditCaption(e.target.value)}
                              className="w-full rounded-lg border border-line px-2.5 py-1.5 text-xs focus:border-forest focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="mb-0.5 block text-[10px] font-semibold text-forest">
                              Source Name *
                            </label>
                            <input
                              required
                              value={editSourceName}
                              onChange={(e) => setEditSourceName(e.target.value)}
                              className="w-full rounded-lg border border-line px-2.5 py-1.5 text-xs focus:border-forest focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="mb-0.5 block text-[10px] font-semibold text-forest">
                              Usage Rights *
                            </label>
                            <input
                              required
                              value={editUsageRights}
                              onChange={(e) => setEditUsageRights(e.target.value)}
                              className="w-full rounded-lg border border-line px-2.5 py-1.5 text-xs focus:border-forest focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="mb-0.5 block text-[10px] font-semibold text-forest">
                              Display Order *
                            </label>
                            <input
                              type="number"
                              min={0}
                              step={1}
                              required
                              value={editDisplayOrderText}
                              onChange={(e) => setEditDisplayOrderText(e.target.value)}
                              className="w-full rounded-lg border border-line px-2.5 py-1.5 text-xs focus:border-forest focus:outline-none"
                            />
                          </div>
                          <div className="flex justify-end gap-1.5 pt-1">
                            <button
                              type="button"
                              disabled={busyId === img.id}
                              onClick={cancelEdit}
                              className="rounded-lg border border-line bg-white px-2.5 py-1 text-[11px] font-semibold text-forest hover:bg-sage disabled:opacity-50"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={busyId === img.id}
                              className="inline-flex items-center gap-1 rounded-lg bg-forest px-3 py-1 text-[11px] font-bold text-white hover:bg-forest-light disabled:opacity-50"
                            >
                              {busyId === img.id && <Loader2 className="h-3 w-3 animate-spin" />}
                              Save
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <div className="space-y-1">
                            <p className="font-semibold text-forest">{img.caption || 'Untitled'}</p>
                            <p className="text-[11px] text-ink-muted">
                              Source: <strong className="text-ink">{img.sourceName}</strong>
                            </p>
                            <p className="text-[11px] text-ink-muted">
                              Rights: {img.usageRights} · Order: {img.displayOrder}
                            </p>
                          </div>
                          {canEditImages && (
                            <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1.5">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={isCover || isBusyAny || !img.imageUrl}
                                  onClick={() => void handleSetCover(img)}
                                  title={
                                    !img.imageUrl
                                      ? 'Managed storage cover selection arrives in Phase 2C-3/D'
                                      : undefined
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2 py-1 text-[11px] font-semibold text-forest hover:bg-sage disabled:opacity-50"
                                >
                                  <Star className="h-3 w-3 text-amber" />
                                  {isCover ? 'Cover Set' : 'Set Cover'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusyAny}
                                  onClick={() => startEdit(img)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2 py-1 text-[11px] font-semibold text-forest hover:bg-sage disabled:opacity-50"
                                >
                                  <Pencil className="h-3 w-3" /> Edit
                                </button>
                              </div>
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0 || isBusyAny}
                                  onClick={() => void handleMove(idx, idx - 1)}
                                  className="inline-flex items-center rounded-lg border border-line bg-white p-1 text-forest hover:bg-sage disabled:opacity-40"
                                  title="Move up"
                                  aria-label="Move image up"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === orderedImages.length - 1 || isBusyAny}
                                  onClick={() => void handleMove(idx, idx + 1)}
                                  className="inline-flex items-center rounded-lg border border-line bg-white p-1 text-forest hover:bg-sage disabled:opacity-40"
                                  title="Move down"
                                  aria-label="Move image down"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusyAny}
                                  onClick={() => setDeleteTarget(img)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                                >
                                  <Trash2 className="h-3 w-3" /> Delete
                                </button>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl border border-line bg-white p-6 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-forest">
              Delete gallery image?
            </h3>
            <p className="mt-2 text-xs text-ink-muted">
              This permanently removes &ldquo;{deleteTarget.caption || 'Untitled'}&rdquo; from{' '}
              <strong>{accommodation.name}</strong> (audit logged by database trigger).
            </p>
            {deleteClearsCover && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber/60 bg-amber-soft px-3.5 py-2.5 text-xs font-semibold text-forest-dark">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
                <span>
                  This image is currently set as the cover image. Deleting it will also clear the
                  cover image on this accommodation.
                </span>
              </div>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={busyId === deleteTarget.id}
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-line bg-white px-4 py-2 text-xs font-semibold text-forest hover:bg-sage disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === deleteTarget.id}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {busyId === deleteTarget.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {deleteClearsCover ? 'Delete & Clear Cover' : 'Delete Image'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
