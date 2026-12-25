import assert from 'node:assert/strict';
import test from 'node:test';
import { SEED_DESTINATIONS, SEED_STATES } from './data/seed.ts';
import { filterDestinations } from './data/filters.ts';
import {
  CIRCUIT_TEMPLATES,
  DESTINATION_FOODS,
  SEO_GUIDES,
  formatWhatsAppShareText,
  getDestinationsForMonth,
  getPackingChecklist,
  parseNaturalLanguageTripPrompt,
} from './data/discovery.ts';
import {
  estimateTransportOptions,
  getGoogleMapsRouteUrl,
  getTransportCheckLink,
  getTravelRouteSteps,
} from './transport.ts';
import { decodeWmoWeather, getOpenMeteoUrl, parseOpenMeteoResponse } from './weather.ts';
import { wrapWithCuelinks } from './affiliates.ts';
import { getStayPartnerLinks } from './partners.ts';
import {
  isAccommodationEligibleForPublic,
  isValidSlug,
  slugifyCatalogName,
  validateAccommodationGovernance,
} from './accommodations.ts';
import { generateCircuitPlan } from './circuit.ts';
import {
  decodeTripPayload,
  encodeTripPayload,
  formatINR,
  formatTripAsShareText,
  generateTripPlan,
  planToSavedTrip,
} from './planner.ts';

test('seed covers all 7 launch states and >= 30 destinations', () => {
  assert.equal(SEED_STATES.length, 7);
  assert.ok(SEED_DESTINATIONS.length >= 30, `Expected >= 30 destinations, got ${SEED_DESTINATIONS.length}`);
  const slugs = new Set(SEED_DESTINATIONS.map((d) => d.slug));
  assert.equal(slugs.size, SEED_DESTINATIONS.length, 'Destination slugs must be unique');
  for (const dest of SEED_DESTINATIONS) {
    assert.ok(dest.attractions.length >= 3, `${dest.name} needs >= 3 attractions`);
    assert.ok(dest.budgetMax >= dest.budgetMin, `${dest.name} budgetMax must be >= budgetMin`);
  }
});

test('filterDestinations filters by state, query, hidden gems, and sorts by budget', () => {
  const sikkim = filterDestinations(SEED_DESTINATIONS, { stateCode: 'SK' });
  assert.equal(sikkim.length, 4);
  const hidden = filterDestinations(SEED_DESTINATIONS, { hiddenGemsOnly: true });
  assert.ok(hidden.length >= 5);
  const search = filterDestinations(SEED_DESTINATIONS, { query: 'living root' });
  assert.ok(search.some((d) => d.slug === 'cherrapunji'));
  const sorted = filterDestinations(SEED_DESTINATIONS, { sortBy: 'budget_asc' });
  assert.ok(sorted[0].budgetMin <= sorted[sorted.length - 1].budgetMin);
});

test('generateTripPlan produces valid day-wise itinerary and matching expense totals', () => {
  const darjeeling = SEED_DESTINATIONS.find((d) => d.slug === 'darjeeling');
  assert.ok(darjeeling);

  const plan = generateTripPlan(darjeeling, {
    destinationSlug: 'darjeeling',
    startLocation: 'Kolkata',
    durationDays: 4,
    travellerCount: 2,
    totalBudget: 35000,
    travelStyle: 'balanced',
    pace: 'moderate',
    startDate: '2026-11-10',
  });

  assert.equal(plan.durationDays, 4);
  assert.equal(plan.endDate, '2026-11-13');
  assert.equal(plan.expenses.length, 6);
  const sum = plan.expenses.reduce((acc, e) => acc + e.estimatedAmount, 0);
  assert.equal(plan.estimatedTotal, sum);
  assert.ok(plan.itinerary.some((i) => i.dayNumber === 1));
  assert.ok(plan.itinerary.some((i) => i.dayNumber === 4));
  assert.ok(plan.disclaimer.includes('Indicative'));
});

test('share encode/decode and share text work cleanly', () => {
  const dawki = SEED_DESTINATIONS.find((d) => d.slug === 'dawki');
  assert.ok(dawki);
  const plan = generateTripPlan(dawki, {
    destinationSlug: 'dawki',
    startLocation: 'Guwahati',
    durationDays: 2,
    travellerCount: 3,
    totalBudget: 25000,
    travelStyle: 'adventure',
    pace: 'moderate',
  });
  const saved = planToSavedTrip(plan);
  const encoded = encodeTripPayload(saved);
  const decoded = decodeTripPayload(encoded);
  assert.ok(decoded);
  assert.equal(decoded.destinationName, 'Dawki');
  assert.equal(decoded.travellerCount, 3);
  assert.equal(decoded.itinerary?.length, saved.itinerary.length);

  const text = formatTripAsShareText(saved);
  assert.ok(text.includes('Dawki'));
  assert.ok(text.includes('INDICATIVE BUDGET BREAKDOWN'));
  assert.ok(formatINR(12500).includes('12,500'));
});

test('discovery helpers: NLP parser, month filter, packing checklist, circuits, foods & WhatsApp text', () => {
  const parsed = parseNaturalLanguageTripPrompt(
    'Plan a 4-day Meghalaya trip for 2 under 25k with waterfalls from Guwahati',
    SEED_DESTINATIONS
  );
  assert.equal(parsed.destinationSlug, 'cherrapunji');
  assert.equal(parsed.durationDays, 4);
  assert.equal(parsed.travellerCount, 2);
  assert.equal(parsed.totalBudget, 25000);
  assert.equal(parsed.travelStyle, 'adventure');
  assert.equal(parsed.startLocation, 'Guwahati');

  const dec = getDestinationsForMonth(SEED_DESTINATIONS, 12);
  assert.ok(dec.length >= 15);

  const lachung = SEED_DESTINATIONS.find((d) => d.slug === 'lachung');
  assert.ok(lachung);
  const packing = getPackingChecklist(lachung, 'adventure');
  assert.equal(packing.length, 3);
  assert.ok(packing[0].items.some((i) => i.toLowerCase().includes('permit')));

  assert.ok(CIRCUIT_TEMPLATES.length >= 4);
  assert.ok(SEO_GUIDES.length >= 4);
  for (const dest of SEED_DESTINATIONS) {
    assert.ok((DESTINATION_FOODS[dest.slug] ?? []).length >= 3, `Missing local foods for ${dest.slug}`);
  }

  const plan = generateTripPlan(lachung, {
    destinationSlug: 'lachung',
    startLocation: 'Gangtok',
    durationDays: 3,
    travellerCount: 4,
    totalBudget: 48000,
    travelStyle: 'adventure',
    pace: 'moderate',
  });
  const wa = formatWhatsAppShareText(planToSavedTrip(plan), 4);
  assert.ok(wa.includes('each for 4'));
});

test('estimateTransportOptions compares flight, train and bus with realistic durations and fares', () => {
  const darjeeling = SEED_DESTINATIONS.find((d) => d.slug === 'darjeeling');
  const digha = SEED_DESTINATIONS.find((d) => d.slug === 'digha');
  assert.ok(darjeeling && digha);

  const kolToDarj = estimateTransportOptions('Kolkata', darjeeling, 'balanced');
  assert.equal(kolToDarj.options.length, 3);
  assert.ok(kolToDarj.approxDistanceKm > 400);
  const flight = kolToDarj.options.find((o) => o.mode === 'flight');
  const train = kolToDarj.options.find((o) => o.mode === 'train');
  const bus = kolToDarj.options.find((o) => o.mode === 'bus');
  assert.ok(flight?.available && train?.available && bus?.available);
  assert.ok(flight.estimatedHoursOneWay < train.estimatedHoursOneWay);

  const delhiToDarj = estimateTransportOptions('Delhi', darjeeling, 'balanced');
  assert.equal(delhiToDarj.recommendedMode, 'flight');
  const delBus = delhiToDarj.options.find((o) => o.mode === 'bus');
  assert.equal(delBus?.available, false);

  const kolToDigha = estimateTransportOptions('Kolkata', digha, 'budget');
  assert.equal(kolToDigha.recommendedMode, 'bus');
  const mapUrl = getGoogleMapsRouteUrl('Kolkata', darjeeling.latitude, darjeeling.longitude);
  assert.ok(mapUrl.includes('Kolkata'));

  const rishikesh = SEED_DESTINATIONS.find((d) => d.slug === 'rishikesh');
  const varanasi = SEED_DESTINATIONS.find((d) => d.slug === 'varanasi');
  assert.ok(rishikesh && varanasi);
  const delToRish = estimateTransportOptions('Delhi', rishikesh, 'adventure');
  assert.ok(delToRish.recommendedMode === 'bus' || delToRish.recommendedMode === 'train');
  const delToVns = estimateTransportOptions('Delhi', varanasi, 'balanced');
  assert.ok(delToVns.options.some((o) => o.mode === 'train' && o.available));

  const trainRoute = getTravelRouteSteps('Kolkata', darjeeling, 'train', 'balanced');
  assert.equal(trainRoute.steps.length, 4);
  assert.ok(trainRoute.headline.includes('NJP'));
  const flightRoute = getTravelRouteSteps('Delhi', rishikesh, 'flight', 'comfort');
  assert.ok(flightRoute.headline.includes('DED'));
  assert.ok(flightRoute.mapsUrl.includes('Delhi'));
});

test('weather parser, partner links, and multi-stop circuit planner work accurately', () => {
  const url = getOpenMeteoUrl(27.041, 88.2663);
  assert.ok(url.includes('open-meteo.com'));
  assert.equal(decodeWmoWeather(0).label, 'Clear Sky');
  assert.equal(decodeWmoWeather(63).label, 'Rain');

  const forecast = parseOpenMeteoResponse({
    current: { temperature_2m: 14.4, relative_humidity_2m: 62, wind_speed_10m: 9.2, weather_code: 1 },
    daily: {
      time: ['2026-12-22', '2026-12-23'],
      weather_code: [0, 2],
      temperature_2m_max: [18.1, 17.6],
      temperature_2m_min: [7.2, 6.8],
      precipitation_probability_max: [10, 25],
    },
  });
  assert.ok(forecast);
  assert.equal(forecast.currentTemp, 14);
  assert.equal(forecast.days.length, 2);

  const stays = getStayPartnerLinks('Darjeeling', 'West Bengal', {
    bookingAid: '12345',
    agodaCid: '99887',
    cuelinksPubId: '55555',
  });
  assert.equal(stays.length, 4);
  assert.ok(stays.find((s) => s.id === 'booking')?.url.includes('aid=12345'));
  assert.ok(stays.find((s) => s.id === 'agoda')?.url.includes('cid=99887'));
  assert.ok(stays.find((s) => s.id === 'makemytrip')?.url.includes('linksredirect.com/?pub_id=55555'));
  assert.equal(wrapWithCuelinks('https://www.redbus.in/', ''), 'https://www.redbus.in/');

  const busLink = getTransportCheckLink('bus', 'Kolkata', 'Digha', { cuelinksPubId: '55555' });
  assert.ok(busLink.url.includes('linksredirect.com/?pub_id=55555'));
  const trainLink = getTransportCheckLink('train', 'Kolkata', 'Digha', { cuelinksPubId: '55555' });
  assert.equal(trainLink.isAffiliate, false);
  assert.ok(trainLink.url.includes('irctc.co.in'));

  const haridwar = SEED_DESTINATIONS.find((d) => d.slug === 'haridwar');
  const rishikesh = SEED_DESTINATIONS.find((d) => d.slug === 'rishikesh');
  const mussoorie = SEED_DESTINATIONS.find((d) => d.slug === 'mussoorie');
  assert.ok(haridwar && rishikesh && mussoorie);
  const circuit = generateCircuitPlan({
    stops: [haridwar, rishikesh, mussoorie],
    startLocation: 'Delhi',
    totalDays: 6,
    travellerCount: 2,
    totalBudget: 40000,
    travelStyle: 'balanced',
    pace: 'moderate',
  });
  assert.equal(circuit.stops.length, 3);
  assert.equal(circuit.durationDays, 6);
  assert.equal(circuit.expenses.length, 6);
  assert.equal(
    circuit.estimatedTotal,
    circuit.expenses.reduce((s, e) => s + e.estimatedAmount, 0)
  );
  assert.ok(circuit.itinerary.some((i) => i.activityTitle.includes('Transfer:')));
});

test('Phase C accommodation validation enforces sample, verification, and price safeguards', () => {
  assert.equal(slugifyCatalogName('Pine Ridge Homestay, Darjeeling!'), 'pine-ridge-homestay-darjeeling');
  assert.equal(isValidSlug('pine-ridge-homestay'), true);
  assert.equal(isValidSlug('Pine Ridge!'), false);

  assert.ok(
    validateAccommodationGovernance({
      listingStatus: 'published',
      isSampleData: true,
      isVerified: true,
      lastVerifiedAt: '2026-12-24',
    })
  );
  assert.ok(
    validateAccommodationGovernance({
      listingStatus: 'published',
      isSampleData: false,
      isVerified: false,
      lastVerifiedAt: null,
    })
  );
  assert.ok(
    validateAccommodationGovernance({
      listingStatus: 'draft',
      isSampleData: false,
      isVerified: false,
      indicativePriceMin: 5000,
      indicativePriceMax: 3000,
    })
  );
  assert.equal(
    validateAccommodationGovernance({
      listingStatus: 'published',
      isSampleData: false,
      isVerified: true,
      lastVerifiedAt: '2026-12-24',
      indicativePriceMin: 2500,
      indicativePriceMax: 4500,
    }),
    null
  );
  assert.equal(
    isAccommodationEligibleForPublic({
      listingStatus: 'published',
      isVerified: true,
      isSampleData: false,
    }),
    true
  );
  assert.equal(
    isAccommodationEligibleForPublic({
      listingStatus: 'published',
      isVerified: true,
      isSampleData: true,
    }),
    false
  );
});
