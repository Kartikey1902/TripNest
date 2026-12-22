'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Heart,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { TRAVEL_STYLE_LABELS, type TravelStyle } from '@tripnest/shared';
import { useApp } from '@/components/AppProvider';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

const SHOWCASE_SLIDES = [
  {
    image: '/images/state-west-bengal.jpg',
    place: 'Darjeeling, West Bengal',
    caption: 'Sunrise over terraced emerald tea estates & the Eastern Himalaya.',
  },
  {
    image: '/images/state-meghalaya.jpg',
    place: 'Dawki, Meghalaya',
    caption: 'Crystal-clear Umngot waters tucked between misty limestone cliffs.',
  },
  {
    image: '/images/state-sikkim.jpg',
    place: 'Gangtok & Pelling, Sikkim',
    caption: 'Quiet mountain monasteries beneath golden Kanchenjunga peaks.',
  },
];

export default function AuthPage() {
  const {
    backendMode,
    user,
    savedTrips,
    favouriteSlugs,
    signInDemo,
    signOutUser,
    refreshData,
  } = useApp();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [slideIdx, setSlideIdx] = useState(0);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [homeCity, setHomeCity] = useState('Kolkata');
  const [preferredStyle, setPreferredStyle] = useState<TravelStyle>('balanced');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % SHOWCASE_SLIDES.length);
    }, 6000);
    return () => window.clearInterval(id);
  }, []);

  const currentSlide = SHOWCASE_SLIDES[slideIdx];

  const switchMode = (next: 'signin' | 'signup') => {
    setMode(next);
    setErrorMsg('');
    setStatusMsg('');
  };

  const handleResetPassword = async () => {
    setErrorMsg('');
    setStatusMsg('');
    if (!email.trim()) {
      setErrorMsg('Enter your email address above first, then click Forgot password.');
      return;
    }
    const client = getSupabaseClient();
    if (!client || !isSupabaseConfigured) {
      setStatusMsg('Password reset emails are sent automatically once Supabase Auth is connected.');
      return;
    }
    setBusy(true);
    try {
      const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth`,
      });
      if (error) throw error;
      setStatusMsg('Password reset link sent! Please check your inbox.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');

    if (!email.trim()) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setBusy(true);
    try {
      const client = getSupabaseClient();
      if (client && isSupabaseConfigured) {
        if (mode === 'signup') {
          const { error } = await client.auth.signUp({
            email: email.trim(),
            password,
            options: {
              emailRedirectTo: `${window.location.origin}/auth/confirmed`,
              data: { full_name: fullName.trim() || email.split('@')[0] },
            },
          });
          if (error) throw error;
          setMode('signin');
          setStatusMsg(
            'Account created! Open the confirmation email and tap Confirm. If you confirm on your phone, just return to this laptop tab and click Sign In right after — your account will already be verified.'
          );
        } else {
          const { error } = await client.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
          if (error) throw error;
          setStatusMsg('Welcome back! Syncing your saved trips and favourites…');
        }
        await refreshData();
      } else {
        signInDemo({
          id: 'demo-user',
          fullName: fullName.trim() || email.split('@')[0],
          email: email.trim(),
          preferredTravelStyle: preferredStyle,
          preferredBudgetTier: 'moderate',
          homeCity: homeCity.trim() || 'Kolkata',
          isAdmin: true,
        });
        setStatusMsg('Signed in to local preview profile.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const initials = user?.fullName
    ? user.fullName
        .split(' ')
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'TN';

  return (
    <div className="relative overflow-hidden bg-sand/50 py-8 sm:py-12">
      {/* Subtle decorative ambient blobs */}
      <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-sage-deep/60 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-amber/15 blur-3xl" />

      <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="grid overflow-hidden rounded-3xl border border-line bg-white shadow-xl lg:grid-cols-[1.08fr_1fr]">
          {/* Left Scenic Showcase Panel */}
          <div className="relative min-h-[260px] overflow-hidden bg-forest-dark text-white lg:min-h-[620px]">
            {SHOWCASE_SLIDES.map((slide, idx) => (
              <img
                key={slide.image}
                src={slide.image}
                alt={slide.place}
                className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
                  idx === slideIdx ? 'opacity-80 scale-105' : 'opacity-0'
                }`}
              />
            ))}
            <div className="absolute inset-0 bg-gradient-to-b from-forest-dark/75 via-forest-dark/35 to-forest-dark/90" />

            <div className="relative flex h-full flex-col justify-between p-7 sm:p-9">
              {/* Brand Mark */}
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber text-forest-dark shadow-md">
                  <Compass className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-base font-extrabold tracking-tight text-white">TRIPNEST</p>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-sand/85">
                    Discover · Plan · Explore
                  </p>
                </div>
              </div>

              {/* Headline & Value Pills */}
              <div className="my-6 lg:my-0">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold text-amber backdrop-blur-md">
                  <Sparkles className="h-3 w-3" />
                  East &amp; North India Travel Companion
                </span>
                <h2 className="font-display mt-4 text-3xl font-bold leading-tight text-white sm:text-4xl">
                  Save itineraries, track budgets &amp; explore beyond the map.
                </h2>
                <p className="mt-3 max-w-md text-sm leading-relaxed text-sand/90">
                  One account syncs your favourite hills, monasteries, waterfalls, and day-wise
                  plans seamlessly between the TripNest website and Android app.
                </p>

                <div className="mt-5 flex flex-wrap gap-2 text-[11px] font-semibold">
                  <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 backdrop-blur-sm">
                    7 States Covered
                  </span>
                  <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 backdrop-blur-sm">
                    32 Curated Guides
                  </span>
                  <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 backdrop-blur-sm">
                    RLS Protected Data
                  </span>
                </div>
              </div>

              {/* Location Caption & Slide Controls */}
              <div className="flex items-end justify-between gap-4">
                <div className="rounded-2xl border border-white/15 bg-black/30 px-4 py-3 backdrop-blur-md">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-amber">
                    <MapPin className="h-3.5 w-3.5" />
                    {currentSlide.place}
                  </p>
                  <p className="mt-0.5 text-xs text-sand/85">{currentSlide.caption}</p>
                </div>

                <div className="hidden items-center gap-1.5 sm:flex">
                  {SHOWCASE_SLIDES.map((s, i) => (
                    <button
                      key={s.place}
                      type="button"
                      onClick={() => setSlideIdx(i)}
                      aria-label={`Show ${s.place}`}
                      className={`h-1.5 rounded-full transition-all ${
                        i === slideIdx ? 'w-6 bg-amber' : 'w-2 bg-white/45 hover:bg-white/75'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right Form / Profile Panel */}
          <div className="flex flex-col justify-center p-7 sm:p-10">
            {/* Status Pill */}
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-line bg-sage/80 px-3 py-1 text-[11px] font-semibold text-forest">
                <span
                  className={`h-2 w-2 rounded-full ${
                    backendMode === 'supabase' ? 'bg-emerald-500 animate-pulse' : 'bg-amber'
                  }`}
                />
                {backendMode === 'supabase' ? 'Supabase Auth Connected' : 'Local Demo Mode'}
              </span>

              <Link
                href="/destinations"
                className="text-xs font-semibold text-ink-muted hover:text-forest"
              >
                Browse as guest →
              </Link>
            </div>

            {user ? (
              /* Signed-in Profile View */
              <div className="mt-7">
                <div className="rounded-2xl bg-gradient-to-br from-forest to-forest-light p-5 text-white shadow-sm">
                  <div className="flex items-center gap-4">
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-amber text-lg font-extrabold text-forest-dark shadow-sm">
                      {initials}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h1 className="truncate text-xl font-bold">{user.fullName}</h1>
                        {user.isAdmin && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-amber">
                            <ShieldCheck className="h-3 w-3" />
                            Admin
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-sand/85">{user.email}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-2xl border border-line bg-sage/50 p-4">
                    <div className="flex items-center gap-1.5 text-ink-muted">
                      <Bookmark className="h-3.5 w-3.5 text-forest" />
                      Saved Itineraries
                    </div>
                    <p className="mt-1 text-2xl font-extrabold text-forest">{savedTrips.length}</p>
                  </div>
                  <div className="rounded-2xl border border-line bg-amber-soft/70 p-4">
                    <div className="flex items-center gap-1.5 text-ink-muted">
                      <Heart className="h-3.5 w-3.5 text-amber" />
                      Favourites
                    </div>
                    <p className="mt-1 text-2xl font-extrabold text-forest">
                      {favouriteSlugs.length}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-line bg-white p-3.5">
                    <p className="text-[11px] text-ink-muted">Home City</p>
                    <p className="mt-0.5 font-bold text-forest">{user.homeCity}</p>
                  </div>
                  <div className="rounded-2xl border border-line bg-white p-3.5">
                    <p className="text-[11px] text-ink-muted">Travel Style</p>
                    <p className="mt-0.5 font-bold text-forest">
                      {TRAVEL_STYLE_LABELS[user.preferredTravelStyle]}
                    </p>
                  </div>
                </div>

                <div className="mt-6 space-y-2.5">
                  <Link
                    href="/trips"
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-forest-light"
                  >
                    Open My Saved Trips
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <div className="grid grid-cols-2 gap-2.5">
                    <Link
                      href="/planner"
                      className="rounded-xl border border-line bg-white px-4 py-2.5 text-center text-xs font-semibold text-forest transition hover:bg-sage"
                    >
                      Plan New Trip
                    </Link>
                    {user.isAdmin ? (
                      <Link
                        href="/admin"
                        className="rounded-xl border border-line bg-white px-4 py-2.5 text-center text-xs font-semibold text-forest transition hover:bg-sage"
                      >
                        Admin CMS
                      </Link>
                    ) : (
                      <Link
                        href="/destinations"
                        className="rounded-xl border border-line bg-white px-4 py-2.5 text-center text-xs font-semibold text-forest transition hover:bg-sage"
                      >
                        Discover Places
                      </Link>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void signOutUser()}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-line px-4 py-2.5 text-xs font-semibold text-ink-muted transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              </div>
            ) : (
              /* Sign In / Sign Up View */
              <>
                <h1 className="font-display mt-6 text-3xl font-bold tracking-tight text-forest">
                  {mode === 'signin' ? 'Welcome back' : 'Start exploring'}
                </h1>
                <p className="mt-1.5 text-sm text-ink-muted">
                  {backendMode === 'supabase'
                    ? mode === 'signin'
                      ? 'Sign in to access your synced trips, favourites, and budget plans.'
                      : 'Create your free TripNest account to save and share Eastern India itineraries.'
                    : 'Preview mode active — create a local profile to test saved trips and the Admin CMS.'}
                </p>

                {/* Segmented Toggle */}
                <div className="mt-6 grid grid-cols-2 rounded-2xl border border-line bg-sage/80 p-1 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className={`rounded-xl py-2.5 transition ${
                      mode === 'signin'
                        ? 'bg-forest text-white shadow-sm'
                        : 'text-ink-muted hover:text-forest'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className={`rounded-xl py-2.5 transition ${
                      mode === 'signup'
                        ? 'bg-forest text-white shadow-sm'
                        : 'text-ink-muted hover:text-forest'
                    }`}
                  >
                    Create Account
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="mt-6 space-y-4 text-sm">
                  {(mode === 'signup' || backendMode === 'demo') && (
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-forest">
                        Full Name
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                        <input
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g., Arjun Sen"
                          className="w-full rounded-xl border border-line bg-sage/30 py-2.5 pl-10 pr-3.5 text-sm text-ink transition placeholder:text-ink-muted/70 focus:border-forest focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/15"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-forest">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full rounded-xl border border-line bg-sage/30 py-2.5 pl-10 pr-3.5 text-sm text-ink transition placeholder:text-ink-muted/70 focus:border-forest focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/15"
                      />
                    </div>
                  </div>

                  {backendMode === 'supabase' && (
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label className="block text-xs font-semibold text-forest">Password</label>
                        {mode === 'signin' && (
                          <button
                            type="button"
                            onClick={() => void handleResetPassword()}
                            className="text-[11px] font-semibold text-forest-light hover:underline"
                          >
                            Forgot password?
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="At least 6 characters"
                          className="w-full rounded-xl border border-line bg-sage/30 py-2.5 pl-10 pr-10 text-sm text-ink transition placeholder:text-ink-muted/70 focus:border-forest focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/15"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-muted hover:text-forest"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {backendMode === 'demo' && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-forest">
                          Home City
                        </label>
                        <div className="relative">
                          <MapPin className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                          <input
                            type="text"
                            value={homeCity}
                            onChange={(e) => setHomeCity(e.target.value)}
                            className="w-full rounded-xl border border-line bg-sage/30 py-2.5 pl-8 pr-3 text-sm focus:border-forest focus:bg-white focus:outline-none"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-forest">
                          Travel Style
                        </label>
                        <select
                          value={preferredStyle}
                          onChange={(e) => setPreferredStyle(e.target.value as TravelStyle)}
                          className="w-full rounded-xl border border-line bg-sage/30 px-2.5 py-2.5 text-sm focus:border-forest focus:bg-white focus:outline-none"
                        >
                          {Object.entries(TRAVEL_STYLE_LABELS).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {errorMsg && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                      {errorMsg}
                    </div>
                  )}

                  {statusMsg && (
                    <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{statusMsg}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="group flex w-full items-center justify-center gap-2 rounded-xl bg-forest px-5 py-3.5 text-sm font-bold text-white shadow-md shadow-forest/20 transition hover:bg-forest-light disabled:cursor-not-allowed disabled:opacity-65"
                  >
                    {busy ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Please wait…
                      </>
                    ) : (
                      <>
                        <span>
                          {mode === 'signin'
                            ? backendMode === 'demo'
                              ? 'Continue in Demo Mode'
                              : 'Sign In to TripNest'
                            : 'Create Free Account'}
                        </span>
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-6 flex items-center gap-2 rounded-xl border border-line/80 bg-sand/70 px-3.5 py-2.5 text-[11px] leading-relaxed text-ink-muted">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-forest" />
                  <span>
                    Private trips stay visible only to you. Read our{' '}
                    <Link href="/privacy" className="font-semibold text-forest underline">
                      privacy notice
                    </Link>
                    .
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
