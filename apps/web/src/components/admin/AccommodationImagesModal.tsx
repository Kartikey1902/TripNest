'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, ImagePlus, Loader2, Star, Trash2, X } from 'lucide-react';
import { isValidImagePathOrUrl, type Accommodation, type AccommodationImage } from '@tripnest/shared';
import {
  addAccommodationImage,
  deleteAccommodationImage,
  fetchAccommodationImages,
  setAccommodationCoverImage,
} from '@/lib/accommodationsAdmin';

interface AccommodationImagesModalProps {
  accommodation: Accommodation | null;
  canEditImages: boolean;
  onClose: () => void;
  onCoverUpdated: (updated: Accommodation) => void;
  onNotify: (msg: string, tone: 'success' | 'error') => void;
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
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [imageUrl, setImageUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [usageRights, setUsageRights] = useState('');
  const [displayOrder, setDisplayOrder] = useState(0);

  const load = useCallback(async () => {
    if (!accommodation) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchAccommodationImages(accommodation.id);
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Could not load gallery images.');
        setImages([]);
      } else {
        const list = res.data ?? [];
        setImages(list);
        setDisplayOrder(list.length);
      }
    } finally {
      setLoading(false);
    }
  }, [accommodation]);

  useEffect(() => {
    if (accommodation) {
      setSuccessMsg(null);
      void load();
    }
  }, [accommodation, load]);

  if (!accommodation) return null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!isValidImagePathOrUrl(imageUrl)) {
      setErrorMsg('Image URL must start with "/", "https://", or "http://".');
      return;
    }
    if (!sourceName.trim() || !usageRights.trim()) {
      setErrorMsg('Source name and usage rights are required.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await addAccommodationImage({
        accommodationId: accommodation.id,
        imageUrl,
        caption,
        sourceName,
        usageRights,
        displayOrder,
      });
      if (!res.ok || !res.data) {
        setErrorMsg(res.error ?? 'Could not add image.');
        return;
      }
      setImages((prev) =>
        [...prev, res.data!].sort((a, b) => a.displayOrder - b.displayOrder)
      );
      setImageUrl('');
      setCaption('');
      setSourceName('');
      setUsageRights('');
      setDisplayOrder((v) => v + 1);
      setSuccessMsg('Image added and logged by database trigger.');
      onNotify(`Added image to "${accommodation.name}".`, 'success');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetCover = async (img: AccommodationImage) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyId(img.id);
    try {
      const res = await setAccommodationCoverImage(
        accommodation.id,
        img.imageUrl,
        img.sourceName
      );
      if (!res.ok || !res.data) {
        setErrorMsg(res.error ?? 'Could not update cover image.');
        return;
      }
      onCoverUpdated(res.data);
      setSuccessMsg('Updated cover image.');
      onNotify(`Updated cover image for "${accommodation.name}".`, 'success');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (img: AccommodationImage) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyId(img.id);
    try {
      const res = await deleteAccommodationImage(img.id);
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Could not delete image.');
        return;
      }
      setImages((prev) => prev.filter((item) => item.id !== img.id));
      setSuccessMsg('Removed image from gallery.');
      onNotify(`Deleted image from "${accommodation.name}".`, 'success');
    } finally {
      setBusyId(null);
    }
  };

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

          {canEditImages ? (
            <form onSubmit={handleAdd} className="space-y-3 rounded-2xl border border-line bg-sage/30 p-4 text-xs">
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
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(Number(e.target.value))}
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
                  disabled={submitting}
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
          ) : images.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line p-6 text-center text-xs text-ink-muted">
              No gallery images yet.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {images.map((img) => {
                const isCover = accommodation.coverImageUrl === img.imageUrl;
                return (
                  <div key={img.id} className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
                    <div className="relative aspect-[16/10] bg-sage">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img.imageUrl} alt={img.caption || accommodation.name} className="h-full w-full object-cover" />
                      {isCover && (
                        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-amber px-2.5 py-0.5 text-[10px] font-bold text-forest-dark">
                          <Star className="h-3 w-3" /> Cover
                        </span>
                      )}
                    </div>
                    <div className="space-y-1 p-3 text-xs">
                      <p className="font-semibold text-forest">{img.caption || 'Untitled'}</p>
                      <p className="text-[11px] text-ink-muted">
                        Source: <strong className="text-ink">{img.sourceName}</strong>
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        Rights: {img.usageRights} · Order: {img.displayOrder}
                      </p>
                      {canEditImages && (
                        <div className="flex items-center justify-between pt-2">
                          <button
                            type="button"
                            disabled={isCover || busyId === img.id}
                            onClick={() => void handleSetCover(img)}
                            className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-[11px] font-semibold text-forest hover:bg-sage disabled:opacity-50"
                          >
                            <Star className="h-3 w-3 text-amber" />
                            {isCover ? 'Cover Set' : 'Set Cover'}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === img.id}
                            onClick={() => void handleDelete(img)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            <Trash2 className="h-3 w-3" /> Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
