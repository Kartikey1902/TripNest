'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ExternalLink,
  Heart,
  Lock,
  MessageSquareHeart,
  Play,
  Plus,
  Star,
  Video,
  X,
} from 'lucide-react';
import {
  SEED_FEEDBACK_POSTS,
  SEED_TRAVEL_VLOGS,
  detectVideoPlatform,
  extractYouTubeEmbedUrl,
  type FeedbackPost,
  type TravelVlog,
} from '@tripnest/shared';
import { useApp } from '@/components/AppProvider';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

const STORAGE_KEYS = {
  feedback: 'tripnest_community_feedback_v1',
  vlogs: 'tripnest_community_vlogs_v1',
  likedVlogs: 'tripnest_liked_vlogs_v1',
};

function CommunityContent() {
  const searchParams = useSearchParams();
  const { destinations, user } = useApp();

  const initialTab = searchParams.get('tab') === 'vlogs' ? 'vlogs' : 'feedback';
  const initialDest = searchParams.get('destination') ?? '';

  const [tab, setTab] = useState<'feedback' | 'vlogs'>(initialTab);
  const [destFilter, setDestFilter] = useState(initialDest);
  const [feedbackList, setFeedbackList] = useState<FeedbackPost[]>(SEED_FEEDBACK_POSTS);
  const [vlogs, setVlogs] = useState<TravelVlog[]>(SEED_TRAVEL_VLOGS);
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [activeVlog, setActiveVlog] = useState<TravelVlog | null>(null);
  const [showSubmit, setShowSubmit] = useState(false);

  // Feedback form
  const [fbDestSlug, setFbDestSlug] = useState(initialDest || 'darjeeling');
  const [fbRating, setFbRating] = useState(5);
  const [fbTitle, setFbTitle] = useState('');
  const [fbMessage, setFbMessage] = useState('');
  const [fbMonth, setFbMonth] = useState('December 2026');

  // Vlog form
  const [vlDestSlug, setVlDestSlug] = useState(initialDest || 'darjeeling');
  const [vlTitle, setVlTitle] = useState('');
  const [vlDesc, setVlDesc] = useState('');
  const [vlUrl, setVlUrl] = useState('');
  const [vlDuration, setVlDuration] = useState('5:00');
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    try {
      const savedLikes = window.localStorage.getItem(STORAGE_KEYS.likedVlogs);
      if (savedLikes) setLikedIds(JSON.parse(savedLikes) as string[]);
      const localFb = window.localStorage.getItem(STORAGE_KEYS.feedback);
      const localVl = window.localStorage.getItem(STORAGE_KEYS.vlogs);
      if (localFb) {
        const parsed = JSON.parse(localFb) as FeedbackPost[];
        if (parsed.length > 0) setFeedbackList(parsed);
      }
      if (localVl) {
        const parsed = JSON.parse(localVl) as TravelVlog[];
        if (parsed.length > 0) setVlogs(parsed);
      }
    } catch {
      // ignore storage errors
    }

    const loadRemote = async () => {
      const client = getSupabaseClient();
      if (!client || !isSupabaseConfigured) return;

      const { data: fbRows } = await client
        .from('feedback_posts')
        .select('*')
        .order('created_at', { ascending: false });

      if (fbRows && fbRows.length > 0) {
        setFeedbackList([
          ...fbRows.map((r) => ({
            id: String(r.id),
            userId: r.user_id ? String(r.user_id) : undefined,
            authorName: String(r.author_name),
            destinationSlug: String(r.destination_slug),
            destinationName: String(r.destination_name),
            rating: Number(r.rating),
            title: String(r.title),
            message: String(r.message),
            tripMonth: r.trip_month ? String(r.trip_month) : undefined,
            createdAt: String(r.created_at),
          })),
          ...SEED_FEEDBACK_POSTS,
        ]);
      }

      const { data: vlogRows } = await client
        .from('travel_vlogs')
        .select('*')
        .order('created_at', { ascending: false });

      if (vlogRows && vlogRows.length > 0) {
        setVlogs([
          ...vlogRows.map((r) => ({
            id: String(r.id),
            userId: r.user_id ? String(r.user_id) : undefined,
            creatorName: String(r.creator_name),
            destinationSlug: String(r.destination_slug),
            destinationName: String(r.destination_name),
            title: String(r.title),
            description: String(r.description),
            videoUrl: String(r.video_url),
            platform: (r.platform as TravelVlog['platform']) ?? 'youtube',
            durationLabel: String(r.duration_label ?? '4:30'),
            thumbnailUrl: String(r.thumbnail_url ?? '/images/hero-eastern-india.jpg'),
            likesCount: Number(r.likes_count ?? 0),
            createdAt: String(r.created_at),
          })),
          ...SEED_TRAVEL_VLOGS,
        ]);
      }
    };

    void loadRemote();
  }, []);

  const filteredFeedback = useMemo(
    () =>
      destFilter
        ? feedbackList.filter((f) => f.destinationSlug === destFilter)
        : feedbackList,
    [feedbackList, destFilter]
  );

  const filteredVlogs = useMemo(
    () => (destFilter ? vlogs.filter((v) => v.destinationSlug === destFilter) : vlogs),
    [vlogs, destFilter]
  );

  const avgRating = useMemo(() => {
    if (filteredFeedback.length === 0) return '0.0';
    const sum = filteredFeedback.reduce((s, f) => s + f.rating, 0);
    return (sum / filteredFeedback.length).toFixed(1);
  }, [filteredFeedback]);

  const toggleLike = (id: string) => {
    setLikedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        window.localStorage.setItem(STORAGE_KEYS.likedVlogs, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setNotice('');
    if (!user) {
      setErrorMsg('Please sign in to post your review.');
      return;
    }
    const dest = destinations.find((d) => d.slug === fbDestSlug);
    if (!dest || !fbTitle.trim() || !fbMessage.trim()) {
      setErrorMsg('Please fill in the destination, title, and feedback message.');
      return;
    }

    const post: FeedbackPost = {
      id: `fb-${Date.now()}`,
      userId: user.id,
      authorName: user.fullName,
      destinationSlug: dest.slug,
      destinationName: dest.name,
      rating: fbRating,
      title: fbTitle.trim(),
      message: fbMessage.trim(),
      tripMonth: fbMonth.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    const client = getSupabaseClient();
    if (client && isSupabaseConfigured) {
      const { data, error } = await client
        .from('feedback_posts')
        .insert({
          user_id: user.id,
          author_name: post.authorName,
          destination_slug: post.destinationSlug,
          destination_name: post.destinationName,
          rating: post.rating,
          title: post.title,
          message: post.message,
          trip_month: post.tripMonth ?? null,
          status: 'published',
        })
        .select('id')
        .single();
      if (!error && data) {
        post.id = String(data.id);
      }
    }

    setFeedbackList((prev) => {
      const next = [post, ...prev];
      try {
        window.localStorage.setItem(STORAGE_KEYS.feedback, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setFbTitle('');
    setFbMessage('');
    setShowSubmit(false);
    setNotice('Thank you! Your feedback has been published to the TripNest community.');
  };

  const handleSubmitVlog = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setNotice('');
    if (!user) {
      setErrorMsg('Please sign in to share a travel vlog.');
      return;
    }
    const dest = destinations.find((d) => d.slug === vlDestSlug);
    if (!dest || !vlTitle.trim() || !vlUrl.trim()) {
      setErrorMsg('Please add a title, destination, and YouTube / Instagram link.');
      return;
    }

    const vlog: TravelVlog = {
      id: `vlog-${Date.now()}`,
      userId: user.id,
      creatorName: user.fullName,
      destinationSlug: dest.slug,
      destinationName: dest.name,
      title: vlTitle.trim(),
      description: vlDesc.trim() || `Traveller vlog featuring ${dest.name}.`,
      videoUrl: vlUrl.trim(),
      platform: detectVideoPlatform(vlUrl),
      durationLabel: vlDuration.trim() || '4:30',
      thumbnailUrl: dest.coverImage,
      likesCount: 1,
      createdAt: new Date().toISOString(),
    };

    const client = getSupabaseClient();
    if (client && isSupabaseConfigured) {
      const { data, error } = await client
        .from('travel_vlogs')
        .insert({
          user_id: user.id,
          creator_name: vlog.creatorName,
          destination_slug: vlog.destinationSlug,
          destination_name: vlog.destinationName,
          title: vlog.title,
          description: vlog.description,
          video_url: vlog.videoUrl,
          platform: vlog.platform,
          duration_label: vlog.durationLabel,
          thumbnail_url: vlog.thumbnailUrl,
          likes_count: 1,
          status: 'published',
        })
        .select('id')
        .single();
      if (!error && data) {
        vlog.id = String(data.id);
      }
    }

    setVlogs((prev) => {
      const next = [vlog, ...prev];
      try {
        window.localStorage.setItem(STORAGE_KEYS.vlogs, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setVlTitle('');
    setVlDesc('');
    setVlUrl('');
    setShowSubmit(false);
    setNotice('Your travel vlog has been added to the showcase!');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-forest p-6 text-white sm:flex-row sm:items-end sm:p-8">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber px-3 py-1 text-xs font-bold text-forest-dark">
            <MessageSquareHeart className="h-3.5 w-3.5" />
            Traveller Community
          </span>
          <h1 className="font-display mt-3 text-3xl font-bold sm:text-4xl">
            Customer Feedback &amp; Travel Vlogs
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-sand/85">
            Real trip stories, honest budget feedback, and short travel vlogs shared by TripNest
            explorers across East &amp; North India.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setErrorMsg('');
            setShowSubmit((v) => !v);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber px-5 py-2.5 text-sm font-bold text-forest-dark hover:brightness-105"
        >
          <Plus className="h-4 w-4" />
          {tab === 'feedback' ? 'Write Feedback' : 'Share a Vlog'}
        </button>
      </div>

      {/* Controls: Tabs + Destination Filter */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-2xl border border-line bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => {
              setTab('feedback');
              setShowSubmit(false);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === 'feedback' ? 'bg-forest text-white' : 'text-ink-muted hover:text-forest'
            }`}
          >
            <Star className="h-3.5 w-3.5" />
            Feedback &amp; Reviews ({feedbackList.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('vlogs');
              setShowSubmit(false);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === 'vlogs' ? 'bg-forest text-white' : 'text-ink-muted hover:text-forest'
            }`}
          >
            <Video className="h-3.5 w-3.5" />
            Travel Vlogs ({vlogs.length})
          </button>
        </div>

        <select
          value={destFilter}
          onChange={(e) => setDestFilter(e.target.value)}
          className="rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-semibold text-forest focus:border-forest focus:outline-none"
        >
          <option value="">All Destinations</option>
          {destinations.map((d) => (
            <option key={d.slug} value={d.slug}>
              {d.name} ({d.stateName})
            </option>
          ))}
        </select>
      </div>

      {notice && (
        <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          {notice}
        </div>
      )}

      {/* Submit Drawer / Card */}
      {showSubmit && (
        <div className="mt-6 rounded-2xl border border-line bg-white p-6 shadow-sm">
          {!user ? (
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-soft text-forest-dark">
                  <Lock className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-forest">
                    Sign in to {tab === 'feedback' ? 'share your feedback' : 'submit a vlog'}
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Guests can read all reviews and watch vlogs freely. Sign in to post your own.
                  </p>
                </div>
              </div>
              <Link
                href="/auth"
                className="rounded-xl bg-forest px-4 py-2.5 text-xs font-bold text-white hover:bg-forest-light"
              >
                Sign In / Create Account
              </Link>
            </div>
          ) : tab === 'feedback' ? (
            <form onSubmit={handleSubmitFeedback} className="space-y-4">
              <h2 className="text-lg font-bold text-forest">Share Your Trip Experience</h2>
              <div className="grid gap-3 sm:grid-cols-3 text-sm">
                <select
                  value={fbDestSlug}
                  onChange={(e) => setFbDestSlug(e.target.value)}
                  className="rounded-xl border border-line bg-white px-3 py-2 focus:border-forest focus:outline-none"
                >
                  {destinations.map((d) => (
                    <option key={d.slug} value={d.slug}>
                      {d.name} ({d.stateName})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={fbMonth}
                  onChange={(e) => setFbMonth(e.target.value)}
                  placeholder="Trip month (e.g., Dec 2026)"
                  className="rounded-xl border border-line px-3 py-2 focus:border-forest focus:outline-none"
                />
                <div className="flex items-center gap-1.5 rounded-xl border border-line px-3 py-2">
                  <span className="mr-1 text-xs font-semibold text-ink-muted">Rating:</span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setFbRating(n)}
                      className="focus:outline-none"
                      aria-label={`${n} stars`}
                    >
                      <Star
                        className={`h-5 w-5 ${
                          n <= fbRating ? 'fill-amber text-amber' : 'text-line'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <input
                required
                type="text"
                value={fbTitle}
                onChange={(e) => setFbTitle(e.target.value)}
                placeholder="Headline (e.g., Amazing 4-day winter escape!)"
                className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm focus:border-forest focus:outline-none"
              />
              <textarea
                required
                rows={3}
                value={fbMessage}
                onChange={(e) => setFbMessage(e.target.value)}
                placeholder="Share what worked well, budget accuracy, or tips for fellow travellers..."
                className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm focus:border-forest focus:outline-none"
              />
              {errorMsg && <p className="text-xs font-semibold text-red-600">{errorMsg}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSubmit(false)}
                  className="rounded-xl border border-line px-4 py-2 text-xs font-semibold text-ink-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-forest px-5 py-2 text-xs font-bold text-white hover:bg-forest-light"
                >
                  Publish Feedback
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSubmitVlog} className="space-y-4">
              <h2 className="text-lg font-bold text-forest">Submit a Travel Vlog</h2>
              <div className="grid gap-3 sm:grid-cols-3 text-sm">
                <select
                  value={vlDestSlug}
                  onChange={(e) => setVlDestSlug(e.target.value)}
                  className="rounded-xl border border-line bg-white px-3 py-2 focus:border-forest focus:outline-none"
                >
                  {destinations.map((d) => (
                    <option key={d.slug} value={d.slug}>
                      {d.name} ({d.stateName})
                    </option>
                  ))}
                </select>
                <input
                  required
                  type="url"
                  value={vlUrl}
                  onChange={(e) => setVlUrl(e.target.value)}
                  placeholder="YouTube or Instagram video URL"
                  className="rounded-xl border border-line px-3 py-2 sm:col-span-2 focus:border-forest focus:outline-none"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_140px] text-sm">
                <input
                  required
                  type="text"
                  value={vlTitle}
                  onChange={(e) => setVlTitle(e.target.value)}
                  placeholder="Vlog title"
                  className="rounded-xl border border-line px-3.5 py-2.5 focus:border-forest focus:outline-none"
                />
                <input
                  type="text"
                  value={vlDuration}
                  onChange={(e) => setVlDuration(e.target.value)}
                  placeholder="Length (e.g. 6:30)"
                  className="rounded-xl border border-line px-3 py-2.5 focus:border-forest focus:outline-none"
                />
              </div>
              <textarea
                rows={2}
                value={vlDesc}
                onChange={(e) => setVlDesc(e.target.value)}
                placeholder="Brief summary of what travellers will see..."
                className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm focus:border-forest focus:outline-none"
              />
              {errorMsg && <p className="text-xs font-semibold text-red-600">{errorMsg}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSubmit(false)}
                  className="rounded-xl border border-line px-4 py-2 text-xs font-semibold text-ink-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-forest px-5 py-2 text-xs font-bold text-white hover:bg-forest-light"
                >
                  Post Vlog
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB 1: FEEDBACK */}
      {tab === 'feedback' && (
        <div className="mt-8 space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-line bg-white p-5">
              <p className="text-xs font-medium text-ink-muted">Average Rating</p>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-3xl font-extrabold text-forest">{avgRating}</span>
                <Star className="h-6 w-6 fill-amber text-amber" />
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-white p-5">
              <p className="text-xs font-medium text-ink-muted">Published Reviews</p>
              <p className="mt-1 text-3xl font-extrabold text-forest">{filteredFeedback.length}</p>
            </div>
            <div className="rounded-2xl border border-amber/40 bg-amber-soft p-5">
              <p className="text-xs font-semibold text-forest-dark">Community Note</p>
              <p className="mt-1 text-xs leading-relaxed text-forest-dark/90">
                Sample starter reviews are included for preview. Real signed-in travellers can post
                new feedback anytime.
              </p>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {filteredFeedback.map((fb) => {
              const initials = fb.authorName
                .split(' ')
                .map((p) => p[0])
                .join('')
                .slice(0, 2)
                .toUpperCase();
              return (
                <article
                  key={fb.id}
                  className="flex flex-col justify-between rounded-2xl border border-line bg-white p-5 shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sage text-xs font-extrabold text-forest">
                          {initials}
                        </span>
                        <div>
                          <p className="text-sm font-bold text-forest">{fb.authorName}</p>
                          <p className="text-[11px] text-ink-muted">
                            {fb.tripMonth ?? 'Verified Traveller'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`h-3.5 w-3.5 ${
                              n <= fb.rating ? 'fill-amber text-amber' : 'text-line'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <h3 className="mt-4 text-base font-bold text-forest">{fb.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{fb.message}</p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-line/70 pt-3 text-xs">
                    <Link
                      href={`/destinations/${fb.destinationSlug}`}
                      className="rounded-full bg-sage px-2.5 py-0.5 font-semibold text-forest hover:bg-sage-deep"
                    >
                      {fb.destinationName}
                    </Link>
                    <Link
                      href={`/planner?destination=${fb.destinationSlug}`}
                      className="font-semibold text-forest hover:underline"
                    >
                      Plan this trip →
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: VLOGS */}
      {tab === 'vlogs' && (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredVlogs.map((vlog) => {
            const liked = likedIds.includes(vlog.id);
            return (
              <article
                key={vlog.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <button
                  type="button"
                  onClick={() => setActiveVlog(vlog)}
                  className="relative aspect-[16/10] w-full overflow-hidden bg-forest-dark text-left"
                >
                  <img
                    src={vlog.thumbnailUrl}
                    alt={vlog.title}
                    className="h-full w-full object-cover opacity-85 transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                  <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                    {vlog.platform}
                  </span>
                  <span className="absolute bottom-3 right-3 rounded-md bg-black/70 px-2 py-0.5 text-[11px] font-bold text-white">
                    {vlog.durationLabel}
                  </span>
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-amber text-forest-dark shadow-lg transition group-hover:scale-110">
                      <Play className="h-5 w-5 fill-current pl-0.5" />
                    </span>
                  </span>
                </button>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="rounded-full bg-sage px-2 py-0.5 font-semibold text-forest">
                      {vlog.destinationName}
                    </span>
                    <span className="text-ink-muted">{vlog.creatorName}</span>
                  </div>
                  <h3 className="mt-2 line-clamp-2 text-base font-bold text-forest">
                    {vlog.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 flex-1 text-xs leading-relaxed text-ink-muted">
                    {vlog.description}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-line/70 pt-3">
                    <button
                      type="button"
                      onClick={() => toggleLike(vlog.id)}
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        liked ? 'text-amber' : 'text-ink-muted hover:text-forest'
                      }`}
                    >
                      <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-amber text-amber' : ''}`} />
                      {vlog.likesCount + (liked ? 1 : 0)}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveVlog(vlog)}
                      className="text-xs font-bold text-forest hover:underline"
                    >
                      Watch Vlog →
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Vlog Modal Player */}
      {activeVlog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl">
            <button
              type="button"
              onClick={() => setActiveVlog(null)}
              aria-label="Close vlog viewer"
              className="absolute right-4 top-4 z-10 rounded-full bg-black/60 p-2 text-white hover:bg-black/80"
            >
              <X className="h-4 w-4" />
            </button>

            {extractYouTubeEmbedUrl(activeVlog.videoUrl) ? (
              <div className="aspect-video w-full bg-black">
                <iframe
                  title={activeVlog.title}
                  src={extractYouTubeEmbedUrl(activeVlog.videoUrl) ?? ''}
                  className="h-full w-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <div className="relative aspect-video w-full bg-forest-dark">
                <img
                  src={activeVlog.thumbnailUrl}
                  alt={activeVlog.title}
                  className="h-full w-full object-cover opacity-55"
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white">
                  <p className="text-xs font-bold uppercase tracking-widest text-amber">
                    External {activeVlog.platform} Video
                  </p>
                  <p className="mt-2 max-w-md text-lg font-bold">{activeVlog.title}</p>
                  <a
                    href={activeVlog.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-amber px-5 py-2.5 text-sm font-bold text-forest-dark hover:brightness-105"
                  >
                    Watch on {activeVlog.platform === 'instagram' ? 'Instagram' : 'YouTube'}
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </div>
              </div>
            )}

            <div className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-sage px-2.5 py-0.5 text-xs font-semibold text-forest">
                  {activeVlog.destinationName}
                </span>
                <span className="text-xs text-ink-muted">By {activeVlog.creatorName}</span>
              </div>
              <h3 className="mt-2 text-lg font-bold text-forest">{activeVlog.title}</h3>
              <p className="mt-1 text-sm text-ink-muted">{activeVlog.description}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href={`/planner?destination=${activeVlog.destinationSlug}`}
                  className="rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-white hover:bg-forest-light"
                >
                  Plan Trip to {activeVlog.destinationName}
                </Link>
                <a
                  href={activeVlog.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-line px-4 py-2 text-xs font-semibold text-forest hover:bg-sage"
                >
                  Open Link
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CommunityPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-ink-muted">
          Loading traveller stories &amp; vlogs...
        </div>
      }
    >
      <CommunityContent />
    </Suspense>
  );
}
