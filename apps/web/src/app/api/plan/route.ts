import { NextResponse } from 'next/server';
import {
  SEED_DESTINATIONS,
  generateTripPlan,
  type PlannerInput,
  type TravelStyle,
  type TripPace,
} from '@tripnest/shared';

const VALID_STYLES = new Set<TravelStyle>([
  'budget',
  'balanced',
  'comfort',
  'luxury',
  'adventure',
  'nature',
  'heritage',
  'spiritual',
  'weekend',
]);

const VALID_PACES = new Set<TripPace>(['relaxed', 'moderate', 'packed']);

/**
 * POST /api/plan
 * Server-side validated trip-planning endpoint.
 * Currently uses TripNest's deterministic rule-based engine over curated data.
 * A server-only generative AI provider (e.g., process.env.AI_API_KEY) can be
 * optionally layered here in a future release without changing frontend contracts.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<PlannerInput>;
    const destinationSlug = String(body.destinationSlug ?? '').trim().toLowerCase();
    const destination = SEED_DESTINATIONS.find((d) => d.slug === destinationSlug);

    if (!destination) {
      return NextResponse.json(
        { error: 'Please select a valid Eastern India destination.' },
        { status: 400 }
      );
    }

    const durationDays = Number(body.durationDays);
    const travellerCount = Number(body.travellerCount);
    const totalBudget = Number(body.totalBudget);

    if (!Number.isFinite(durationDays) || durationDays < 1 || durationDays > 14) {
      return NextResponse.json(
        { error: 'Duration must be between 1 and 14 days.' },
        { status: 400 }
      );
    }

    if (!Number.isFinite(travellerCount) || travellerCount < 1 || travellerCount > 30) {
      return NextResponse.json(
        { error: 'Traveller count must be between 1 and 30.' },
        { status: 400 }
      );
    }

    if (!Number.isFinite(totalBudget) || totalBudget < 1000 || totalBudget > 5_000_000) {
      return NextResponse.json(
        { error: 'Budget must be between ₹1,000 and ₹50,00,000.' },
        { status: 400 }
      );
    }

    const travelStyle: TravelStyle = VALID_STYLES.has(body.travelStyle as TravelStyle)
      ? (body.travelStyle as TravelStyle)
      : 'balanced';
    const pace: TripPace = VALID_PACES.has(body.pace as TripPace)
      ? (body.pace as TripPace)
      : 'moderate';

    const plan = generateTripPlan(destination, {
      destinationSlug,
      startLocation: String(body.startLocation ?? 'Kolkata').slice(0, 80).trim(),
      durationDays,
      travellerCount,
      totalBudget,
      travelStyle,
      pace,
      startDate: body.startDate ? String(body.startDate).slice(0, 10) : undefined,
      tripName: body.tripName ? String(body.tripName).slice(0, 100).trim() : undefined,
      includeHiddenGems: body.includeHiddenGems !== false,
    });

    return NextResponse.json({ plan });
  } catch {
    return NextResponse.json(
      { error: 'Invalid trip planning request payload.' },
      { status: 400 }
    );
  }
}
