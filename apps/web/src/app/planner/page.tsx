'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  Bookmark,
  Bus,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  ExternalLink,
  Info,
  Lock,
  MessageCircle,
  Navigation,
  Plane,
  Plus,
  Printer,
  Share2,
  TrainFront,
  Trash2,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import {
  EASTERN_INDIA_HUB_CITIES,
  PACE_LABELS,
  TRAVEL_STYLE_LABELS,
  encodeTripPayload,
  estimateTransportOptions,
  formatINR,
  formatTripAsShareText,
  formatWhatsAppShareText,
  generateTripPlan,
  getGoogleMapsDirectionsUrl,
  getGoogleMapsRouteUrl,
  getTransportCheckLink,
  getTravelRouteSteps,
  getWhatsAppUrl,
  planToSavedTrip,
  type ExpenseEstimate,
  type GeneratedTripPlan,
  type ItineraryItem,
  type TransportMode,
  type TravelStyle,
  type TripPace,
} from '@tripnest/shared';
import { useApp } from '@/components/AppProvider';
import { CircuitPlannerPanel } from '@/components/CircuitPlannerPanel';
import { PackingChecklist } from '@/components/PackingChecklist';
import { WEB_AFFILIATE_CONFIG } from '@/lib/affiliates';

function PlannerContent() {
  const searchParams = useSearchParams();
  const { destinations, saveTrip, user } = useApp();

  const published = useMemo(
    () =>
      destinations
        .filter((d) => d.publishedStatus === 'published')
        .sort((a, b) => a.name.localeCompare(b.name)),
    [destinations]
  );

  const initialDestSlug = searchParams.get('destination') ?? '';
  const initialOrigin = searchParams.get('origin') ?? '';
  const rawDays = searchParams.get('days');
  const rawPax = searchParams.get('pax');
  const rawBudget = searchParams.get('budget');
  const initialDays: number | '' = rawDays ? Math.max(1, Math.min(14, Number(rawDays) || 1)) : '';
  const initialPax: number | '' = rawPax ? Math.max(1, Math.min(30, Number(rawPax) || 1)) : '';
  const initialBudget: number | '' = rawBudget ? Math.max(1000, Number(rawBudget) || 1000) : '';
  const initialStyle = (searchParams.get('style') as TravelStyle) || 'balanced';
  const initialPace = (searchParams.get('pace') as TripPace) || 'moderate';

  const [destinationSlug, setDestinationSlug] = useState(initialDestSlug);
  const [startLocation, setStartLocation] = useState(initialOrigin);
  const [durationDays, setDurationDays] = useState<number>(initialDays === '' ? 0 : initialDays);
  const [travellerCount, setTravellerCount] = useState<number>(initialPax === '' ? 0 : initialPax);
  const [totalBudget, setTotalBudget] = useState<number>(initialBudget === '' ? 0 : initialBudget);
  const [travelStyle, setTravelStyle] = useState<TravelStyle>(initialStyle);
  const [pace, setPace] = useState<TripPace>(initialPace);
  const [splitFriends, setSplitFriends] = useState<number>(
    initialPax === '' ? 2 : Math.max(1, Math.min(12, initialPax))
  );
  const [selectedTransport, setSelectedTransport] = useState<TransportMode | null>(null);
  const [startDate, setStartDate] = useState('');
  const [tripName, setTripName] = useState('');
  const [includeHiddenGems, setIncludeHiddenGems] = useState(true);

  const [plan, setPlan] = useState<GeneratedTripPlan | null>(null);
  const [itinerary, setItinerary] = useState<ItineraryItem[]>([]);
  const [expenses, setExpenses] = useState<ExpenseEstimate[]>([]);
  const [newActivityDay, setNewActivityDay] = useState(1);
  const [newActivityTitle, setNewActivityTitle] = useState('');
  const [newActivitySlot, setNewActivitySlot] = useState<ItineraryItem['timeSlot']>('Afternoon');
  const [newActivityCost, setNewActivityCost] = useState(0);

  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [copiedMode, setCopiedMode] = useState<'none' | 'text' | 'link'>('none');
  const [errorMsg, setErrorMsg] = useState('');
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [plannerMode, setPlannerMode] = useState<'single' | 'circuit'>(
    searchParams.get('mode') === 'circuit' ? 'circuit' : 'single'
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [genStep, setGenStep] = useState(0);

  const GEN_MESSAGES = [
    'Checking curated attractions & hidden gems…',
    'Comparing Flight, Train & Bus routes…',
    'Balancing your day-wise schedule & budget…',
  ];

  const selectedDestination = useMemo(
    () => (destinationSlug ? published.find((d) => d.slug === destinationSlug) : undefined),
    [published, destinationSlug]
  );

  const transportComparison = useMemo(() => {
    if (!plan) return null;
    const origin = plan.startLocation || startLocation;
    if (!origin.trim()) return null;
    return estimateTransportOptions(origin, plan.destination, travelStyle);
  }, [plan, startLocation, travelStyle]);

  const activeTransportMode: TransportMode =
    selectedTransport ?? transportComparison?.recommendedMode ?? 'train';

  const activeRoutePlan = useMemo(() => {
    if (!plan) return null;
    const origin = plan.startLocation || startLocation;
    if (!origin.trim()) return null;
    return getTravelRouteSteps(origin, plan.destination, activeTransportMode, travelStyle);
  }, [plan, startLocation, activeTransportMode, travelStyle]);

  const applyTransportMode = (mode: TransportMode) => {
    setSelectedTransport(mode);
    const opt = transportComparison?.options.find((o) => o.mode === mode);
    if (!opt || !opt.available) return;
    const totalForGroup = Math.round(opt.fareRoundTripEstimate * Math.max(1, travellerCount));
    setExpenses((prev) =>
      prev.map((e) =>
        e.category === 'transport'
          ? {
              ...e,
              estimatedAmount: totalForGroup,
              perPersonAmount: Math.round(totalForGroup / Math.max(1, travellerCount)),
              notes: `${opt.label} round-trip estimate (~${opt.estimatedDurationText} each way) for ${travellerCount} traveller(s).`,
            }
          : e
      )
    );
    setSavedFlag(false);
  };

  const runPlanner = async (overrideSlug?: string, showLoader = true) => {
    setErrorMsg('');
    setSavedFlag(false);
    if (!user) {
      setShowLoginModal(true);
      return;
    }
    const slug = overrideSlug ?? destinationSlug;
    const dest = published.find((d) => d.slug === slug);
    if (!dest) {
      setErrorMsg('Please select a destination first.');
      return;
    }
    if (!startLocation.trim()) {
      setErrorMsg('Please enter your starting city first.');
      return;
    }
    if (!durationDays || durationDays < 1 || durationDays > 14) {
      setErrorMsg('Please enter trip duration between 1 and 14 days.');
      return;
    }
    if (!travellerCount || travellerCount < 1 || travellerCount > 30) {
      setErrorMsg('Please enter number of travellers (1–30).');
      return;
    }
    if (!totalBudget || totalBudget < 1000) {
      setErrorMsg('Please enter a target total budget (at least ₹1,000).');
      return;
    }

    const startTime = Date.now();
    if (showLoader) {
      setGenStep(0);
      setIsGenerating(true);
    }

    const stepTimer1 = showLoader
      ? window.setTimeout(() => setGenStep(1), 600)
      : undefined;
    const stepTimer2 = showLoader
      ? window.setTimeout(() => setGenStep(2), 1250)
      : undefined;

    const finishWithDelay = async (apply: () => void) => {
      if (showLoader) {
        const elapsed = Date.now() - startTime;
        const remaining = Math.max(0, 1850 - elapsed);
        if (remaining > 0) {
          await new Promise((r) => window.setTimeout(r, remaining));
        }
      }
      if (stepTimer1) window.clearTimeout(stepTimer1);
      if (stepTimer2) window.clearTimeout(stepTimer2);
      apply();
      if (showLoader) setIsGenerating(false);
    };

    // Call our server-validated /api/plan route first, falling back cleanly if offline/static.
    try {
      const res = await fetch('/api/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destinationSlug: dest.slug,
          startLocation,
          durationDays,
          travellerCount,
          totalBudget,
          travelStyle,
          pace,
          startDate: startDate || undefined,
          tripName: tripName || undefined,
          includeHiddenGems,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { plan: GeneratedTripPlan };
        await finishWithDelay(() => {
          setPlan(data.plan);
          setItinerary(data.plan.itinerary);
          setExpenses(data.plan.expenses);
        });
        return;
      }
      if (res.status === 400) {
        const err = (await res.json()) as { error?: string };
        await finishWithDelay(() => setErrorMsg(err.error ?? 'Invalid trip inputs.'));
        return;
      }
    } catch {
      // Fallback to identical shared deterministic engine
    }

    const generated = generateTripPlan(dest, {
      destinationSlug: dest.slug,
      startLocation,
      durationDays,
      travellerCount,
      totalBudget,
      travelStyle,
      pace,
      startDate: startDate || undefined,
      tripName: tripName || undefined,
      includeHiddenGems,
    });
    await finishWithDelay(() => {
      setPlan(generated);
      setItinerary(generated.itinerary);
      setExpenses(generated.expenses);
    });
  };

  // Clear results on logout; only auto-run when explicitly sent via AI prompt (?autostart=1)
  useEffect(() => {
    if (!user && plan) {
      setPlan(null);
      setItinerary([]);
      setExpenses([]);
      return;
    }
    if (
      user &&
      !plan &&
      searchParams.get('autostart') === '1' &&
      destinationSlug &&
      startLocation.trim() &&
      durationDays >= 1 &&
      travellerCount >= 1 &&
      totalBudget >= 1000
    ) {
      void runPlanner(destinationSlug, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const liveEstimatedTotal = useMemo(
    () => expenses.reduce((sum, e) => sum + e.estimatedAmount, 0),
    [expenses]
  );

  const liveBudgetDiff = totalBudget - liveEstimatedTotal;
  const maxDay = Math.max(1, ...(itinerary.map((i) => i.dayNumber)), durationDays);
  const days = Array.from({ length: maxDay }, (_, i) => i + 1);

  const updateExpenseAmount = (id: string, value: number) => {
    const safe = Math.max(0, Math.round(Number.isFinite(value) ? value : 0));
    setExpenses((prev) =>
      prev.map((e) =>
        e.id === id
          ? { ...e, estimatedAmount: safe, perPersonAmount: Math.round(safe / Math.max(1, travellerCount)) }
          : e
      )
    );
    setSavedFlag(false);
  };

  const removeItem = (id: string) => {
    setItinerary((prev) => prev.filter((item) => item.id !== id));
    setSavedFlag(false);
  };

  const addCustomActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newActivityTitle.trim()) return;
    const nextItem: ItineraryItem = {
      id: `custom-${Date.now()}`,
      dayNumber: Math.max(1, Math.min(durationDays, newActivityDay)),
      attractionId: null,
      activityTitle: newActivityTitle.trim(),
      description: 'Custom activity added to your TripNest plan.',
      timeSlot: newActivitySlot,
      estimatedCost: Math.max(0, Math.round(newActivityCost)),
      sequenceNumber: itinerary.length + 1,
    };
    setItinerary((prev) => [...prev, nextItem]);
    setNewActivityTitle('');
    setNewActivityCost(0);
    setSavedFlag(false);
  };

  const handleSaveTrip = async () => {
    if (!user) {
      setShowLoginModal(true);
      return;
    }
    if (!plan) return;
    setSaving(true);
    try {
      const mergedPlan: GeneratedTripPlan = {
        ...plan,
        tripName: tripName.trim() || plan.tripName,
        estimatedTotal: liveEstimatedTotal,
        estimatedPerPerson: Math.round(liveEstimatedTotal / Math.max(1, travellerCount)),
        budgetDifference: liveBudgetDiff,
        itinerary,
        expenses,
      };
      await saveTrip(planToSavedTrip(mergedPlan));
      setSavedFlag(true);
    } finally {
      setSaving(false);
    }
  };

  const buildSharePayload = () => {
    if (!plan) return null;
    return planToSavedTrip({
      ...plan,
      tripName: tripName.trim() || plan.tripName,
      estimatedTotal: liveEstimatedTotal,
      estimatedPerPerson: Math.round(liveEstimatedTotal / Math.max(1, travellerCount)),
      budgetDifference: liveBudgetDiff,
      itinerary,
      expenses,
    });
  };

  const handleCopyText = async () => {
    const trip = buildSharePayload();
    if (!trip) return;
    await navigator.clipboard.writeText(formatTripAsShareText(trip));
    setCopiedMode('text');
    setTimeout(() => setCopiedMode('none'), 2200);
  };

  const handleCopyShareLink = async () => {
    const trip = buildSharePayload();
    if (!trip) return;
    const encoded = encodeTripPayload(trip);
    const url = `${window.location.origin}/trips/share?data=${encodeURIComponent(encoded)}`;
    await navigator.clipboard.writeText(url);
    setCopiedMode('link');
    setTimeout(() => setCopiedMode('none'), 2200);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="rounded-3xl bg-forest p-6 text-white sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber px-3 py-1 text-xs font-semibold text-forest-dark">
          <Wand2 className="h-3.5 w-3.5" />
          Rule-Based Itinerary Engine · AI-Ready Architecture
        </span>
        <h1 className="font-display mt-3 text-3xl font-bold sm:text-4xl">
          Trip Planner &amp; Budget Estimator
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-sand/85">
          Set your destination, starting city, travellers, and target budget. TripNest generates a
          realistic day-wise plan and 6-category expense breakdown that you can customize, save, and share.
        </p>

        <div className="mt-5 inline-flex rounded-xl bg-white/15 p-1">
          <button
            type="button"
            onClick={() => setPlannerMode('single')}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
              plannerMode === 'single'
                ? 'bg-amber text-forest-dark shadow-sm'
                : 'text-white hover:bg-white/10'
            }`}
          >
            Single Destination
          </button>
          <button
            type="button"
            onClick={() => setPlannerMode('circuit')}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
              plannerMode === 'circuit'
                ? 'bg-amber text-forest-dark shadow-sm'
                : 'text-white hover:bg-white/10'
            }`}
          >
            Multi-Stop Circuit (2–4 Stops)
          </button>
        </div>
      </div>

      {plannerMode === 'circuit' ? (
        <div className="mt-8">
          <CircuitPlannerPanel
            destinations={published}
            defaultOrigin={startLocation}
            defaultStyle={travelStyle}
            isLoggedIn={Boolean(user)}
            onRequireLogin={() => setShowLoginModal(true)}
          />
        </div>
      ) : (
      <div className="mt-8 grid gap-8 lg:grid-cols-[360px_1fr]">
        {/* Form Panel */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-forest">Trip Preferences</h2>

            <div className="mt-4 space-y-3.5 text-sm">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-muted">
                  Destination
                </label>
                <select
                  value={destinationSlug}
                  onChange={(e) => setDestinationSlug(e.target.value)}
                  className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm font-medium focus:border-forest focus:outline-none"
                >
                  <option value="">Select a destination…</option>
                  {published.map((d) => (
                    <option key={d.slug} value={d.slug}>
                      {d.name} ({d.stateName})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-muted">
                  Trip Name (optional)
                </label>
                <input
                  type="text"
                  value={tripName}
                  onChange={(e) => setTripName(e.target.value)}
                  placeholder={`e.g., Autumn ${selectedDestination?.name ?? ''} Escape`}
                  className="w-full rounded-xl border border-line px-3 py-2 text-sm focus:border-forest focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-muted">
                  Starting City
                </label>
                <input
                  list="origin-cities"
                  value={startLocation}
                  onChange={(e) => setStartLocation(e.target.value)}
                  placeholder="e.g., Delhi, Kolkata, Lucknow"
                  className="w-full rounded-xl border border-line px-3 py-2 text-sm focus:border-forest focus:outline-none"
                />
                <datalist id="origin-cities">
                  {EASTERN_INDIA_HUB_CITIES.map((city) => (
                    <option key={city} value={city} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-muted">
                    Days (1–14)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={14}
                    value={durationDays || ''}
                    placeholder="e.g., 4"
                    onChange={(e) => setDurationDays(e.target.value ? Number(e.target.value) : 0)}
                    className="w-full rounded-xl border border-line px-3 py-2 text-sm focus:border-forest focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-muted">
                    Travellers
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={travellerCount || ''}
                    placeholder="e.g., 2"
                    onChange={(e) => {
                      const val = e.target.value ? Number(e.target.value) : 0;
                      setTravellerCount(val);
                      if (val >= 1) setSplitFriends(Math.min(12, val));
                    }}
                    className="w-full rounded-xl border border-line px-3 py-2 text-sm focus:border-forest focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-muted">
                    Target Budget (₹ total)
                  </label>
                  <input
                    type="number"
                    min={1000}
                    step={1000}
                    value={totalBudget || ''}
                    placeholder="e.g., 25000"
                    onChange={(e) => setTotalBudget(e.target.value ? Number(e.target.value) : 0)}
                    className="w-full rounded-xl border border-line px-3 py-2 text-sm focus:border-forest focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-muted">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-xl border border-line px-3 py-2 text-sm focus:border-forest focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-muted">
                  Travel Style
                </label>
                <select
                  value={travelStyle}
                  onChange={(e) => setTravelStyle(e.target.value as TravelStyle)}
                  className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm focus:border-forest focus:outline-none"
                >
                  {Object.entries(TRAVEL_STYLE_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-muted">
                  Daily Pace
                </label>
                <select
                  value={pace}
                  onChange={(e) => setPace(e.target.value as TripPace)}
                  className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm focus:border-forest focus:outline-none"
                >
                  {Object.entries(PACE_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center gap-2 rounded-xl bg-sage/70 px-3 py-2 text-xs font-medium text-forest">
                <input
                  type="checkbox"
                  checked={includeHiddenGems}
                  onChange={(e) => setIncludeHiddenGems(e.target.checked)}
                  className="accent-forest"
                />
                Prioritize lesser-known / hidden gem spots
              </label>

              {errorMsg && (
                <p className="rounded-lg bg-red-50 p-2.5 text-xs font-medium text-red-700">
                  {errorMsg}
                </p>
              )}

              <button
                type="button"
                onClick={() => void runPlanner()}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-forest-light"
              >
                <Wand2 className="h-4 w-4" />
                Generate Itinerary
              </button>

              {(destinationSlug || startLocation || durationDays || travellerCount || totalBudget || plan) && (
                <button
                  type="button"
                  onClick={() => {
                    setDestinationSlug('');
                    setStartLocation('');
                    setDurationDays(0);
                    setTravellerCount(0);
                    setTotalBudget(0);
                    setTripName('');
                    setStartDate('');
                    setPlan(null);
                    setItinerary([]);
                    setExpenses([]);
                    setSelectedTransport(null);
                    setErrorMsg('');
                  }}
                  className="w-full rounded-xl border border-line bg-white px-4 py-2 text-xs font-semibold text-ink-muted hover:bg-sage hover:text-forest"
                >
                  Clear &amp; Start Fresh
                </button>
              )}
            </div>
          </div>

          {/* Disclaimer Card */}
          <div className="rounded-2xl border border-amber/40 bg-amber-soft p-4 text-xs leading-relaxed text-forest-dark">
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
              <p>
                <strong>Indicative Estimates Only:</strong> Generated from curated destination data
                and deterministic rules — not live hotel, flight, or ticket prices.
              </p>
            </div>
          </div>
        </aside>

        {/* Results Panel */}
        <section className="space-y-6">
          {!user ? (
            <div className="space-y-6">
              {/* Locked Itinerary Preview Card */}
              <div className="overflow-hidden rounded-3xl border border-line bg-white shadow-sm">
                <div className="bg-gradient-to-br from-forest to-forest-light p-6 text-white sm:p-8">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber px-3 py-1 text-[11px] font-bold text-forest-dark">
                    <Lock className="h-3.5 w-3.5" />
                    Member Feature · Free Account
                  </span>
                  <h2 className="font-display mt-3 text-2xl font-bold sm:text-3xl">
                    Sign in to unlock your {selectedDestination?.name ?? ''} itinerary
                  </h2>
                  <p className="mt-2 max-w-xl text-sm text-sand/90">
                    Guests can freely browse destinations, guides, maps &amp; compare places. Create
                    a free account or sign in to generate day-wise itineraries, calculate budgets,
                    and save trips across web and Android.
                  </p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <Link
                      href="/auth"
                      className="inline-flex items-center gap-2 rounded-xl bg-amber px-5 py-3 text-sm font-bold text-forest-dark shadow-sm hover:brightness-105"
                    >
                      Sign In / Create Free Account
                    </Link>
                    <Link
                      href="/destinations"
                      className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20"
                    >
                      Keep Exploring
                    </Link>
                  </div>
                </div>

                {/* Blurred teaser preview */}
                <div className="relative p-6">
                  <div className="pointer-events-none select-none space-y-3 blur-[3px] opacity-65">
                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-xl bg-sage p-4">
                        <p className="text-[11px] text-ink-muted">Estimated Total</p>
                        <p className="text-xl font-extrabold text-forest">₹28,450</p>
                      </div>
                      <div className="rounded-xl bg-sand p-4">
                        <p className="text-[11px] text-ink-muted">Per Person</p>
                        <p className="text-xl font-extrabold text-forest">₹14,225</p>
                      </div>
                      <div className="rounded-xl bg-emerald-50 p-4">
                        <p className="text-[11px] text-ink-muted">Day-Wise Plan</p>
                        <p className="text-xl font-extrabold text-emerald-800">{durationDays || 4} Days</p>
                      </div>
                    </div>
                    <div className="rounded-xl border border-line p-4">
                      <p className="text-sm font-bold text-forest">Day 1 · Arrival &amp; Evening Promenade</p>
                      <p className="text-xs text-ink-muted">Morning arrival · Afternoon local exploration · Evening sunset viewpoint</p>
                    </div>
                    <div className="rounded-xl border border-line p-4">
                      <p className="text-sm font-bold text-forest">Day 2 · Signature Highlights &amp; Hidden Gems</p>
                      <p className="text-xs text-ink-muted">Sunrise spot · Local lunch · Cultural landmark</p>
                    </div>
                  </div>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <button
                      type="button"
                      onClick={() => setShowLoginModal(true)}
                      className="inline-flex items-center gap-2 rounded-2xl border border-line bg-white/95 px-5 py-3 text-sm font-bold text-forest shadow-lg backdrop-blur-sm hover:bg-sage"
                    >
                      <Lock className="h-4 w-4 text-amber" />
                      Login to View Full Itinerary
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : !plan ? (
            <div className="rounded-2xl border border-dashed border-line bg-white p-12 text-center text-sm text-ink-muted">
              Choose your trip preferences and click <strong>Generate Itinerary</strong> to begin.
            </div>
          ) : (
            <>
              {/* Summary Bar */}
              <div className="rounded-2xl border border-line bg-white p-6 shadow-sm">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-sage px-2.5 py-0.5 text-[11px] font-semibold text-forest">
                        {plan.destination.stateName}
                      </span>
                      <span className="rounded-full bg-amber-soft px-2.5 py-0.5 text-[11px] font-semibold text-forest-dark">
                        Indicative Estimate
                      </span>
                    </div>
                    <h2 className="font-display mt-2 text-2xl font-bold text-forest">
                      {tripName.trim() || plan.tripName}
                    </h2>
                    <p className="mt-1 text-xs text-ink-muted">
                      From {plan.startLocation} → {plan.destination.name} · {plan.durationDays} day(s) ·{' '}
                      {plan.travellerCount} traveller(s)
                      {plan.startDate ? ` · ${plan.startDate} to ${plan.endDate}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleSaveTrip()}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-white hover:bg-forest-light disabled:opacity-60"
                    >
                      {savedFlag ? <Check className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                      {savedFlag ? 'Saved!' : saving ? 'Saving...' : 'Save Trip'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyShareLink()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-semibold text-forest hover:bg-sage"
                    >
                      {copiedMode === 'link' ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
                      {copiedMode === 'link' ? 'Link Copied' : 'Share Link'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyText()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-semibold text-forest hover:bg-sage"
                    >
                      {copiedMode === 'text' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedMode === 'text' ? 'Copied' : 'Copy Text'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const trip = buildSharePayload();
                        if (!trip) return;
                        window.open(getWhatsAppUrl(formatWhatsAppShareText(trip, splitFriends)), '_blank', 'noopener,noreferrer');
                      }}
                      className="no-print inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="no-print inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-semibold text-forest hover:bg-sage"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Export PDF
                    </button>
                  </div>
                </div>

                {savedFlag && (
                  <p className="mt-3 text-xs font-medium text-forest">
                    Saved! View and manage all saved plans in{' '}
                    <Link href="/trips" className="underline font-semibold">
                      Saved Trips
                    </Link>
                    .
                  </p>
                )}

                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl bg-sage/75 p-3.5">
                    <p className="text-[11px] font-medium text-ink-muted">Estimated Total</p>
                    <p className="mt-0.5 text-xl font-extrabold text-forest">
                      {formatINR(liveEstimatedTotal)}
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      ~{formatINR(liveEstimatedTotal / Math.max(1, travellerCount))} / person
                    </p>
                  </div>
                  <div className="rounded-xl bg-sand p-3.5">
                    <p className="text-[11px] font-medium text-ink-muted">Your Target Budget</p>
                    <p className="mt-0.5 text-xl font-extrabold text-forest">
                      {formatINR(totalBudget)}
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      {TRAVEL_STYLE_LABELS[travelStyle]}
                    </p>
                  </div>
                  <div
                    className={`rounded-xl p-3.5 ${
                      liveBudgetDiff < 0 ? 'bg-red-50' : 'bg-emerald-50'
                    }`}
                  >
                    <p className="text-[11px] font-medium text-ink-muted">Budget Variance</p>
                    <p
                      className={`mt-0.5 flex items-center gap-1.5 text-xl font-extrabold ${
                        liveBudgetDiff < 0 ? 'text-red-700' : 'text-emerald-800'
                      }`}
                    >
                      {liveBudgetDiff < 0 ? (
                        <AlertCircle className="h-4 w-4" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                      {liveBudgetDiff >= 0 ? '+' : ''}
                      {formatINR(liveBudgetDiff)}
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      {liveBudgetDiff < 0 ? 'Above target budget' : 'Within target budget'}
                    </p>
                  </div>
                </div>
              </div>

              {/* How to Reach: Flight vs Train vs Bus Comparison */}
              {transportComparison && (
                <div className="rounded-2xl border border-line bg-white p-6 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-amber">
                        How to Reach · Live Mode Search
                      </p>
                      <h3 className="text-lg font-bold text-forest">
                        {transportComparison.originLabel} → {transportComparison.destinationName}
                        {!transportComparison.isSameCity && (
                          <span className="ml-2 text-xs font-medium text-ink-muted">
                            (~{transportComparison.approxDistanceKm} km road distance)
                          </span>
                        )}
                      </h3>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        Tap a mode below to update your Intercity Transport budget automatically.
                      </p>
                    </div>
                    <div className="no-print flex flex-wrap gap-2 text-[11px]">
                      {(() => {
                        const checkLink = getTransportCheckLink(
                          activeTransportMode,
                          transportComparison.originLabel,
                          transportComparison.destinationName,
                          WEB_AFFILIATE_CONFIG
                        );
                        return (
                          <a
                            href={checkLink.url}
                            target="_blank"
                            rel={checkLink.isAffiliate ? 'noopener noreferrer sponsored' : 'noopener noreferrer'}
                            className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 font-semibold text-forest hover:bg-sage"
                          >
                            {checkLink.label}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        );
                      })()}
                      <a
                        href={
                          activeRoutePlan?.mapsUrl ??
                          getGoogleMapsRouteUrl(
                            transportComparison.originLabel,
                            plan.destination.latitude,
                            plan.destination.longitude,
                            activeTransportMode
                          )
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 font-semibold text-forest hover:bg-sage"
                      >
                        {activeTransportMode === 'flight'
                          ? 'Airport Route'
                          : activeTransportMode === 'train'
                            ? 'Station Route'
                            : 'Road Route Map'}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 md:grid-cols-3">
                    {transportComparison.options.map((opt) => {
                      const isSelected = activeTransportMode === opt.mode && opt.available;
                      const Icon =
                        opt.mode === 'flight' ? Plane : opt.mode === 'train' ? TrainFront : Bus;
                      return (
                        <button
                          key={opt.mode}
                          type="button"
                          disabled={!opt.available}
                          onClick={() => applyTransportMode(opt.mode)}
                          className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                            !opt.available
                              ? 'cursor-not-allowed border-line/60 bg-sage/30 opacity-60'
                              : isSelected
                                ? 'border-forest bg-forest text-white shadow-md'
                                : 'border-line bg-sage/30 text-ink hover:border-forest/50 hover:bg-white'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                                  isSelected ? 'bg-amber text-forest-dark' : 'bg-white text-forest border border-line'
                                }`}
                              >
                                <Icon className="h-4 w-4" />
                              </span>
                              {opt.badgeText && (
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    isSelected
                                      ? 'bg-white/20 text-amber'
                                      : opt.recommended
                                        ? 'bg-amber-soft text-forest-dark'
                                        : 'bg-white text-ink-muted'
                                  }`}
                                >
                                  {opt.recommended ? `★ ${opt.badgeText}` : opt.badgeText}
                                </span>
                              )}
                            </div>

                            <p className={`mt-3 text-sm font-bold ${isSelected ? 'text-white' : 'text-forest'}`}>
                              {opt.label}
                            </p>
                            <p className={`mt-0.5 text-lg font-extrabold ${isSelected ? 'text-amber' : 'text-forest'}`}>
                              {opt.estimatedDurationText}
                            </p>
                            <p className={`mt-1.5 text-[11px] leading-relaxed ${isSelected ? 'text-sand/85' : 'text-ink-muted'}`}>
                              {opt.routeSummary}
                            </p>
                          </div>

                          <div
                            className={`mt-3 border-t pt-2.5 text-xs ${
                              isSelected ? 'border-white/15' : 'border-line/70'
                            }`}
                          >
                            {opt.available ? (
                              <>
                                <div className="flex items-baseline justify-between gap-2">
                                  <span className={isSelected ? 'text-sand/80' : 'text-ink-muted'}>
                                    One-way / person
                                  </span>
                                  <strong className={isSelected ? 'text-white' : 'text-forest'}>
                                    {formatINR(opt.fareOneWayMin)}–{formatINR(opt.fareOneWayMax)}
                                  </strong>
                                </div>
                                <div className="mt-1 flex items-baseline justify-between gap-2">
                                  <span className={isSelected ? 'text-sand/80' : 'text-ink-muted'}>
                                    Round-trip ({travellerCount} pax)
                                  </span>
                                  <strong className={isSelected ? 'text-amber' : 'text-forest'}>
                                    ~{formatINR(opt.fareRoundTripEstimate * Math.max(1, travellerCount))}
                                  </strong>
                                </div>
                                <p className={`mt-1 text-[10px] ${isSelected ? 'text-amber' : 'text-forest-light font-semibold'}`}>
                                  {isSelected ? '✓ Applied to budget below' : 'Tap to apply to budget'}
                                </p>
                              </>
                            ) : (
                              <span className="text-[11px]">Unavailable / not practical</span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <p className="mt-3 text-[11px] text-ink-muted">
                    {transportComparison.disclaimer}
                  </p>

                  {/* Step-by-Step Travel Route for Selected Transport */}
                  {activeRoutePlan && (
                    <div className="mt-5 rounded-2xl border border-forest/15 bg-sand/60 p-4 sm:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line/70">
                        <div>
                          <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-forest">
                            Your Route by{' '}
                            {activeRoutePlan.mode === 'flight'
                              ? 'Flight (Plane)'
                              : activeRoutePlan.mode === 'train'
                                ? 'Train'
                                : 'Bus / Road'}
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-forest">
                            {activeRoutePlan.headline}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-forest px-2.5 py-1 text-[11px] font-bold text-white">
                            {activeRoutePlan.totalDurationText}
                          </span>
                          <a
                            href={activeRoutePlan.mapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="no-print inline-flex items-center gap-1 rounded-full border border-forest/25 bg-white px-2.5 py-1 text-[11px] font-bold text-forest hover:bg-sage"
                          >
                            Route Map
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </div>

                      <ol className="mt-4 space-y-3">
                        {activeRoutePlan.steps.map((step, idx) => {
                          const isLast = idx === activeRoutePlan.steps.length - 1;
                          return (
                            <li key={step.stepNumber} className="relative flex gap-3">
                              <div className="flex flex-col items-center">
                                <span
                                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold shadow-sm ${
                                    step.kind === 'main'
                                      ? 'bg-forest text-white'
                                      : step.kind === 'arrival'
                                        ? 'bg-amber text-forest-dark'
                                        : 'border border-forest/30 bg-white text-forest'
                                  }`}
                                >
                                  {step.stepNumber}
                                </span>
                                {!isLast && (
                                  <span className="mt-1 w-0.5 flex-1 bg-forest/20" />
                                )}
                              </div>
                              <div className="flex flex-1 flex-wrap items-start justify-between gap-2 pb-1">
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-bold text-forest">{step.title}</p>
                                  <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                                    {step.subtitle}
                                  </p>
                                </div>
                                <span className="shrink-0 rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-forest border border-line">
                                  {step.durationText}
                                </span>
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    </div>
                  )}
                </div>
              )}

              {/* Editable Budget Breakdown */}
              <div className="rounded-2xl border border-line bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-forest">
                      Interactive Budget Calculator (Editable)
                    </h3>
                    <p className="text-xs text-ink-muted">
                      Adjust any category amount below to test real-world scenarios.
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-forest">
                    Total: {formatINR(liveEstimatedTotal)}
                  </span>
                </div>

                <div className="mt-4 space-y-3">
                  {expenses.map((exp) => {
                    const pct =
                      liveEstimatedTotal > 0
                        ? Math.round((exp.estimatedAmount / liveEstimatedTotal) * 100)
                        : 0;
                    return (
                      <div key={exp.id} className="rounded-xl border border-line/70 bg-sage/30 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-forest">
                              {exp.label}{' '}
                              <span className="ml-1 text-[11px] font-normal text-ink-muted">
                                ({pct}%)
                              </span>
                            </p>
                            <p className="text-[11px] text-ink-muted">{exp.notes}</p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs text-ink-muted">₹</span>
                            <input
                              type="number"
                              min={0}
                              step={100}
                              value={exp.estimatedAmount}
                              onChange={(e) => updateExpenseAmount(exp.id, Number(e.target.value))}
                              className="w-28 rounded-lg border border-line bg-white px-2.5 py-1.5 text-right text-sm font-semibold text-forest focus:border-forest focus:outline-none"
                            />
                          </div>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white">
                          <div
                            className="h-full rounded-full bg-forest transition-all"
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber/40 bg-amber-soft/70 p-4">
                  <div className="flex items-center gap-2.5">
                    <Users className="h-4 w-4 text-forest" />
                    <div>
                      <p className="text-xs font-bold text-forest-dark">
                        Split Cost Between Friends ({splitFriends})
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        Slide to instantly calculate per-person group share.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={1}
                      max={12}
                      value={splitFriends}
                      onChange={(e) => setSplitFriends(Number(e.target.value))}
                      className="w-28 accent-forest"
                    />
                    <span className="rounded-lg bg-forest px-3 py-1.5 text-sm font-extrabold text-white">
                      {formatINR(liveEstimatedTotal / Math.max(1, splitFriends))} / each
                    </span>
                  </div>
                </div>
              </div>

              {/* Day-Wise Itinerary */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-2xl font-bold text-forest">
                    Day-Wise Itinerary
                  </h3>
                  <Link
                    href={`/destinations/${plan.destination.slug}`}
                    className="text-xs font-semibold text-forest hover:underline"
                  >
                    Open {plan.destination.name} Guide →
                  </Link>
                </div>

                {days.map((day) => {
                  const items = itinerary.filter((i) => i.dayNumber === day);
                  return (
                    <div
                      key={day}
                      className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm"
                    >
                      <div className="flex items-center justify-between border-b border-line bg-sage px-5 py-3">
                        <h4 className="text-sm font-bold text-forest">Day {day}</h4>
                        <span className="text-[11px] font-medium text-ink-muted">
                          {items.length} activit{items.length === 1 ? 'y' : 'ies'}
                        </span>
                      </div>

                      <div className="divide-y divide-line/60">
                        {items.length === 0 ? (
                          <p className="p-5 text-xs text-ink-muted">
                            Free day — add a custom activity below.
                          </p>
                        ) : (
                          items.map((item) => (
                            <div
                              key={item.id}
                              className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-start"
                            >
                              <div className="flex gap-3">
                                <span className="mt-0.5 inline-flex h-6 shrink-0 items-center rounded-md bg-sand px-2 text-[11px] font-semibold text-forest border border-amber/35">
                                  {item.timeSlot}
                                </span>
                                <div>
                                  <p className="text-sm font-bold text-forest">
                                    {item.activityTitle}
                                  </p>
                                  <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                                    {item.description}
                                  </p>
                                  {item.notes && (
                                    <p className="mt-1 text-[11px] text-forest/75">{item.notes}</p>
                                  )}
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-2 self-end sm:self-start">
                                {item.estimatedCost > 0 && (
                                  <span className="rounded-md bg-sage px-2 py-1 text-[11px] font-semibold text-forest">
                                    ~{formatINR(item.estimatedCost)}
                                  </span>
                                )}
                                {item.latitude && item.longitude && (
                                  <a
                                    href={getGoogleMapsDirectionsUrl(
                                      item.latitude,
                                      item.longitude,
                                      item.activityTitle
                                    )}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Directions"
                                    className="rounded-lg border border-line p-1.5 text-forest hover:bg-sage"
                                  >
                                    <Navigation className="h-3.5 w-3.5" />
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() => removeItem(item.id)}
                                  title="Remove activity"
                                  className="rounded-lg border border-line p-1.5 text-ink-muted hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Add Custom Activity */}
                <form
                  onSubmit={addCustomActivity}
                  className="rounded-2xl border border-line bg-sand/60 p-4"
                >
                  <p className="text-xs font-bold text-forest">Add Custom Activity</p>
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-[80px_125px_1fr_110px_auto]">
                    <select
                      value={newActivityDay}
                      onChange={(e) => setNewActivityDay(Number(e.target.value))}
                      className="rounded-lg border border-line bg-white px-2.5 py-2 text-xs focus:outline-none"
                    >
                      {days.map((d) => (
                        <option key={d} value={d}>
                          Day {d}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newActivitySlot}
                      onChange={(e) =>
                        setNewActivitySlot(e.target.value as ItineraryItem['timeSlot'])
                      }
                      className="rounded-lg border border-line bg-white px-2.5 py-2 text-xs focus:outline-none"
                    >
                      <option value="Morning">Morning</option>
                      <option value="Afternoon">Afternoon</option>
                      <option value="Evening">Evening</option>
                    </select>
                    <input
                      type="text"
                      value={newActivityTitle}
                      onChange={(e) => setNewActivityTitle(e.target.value)}
                      placeholder="e.g., Sunset tea tasting or local bazaar..."
                      className="rounded-lg border border-line bg-white px-3 py-2 text-xs focus:outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      step={50}
                      value={newActivityCost}
                      onChange={(e) => setNewActivityCost(Number(e.target.value))}
                      placeholder="Cost ₹"
                      className="rounded-lg border border-line bg-white px-2.5 py-2 text-xs focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-forest px-3.5 py-2 text-xs font-semibold text-white hover:bg-forest-light"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </div>
                </form>
              </div>

              {/* Assumptions & Suggestions */}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-line bg-white p-5">
                  <h4 className="text-sm font-bold text-forest">Planning Assumptions</h4>
                  <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-ink-muted">
                    {plan.assumptions.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-2xl border border-amber/40 bg-amber-soft p-5">
                  <h4 className="text-sm font-bold text-forest-dark">Smart Suggestions</h4>
                  <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-forest-dark/90">
                    {plan.suggestions.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Packing & Permit Checklist */}
              <div className="no-print">
                <PackingChecklist destination={plan.destination} travelStyle={travelStyle} />
              </div>
            </>
          )}
        </section>
      </div>
      )}

      {/* Branded TripNest Blurred Itinerary Loader Overlay */}
      {isGenerating && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-forest-dark/60 p-6 backdrop-blur-md"
          role="status"
          aria-live="polite"
        >
          <div className="flex flex-col items-center rounded-3xl border border-white/15 bg-forest/85 px-10 py-9 text-center text-white shadow-2xl backdrop-blur-lg">
            {/* TripNest Logo encircled by spinning ring */}
            <div className="relative flex h-28 w-28 items-center justify-center">
              <div className="absolute inset-0 rounded-full border-4 border-white/15" />
              <div className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-amber border-r-amber/70" />
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-white/10 shadow-inner">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber text-forest-dark shadow-lg">
                  <Compass className="h-8 w-8" />
                </div>
              </div>
            </div>

            <p className="mt-5 text-lg font-extrabold tracking-[0.14em] text-white">
              TRIPNEST
            </p>
            <p className="mt-1 text-xs font-semibold uppercase tracking-[0.16em] text-amber">
              Crafting your {selectedDestination?.name ?? ''} trip
            </p>
            <p className="mt-3 max-w-xs text-sm text-sand/90">
              {GEN_MESSAGES[genStep] ?? GEN_MESSAGES[0]}
            </p>
          </div>
        </div>
      )}

      {/* Login Required Modal Popup */}
      {showLoginModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="login-gate-title"
        >
          <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-line bg-white shadow-2xl">
            <button
              type="button"
              onClick={() => setShowLoginModal(false)}
              aria-label="Close popup"
              className="absolute right-4 top-4 rounded-full bg-white/20 p-1.5 text-white hover:bg-white/35"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="bg-gradient-to-br from-forest to-forest-light p-6 text-white">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-amber text-forest-dark shadow-sm">
                <Lock className="h-5 w-5" />
              </span>
              <h2 id="login-gate-title" className="font-display mt-3 text-2xl font-bold">
                Please login to plan your trip
              </h2>
              <p className="mt-1.5 text-sm text-sand/90">
                Sign in or create a free TripNest account to check your personalized itinerary,
                compare costs, and save your trip.
              </p>
            </div>

            <div className="p-6">
              <ul className="space-y-2.5 text-xs text-ink-muted">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  Unlock full day-wise itinerary &amp; editable activities
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  View Flight, Train &amp; Bus time + cost breakdown
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  Save, share on WhatsApp, export PDF &amp; sync to Android
                </li>
              </ul>

              <div className="mt-6 flex flex-col gap-2.5">
                <Link
                  href="/auth"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-forest-light"
                >
                  Sign In / Create Account
                </Link>
                <button
                  type="button"
                  onClick={() => setShowLoginModal(false)}
                  className="w-full rounded-xl border border-line px-5 py-2.5 text-xs font-semibold text-ink-muted hover:bg-sage hover:text-forest"
                >
                  Continue Exploring as Guest
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PlannerPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-ink-muted">
          Loading TripNest planner...
        </div>
      }
    >
      <PlannerContent />
    </Suspense>
  );
}
