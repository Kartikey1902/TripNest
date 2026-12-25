'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { AdminMutationResult, Destination, DestinationImage } from '@tripnest/shared';

interface DestinationImagesModalProps {
  destination: Destination | null;
  onClose: () => void;
  fetchImages: (destId: string) => Promise<AdminMutationResult<DestinationImage[]>>;
  addImage: (image: Omit<DestinationImage, 'id'>) => Promise<AdminMutationResult<DestinationImage>>;
  deleteImage: (imageId: string, destinationId: string) => Promise<AdminMutationResult>;
  onSetCover: (
    dest: Destination,
    mode: 'update',
    auditAction: string
  ) => Promise<AdminMutationResult<Destination>>;
  onNotify: (msg: string, tone: 'success' | 'error') => void;
}

export function DestinationImagesModal({
  destination,
  onClose,
  fetchImages,
  addImage,
  deleteImage,
  onSetCover,
  onNotify,
}: DestinationImagesModalProps) {
  const [images, setImages] = useState<DestinationImage[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [imageUrl, setImageUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [usageRights, setUsageRights] = useState('');
  const [displayOrder, setDisplayOrder] = useState(1);

  const loadImages = useCallback(async () => {
    if (!destination) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchImages(destination.id);
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Could not load destination images.');
        setImages([]);
      } else {
        const list = res.data ?? [];
        setImages(list);
        setDisplayOrder(list.length);
      }
    } finally {
      setLoading(false);
    }
  }, [destination, fetchImages]);

  useEffect(() => {
    if (destination) {
      setSuccessMsg(null);
      void loadImages();
    }
  }, [destination, loadImages]);

  if (!destination) return null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const url = imageUrl.trim();
    if (!/^(\/|https?:\/\/)/i.test(url)) {
      setErrorMsg('Image URL must start with "/", "https://", or "http://".');
      return;
    }
    if (!sourceName.trim() || !usageRights.trim()) {
      setErrorMsg('Source name and usage rights are required for licensing compliance.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await addImage({
        destinationId: destination.id,
        imageUrl: url,
        caption: caption.trim(),
        sourceName: sourceName.trim(),
        usageRights: usageRights.trim(),
        displayOrder: Math.max(0, Math.round(displayOrder)),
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
      setDisplayOrder((prev) => prev + 1);
      setSuccessMsg('Image added and logged to audit trail.');
      onNotify(`Added image to "${destination.name}".`, 'success');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetCover = async (img: DestinationImage) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyId(img.id);
    try {
      const res = await onSetCover(
        {
          ...destination,
          coverImage: img.imageUrl,
          coverImageSource: img.sourceName || destination.coverImageSource,
        },
        'update',
        'destination.set_cover_image'
      );
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Failed to update cover image.');
        return;
      }
      setSuccessMsg('Updated destination cover image.');
      onNotify(`Updated cover image for "${destination.name}".`, 'success');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (img: DestinationImage) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyId(img.id);
    try {
      const res = await deleteImage(img.id, destination.id);
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Could not delete image.');
        return;
      }
      setImages((prev) => prev.filter((item) => item.id !== img.id));
      setSuccessMsg('Removed image from gallery.');
      onNotify(`Deleted gallery image from "${destination.name}".`, 'success');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 p-4 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="images-modal-title"
    >
      <div className="my-6 w-full max-w-3xl rounded-3xl border border-line bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <h2 id="images-modal-title" className="font-display text-xl font-bold text-forest">
              Image Gallery: {destination.name}
            </h2>
            <p className="text-xs text-ink-muted">
              Manage <code>public.destination_images</code> with required source and usage rights.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-ink-muted hover:bg-sage hover:text-forest"
            aria-label="Close gallery manager"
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

          {/* Add new image form */}
          <form onSubmit={handleAdd} className="rounded-2xl border border-line bg-sage/30 p-4 space-y-3 text-sm">
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-forest">
              <ImagePlus className="h-4 w-4 text-amber" />
              Add Licensed Image
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Image URL (/images/... or https://...)"
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-xs focus:border-forest focus:outline-none sm:col-span-2"
              />
              <input
                type="text"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Short caption"
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-xs focus:border-forest focus:outline-none"
              />
              <input
                type="number"
                min={0}
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Number(e.target.value))}
                placeholder="Display order"
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-xs focus:border-forest focus:outline-none"
              />
              <input
                required
                type="text"
                value={sourceName}
                onChange={(e) => setSourceName(e.target.value)}
                placeholder="Source (e.g., Wikimedia Commons / TripNest)"
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-xs focus:border-forest focus:outline-none"
              />
              <input
                required
                type="text"
                value={usageRights}
                onChange={(e) => setUsageRights(e.target.value)}
                placeholder="Usage rights (e.g., CC BY-SA 4.0 / Original)"
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-xs focus:border-forest focus:outline-none"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white hover:bg-forest-light disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Add Image
              </button>
            </div>
          </form>

          {/* Existing images list */}
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-muted">
              Gallery Images ({images.length})
            </p>
            {loading ? (
              <div className="flex items-center justify-center py-8 text-xs text-ink-muted">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading images...
              </div>
            ) : images.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line p-6 text-center text-xs text-ink-muted">
                No gallery images recorded yet for {destination.name}.
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {images.map((img) => {
                  const isCurrentCover = destination.coverImage === img.imageUrl;
                  return (
                    <div
                      key={img.id}
                      className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm"
                    >
                      <div className="relative aspect-[16/10] bg-sage">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.imageUrl}
                          alt={img.caption || destination.name}
                          className="h-full w-full object-cover"
                        />
                        {isCurrentCover && (
                          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-amber px-2.5 py-0.5 text-[10px] font-bold text-forest-dark shadow">
                            <Star className="h-3 w-3" />
                            Current Cover
                          </span>
                        )}
                      </div>
                      <div className="space-y-1 p-3 text-xs">
                        <p className="font-semibold text-forest">{img.caption || 'Untitled image'}</p>
                        <p className="text-[11px] text-ink-muted">
                          Source: <strong className="text-ink">{img.sourceName || '—'}</strong>
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          Rights: {img.usageRights || '—'} · Order: {img.displayOrder}
                        </p>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                          <button
                            type="button"
                            disabled={isCurrentCover || busyId === img.id}
                            onClick={() => void handleSetCover(img)}
                            className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-[11px] font-semibold text-forest hover:bg-sage disabled:opacity-50"
                          >
                            <Star className="h-3 w-3 text-amber" />
                            {isCurrentCover ? 'Cover Set' : 'Set as Cover'}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === img.id}
                            onClick={() => void handleDelete(img)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
