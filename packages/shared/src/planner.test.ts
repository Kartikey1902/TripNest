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
  buildReorderedImages,
  getCoordinatePairWarning,
  isAccommodationEligibleForPublic,
  isValidHttpUrl,
  isValidImagePathOrUrl,
  isValidSlug,
  shouldClearCoverOnImageDelete,
  slugifyCatalogName,
  sortAccommodationImages,
  validateAccommodationGovernance,
  validateAccommodationImageMetadata,
  validateDisplayOrder,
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
  assert.equal(
    isAccommodationEligibleForPublic({
      listingStatus: 'draft',
      isVerified: true,
      isSampleData: false,
    }),
    false
  );
  assert.equal(
    isAccommodationEligibleForPublic({
      listingStatus: 'published',
      isVerified: false,
      isSampleData: false,
    }),
    false
  );
});

test('Phase C Fix Batch 1: prices, coordinates, and URL validation regression tests', () => {
  // Negative maximum price with NULL minimum
  assert.ok(
    validateAccommodationGovernance({
      listingStatus: 'draft',
      isSampleData: false,
      isVerified: false,
      indicativePriceMin: null,
      indicativePriceMax: -500,
    })
  );

  // Negative minimum price
  assert.ok(
    validateAccommodationGovernance({
      listingStatus: 'draft',
      isSampleData: false,
      isVerified: false,
      indicativePriceMin: -100,
      indicativePriceMax: null,
    })
  );

  // NaN and Infinity prices
  for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
    assert.ok(
      validateAccommodationGovernance({
        listingStatus: 'draft',
        isSampleData: false,
        isVerified: false,
        indicativePriceMin: bad,
        indicativePriceMax: null,
      })
    );
    assert.ok(
      validateAccommodationGovernance({
        listingStatus: 'draft',
        isSampleData: false,
        isVerified: false,
        indicativePriceMin: null,
        indicativePriceMax: bad,
      })
    );
  }

  // Blank optional prices remain valid
  assert.equal(
    validateAccommodationGovernance({
      listingStatus: 'draft',
      isSampleData: false,
      isVerified: false,
      indicativePriceMin: null,
      indicativePriceMax: null,
      latitude: null,
      longitude: null,
    }),
    null
  );

  // Invalid latitude and longitude (range, NaN, Infinity)
  for (const badLat of [-91, 91, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
    assert.ok(
      validateAccommodationGovernance({
        listingStatus: 'draft',
        isSampleData: false,
        isVerified: false,
        latitude: badLat,
        longitude: 88.26,
      })
    );
  }
  for (const badLng of [-181, 181, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
    assert.ok(
      validateAccommodationGovernance({
        listingStatus: 'draft',
        isSampleData: false,
        isVerified: false,
        latitude: 27.04,
        longitude: badLng,
      })
    );
  }
  assert.equal(
    validateAccommodationGovernance({
      listingStatus: 'draft',
      isSampleData: false,
      isVerified: false,
      latitude: 27.04,
      longitude: 88.26,
    }),
    null
  );

  // Single-coordinate warning helper
  assert.ok(getCoordinatePairWarning(27.04, null));
  assert.ok(getCoordinatePairWarning(null, 88.26));
  assert.equal(getCoordinatePairWarning(27.04, 88.26), null);
  assert.equal(getCoordinatePairWarning(null, null), null);

  // Valid HTTPS/HTTP URLs
  assert.equal(isValidHttpUrl('https://example.com/stays/hillview'), true);
  assert.equal(isValidHttpUrl('http://localhost:3000/'), true);
  assert.equal(isValidHttpUrl('http://localhost:3000/test?ok=1#top'), true);
  assert.equal(isValidHttpUrl('https://127.0.0.1:8080/'), true);

  // Port boundaries (1..65535 valid; 0, >65535, empty, leading zeros, malformed invalid)
  assert.equal(isValidHttpUrl('https://example.com:1/'), true);
  assert.equal(isValidHttpUrl('http://example.com:80/'), true);
  assert.equal(isValidHttpUrl('https://example.com:443/'), true);
  assert.equal(isValidHttpUrl('http://example.com:3000/'), true);
  assert.equal(isValidHttpUrl('https://example.com:65535/'), true);
  assert.equal(isValidHttpUrl('https://example.com:0/'), false);
  assert.equal(isValidHttpUrl('https://example.com:080/'), false);
  assert.equal(isValidHttpUrl('https://example.com:65536/'), false);
  assert.equal(isValidHttpUrl('https://example.com:99999/'), false);
  assert.equal(isValidHttpUrl('https://example.com:9999999999/'), false);
  assert.equal(isValidHttpUrl('https://example.com:/'), false);
  assert.equal(isValidHttpUrl('https://example.com:abc/'), false);
  assert.equal(isValidHttpUrl('https://example.com:80abc/'), false);
  assert.equal(isValidHttpUrl('https://example.com:80:90/'), false);

  // IPv6 (intentionally rejected for SQL/TS parity) and invalid IPv4
  assert.equal(isValidHttpUrl('http://[::1]:3000/'), false);
  assert.equal(isValidHttpUrl('https://[2001:db8::1]/'), false);
  assert.equal(isValidHttpUrl('https://999.999.999.999/'), false);
  assert.equal(isValidHttpUrl('https://127.0.1/'), false);

  // Strict hostname label rules
  assert.equal(isValidHttpUrl('https://example.com./'), false);
  assert.equal(isValidHttpUrl('https://-bad.com/'), false);
  assert.equal(isValidHttpUrl('https://bad-.com/'), false);
  assert.equal(isValidHttpUrl('https://sub.-bad.com/'), false);
  assert.equal(isValidHttpUrl('https://sub.bad-.com/'), false);
  assert.equal(isValidHttpUrl('https://example..com/'), false);
  assert.equal(isValidHttpUrl('https://.example.com/'), false);
  assert.equal(isValidHttpUrl('https://sub.hotel-darjeeling.co.in/rooms'), true);

  // Application-boundary trimming (SQL stays strict and rejects untrimmed direct writes)
  assert.equal(isValidHttpUrl('  https://example.com/  '), true);

  // Malformed HTTP URLs & disallowed schemes
  assert.equal(isValidHttpUrl(''), false);
  assert.equal(isValidHttpUrl('   '), false);
  assert.equal(isValidHttpUrl('https://'), false);
  assert.equal(isValidHttpUrl('https://   '), false);
  assert.equal(isValidHttpUrl('https://bad host.com/page'), false);
  assert.equal(isValidHttpUrl('https://example.com/bad path'), false);
  assert.equal(isValidHttpUrl('https://user:pass@example.com/'), false);
  assert.equal(isValidHttpUrl('https://user@example.com/'), false);
  assert.equal(isValidHttpUrl('https://example.com\\evil'), false);
  assert.equal(isValidHttpUrl('//example.com/scheme-relative'), false);
  assert.equal(isValidHttpUrl('javascript:alert(1)'), false);
  assert.equal(isValidHttpUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isValidHttpUrl('file:///etc/passwd'), false);
  assert.equal(isValidHttpUrl('ftp://example.com/file'), false);

  // Image paths & URLs
  assert.equal(isValidImagePathOrUrl('/images/photo.jpg'), true);
  assert.equal(isValidImagePathOrUrl('/images/darjeeling/stay.jpg'), true);
  assert.equal(isValidImagePathOrUrl('/a'), true);
  assert.equal(isValidImagePathOrUrl('https://example.com/photo.jpg'), true);
  assert.equal(isValidImagePathOrUrl('//evil.com/tracker.png'), false);
  assert.equal(isValidImagePathOrUrl('/'), false);
  assert.equal(isValidImagePathOrUrl('/.hidden/file.jpg'), false);
  assert.equal(isValidImagePathOrUrl('/\\evil.com/file.jpg'), false);
  assert.equal(isValidImagePathOrUrl('/images/has space.jpg'), false);
  assert.equal(isValidImagePathOrUrl('images/no-leading-slash.jpg'), false);
  assert.equal(isValidImagePathOrUrl('javascript:alert(1)'), false);
  assert.equal(isValidImagePathOrUrl('data:image/png;base64,AAAA'), false);
});

test('Phase C Fix Batch 2A: display order, metadata, reordering, and cover-clear helpers', () => {
  // Display order validation
  assert.equal(validateDisplayOrder(0), null);
  assert.equal(validateDisplayOrder(1), null);
  assert.equal(validateDisplayOrder(42), null);
  assert.ok(validateDisplayOrder(-1));
  assert.ok(validateDisplayOrder(1.5));
  assert.ok(validateDisplayOrder(Number.NaN));
  assert.ok(validateDisplayOrder(Number.POSITIVE_INFINITY));
  assert.ok(validateDisplayOrder(Number.NEGATIVE_INFINITY));

  // Image metadata validation
  assert.equal(
    validateAccommodationImageMetadata({
      sourceName: 'Owner provided',
      usageRights: 'Authorized by owner',
      displayOrder: 0,
    }),
    null
  );
  assert.ok(
    validateAccommodationImageMetadata({
      sourceName: '   ',
      usageRights: 'Authorized by owner',
      displayOrder: 0,
    })
  );
  assert.ok(
    validateAccommodationImageMetadata({
      sourceName: 'Owner provided',
      usageRights: '',
      displayOrder: 0,
    })
  );
  assert.ok(
    validateAccommodationImageMetadata({
      sourceName: 'Owner provided',
      usageRights: 'Authorized by owner',
      displayOrder: 2.25,
    })
  );

  // Deterministic sorting (displayOrder -> createdAt -> id)
  const unsorted = [
    { id: 'c', displayOrder: 2, createdAt: '2026-12-01T00:00:00Z' },
    { id: 'b', displayOrder: 1, createdAt: '2026-12-01T00:00:00Z' },
    { id: 'a', displayOrder: 1, createdAt: '2026-12-01T00:00:00Z' },
    { id: 'd', displayOrder: 0, createdAt: '2026-12-02T00:00:00Z' },
  ];
  assert.deepEqual(
    sortAccommodationImages(unsorted).map((i) => i.id),
    ['d', 'a', 'b', 'c']
  );

  // Reordering produces normalized sequential displayOrder 0..n-1
  assert.deepEqual(buildReorderedImages(unsorted, 2, 0), [
    { id: 'b', displayOrder: 0 },
    { id: 'd', displayOrder: 1 },
    { id: 'a', displayOrder: 2 },
    { id: 'c', displayOrder: 3 },
  ]);
  assert.deepEqual(buildReorderedImages(unsorted, 0, 1), [
    { id: 'a', displayOrder: 0 },
    { id: 'd', displayOrder: 1 },
    { id: 'b', displayOrder: 2 },
    { id: 'c', displayOrder: 3 },
  ]);
  assert.equal(buildReorderedImages(unsorted, 1, 1), null);
  assert.equal(buildReorderedImages(unsorted, -1, 0), null);
  assert.equal(buildReorderedImages(unsorted, 0, 99), null);

  // Cover-clear decision logic on delete
  assert.equal(
    shouldClearCoverOnImageDelete('/images/a.jpg', '/images/a.jpg', ['/images/b.jpg']),
    true
  );
  assert.equal(
    shouldClearCoverOnImageDelete('/images/a.jpg', '/images/a.jpg', ['/images/a.jpg', '/images/b.jpg']),
    false
  );
  assert.equal(
    shouldClearCoverOnImageDelete('/images/b.jpg', '/images/a.jpg', ['/images/b.jpg']),
    false
  );
  assert.equal(
    shouldClearCoverOnImageDelete(null, '/images/a.jpg', []),
    false
  );
});
