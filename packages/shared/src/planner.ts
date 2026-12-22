import type {
  Attraction,
  BudgetStatus,
  Destination,
  ExpenseCategory,
  ExpenseEstimate,
  GeneratedTripPlan,
  ItineraryItem,
  PlannerInput,
  SavedTrip,
  TravelStyle,
  TripPace,
} from './types';

export const ESTIMATE_DISCLAIMER =
  'Indicative planning estimate only — TripNest uses curated regional data and rule-based logic. Prices, entry fees, opening hours, transport schedules, and hotel availability are NOT live quotes. Always verify with official tourism boards and providers before booking.';

export const TRAVEL_STYLE_LABELS: Record<TravelStyle, string> = {
  budget: 'Budget / Backpacker',
  balanced: 'Balanced Explorer',
  comfort: 'Comfort & Family',
  luxury: 'Luxury Retreat',
  adventure: 'Adventure & Outdoors',
  nature: 'Nature & Slow Travel',
  heritage: 'Heritage & Culture',
  spiritual: 'Spiritual & Wellness',
  weekend: 'Weekend Escape',
};

export const PACE_LABELS: Record<TripPace, string> = {
  relaxed: 'Relaxed (2 stops/day)',
  moderate: 'Moderate (2–3 stops/day)',
  packed: 'Packed (3+ stops/day)',
};

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  transport: 'Intercity Transport',
  accommodation: 'Accommodation',
  food: 'Food & Dining',
  local_travel: 'Local Travel & Transfers',
  activities: 'Activities & Entry Fees',
  other: 'Miscellaneous & Buffer',
};

const STYLE_MULTIPLIER: Record<TravelStyle, { stay: number; food: number; local: number; misc: number }> = {
  budget: { stay: 0.62, food: 0.68, local: 0.72, misc: 0.7 },
  balanced: { stay: 1.0, food: 1.0, local: 1.0, misc: 1.0 },
  weekend: { stay: 1.05, food: 1.05, local: 1.0, misc: 1.0 },
  nature: { stay: 0.95, food: 0.92, local: 1.08, misc: 0.95 },
  heritage: { stay: 0.98, food: 0.98, local: 0.95, misc: 1.0 },
  spiritual: { stay: 0.9, food: 0.88, local: 0.95, misc: 0.92 },
  adventure: { stay: 0.88, food: 0.95, local: 1.2, misc: 1.25 },
  comfort: { stay: 1.48, food: 1.32, local: 1.28, misc: 1.2 },
  luxury: { stay: 2.35, food: 1.85, local: 1.6, misc: 1.55 },
};

const NEAR_EAST_ORIGINS = new Set([
  'kolkata',
  'howrah',
  'siliguri',
  'siliguri / njp',
  'guwahati',
  'bhubaneswar',
  'puri',
  'shillong',
  'gangtok',
  'darjeeling',
  'jorhat',
  'patna',
  'ranchi',
]);

function roundTo50(value: number): number {
  return Math.max(0, Math.round(value / 50) * 50);
}

function estimateBaseIntercityTransport(origin: string, destination: Destination, style: TravelStyle): number {
  const normalized = origin.trim().toLowerCase();
  const isSameStateHub =
    (destination.stateCode === 'WB' && (normalized.includes('kolkata') || normalized.includes('siliguri') || normalized.includes('howrah'))) ||
    (destination.stateCode === 'OD' && (normalized.includes('bhubaneswar') || normalized.includes('puri'))) ||
    (destination.stateCode === 'AS' && (normalized.includes('guwahati') || normalized.includes('jorhat'))) ||
    (destination.stateCode === 'ML' && (normalized.includes('guwahati') || normalized.includes('shillong'))) ||
    (destination.stateCode === 'SK' && (normalized.includes('siliguri') || normalized.includes('gangtok'))) ||
    (destination.stateCode === 'UP' && (normalized.includes('delhi') || normalized.includes('lucknow') || normalized.includes('varanasi') || normalized.includes('agra'))) ||
    (destination.stateCode === 'UK' && (normalized.includes('delhi') || normalized.includes('dehradun') || normalized.includes('haridwar') || normalized.includes('rishikesh')));

  let baseRoundTrip = 4800; // Average pan-India / long rail+transfer
  if (isSameStateHub) {
    baseRoundTrip = 1400;
  } else if ([...NEAR_EAST_ORIGINS].some((hub) => normalized.includes(hub))) {
    baseRoundTrip = 2800;
  } else if (normalized.includes('delhi') || normalized.includes('mumbai') || normalized.includes('bengaluru') || normalized.includes('chennai') || normalized.includes('hyderabad')) {
    baseRoundTrip = 7800;
  }

  const styleAdj = style === 'luxury' ? 1.8 : style === 'comfort' ? 1.35 : style === 'budget' ? 0.72 : 1.0;
  return roundTo50(baseRoundTrip * styleAdj);
}

function scoreAttraction(attraction: Attraction, style: TravelStyle, includeHiddenGems: boolean): number {
  let score = 10;
  const cat = attraction.category.toLowerCase();
  if (style === 'adventure' && (cat.includes('adventure') || cat.includes('waterfall') || cat.includes('wildlife'))) {
    score += 8;
  }
  if (style === 'nature' && (cat.includes('nature') || cat.includes('viewpoint') || cat.includes('waterfall') || cat.includes('wildlife'))) {
    score += 8;
  }
  if (style === 'heritage' && (cat.includes('heritage') || cat.includes('culture') || cat.includes('spiritual'))) {
    score += 8;
  }
  if (style === 'spiritual' && (cat.includes('spiritual') || cat.includes('heritage') || cat.includes('culture'))) {
    score += 8;
  }
  if (style === 'budget' && attraction.entryFeeEstimate <= 50) {
    score += 5;
  }
  if (includeHiddenGems && attraction.isHiddenGem) {
    score += 4;
  }
  return score;
}

function addDaysIso(startDate: string | undefined, offsetDays: number): string | undefined {
  if (!startDate) return undefined;
  const d = new Date(`${startDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return undefined;
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function makeSlug(text: string): string {
  const clean = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  const rand = Math.random().toString(36).slice(2, 7);
  return `${clean || 'trip'}-${rand}`;
}

export function calculateExpenses(
  destination: Destination,
  startLocation: string,
  durationDays: number,
  travellerCount: number,
  travelStyle: TravelStyle,
  itineraryItems: ItineraryItem[]
): ExpenseEstimate[] {
  const safeDays = Math.max(1, Math.min(21, Math.round(durationDays)));
  const safeTravellers = Math.max(1, Math.min(30, Math.round(travellerCount)));
  const nights = Math.max(0, safeDays - 1);
  const mult = STYLE_MULTIPLIER[travelStyle];

  // Derive realistic per-night room baseline from destination budget band
  const midpoint = (destination.budgetMin + destination.budgetMax) / 2;
  const impliedDailyPerPerson = midpoint / Math.max(2, destination.recommendedDaysMax);
  const roomsNeeded = Math.ceil(safeTravellers / 2);

  const transportPerPerson = estimateBaseIntercityTransport(startLocation, destination, travelStyle);
  const transportTotal = roundTo50(transportPerPerson * safeTravellers);

  const baseNightlyRoom = Math.max(1400, Math.min(6200, impliedDailyPerPerson * 0.92));
  const stayTotal = nights === 0 ? 0 : roundTo50(baseNightlyRoom * mult.stay * roomsNeeded * nights);

  const baseFoodPerPersonDay = Math.max(450, Math.min(1200, impliedDailyPerPerson * 0.24));
  const foodTotal = roundTo50(baseFoodPerPersonDay * mult.food * safeTravellers * safeDays);

  const baseLocalPerDay = destination.stateCode === 'SK' || destination.stateCode === 'ML' ? 1300 : 850;
  const vehiclesNeeded = Math.ceil(safeTravellers / 4);
  const localTotal = roundTo50(baseLocalPerDay * mult.local * vehiclesNeeded * safeDays);

  const itineraryActivityTotal = itineraryItems.reduce((sum, item) => sum + (item.estimatedCost || 0), 0);
  const activitiesTotal = roundTo50(Math.max(itineraryActivityTotal, safeTravellers * 250));

  const subtotal = transportTotal + stayTotal + foodTotal + localTotal + activitiesTotal;
  const otherTotal = roundTo50(subtotal * 0.08 * mult.misc);

  const build = (
    category: ExpenseCategory,
    label: string,
    total: number,
    notes: string
  ): ExpenseEstimate => ({
    id: `exp-${category}`,
    category,
    label,
    estimatedAmount: total,
    perPersonAmount: Math.round(total / safeTravellers),
    notes,
  });

  return [
    build(
      'transport',
      EXPENSE_CATEGORY_LABELS.transport,
      transportTotal,
      `Round-trip estimate from ${startLocation || 'origin'} to ${destination.nearestHub}.`
    ),
    build(
      'accommodation',
      EXPENSE_CATEGORY_LABELS.accommodation,
      stayTotal,
      nights === 0
        ? 'Day trip — no overnight stay budgeted.'
        : `${nights} night(s) across ${roomsNeeded} room(s) (${TRAVEL_STYLE_LABELS[travelStyle]} tier).`
    ),
    build(
      'food',
      EXPENSE_CATEGORY_LABELS.food,
      foodTotal,
      `${safeDays} day(s) of meals, tea stops & local snacks for ${safeTravellers} traveller(s).`
    ),
    build(
      'local_travel',
      EXPENSE_CATEGORY_LABELS.local_travel,
      localTotal,
      `Local cabs/shared transfers across ${vehiclesNeeded} vehicle(s) incl. hillside variance.`
    ),
    build(
      'activities',
      EXPENSE_CATEGORY_LABELS.activities,
      activitiesTotal,
      'Estimated entry fees, viewpoints, boat rides, or guided experiences from itinerary.'
    ),
    build(
      'other',
      EXPENSE_CATEGORY_LABELS.other,
      otherTotal,
      '~8% contingency buffer for tips, permits, parking, and unexpected price shifts.'
    ),
  ];
}

export function generateTripPlan(
  destination: Destination,
  input: PlannerInput
): GeneratedTripPlan {
  const durationDays = Math.max(1, Math.min(14, Math.round(input.durationDays)));
  const travellerCount = Math.max(1, Math.min(30, Math.round(input.travellerCount)));
  const userBudget = Math.max(1000, Math.round(input.totalBudget));
  const startLocation = input.startLocation.trim() || 'Kolkata';
  const includeHiddenGems = input.includeHiddenGems ?? true;

  const rankedAttractions = [...destination.attractions].sort(
    (a, b) => scoreAttraction(b, input.travelStyle, includeHiddenGems) - scoreAttraction(a, input.travelStyle, includeHiddenGems)
  );

  const morningPool = rankedAttractions.filter((a) => a.bestTimeOfDay === 'morning');
  const afternoonPool = rankedAttractions.filter((a) => a.bestTimeOfDay === 'afternoon' || a.bestTimeOfDay === 'anytime');
  const eveningPool = rankedAttractions.filter((a) => a.bestTimeOfDay === 'evening');

  const usedIds = new Set<string>();
  const pickNext = (preferred: Attraction[]): Attraction | undefined => {
    const freshPref = preferred.find((a) => !usedIds.has(a.id));
    if (freshPref) {
      usedIds.add(freshPref.id);
      return freshPref;
    }
    const freshAny = rankedAttractions.find((a) => !usedIds.has(a.id));
    if (freshAny) {
      usedIds.add(freshAny.id);
      return freshAny;
    }
    return undefined;
  };

  const itinerary: ItineraryItem[] = [];
  let seq = 1;

  for (let day = 1; day <= durationDays; day += 1) {
    const pushItem = (
      timeSlot: ItineraryItem['timeSlot'],
      title: string,
      description: string,
      estimatedCost: number,
      attraction?: Attraction,
      notes?: string
    ) => {
      itinerary.push({
        id: `item-d${day}-${seq}`,
        dayNumber: day,
        attractionId: attraction?.id ?? null,
        activityTitle: title,
        description,
        timeSlot,
        estimatedCost: roundTo50(estimatedCost),
        sequenceNumber: seq,
        latitude: attraction?.latitude,
        longitude: attraction?.longitude,
        notes,
      });
      seq += 1;
    };

    if (day === 1) {
      pushItem(
        'Morning',
        `Arrive in ${destination.name} & Check In`,
        `Travel from ${startLocation} via ${destination.nearestHub}. Freshen up, settle into your stay, and confirm local transfer options.`,
        0,
        undefined,
        'Keep buffer time for road/train delays.'
      );
      const pm = pickNext(afternoonPool);
      if (pm) {
        pushItem(
          'Afternoon',
          pm.name,
          pm.description,
          pm.entryFeeEstimate * travellerCount,
          pm,
          `Approx. ${pm.visitDurationHours} hr visit`
        );
      } else {
        pushItem(
          'Afternoon',
          `Orient Around ${destination.name} Town Centre`,
          `Easy orientation walk, sample a regional lunch, and visit local handicraft stalls.`,
          200 * travellerCount
        );
      }
      const ev = pickNext(eveningPool);
      if (ev) {
        pushItem(
          'Evening',
          ev.name,
          ev.description,
          ev.entryFeeEstimate * travellerCount,
          ev,
          `Approx. ${ev.visitDurationHours} hr · Great at dusk`
        );
      } else {
        pushItem(
          'Evening',
          `Sunset View & Local Dinner in ${destination.name}`,
          `Unwind with regional cuisine and plan tomorrow’s early start.`,
          0
        );
      }
    } else if (day === durationDays && durationDays >= 2) {
      const am = pickNext(morningPool.length > 0 ? morningPool : rankedAttractions);
      if (am) {
        pushItem(
          'Morning',
          am.name,
          am.description,
          am.entryFeeEstimate * travellerCount,
          am,
          `Approx. ${am.visitDurationHours} hr visit`
        );
      } else {
        pushItem(
          'Morning',
          `Slow Morning & Souvenir Walk`,
          `Final morning photography stroll, local tea/coffee, and packing before check-out.`,
          0
        );
      }
      if (input.pace !== 'relaxed') {
        const extra = pickNext(afternoonPool);
        if (extra) {
          pushItem(
            'Afternoon',
            extra.name,
            extra.description,
            extra.entryFeeEstimate * travellerCount,
            extra,
            `Approx. ${extra.visitDurationHours} hr visit`
          );
        }
      }
      pushItem(
        'Evening',
        `Depart ${destination.name} for ${startLocation}`,
        `Leave ample buffer for highway or station transfers back to ${destination.nearestHub}.`,
        0,
        undefined,
        'Confirm return schedule a day prior.'
      );
    } else {
      const am = pickNext(morningPool);
      if (am) {
        pushItem(
          'Morning',
          am.name,
          am.description,
          am.entryFeeEstimate * travellerCount,
          am,
          `Approx. ${am.visitDurationHours} hr · Ideal morning light`
        );
      } else {
        pushItem(
          'Morning',
          `Sunrise Excursion & Scenic Drive`,
          `Revisit your favourite viewpoint or explore a quiet village road nearby.`,
          250 * travellerCount
        );
      }

      const pm = pickNext(afternoonPool);
      if (pm) {
        pushItem(
          'Afternoon',
          pm.name,
          pm.description,
          pm.entryFeeEstimate * travellerCount,
          pm,
          `Approx. ${pm.visitDurationHours} hr visit`
        );
      } else {
        pushItem(
          'Afternoon',
          `Hidden Gem Cafe & Regional Experience`,
          `Take an unhurried afternoon discovering local cuisine, markets, or craft workshops around ${destination.name}.`,
          300 * travellerCount
        );
      }

      if (input.pace === 'packed' || input.pace === 'moderate') {
        const ev = pickNext(eveningPool);
        if (ev) {
          pushItem(
            'Evening',
            ev.name,
            ev.description,
            ev.entryFeeEstimate * travellerCount,
            ev,
            `Approx. ${ev.visitDurationHours} hr`
          );
        } else {
          pushItem(
            'Evening',
            `Evening Market Walk & Regional Dinner`,
            `Relaxed twilight promenade and dinner featuring authentic ${destination.stateName} flavours.`,
            0
          );
        }
      }
    }
  }

  const expenses = calculateExpenses(
    destination,
    startLocation,
    durationDays,
    travellerCount,
    input.travelStyle,
    itinerary
  );

  const estimatedTotal = expenses.reduce((sum, e) => sum + e.estimatedAmount, 0);
  const estimatedPerPerson = Math.round(estimatedTotal / travellerCount);
  const budgetDifference = userBudget - estimatedTotal;

  let budgetStatus: BudgetStatus = 'balanced';
  if (budgetDifference < -estimatedTotal * 0.08) {
    budgetStatus = 'tight';
  } else if (budgetDifference > estimatedTotal * 0.15) {
    budgetStatus = 'comfortable';
  }

  const suggestions: string[] = [];
  if (budgetStatus === 'tight') {
    suggestions.push(
      `Your target budget is ${formatINR(Math.abs(budgetDifference))} below the estimated total. Switching to the Budget style or shared transfers can trim costs substantially.`
    );
    if (durationDays > destination.recommendedDaysMin) {
      suggestions.push(
        `Consider shortening the trip to ${destination.recommendedDaysMin} day(s) to stay comfortably within ${formatINR(userBudget)}.`
      );
    }
  } else if (budgetStatus === 'comfortable') {
    suggestions.push(
      `You have roughly ${formatINR(budgetDifference)} of headroom — great for upgrading to heritage stays, a private cab, or guided excursions.`
    );
  } else {
    suggestions.push(
      `Your budget matches the indicative cost band well. Keep an extra 8–10% cushion for seasonal surcharges.`
    );
  }

  if (destination.permitsInfo) {
    suggestions.push(`Permit reminder: ${destination.permitsInfo}`);
  }
  if (durationDays > 5) {
    suggestions.push(
      `With ${durationDays} days, consider pairing ${destination.name} with another nearby destination in ${destination.stateName}.`
    );
  }

  const assumptions = [
    `Based on ${travellerCount} traveller(s), ${durationDays} day(s) / ${Math.max(0, durationDays - 1)} night(s), sharing ${Math.ceil(travellerCount / 2)} double room(s).`,
    `Travel style applied: ${TRAVEL_STYLE_LABELS[input.travelStyle]} · Pace: ${PACE_LABELS[input.pace]}.`,
    `Intercity transport estimated from ${startLocation} to ${destination.nearestHub}; actual fares vary by season and booking window.`,
    `Attraction fees reflect indicative Indian-resident estimates (data last checked ${destination.lastCheckedAt}).`,
  ];

  const startDate = input.startDate || undefined;
  const endDate = addDaysIso(startDate, Math.max(0, durationDays - 1));

  return {
    tripName:
      input.tripName?.trim() || `${durationDays}-Day ${destination.name} Escape`,
    destination,
    startLocation,
    durationDays,
    travellerCount,
    startDate,
    endDate,
    travelStyle: input.travelStyle,
    pace: input.pace,
    userBudget,
    estimatedTotal,
    estimatedPerPerson,
    budgetDifference,
    budgetStatus,
    itinerary,
    expenses,
    assumptions,
    suggestions,
    disclaimer: ESTIMATE_DISCLAIMER,
    generatedAt: new Date().toISOString(),
    engineMode: 'deterministic_rules',
  };
}

export function planToSavedTrip(plan: GeneratedTripPlan, userId?: string): SavedTrip {
  const now = new Date().toISOString();
  return {
    id: `trip-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    userId,
    tripName: plan.tripName,
    startLocation: plan.startLocation,
    destinationId: plan.destination.id,
    destinationSlug: plan.destination.slug,
    destinationName: plan.destination.name,
    stateName: plan.destination.stateName,
    startDate: plan.startDate,
    endDate: plan.endDate,
    durationDays: plan.durationDays,
    travellerCount: plan.travellerCount,
    budget: plan.userBudget,
    estimatedTotal: plan.estimatedTotal,
    travelStyle: plan.travelStyle,
    pace: plan.pace,
    isShared: true,
    shareSlug: makeSlug(plan.tripName),
    itinerary: plan.itinerary,
    expenses: plan.expenses,
    createdAt: now,
    updatedAt: now,
  };
}

export function formatINR(amount: number): string {
  const rounded = Math.round(amount);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(rounded);
}

export function getGoogleMapsDirectionsUrl(lat: number, lng: number, label?: string): string {
  const query = label ? `${lat},${lng}` : `${lat},${lng}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`;
}

export function getOpenStreetMapUrl(lat: number, lng: number, zoom = 13): string {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=${zoom}/${lat}/${lng}`;
}

export function formatTripAsShareText(trip: {
  tripName: string;
  destinationName: string;
  stateName: string;
  startLocation: string;
  durationDays: number;
  travellerCount: number;
  estimatedTotal: number;
  itinerary: ItineraryItem[];
  expenses: ExpenseEstimate[];
}): string {
  const lines: string[] = [
    `TripNest Itinerary: ${trip.tripName}`,
    `${trip.destinationName}, ${trip.stateName} · ${trip.durationDays} Day(s) · ${trip.travellerCount} Traveller(s)`,
    `From: ${trip.startLocation}`,
    `Estimated Total (indicative): ${formatINR(trip.estimatedTotal)}`,
    '',
    'DAY-WISE PLAN',
  ];

  const days = [...new Set(trip.itinerary.map((i) => i.dayNumber))].sort((a, b) => a - b);
  for (const day of days) {
    lines.push(`Day ${day}:`);
    const items = trip.itinerary.filter((i) => i.dayNumber === day);
    for (const item of items) {
      const fee = item.estimatedCost > 0 ? ` (~${formatINR(item.estimatedCost)})` : '';
      lines.push(`  - [${item.timeSlot}] ${item.activityTitle}${fee}`);
    }
  }

  lines.push('', 'INDICATIVE BUDGET BREAKDOWN');
  for (const exp of trip.expenses) {
    lines.push(`  - ${exp.label}: ${formatINR(exp.estimatedAmount)}`);
  }
  lines.push('', 'Note: Indicative estimates generated by TripNest — verify live prices before booking.');
  return lines.join('\n');
}

export function encodeTripPayload(trip: SavedTrip): string {
  const compact = {
    n: trip.tripName,
    d: trip.destinationName,
    s: trip.stateName,
    ds: trip.destinationSlug,
    o: trip.startLocation,
    days: trip.durationDays,
    pax: trip.travellerCount,
    b: trip.budget,
    t: trip.estimatedTotal,
    st: trip.travelStyle,
    p: trip.pace,
    it: trip.itinerary.map((i) => ({
      d: i.dayNumber,
      slot: i.timeSlot,
      title: i.activityTitle,
      desc: i.description,
      c: i.estimatedCost,
    })),
    ex: trip.expenses.map((e) => ({
      cat: e.category,
      lbl: e.label,
      amt: e.estimatedAmount,
      nt: e.notes,
    })),
  };
  const json = JSON.stringify(compact);
  if (typeof btoa === 'function') {
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (const byte of bytes) bin += String.fromCharCode(byte);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  const nodeBuffer = (globalThis as { Buffer?: { from: (s: string, enc: string) => { toString: (enc: string) => string } } }).Buffer;
  if (nodeBuffer) {
    return nodeBuffer.from(json, 'utf-8').toString('base64url');
  }
  return json;
}

export function decodeTripPayload(encoded: string): Partial<SavedTrip> | null {
  try {
    let json = '';
    if (typeof atob === 'function') {
      const b64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
      const bin = atob(b64);
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      json = new TextDecoder().decode(bytes);
    } else {
      const nodeBuffer = (globalThis as { Buffer?: { from: (s: string, enc: string) => { toString: (enc: string) => string } } }).Buffer;
      json = nodeBuffer ? nodeBuffer.from(encoded, 'base64url').toString('utf-8') : encoded;
    }
    const raw = JSON.parse(json) as {
      n: string;
      d: string;
      s: string;
      ds: string;
      o: string;
      days: number;
      pax: number;
      b: number;
      t: number;
      st: TravelStyle;
      p: TripPace;
      it: Array<{ d: number; slot: ItineraryItem['timeSlot']; title: string; desc: string; c: number }>;
      ex: Array<{ cat: ExpenseCategory; lbl: string; amt: number; nt: string }>;
    };
    return {
      tripName: raw.n,
      destinationName: raw.d,
      stateName: raw.s,
      destinationSlug: raw.ds,
      startLocation: raw.o,
      durationDays: raw.days,
      travellerCount: raw.pax,
      budget: raw.b,
      estimatedTotal: raw.t,
      travelStyle: raw.st,
      pace: raw.p,
      itinerary: raw.it.map((item, idx) => ({
        id: `shared-it-${idx}`,
        dayNumber: item.d,
        timeSlot: item.slot,
        activityTitle: item.title,
        description: item.desc,
        estimatedCost: item.c,
        sequenceNumber: idx + 1,
      })),
      expenses: raw.ex.map((exp, idx) => ({
        id: `shared-ex-${idx}`,
        category: exp.cat,
        label: exp.lbl,
        estimatedAmount: exp.amt,
        perPersonAmount: Math.round(exp.amt / Math.max(1, raw.pax)),
        notes: exp.nt,
      })),
    };
  } catch {
    return null;
  }
}
