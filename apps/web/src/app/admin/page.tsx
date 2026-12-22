'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  EyeOff,
  Handshake,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { SEED_CATEGORIES, SEED_STATES, formatINR, type Destination } from '@tripnest/shared';
import { useApp } from '@/components/AppProvider';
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
  const { backendMode, user, destinations, upsertDestination, toggleDestinationStatus } = useApp();
  const [activeTab, setActiveTab] = useState<'destinations' | 'partners'>('destinations');
  const [showForm, setShowForm] = useState(false);
  const [inquiries, setInquiries] = useState<PartnerInquiry[]>([]);
  const [inquiriesSource, setInquiriesSource] = useState<'supabase' | 'local' | 'missing'>('local');
  const [loadingInquiries, setLoadingInquiries] = useState(false);

  const [name, setName] = useState('');
  const [stateCode, setStateCode] = useState('WB');
  const [categorySlug, setCategorySlug] = useState('hill-stations');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [bestTime, setBestTime] = useState('October to March');
  const [budgetMin, setBudgetMin] = useState(6500);
  const [budgetMax, setBudgetMax] = useState(14500);
  const [daysMin, setDaysMin] = useState(2);
  const [daysMax, setDaysMax] = useState(3);
  const [isHiddenGem, setIsHiddenGem] = useState(true);
  const [message, setMessage] = useState('');

  const canManage = backendMode === 'demo' || Boolean(user?.isAdmin);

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
    if (!canManage) {
      setInquiries([]);
      return;
    }
    setLoadingInquiries(true);
    try {
      const client = getSupabaseClient();
      if (client && isSupabaseConfigured && user?.isAdmin) {
        const { data, error } = await client
          .from('partner_inquiries')
          .select('*')
          .order('created_at', { ascending: false });
        if (!error && data) {
          setInquiries(data as PartnerInquiry[]);
          setInquiriesSource('supabase');
          return;
        }
        setInquiriesSource('missing');
        setInquiries(loadLocalInquiries());
        return;
      }
      setInquiriesSource('local');
      setInquiries(loadLocalInquiries());
    } finally {
      setLoadingInquiries(false);
    }
  }, [canManage, user?.isAdmin, loadLocalInquiries]);

  useEffect(() => {
    void fetchInquiries();
  }, [fetchInquiries]);

  const updateInquiryStatus = async (id: string, status: PartnerInquiry['status']) => {
    const client = getSupabaseClient();
    if (inquiriesSource === 'supabase' && client && isSupabaseConfigured) {
      const { error } = await client.from('partner_inquiries').update({ status }).eq('id', id);
      if (error) {
        setMessage(`Could not update status: ${error.message}`);
        return;
      }
    } else if (typeof window !== 'undefined') {
      const next = inquiries.map((item) => (item.id === id ? { ...item, status } : item));
      window.localStorage.setItem(PARTNER_STORAGE_KEY, JSON.stringify(next));
    }
    setInquiries((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item)));
    setMessage(`Updated inquiry status to "${status}".`);
  };

  const deleteInquiry = async (id: string) => {
    const client = getSupabaseClient();
    if (inquiriesSource === 'supabase' && client && isSupabaseConfigured) {
      const { error } = await client.from('partner_inquiries').delete().eq('id', id);
      if (error) {
        setMessage(`Could not delete inquiry: ${error.message}`);
        return;
      }
    } else if (typeof window !== 'undefined') {
      const next = inquiries.filter((item) => item.id !== id);
      window.localStorage.setItem(PARTNER_STORAGE_KEY, JSON.stringify(next));
    }
    setInquiries((prev) => prev.filter((item) => item.id !== id));
    setMessage('Removed partner inquiry.');
  };

  const newPartnerCount = inquiries.filter((i) => i.status === 'new').length;

  const publishedCount = destinations.filter((d) => d.publishedStatus === 'published').length;
  const draftCount = destinations.filter((d) => d.publishedStatus !== 'published').length;
  const attractionCount = destinations.reduce((sum, d) => sum + d.attractions.length, 0);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const state = SEED_STATES.find((s) => s.stateCode === stateCode) ?? SEED_STATES[0];
    const cat = SEED_CATEGORIES.find((c) => c.slug === categorySlug) ?? SEED_CATEGORIES[0];
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const newDest: Destination = {
      id: `dest-${slug}-${Date.now().toString(36)}`,
      stateId: state.id,
      stateCode: state.stateCode,
      stateName: state.stateName,
      categoryId: cat.id,
      categorySlug: cat.slug,
      categoryName: cat.categoryName,
      name: name.trim(),
      slug,
      tagline: tagline.trim() || `Explore the peaceful charm of ${name.trim()}`,
      description:
        description.trim() ||
        `Curated destination added via TripNest Admin CMS. Add verified attractions, permit advisories, and licensed imagery before publishing.`,
      bestTime: bestTime.trim(),
      bestMonths: [10, 11, 12, 1, 2, 3],
      budgetMin: Math.max(0, budgetMin),
      budgetMax: Math.max(budgetMin, budgetMax),
      recommendedDaysMin: Math.max(1, daysMin),
      recommendedDaysMax: Math.max(daysMin, daysMax),
      latitude: 25.5,
      longitude: 88.5,
      coverImage: state.heroImage,
      coverImageSource: 'TripNest State Editorial Fallback (Update with licensed photo)',
      travelTips: ['Confirm local transit timings and seasonal weather advisories.'],
      lastCheckedAt: new Date().toISOString().slice(0, 10),
      travelStyles: ['nature', 'balanced'],
      nearestHub: `${state.stateName} regional hub`,
      isFeatured: false,
      isHiddenGem,
      publishedStatus: 'draft',
      attractions: [],
    };

    await upsertDestination(newDest);
    setName('');
    setTagline('');
    setDescription('');
    setShowForm(false);
    setMessage(`Added "${newDest.name}" as Draft. Review and click Publish when ready.`);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-forest p-6 text-white sm:flex-row sm:items-end sm:p-8">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">
            <ShieldCheck className="h-3.5 w-3.5 text-amber" />
            {backendMode === 'supabase' ? 'Supabase Role-Protected CMS' : 'Demo CMS Preview'}
          </span>
          <h1 className="font-display mt-2 text-3xl font-bold sm:text-4xl">
            Admin &amp; Content Management
          </h1>
          <p className="mt-1.5 text-sm text-sand/85">
            Manage curated destinations, publication status, last-checked dates, and image source
            records.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber px-4 py-2.5 text-sm font-bold text-forest-dark hover:brightness-105"
          >
            <Plus className="h-4 w-4" />
            {showForm ? 'Close Form' : 'Add Destination'}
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
          <p className="text-xs font-medium text-ink-muted">Draft / Review</p>
          <p className="mt-1 text-3xl font-extrabold text-amber">{draftCount}</p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-5">
          <p className="text-xs font-medium text-ink-muted">Curated Attractions</p>
          <p className="mt-1 text-3xl font-extrabold text-forest">{attractionCount}</p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-5">
          <p className="text-xs font-medium text-ink-muted">Partner Inquiries</p>
          <p className="mt-1 text-3xl font-extrabold text-forest">
            {inquiries.length}
            {newPartnerCount > 0 && (
              <span className="ml-2 rounded-full bg-amber px-2 py-0.5 align-middle text-[11px] font-bold text-forest-dark">
                {newPartnerCount} new
              </span>
            )}
          </p>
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
      </div>

      {message && (
        <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          {message}
        </div>
      )}

      {showForm && canManage && (
        <form
          onSubmit={handleAdd}
          className="mt-6 rounded-2xl border border-line bg-white p-6 shadow-sm"
        >
          <h2 className="text-lg font-bold text-forest">Create Draft Destination</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3 text-sm">
            <input
              required
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Destination name (e.g., Zuluk)"
              className="rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
            />
            <select
              value={stateCode}
              onChange={(e) => setStateCode(e.target.value)}
              className="rounded-xl border border-line bg-white px-3 py-2 focus:border-forest focus:outline-none"
            >
              {SEED_STATES.map((s) => (
                <option key={s.stateCode} value={s.stateCode}>
                  {s.stateName}
                </option>
              ))}
            </select>
            <select
              value={categorySlug}
              onChange={(e) => setCategorySlug(e.target.value)}
              className="rounded-xl border border-line bg-white px-3 py-2 focus:border-forest focus:outline-none"
            >
              {SEED_CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.categoryName}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="Short tagline"
              className="rounded-xl border border-line px-3 py-2 sm:col-span-2 focus:border-forest focus:outline-none"
            />
            <input
              type="text"
              value={bestTime}
              onChange={(e) => setBestTime(e.target.value)}
              placeholder="Best season"
              className="rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
            />
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Overview description..."
              className="rounded-xl border border-line px-3 py-2 sm:col-span-3 focus:border-forest focus:outline-none"
            />
            <input
              type="number"
              value={budgetMin}
              onChange={(e) => setBudgetMin(Number(e.target.value))}
              placeholder="Min budget ₹"
              className="rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
            />
            <input
              type="number"
              value={budgetMax}
              onChange={(e) => setBudgetMax(Number(e.target.value))}
              placeholder="Max budget ₹"
              className="rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
            />
            <div className="flex items-center gap-3">
              <input
                type="number"
                min={1}
                value={daysMin}
                onChange={(e) => setDaysMin(Number(e.target.value))}
                className="w-20 rounded-xl border border-line px-3 py-2 text-sm"
                title="Min days"
              />
              <span className="text-xs text-ink-muted">to</span>
              <input
                type="number"
                min={1}
                value={daysMax}
                onChange={(e) => setDaysMax(Number(e.target.value))}
                className="w-20 rounded-xl border border-line px-3 py-2 text-sm"
                title="Max days"
              />
              <span className="text-xs text-ink-muted">days</span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs font-medium text-forest">
              <input
                type="checkbox"
                checked={isHiddenGem}
                onChange={(e) => setIsHiddenGem(e.target.checked)}
                className="accent-forest"
              />
              Mark as Hidden Gem
            </label>
            <button
              type="submit"
              className="rounded-xl bg-forest px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest-light"
            >
              Save Draft Destination
            </button>
          </div>
        </form>
      )}

      {/* Tab Content */}
      {activeTab === 'partners' ? (
        <div className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-ink-muted">
              {inquiriesSource === 'supabase'
                ? 'Showing live inquiries from public.partner_inquiries.'
                : inquiriesSource === 'missing'
                  ? 'Table public.partner_inquiries not found yet — run supabase/partners.sql in Supabase SQL Editor. Showing browser preview inquiries.'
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

          {!canManage ? (
            <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center text-sm text-ink-muted">
              Sign in with an admin account to view and manage partner inquiries.
            </div>
          ) : inquiries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center">
              <Handshake className="mx-auto h-10 w-10 text-amber" />
              <p className="mt-3 text-base font-bold text-forest">No partner inquiries yet</p>
              <p className="mt-1 text-sm text-ink-muted">
                Share <Link href="/partner" className="font-semibold text-forest underline">/partner</Link> with homestays, boutique hotels, and local operators.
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
      <div className="mt-8 overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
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
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {destinations.map((dest) => (
                <tr key={dest.id} className="hover:bg-sand/40">
                  <td className="px-4 py-3 font-semibold text-forest">
                    <Link href={`/destinations/${dest.slug}`} className="hover:underline">
                      {dest.name}
                    </Link>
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
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        dest.publishedStatus === 'published'
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-amber-soft text-forest-dark'
                      }`}
                    >
                      {dest.publishedStatus === 'published' ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <EyeOff className="h-3 w-3" />
                      )}
                      {dest.publishedStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {canManage ? (
                      <button
                        type="button"
                        onClick={() => void toggleDestinationStatus(dest.id)}
                        className="rounded-lg border border-line px-2.5 py-1 text-xs font-semibold text-forest hover:bg-sage"
                      >
                        {dest.publishedStatus === 'published' ? 'Unpublish' : 'Publish'}
                      </button>
                    ) : (
                      <span className="text-xs text-ink-muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </div>
  );
}
