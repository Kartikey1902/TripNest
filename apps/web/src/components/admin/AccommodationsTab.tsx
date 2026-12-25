'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BedDouble,
  CheckCircle2,
  Images,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  ACCOMMODATION_CATEGORIES,
  ACCOMMODATION_STATUSES,
  formatINR,
  isAccommodationEligibleForPublic,
  type Accommodation,
  type AccommodationStatus,
  type Destination,
  type PartnerRecord,
} from '@tripnest/shared';
import { deleteAccommodation, fetchAccommodations } from '@/lib/accommodationsAdmin';
import { AccommodationFormModal } from './AccommodationFormModal';
import { AccommodationImagesModal } from './AccommodationImagesModal';

interface AccommodationsTabProps {
  destinations: Destination[];
  partners: PartnerRecord[];
  canManage: boolean;
  isSuperAdmin: boolean;
  onNotify: (text: string, tone: 'success' | 'error') => void;
}

export function AccommodationsTab({
  destinations,
  partners,
  canManage,
  isSuperAdmin,
  onNotify,
}: AccommodationsTabProps) {
  const [items, setItems] = useState<Accommodation[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AccommodationStatus>('all');
  const [destFilter, setDestFilter] = useState('all');
  const [catFilter, setCatFilter] = useState('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Accommodation | null>(null);
  const [imagesTarget, setImagesTarget] = useState<Accommodation | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Accommodation | null>(null);
  const [deleting, setDeleting] = useState(false);

  const destNameById = useMemo(
    () => new Map(destinations.map((d) => [d.id, `${d.name} (${d.stateCode})`])),
    [destinations]
  );

  const load = useCallback(async () => {
    if (!canManage) {
      setItems([]);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchAccommodations();
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Could not load accommodations.');
        setItems([]);
      } else {
        setItems(res.data ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((a) => {
      if (statusFilter !== 'all' && a.listingStatus !== statusFilter) return false;
      if (destFilter !== 'all' && a.destinationId !== destFilter) return false;
      if (catFilter !== 'all' && a.category !== catFilter) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.slug.toLowerCase().includes(q) ||
        (a.locality ?? '').toLowerCase().includes(q) ||
        (destNameById.get(a.destinationId) ?? '').toLowerCase().includes(q)
      );
    });
  }, [items, query, statusFilter, destFilter, catFilter, destNameById]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteAccommodation(deleteTarget.id);
      if (!res.ok) {
        onNotify(`Could not delete "${deleteTarget.name}": ${res.error}`, 'error');
        return;
      }
      onNotify(`Deleted accommodation "${deleteTarget.name}".`, 'success');
      setDeleteTarget(null);
      await load();
    } finally {
      setDeleting(false);
    }
  };

  const activeImagesTarget = useMemo(() => {
    if (!imagesTarget) return null;
    return items.find((i) => i.id === imagesTarget.id) ?? imagesTarget;
  }, [imagesTarget, items]);

  return (
    <div className="mt-6 space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search stays or localities..."
              className="w-full rounded-xl border border-line bg-white py-2 pl-9 pr-3 text-xs focus:border-forest focus:outline-none"
            />
          </div>
          <select
            value={destFilter}
            onChange={(e) => setDestFilter(e.target.value)}
            className="rounded-xl border border-line bg-white px-2.5 py-2 text-xs focus:border-forest focus:outline-none"
          >
            <option value="all">All Destinations</option>
            {[...destinations]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
          </select>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="rounded-xl border border-line bg-white px-2.5 py-2 text-xs focus:border-forest focus:outline-none"
          >
            <option value="all">All Categories</option>
            {ACCOMMODATION_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | AccommodationStatus)}
            className="rounded-xl border border-line bg-white px-2.5 py-2 text-xs capitalize focus:border-forest focus:outline-none"
          >
            <option value="all">All Statuses</option>
            {ACCOMMODATION_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold text-forest hover:bg-sage"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {canManage && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber px-3.5 py-2 text-xs font-bold text-forest-dark hover:brightness-105"
            >
              <Plus className="h-3.5 w-3.5" />
              {isSuperAdmin ? 'Add Accommodation' : 'Add Draft Stay'}
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center">
          <BedDouble className="mx-auto h-10 w-10 text-amber" />
          <p className="mt-3 text-base font-bold text-forest">No accommodations yet</p>
          <p className="mt-1 text-xs text-ink-muted">
            Public hotel cards are intentionally not live yet (Phase D). Only verified, non-sample
            published listings will appear in <code>public.public_accommodations</code>.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-line text-left text-xs">
              <thead className="bg-sage font-semibold uppercase tracking-wider text-forest">
                <tr>
                  <th className="px-4 py-3">Property</th>
                  <th className="px-4 py-3">Destination</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Indicative Price</th>
                  <th className="px-4 py-3">Flags &amp; Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {filtered.map((acc) => {
                  const isPublic = isAccommodationEligibleForPublic(acc);
                  const editorCanEditRow =
                    isSuperAdmin || (acc.listingStatus === 'draft' && !acc.isSampleData);
                  return (
                    <tr key={acc.id} className="hover:bg-sand/40">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-forest">{acc.name}</p>
                        <p className="text-[10px] text-ink-muted">
                          {acc.locality ? `${acc.locality} · ` : ''}
                          <span className="font-mono">{acc.slug}</span>
                        </p>
                      </td>
                      <td className="px-4 py-3 text-ink-muted">
                        {destNameById.get(acc.destinationId) ?? '—'}
                      </td>
                      <td className="px-4 py-3 capitalize text-ink-muted">
                        {acc.category.replace(/_/g, ' ')}
                      </td>
                      <td className="px-4 py-3 text-ink">
                        {acc.indicativePriceMin !== null && acc.indicativePriceMin !== undefined
                          ? `${formatINR(acc.indicativePriceMin)}${
                              acc.indicativePriceMax ? ` – ${formatINR(acc.indicativePriceMax)}` : ''
                            }`
                          : 'Unverified / blank'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${
                              isPublic
                                ? 'bg-emerald-50 text-emerald-800'
                                : 'bg-stone-100 text-stone-700'
                            }`}
                          >
                            {acc.listingStatus}
                          </span>
                          {acc.isVerified ? (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              <CheckCircle2 className="h-2.5 w-2.5" /> Verified
                            </span>
                          ) : (
                            <span className="rounded-full bg-amber-soft px-2 py-0.5 text-[10px] font-bold text-forest-dark">
                              Unverified
                            </span>
                          )}
                          {acc.isSampleData && (
                            <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700">
                              Sample
                            </span>
                          )}
                          {acc.isFeatured && (
                            <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                              Featured
                            </span>
                          )}
                          {acc.isSponsored && (
                            <span className="rounded-full bg-amber-soft px-2 py-0.5 text-[10px] font-bold text-forest-dark">
                              Sponsored
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={!editorCanEditRow}
                            onClick={() => {
                              setEditing(acc);
                              setFormOpen(true);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 font-semibold text-forest hover:bg-sage disabled:opacity-40"
                            title={
                              editorCanEditRow
                                ? 'Edit accommodation'
                                : 'Only super-admins can edit non-draft stays'
                            }
                          >
                            <Pencil className="h-3 w-3" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setImagesTarget(acc)}
                            className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 font-semibold text-forest hover:bg-sage"
                          >
                            <Images className="h-3 w-3" /> Images
                          </button>
                          {isSuperAdmin && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(acc)}
                              className="inline-flex items-center rounded-lg border border-red-200 bg-white px-2 py-1 text-red-700 hover:bg-red-50"
                              title="Delete accommodation"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <AccommodationFormModal
        open={formOpen}
        initial={editing}
        destinations={destinations}
        partners={partners}
        isSuperAdmin={isSuperAdmin}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={(saved, isEdit) => {
          onNotify(
            isEdit
              ? `Updated "${saved.name}" (audit logged by DB trigger).`
              : `Created "${saved.name}" as ${saved.listingStatus} (audit logged by DB trigger).`,
            'success'
          );
          void load();
        }}
      />

      <AccommodationImagesModal
        accommodation={activeImagesTarget}
        canEditImages={
          Boolean(
            activeImagesTarget &&
              (isSuperAdmin ||
                (activeImagesTarget.listingStatus === 'draft' && !activeImagesTarget.isSampleData))
          )
        }
        onClose={() => setImagesTarget(null)}
        onCoverUpdated={(updated) => {
          setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
          setImagesTarget((prev) => (prev && prev.id === updated.id ? updated : prev));
          setEditing((prev) => (prev && prev.id === updated.id ? updated : prev));
        }}
        onNotify={onNotify}
      />

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-line bg-white p-6 shadow-2xl">
            <h3 className="font-display text-xl font-bold text-forest">
              Delete &ldquo;{deleteTarget.name}&rdquo;?
            </h3>
            <p className="mt-2 text-xs text-ink-muted">
              This removes the accommodation and its gallery images permanently (audit logged).
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-line bg-white px-4 py-2 text-xs font-semibold text-forest hover:bg-sage"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
              >
                {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
