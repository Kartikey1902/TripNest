import type {
  Destination,
  ExpenseCategory,
  ExpenseEstimate,
  ItineraryItem,
  TravelStyle,
  TripPace,
} from './types';

export interface CircuitPlanInput {
  stops: Destination[];
  startLocation: string;
  totalDays: number;
  travellerCount: number;
  totalBudget: number;
  travelStyle: TravelStyle;
  pace: TripPace;
  startDate?: string;
}

export interface CircuitStopSummary {
  destination: Destination;
  dayStart: number;
  dayEnd: number;
  daysAllocated: number;
}

export interface CircuitPlanResult {
  title: string;
  startLocation: string;
  stops: CircuitStopSummary[];
  durationDays: number;
  travellerCount: number;
  totalBudget: number;
  estimatedTotal: number;
  perPersonEstimate: number;
  itinerary: ItineraryItem[];
  expenses: ExpenseEstimate[];
  disclaimer: string;
}

function approxKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 1.28);
}

/**
 * Combines 2–4 destinations into a single unified multi-stop day-by-day itinerary
 * and 6-category indicative budget breakdown.
 */
export function generateCircuitPlan(input: CircuitPlanInput): CircuitPlanResult {
  const stops = input.stops.slice(0, 4);
  const count = stops.length;
  const durationDays = Math.max(count, Math.min(14, Math.round(input.totalDays)));
  const travellerCount = Math.max(1, Math.min(30, Math.round(input.travellerCount)));

  // Distribute days across stops evenly (front-loading remainder)
  const baseDays = Math.floor(durationDays / count);
  const extra = durationDays % count;
  const stopSummaries: CircuitStopSummary[] = [];
  let cursor = 1;
  stops.forEach((destination, idx) => {
    const daysAllocated = baseDays + (idx < extra ? 1 : 0);
    stopSummaries.push({
      destination,
      dayStart: cursor,
      dayEnd: cursor + daysAllocated - 1,
      daysAllocated,
    });
    cursor += daysAllocated;
  });

  const maxSlotsPerDay = input.pace === 'relaxed' ? 2 : input.pace === 'packed' ? 4 : 3;
  const itinerary: ItineraryItem[] = [];
  const slots: ItineraryItem['timeSlot'][] = ['Morning', 'Afternoon', 'Evening'];

  let totalActivityCost = 0;
  let interCityKm = 0;

  stopSummaries.forEach((summary, stopIdx) => {
    const dest = summary.destination;
    const prevDest = stopIdx > 0 ? stopSummaries[stopIdx - 1].destination : null;

    let attrCursor = 0;
    for (let d = summary.dayStart; d <= summary.dayEnd; d += 1) {
      const isArrivalDay = d === summary.dayStart;
      if (isArrivalDay) {
        if (stopIdx === 0) {
          itinerary.push({
            id: `circuit-d${d}-arrive`,
            dayNumber: d,
            timeSlot: 'Morning',
            activityTitle: `Arrive in ${dest.name} from ${input.startLocation}`,
            description: `Check in near your preferred zone and head out smoothly. Hub: ${dest.nearestHub}.`,
            estimatedCost: 0,
            notes: 'Transfer',
            sequenceNumber: 0,
          });
        } else if (prevDest) {
          const legKm = approxKm(prevDest.latitude, prevDest.longitude, dest.latitude, dest.longitude);
          interCityKm += legKm;
          itinerary.push({
            id: `circuit-d${d}-leg`,
            dayNumber: d,
            timeSlot: 'Morning',
            activityTitle: `Transfer: ${prevDest.name} → ${dest.name} (~${legKm} km)`,
            description: `Scenic inter-city drive or rail hop between stops. Confirm local cab/bus timings a day ahead.`,
            estimatedCost: Math.round(legKm * 12),
            notes: 'Transfer',
            sequenceNumber: 0,
          });
        }
      }

      const slotsForThisDay = isArrivalDay ? Math.max(1, maxSlotsPerDay - 1) : maxSlotsPerDay;
      for (let s = 0; s < slotsForThisDay; s += 1) {
        const attr = dest.attractions[attrCursor % dest.attractions.length];
        attrCursor += 1;
        const cost = attr.entryFeeEstimate * travellerCount;
        totalActivityCost += cost;
        itinerary.push({
          id: `circuit-d${d}-s${s}-${attr.id}`,
          dayNumber: d,
          timeSlot: slots[(s + (isArrivalDay ? 1 : 0)) % slots.length],
          attractionId: attr.id,
          activityTitle: `${attr.name} (${dest.name})`,
          description: attr.description,
          estimatedCost: cost,
          notes: attr.category,
          latitude: attr.latitude,
          longitude: attr.longitude,
          sequenceNumber: s + (isArrivalDay ? 1 : 0),
        });
      }
    }
  });

  // Indicative style multiplier for stay/food/local travel
  const styleMult =
    input.travelStyle === 'budget'
      ? 0.72
      : input.travelStyle === 'luxury'
        ? 1.9
        : input.travelStyle === 'comfort'
          ? 1.35
          : 1.0;

  const avgMinPerPerson =
    stops.reduce((acc, d) => acc + d.budgetMin, 0) / Math.max(1, stops.length);
  const perDayBase = Math.max(1200, Math.round((avgMinPerPerson / 3) * styleMult));
  const roomsNeeded = Math.max(1, Math.ceil(travellerCount / 2));

  const transportCost = Math.round(
    (2200 * travellerCount + interCityKm * 14 * Math.max(1, Math.ceil(travellerCount / 4))) *
      (input.travelStyle === 'budget' ? 0.7 : 1.0)
  );
  const accommodationCost = Math.round(Math.max(1, durationDays - 1) * roomsNeeded * perDayBase * 1.15);
  const foodCost = Math.round(durationDays * travellerCount * Math.round(620 * styleMult));
  const localTravelCost = Math.round(durationDays * Math.max(1, Math.ceil(travellerCount / 4)) * 900);
  const activitiesCost = Math.round(totalActivityCost);
  const bufferCost = Math.round((transportCost + accommodationCost + foodCost + localTravelCost + activitiesCost) * 0.08);

  const expenses: ExpenseEstimate[] = [
    {
      id: 'exp-transport',
      category: 'transport' as ExpenseCategory,
      label: 'Inter-city & Hub Transfers',
      estimatedAmount: transportCost,
      perPersonAmount: Math.round(transportCost / travellerCount),
      notes: 'Approximate hub arrivals plus transfers between stops',
    },
    {
      id: 'exp-stay',
      category: 'accommodation' as ExpenseCategory,
      label: `Stays (${roomsNeeded} room${roomsNeeded > 1 ? 's' : ''} × ${Math.max(1, durationDays - 1)} nights)`,
      estimatedAmount: accommodationCost,
      perPersonAmount: Math.round(accommodationCost / travellerCount),
      notes: 'Indicative mid-tier twin-sharing average',
    },
    {
      id: 'exp-food',
      category: 'food' as ExpenseCategory,
      label: 'Food & Local Cafés',
      estimatedAmount: foodCost,
      perPersonAmount: Math.round(foodCost / travellerCount),
      notes: 'Daily regional meals, tea stops & water',
    },
    {
      id: 'exp-local',
      category: 'local_travel' as ExpenseCategory,
      label: 'Local Sightseeing Cabs',
      estimatedAmount: localTravelCost,
      perPersonAmount: Math.round(localTravelCost / travellerCount),
      notes: 'Shared or private local hops across stops',
    },
    {
      id: 'exp-act',
      category: 'activities' as ExpenseCategory,
      label: 'Entries & Permits',
      estimatedAmount: activitiesCost,
      perPersonAmount: Math.round(activitiesCost / travellerCount),
      notes: 'Indicative Indian-resident attraction fees',
    },
    {
      id: 'exp-other',
      category: 'other' as ExpenseCategory,
      label: 'Contingency Buffer (8%)',
      estimatedAmount: bufferCost,
      perPersonAmount: Math.round(bufferCost / travellerCount),
      notes: 'Tips, snacks, parking & minor changes',
    },
  ];

  const estimatedTotal = expenses.reduce((sum, e) => sum + e.estimatedAmount, 0);

  return {
    title: `${durationDays}-Day ${stops.map((s) => s.name).join(' → ')} Circuit`,
    startLocation: input.startLocation,
    stops: stopSummaries,
    durationDays,
    travellerCount,
    totalBudget: input.totalBudget,
    estimatedTotal,
    perPersonEstimate: Math.round(estimatedTotal / travellerCount),
    itinerary,
    expenses,
    disclaimer:
      'Indicative multi-stop estimate only — excludes live flight/train surges, seasonal hotel peaks, and personal shopping.',
  };
}
