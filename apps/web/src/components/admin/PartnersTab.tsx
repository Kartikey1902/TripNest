'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import {
  PARTNER_STATUSES,
  PARTNER_TYPES,
  isValidHttpUrl,
  isValidSlug,
  slugifyCatalogName,
  type PartnerRecord,
  type PartnerStatus,
  type PartnerType,
} from '@tripnest/shared';
import {
  deletePartner,
  fetchPartners,
  savePartner,
  type PartnerInput,
} from '@/lib/accommodationsAdmin';

interface PartnersTabProps {
  isSuperAdmin: boolean;
  onNotify: (text: string, tone: 'success' | 'error') => void;
  onPartnersChanged?: (partners: PartnerRecord[]) => void;
}

export function PartnersTab({ isSuperAdmin, onNotify, onPartnersChanged }: PartnersTabProps) {
  const [partners, setPartners] = useState<PartnerRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PartnerStatus>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PartnerRecord | null>(null);
  const [deletingTarget, setDeletingTarget] = useState<PartnerRecord | null>(null);
  const [busy, setBusy] = useState(false);

  // Form fields
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [partnerType, setPartnerType] = useState<PartnerType>('direct_homestay');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [status, setStatus] = useState<PartnerStatus>('draft');
  const [notes, setNotes] = useState('');
  const [isSampleData, setIsSampleData] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isSuperAdmin) {
      setPartners([]);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchPartners();
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Could not load partners.');
        setPartners([]);
      } else {
        const list = res.data ?? [];
        setPartners(list);
        onPartnersChanged?.(list);
      }
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, onPartnersChanged]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setSlug('');
    setPartnerType('direct_homestay');
    setWebsiteUrl('');
    setContactName('');
    setContactEmail('');
    setContactPhone('');
    setStatus('draft');
    setNotes('');
    setIsSampleData(false);
    setFormErr(null);
    setModalOpen(true);
  };

  const openEdit = (p: PartnerRecord) => {
    setEditing(p);
    setName(p.name);
    setSlug(p.slug);
    setPartnerType(p.partnerType);
    setWebsiteUrl(p.websiteUrl ?? '');
    setContactName(p.contactName ?? '');
    setContactEmail(p.contactEmail ?? '');
    setContactPhone(p.contactPhone ?? '');
    setStatus(p.status);
    setNotes(p.notes ?? '');
    setIsSampleData(p.isSampleData);
    setFormErr(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    const trimmedName = name.trim();
    const effectiveSlug = editing ? slug : slug.trim() || slugifyCatalogName(trimmedName);
    if (!trimmedName) {
      setFormErr('Partner name is required.');
      return;
    }
    if (!isValidSlug(effectiveSlug)) {
      setFormErr('Slug must use lowercase letters, numbers, and hyphens only.');
      return;
    }
    if (websiteUrl.trim() && !isValidHttpUrl(websiteUrl)) {
      setFormErr('Website URL must start with https:// or http://.');
      return;
    }

    const input: PartnerInput = {
      id: editing?.id,
      name: trimmedName,
      slug: effectiveSlug,
      partnerType,
      websiteUrl,
      contactName,
      contactEmail,
      contactPhone,
      status,
      notes,
      isSampleData,
    };

    setBusy(true);
    try {
      const res = await savePartner(input);
      if (!res.ok || !res.data) {
        setFormErr(res.error ?? 'Could not save partner.');
        return;
      }
      setModalOpen(false);
      onNotify(
        editing
          ? `Updated partner "${res.data.name}" (audit logged by DB trigger).`
          : `Created partner "${res.data.name}" (audit logged by DB trigger).`,
        'success'
      );
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingTarget) return;
    setBusy(true);
    try {
      const res = await deletePartner(deletingTarget.id);
      if (!res.ok) {
        onNotify(`Could not delete partner: ${res.error}`, 'error');
        return;
      }
      onNotify(`Deleted partner "${deletingTarget.name}".`, 'success');
      setDeletingTarget(null);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return partners.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.partnerType.toLowerCase().includes(q)
      );
    });
  }, [partners, query, statusFilter]);

  if (!isSuperAdmin) {
    return (
      <div className="mt-6 rounded-2xl border border-amber/50 bg-amber-soft p-8 text-center text-sm text-forest-dark">
        <ShieldAlert className="mx-auto h-8 w-8 text-amber" />
        <p className="mt-2 font-bold">Super-Admin Access Required</p>
        <p className="mt-1 text-xs">
          <code>public.partners</code> is completely private to super-admin accounts.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search partners..."
              className="w-full rounded-xl border border-line bg-white py-2 pl-9 pr-3 text-xs focus:border-forest focus:outline-none"
            />
          </div>
          {(['all', ...PARTNER_STATUSES] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold capitalize ${
                statusFilter === st
                  ? 'bg-forest text-white'
                  : 'border border-line bg-white text-forest hover:bg-sage'
              }`}
            >
              {st}
            </button>
          ))}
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
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber px-3.5 py-2 text-xs font-bold text-forest-dark hover:brightness-105"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Partner
          </button>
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
          <Building2 className="mx-auto h-10 w-10 text-amber" />
          <p className="mt-3 text-base font-bold text-forest">No partners added yet</p>
          <p className="mt-1 text-xs text-ink-muted">
            Add real verified hotels, homestays, OTAs, or local operators only. Do not create
            fictional partnerships.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-line text-left text-xs">
              <thead className="bg-sage font-semibold uppercase tracking-wider text-forest">
                <tr>
                  <th className="px-4 py-3">Partner</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Private Contact</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-sand/40">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-forest">{p.name}</p>
                      <div className="flex items-center gap-2 text-[10px] text-ink-muted">
                        <span className="font-mono">{p.slug}</span>
                        {p.isSampleData && (
                          <span className="rounded bg-amber-soft px-1.5 py-0.5 font-bold text-forest-dark">
                            Sample
                          </span>
                        )}
                        {p.websiteUrl && (
                          <a
                            href={p.websiteUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-0.5 text-forest hover:underline"
                          >
                            Website <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 capitalize text-ink-muted">
                      {p.partnerType.replace(/_/g, ' ')}
                    </td>
                    <td className="px-4 py-3 text-ink-muted">
                      <p>{p.contactName || '—'}</p>
                      <p className="text-[11px]">{p.contactEmail || p.contactPhone || ''}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                          p.status === 'active'
                            ? 'bg-emerald-50 text-emerald-800'
                            : p.status === 'paused'
                              ? 'bg-amber-soft text-forest-dark'
                              : 'bg-stone-100 text-stone-700'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 font-semibold text-forest hover:bg-sage"
                        >
                          <Pencil className="h-3 w-3" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingTarget(p)}
                          className="inline-flex items-center rounded-lg border border-red-200 bg-white px-2 py-1 text-red-700 hover:bg-red-50"
                          title="Delete partner"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Partner Form Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 p-4 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
        >
          <div className="my-6 w-full max-w-2xl rounded-3xl border border-line bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-6 py-4">
              <div>
                <h3 className="font-display text-xl font-bold text-forest">
                  {editing ? `Edit Partner: ${editing.name}` : 'Add Private Partner'}
                </h3>
                <p className="text-xs text-ink-muted">
                  Stored privately in <code>public.partners</code>. No affiliate credentials here.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl p-2 text-ink-muted hover:bg-sage hover:text-forest"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5 text-xs">
              {formErr && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 font-semibold text-red-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{formErr}</span>
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-forest">Partner Name *</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-forest">
                    Slug {editing ? '(locked)' : '*'}
                  </label>
                  <input
                    disabled={Boolean(editing)}
                    value={editing ? slug : slug || slugifyCatalogName(name)}
                    onChange={(e) => setSlug(e.target.value)}
                    className="w-full rounded-xl border border-line px-3 py-2 disabled:bg-sage/50 focus:border-forest focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-forest">Partner Type</label>
                  <select
                    value={partnerType}
                    onChange={(e) => setPartnerType(e.target.value as PartnerType)}
                    className="w-full rounded-xl border border-line bg-white px-3 py-2 focus:border-forest focus:outline-none"
                  >
                    {PARTNER_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-forest">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as PartnerStatus)}
                    className="w-full rounded-xl border border-line bg-white px-3 py-2 capitalize focus:border-forest focus:outline-none"
                  >
                    {PARTNER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold text-forest">Official Website URL</label>
                  <input
                    type="url"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-forest">Contact Person (private)</label>
                  <input
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-forest">Contact Email (private)</label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-forest">Contact Phone (private)</label>
                  <input
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
                  />
                </div>
                <label className="mt-5 flex items-center gap-2 font-semibold text-forest">
                  <input
                    type="checkbox"
                    checked={isSampleData}
                    onChange={(e) => setIsSampleData(e.target.checked)}
                    className="accent-forest"
                  />
                  Mark as Sample Data
                </label>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-forest">Internal Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 border-t border-line pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-line bg-white px-4 py-2 font-semibold text-forest hover:bg-sage"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-5 py-2 font-bold text-white hover:bg-forest-light disabled:opacity-60"
                >
                  {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editing ? 'Save Changes' : 'Create Partner'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {deletingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-line bg-white p-6 shadow-2xl">
            <h3 className="font-display text-xl font-bold text-forest">
              Delete &ldquo;{deletingTarget.name}&rdquo;?
            </h3>
            <p className="mt-2 text-xs text-ink-muted">
              Linked accommodations will have their <code>partner_id</code> set to <code>NULL</code>.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingTarget(null)}
                className="rounded-xl border border-line bg-white px-4 py-2 text-xs font-semibold text-forest hover:bg-sage"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDelete()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
