'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Archive,
  BedDouble,
  Building2,
  CheckCircle2,
  ClipboardList,
  EyeOff,
  Handshake,
  Images,
  Loader2,
  Mail,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { formatINR, type Destination, type PartnerRecord, type PublishedStatus } from '@tripnest/shared';
import { useApp } from '@/components/AppProvider';
import { AccommodationsTab } from '@/components/admin/AccommodationsTab';
import { AuditLogsTab } from '@/components/admin/AuditLogsTab';
import { DestinationFormModal } from '@/components/admin/DestinationFormModal';
import { DestinationImagesModal } from '@/components/admin/DestinationImagesModal';
import { PartnersTab } from '@/components/admin/PartnersTab';
import { fetchPartners } from '@/lib/accommodationsAdmin';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

interface PartnerInquiry {
  id: string;
  business_name: string;
  contact_name: string;
  email: string;
  phone: string | null;
  category: string;
  state_code: string;
  city_destination: string;
  message: string | null;
  status: 'new' | 'reviewed' | 'approved';
  created_at: string;
}

const PARTNER_STORAGE_KEY = 'tripnest_partner_inquiries_v1';

export default function AdminPage() {
  const {
    backendMode,
    user,
    destinations,
    upsertDestination,
    deleteDestination,
    toggleDestinationStatus,
    fetchDestinationImages,
    addDestinationImage,
    deleteDestinationImage,
    logAdminAudit,
  } = useApp();

  const [activeTab, setActiveTab] = useState<
    'destinations' | 'accommodations' | 'partners_directory' | 'partners' | 'audit'
  >('destinations');
  const [partnerRecords, setPartnerRecords] = useState<PartnerRecord[]>([]);
  const [inquiries, setInquiries] = useState<PartnerInquiry[]>([]);
  const [inquiriesSource, setInquiriesSource] = useState<'supabase' | 'local' | 'error'>('local');
  const [inquiriesError, setInquiriesError] = useState<string | null>(null);
  const [loadingInquiries, setLoadingInquiries] = useState(false);

  const [banner, setBanner] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PublishedStatus>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingDest, setEditingDest] = useState<Destination | null>(null);
  const [imagesDest, setImagesDest] = useState<Destination | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Destination | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const canManage = backendMode === 'demo' || Boolean(user?.isAdmin);
  const isSuperAdmin = backendMode === 'demo' || user?.adminRole === 'admin';

  const notify = useCallback((text: string, tone: 'success' | 'error') => {
    setBanner({ text, tone });
  }, []);

  // Ensure editors never stay stuck on super-admin-only tabs
  useEffect(() => {
    if (
      !isSuperAdmin &&
      (activeTab === 'partners' || activeTab === 'partners_directory' || activeTab === 'audit')
    ) {
      setActiveTab('destinations');
    }
  }, [isSuperAdmin, activeTab]);

  // Preload private partners for super-admin's accommodation linking dropdown
  useEffect(() => {
    if (!isSuperAdmin || !isSupabaseConfigured || user?.adminRole !== 'admin') {
      setPartnerRecords([]);
      return;
    }
    void fetchPartners().then((res) => {
      if (res.ok && res.data) setPartnerRecords(res.data);
    });
  }, [isSuperAdmin, user?.adminRole]);

  const loadLocalInquiries = useCallback((): PartnerInquiry[] => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = JSON.parse(window.localStorage.getItem(PARTNER_STORAGE_KEY) || '[]') as Array<
        Partial<PartnerInquiry>
      >;
      return raw
        .map((item, idx) => ({
          id: item.id ?? `local-${idx}-${item.created_at ?? Date.now()}`,
          business_name: item.business_name ?? 'Unnamed Business',
          contact_name: item.contact_name ?? '',
          email: item.email ?? '',
          phone: item.phone ?? null,
          category: item.category ?? 'other',
          state_code: item.state_code ?? 'WB',
          city_destination: item.city_destination ?? '',
          message: item.message ?? null,
          status: item.status ?? 'new',
          created_at: item.created_at ?? new Date().toISOString(),
        }))
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
    } catch {
      return [];
    }
  }, []);

  const fetchInquiries = useCallback(async () => {
    if (!isSuperAdmin) {
      setInquiries([]);
      setInquiriesError(null);
      return;
    }
    setLoadingInquiries(true);
    setInquiriesError(null);
    try {
      const client = getSupabaseClient();
      if (client && isSupabaseConfigured && user?.adminRole === 'admin') {
        const { data, error } = await client
          .from('partner_inquiries')
          .select('*')
          .order('created_at', { ascending: false });
        if (error) {
          setInquiriesSource('error');
          setInquiriesError(error.message);
          setInquiries([]);
          return;
        }
        setInquiries((data ?? []) as PartnerInquiry[]);
        setInquiriesSource('supabase');
        return;
      }
      setInquiriesSource('local');
      setInquiries(loadLocalInquiries());
    } finally {
      setLoadingInquiries(false);
    }
  }, [isSuperAdmin, user?.adminRole, loadLocalInquiries]);

  useEffect(() => {
    void fetchInquiries();
  }, [fetchInquiries]);

  const updateInquiryStatus = async (id: string, status: PartnerInquiry['status']) => {
    if (!isSuperAdmin) {
      notify('Only super-admin accounts can modify partner inquiries.', 'error');
      return;
    }
    const client = getSupabaseClient();
    if (inquiriesSource === 'supabase' && client && isSupabaseConfigured) {
      const { data: updatedRows, error } = await client
        .from('partner_inquiries')
        .update({ status })
        .eq('id', id)
        .select('id');
      if (error) {
        notify(`Could not update inquiry status: ${error.message}`, 'error');
        return;
      }
      if (!updatedRows || updatedRows.length === 0) {
        notify('Inquiry was not updated (permission denied or record not found).', 'error');
        return;
      }
      const auditRes = await logAdminAudit('partner_inquiry.status_update', 'partner_inquiry', id, {
        status,
      });
      if (!auditRes.ok) {
        setInquiries((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item)));
        notify(
          `Updated inquiry status to "${status}", but audit log write failed: ${auditRes.error}`,
          'error'
        );
        return;
      }
    } else if (typeof window !== 'undefined') {
      const next = inquiries.map((item) => (item.id === id ? { ...item, status } : item));
      window.localStorage.setItem(PARTNER_STORAGE_KEY, JSON.stringify(next));
    }
    setInquiries((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item)));
    notify(`Updated inquiry status to "${status}".`, 'success');
  };

  const deleteInquiry = async (id: string) => {
    if (!isSuperAdmin) {
      notify('Only super-admin accounts can delete partner inquiries.', 'error');
      return;
    }
    const target = inquiries.find((item) => item.id === id);
    const client = getSupabaseClient();
    if (inquiriesSource === 'supabase' && client && isSupabaseConfigured) {
      const { data: deletedRows, error } = await client
        .from('partner_inquiries')
        .delete()
        .eq('id', id)
        .select('id');
      if (error) {
        notify(`Could not delete inquiry: ${error.message}`, 'error');
        return;
      }
      if (!deletedRows || deletedRows.length === 0) {
        notify('Inquiry was not deleted (permission denied or record not found).', 'error');
        return;
      }
      const auditRes = await logAdminAudit('partner_inquiry.delete', 'partner_inquiry', id, {
        business_name: target?.business_name,
      });
      if (!auditRes.ok) {
        setInquiries((prev) => prev.filter((item) => item.id !== id));
        notify(`Removed partner inquiry, but audit log write failed: ${auditRes.error}`, 'error');
        return;
      }
    } else if (typeof window !== 'undefined') {
      const next = inquiries.filter((item) => item.id !== id);
      window.localStorage.setItem(PARTNER_STORAGE_KEY, JSON.stringify(next));
    }
    setInquiries((prev) => prev.filter((item) => item.id !== id));
    notify('Removed partner inquiry.', 'success');
  };

  const handleToggleStatus = async (dest: Destination) => {
    setTogglingId(dest.id);
    try {
      const res = await toggleDestinationStatus(dest.id);
      if (!res.ok) {
        notify(`Failed to update "${dest.name}": ${res.error ?? 'Unknown error'}`, 'error');
        return;
      }
      const nextLabel = dest.publishedStatus === 'published' ? 'Draft' : 'Published';
      notify(`Updated "${dest.name}" status to ${nextLabel}.`, 'success');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteDestination(deleteTarget.id);
      if (!res.ok) {
        notify(`Could not delete "${deleteTarget.name}": ${res.error ?? 'Unknown error'}`, 'error');
        return;
      }
      notify(`Deleted destination "${deleteTarget.name}".`, 'success');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const filteredDestinations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return destinations.filter((d) => {
      if (statusFilter !== 'all' && d.publishedStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.stateName.toLowerCase().includes(q) ||
        d.categoryName.toLowerCase().includes(q) ||
        d.slug.toLowerCase().includes(q)
      );
    });
  }, [destinations, searchQuery, statusFilter]);

  // Keep modal target in sync when cover image changes
  const activeImagesDest = useMemo(() => {
    if (!imagesDest) return null;
    return destinations.find((d) => d.id === imagesDest.id) ?? imagesDest;
  }, [imagesDest, destinations]);

  const newPartnerCount = inquiries.filter((i) => i.status === 'new').length;
  const publishedCount = destinations.filter((d) => d.publishedStatus === 'published').length;
  const draftOrArchivedCount = destinations.filter((d) => d.publishedStatus !== 'published').length;
  const attractionCount = destinations.reduce((sum, d) => sum + d.attractions.length, 0);

  const roleBadgeLabel =
    backendMode === 'demo'
      ? 'Demo CMS Preview'
      : user?.adminRole === 'admin'
        ? 'Admin · Full Access'
        : user?.adminRole === 'editor'
          ? 'Editor · Content Only'
          : 'Restricted Access';

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-forest p-6 text-white sm:flex-row sm:items-end sm:p-8">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">
            <ShieldCheck className="h-3.5 w-3.5 text-amber" />
            {roleBadgeLabel}
          </span>
          <h1 className="font-display mt-2 text-3xl font-bold sm:text-4xl">
            Admin &amp; Content Management
          </h1>
          <p className="mt-1.5 text-sm text-sand/85">
            {user?.adminRole === 'editor'
              ? 'Manage destinations, publication status, and licensed imagery. Role, partner, and audit records are restricted to super-admins.'
              : 'Manage curated destinations, licensed imagery, publication status, partner inquiries, and audit logs.'}
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => {
              setEditingDest(null);
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber px-4 py-2.5 text-sm font-bold text-forest-dark hover:brightness-105"
          >
            <Plus className="h-4 w-4" />
            Add Destination
          </button>
        )}
      </div>

      {!canManage && (
        <div className="mt-6 rounded-2xl border border-amber/50 bg-amber-soft p-5 text-sm text-forest-dark">
          Admin actions are restricted to authorized accounts in <code>public.admin_roles</code>.{' '}
          <Link href="/auth" className="font-bold underline">
            Sign in with an admin account
          </Link>
          .
        </div>
      )}

      {/* Metrics */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-line bg-white p-5">
          <p className="text-xs font-medium text-ink-muted">Published Destinations</p>
          <p className="mt-1 text-3xl font-extrabold text-forest">{publishedCount}</p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-5">
          <p className="text-xs font-medium text-ink-muted">Draft / Archived</p>
          <p className="mt-1 text-3xl font-extrabold text-amber">{draftOrArchivedCount}</p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-5">
          <p className="text-xs font-medium text-ink-muted">Curated Attractions</p>
          <p className="mt-1 text-3xl font-extrabold text-forest">{attractionCount}</p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-5">
          <p className="text-xs font-medium text-ink-muted">Partner Inquiries</p>
          {isSuperAdmin ? (
            <p className="mt-1 text-3xl font-extrabold text-forest">
              {inquiries.length}
              {newPartnerCount > 0 && (
                <span className="ml-2 rounded-full bg-amber px-2 py-0.5 align-middle text-[11px] font-bold text-forest-dark">
                  {newPartnerCount} new
                </span>
              )}
            </p>
          ) : (
            <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-ink-muted">
              <ShieldAlert className="h-3.5 w-3.5 text-amber" />
              Super-admin only
            </p>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('destinations')}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeTab === 'destinations'
              ? 'bg-forest text-white shadow-sm'
              : 'border border-line bg-white text-forest hover:bg-sage'
          }`}
        >
          Destinations ({destinations.length})
        </button>

        {canManage && (
          <button
            type="button"
            onClick={() => setActiveTab('accommodations')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === 'accommodations'
                ? 'bg-forest text-white shadow-sm'
                : 'border border-line bg-white text-forest hover:bg-sage'
            }`}
          >
            <BedDouble className="h-3.5 w-3.5" />
            Accommodations
          </button>
        )}

        {isSuperAdmin && (
          <>
            <button
              type="button"
              onClick={() => setActiveTab('partners_directory')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                activeTab === 'partners_directory'
                  ? 'bg-forest text-white shadow-sm'
                  : 'border border-line bg-white text-forest hover:bg-sage'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              Partners ({partnerRecords.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('partners')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                activeTab === 'partners'
                  ? 'bg-forest text-white shadow-sm'
                  : 'border border-line bg-white text-forest hover:bg-sage'
              }`}
            >
              <Handshake className="h-3.5 w-3.5" />
              Partner Inquiries ({inquiries.length})
              {newPartnerCount > 0 && (
                <span className="rounded-full bg-amber px-1.5 py-0.5 text-[10px] font-extrabold text-forest-dark">
                  {newPartnerCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('audit')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                activeTab === 'audit'
                  ? 'bg-forest text-white shadow-sm'
                  : 'border border-line bg-white text-forest hover:bg-sage'
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" />
              Audit Logs
            </button>
          </>
        )}
      </div>

      {/* Status / Error Banner */}
      {banner && (
        <div
          className={`mt-5 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-semibold ${
            banner.tone === 'error'
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          <span className="flex items-center gap-2">
            {banner.tone === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            {banner.text}
          </span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-[11px] underline opacity-75 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Tab Content */}
      {activeTab === 'audit' ? (
        <AuditLogsTab isSuperAdmin={isSuperAdmin} backendMode={backendMode} />
      ) : activeTab === 'accommodations' ? (
        <AccommodationsTab
          destinations={destinations}
          partners={partnerRecords}
          canManage={canManage}
          isSuperAdmin={isSuperAdmin}
          onNotify={notify}
        />
      ) : activeTab === 'partners_directory' ? (
        <PartnersTab
          isSuperAdmin={isSuperAdmin}
          onNotify={notify}
          onPartnersChanged={setPartnerRecords}
        />
      ) : activeTab === 'partners' ? (
        <div className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-ink-muted">
              {inquiriesSource === 'supabase'
                ? 'Showing live inquiries from public.partner_inquiries (super-admin only).'
                : inquiriesSource === 'error'
                  ? 'Could not load inquiries from Supabase.'
                  : 'Showing demo inquiries stored in this browser.'}
            </p>
            <button
              type="button"
              onClick={() => void fetchInquiries()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-forest hover:bg-sage"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingInquiries ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {inquiriesError && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Supabase error: {inquiriesError}</span>
            </div>
          )}

          {!isSuperAdmin ? (
            <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center text-sm text-ink-muted">
              Partner inquiries are restricted to super-admin accounts.
            </div>
          ) : inquiries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center">
              <Handshake className="mx-auto h-10 w-10 text-amber" />
              <p className="mt-3 text-base font-bold text-forest">No partner inquiries yet</p>
              <p className="mt-1 text-sm text-ink-muted">
                Share{' '}
                <Link href="/partner" className="font-semibold text-forest underline">
                  /partner
                </Link>{' '}
                with homestays, boutique hotels, and local operators.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {inquiries.map((inq) => (
                <div
                  key={inq.id}
                  className="flex flex-col justify-between rounded-2xl border border-line bg-white p-5 shadow-sm"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-sage px-2.5 py-0.5 text-[11px] font-bold capitalize text-forest">
                        {inq.category} · {inq.city_destination}, {inq.state_code}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                          inq.status === 'approved'
                            ? 'bg-emerald-50 text-emerald-800'
                            : inq.status === 'reviewed'
                              ? 'bg-sky-50 text-sky-800'
                              : 'bg-amber-soft text-forest-dark'
                        }`}
                      >
                        {inq.status}
                      </span>
                    </div>
                    <h3 className="mt-3 text-lg font-bold text-forest">{inq.business_name}</h3>
                    <p className="text-xs font-medium text-ink-muted">
                      Contact: <strong className="text-ink">{inq.contact_name}</strong> ·{' '}
                      {new Date(inq.created_at).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-3 text-xs">
                      <a
                        href={`mailto:${inq.email}`}
                        className="inline-flex items-center gap-1 font-semibold text-forest hover:underline"
                      >
                        <Mail className="h-3.5 w-3.5 text-amber" />
                        {inq.email}
                      </a>
                      {inq.phone && (
                        <a
                          href={`tel:${inq.phone}`}
                          className="inline-flex items-center gap-1 font-semibold text-forest hover:underline"
                        >
                          <Phone className="h-3.5 w-3.5 text-amber" />
                          {inq.phone}
                        </a>
                      )}
                    </div>
                    {inq.message && (
                      <p className="mt-3 rounded-xl bg-sand/60 p-3 text-xs leading-relaxed text-ink-muted">
                        {inq.message}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3">
                    <div className="flex flex-wrap gap-1.5">
                      {(['new', 'reviewed', 'approved'] as PartnerInquiry['status'][]).map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={inq.status === st}
                          onClick={() => void updateInquiryStatus(inq.id, st)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold capitalize transition ${
                            inq.status === st
                              ? 'bg-forest text-white'
                              : 'border border-line bg-white text-forest hover:bg-sage'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteInquiry(inq.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                      title="Delete inquiry"
                    >
                      <Trash2 className="h-3 w-3" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {/* Search & Filter bar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search destinations, states, or categories..."
                className="w-full rounded-xl border border-line bg-white py-2 pl-9 pr-3 text-xs focus:border-forest focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'published', 'draft', 'archived'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                    statusFilter === status
                      ? 'bg-forest text-white'
                      : 'border border-line bg-white text-forest hover:bg-sage'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-line text-left text-sm">
                <thead className="bg-sage text-xs font-semibold uppercase tracking-wider text-forest">
                  <tr>
                    <th className="px-4 py-3">Destination</th>
                    <th className="px-4 py-3">State</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Indicative Budget</th>
                    <th className="px-4 py-3">Attractions</th>
                    <th className="px-4 py-3">Last Checked</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {filteredDestinations.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-xs text-ink-muted">
                        No destinations match your current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredDestinations.map((dest) => (
                      <tr key={dest.id} className="hover:bg-sand/40">
                        <td className="px-4 py-3">
                          <Link
                            href={`/destinations/${dest.slug}`}
                            className="font-semibold text-forest hover:underline"
                          >
                            {dest.name}
                          </Link>
                          <div className="flex items-center gap-1.5 text-[10px] text-ink-muted">
                            <span className="font-mono">{dest.slug}</span>
                            {dest.isFeatured && (
                              <span className="rounded bg-amber-soft px-1.5 py-0.5 font-bold text-forest-dark">
                                Featured
                              </span>
                            )}
                            {dest.isHiddenGem && (
                              <span className="rounded bg-sage px-1.5 py-0.5 font-bold text-forest">
                                Gem
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-ink-muted">{dest.stateName}</td>
                        <td className="px-4 py-3 text-ink-muted">{dest.categoryName}</td>
                        <td className="px-4 py-3 text-xs font-medium text-ink">
                          {formatINR(dest.budgetMin)} – {formatINR(dest.budgetMax)}
                        </td>
                        <td className="px-4 py-3 text-ink-muted">{dest.attractions.length}</td>
                        <td className="px-4 py-3 text-xs text-ink-muted">{dest.lastCheckedAt}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                              dest.publishedStatus === 'published'
                                ? 'bg-emerald-50 text-emerald-800'
                                : dest.publishedStatus === 'archived'
                                  ? 'bg-stone-100 text-stone-700'
                                  : 'bg-amber-soft text-forest-dark'
                            }`}
                          >
                            {dest.publishedStatus === 'published' ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : dest.publishedStatus === 'archived' ? (
                              <Archive className="h-3 w-3" />
                            ) : (
                              <EyeOff className="h-3 w-3" />
                            )}
                            {dest.publishedStatus}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {canManage ? (
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingDest(dest);
                                  setFormOpen(true);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold text-forest hover:bg-sage"
                                title="Edit destination"
                              >
                                <Pencil className="h-3 w-3" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setImagesDest(dest)}
                                className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold text-forest hover:bg-sage"
                                title="Manage images"
                              >
                                <Images className="h-3 w-3" />
                                Images
                              </button>
                              <button
                                type="button"
                                disabled={togglingId === dest.id}
                                onClick={() => void handleToggleStatus(dest)}
                                className="rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold text-forest hover:bg-sage disabled:opacity-50"
                              >
                                {togglingId === dest.id
                                  ? '...'
                                  : dest.publishedStatus === 'published'
                                    ? 'Unpublish'
                                    : 'Publish'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(dest)}
                                className="inline-flex items-center rounded-lg border border-red-200 bg-white px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                                title="Delete destination"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-ink-muted">—</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Destination Modal */}
      <DestinationFormModal
        open={formOpen}
        initialDestination={editingDest}
        onClose={() => {
          setFormOpen(false);
          setEditingDest(null);
        }}
        onSave={upsertDestination}
        onSaved={(saved, mode) =>
          notify(
            mode === 'create'
              ? `Created destination "${saved.name}" (${saved.publishedStatus}).`
              : `Saved changes to "${saved.name}".`,
            'success'
          )
        }
      />

      {/* Image Gallery Manager Modal */}
      <DestinationImagesModal
        destination={activeImagesDest}
        onClose={() => setImagesDest(null)}
        fetchImages={fetchDestinationImages}
        addImage={addDestinationImage}
        deleteImage={deleteDestinationImage}
        onSetCover={upsertDestination}
        onNotify={notify}
      />

      {/* Delete Confirmation Dialog */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl border border-line bg-white p-6 shadow-2xl">
            <h3 className="font-display text-xl font-bold text-forest">
              Delete &ldquo;{deleteTarget.name}&rdquo;?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">
              This permanently removes the destination and its attractions/gallery records from
              Supabase. If any user&apos;s saved trip references this destination, deletion will be
              blocked safely — set its status to <strong>Archived</strong> instead.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-line bg-white px-4 py-2 text-xs font-semibold text-forest hover:bg-sage"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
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
