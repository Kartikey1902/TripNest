import type { Destination, TravelStyle } from './types';
import type { AffiliateConfig } from './affiliates';

function wrapCuelinks(targetUrl: string, pubId?: string): string {
  const cleanId = pubId?.trim();
  if (!cleanId) return targetUrl;
  return `https://linksredirect.com/?pub_id=${encodeURIComponent(cleanId)}&source=linkkit&url=${encodeURIComponent(targetUrl)}`;
}

export type TransportMode = 'flight' | 'train' | 'bus';

export interface TransportOption {
  mode: TransportMode;
  label: string;
  available: boolean;
  recommended: boolean;
  estimatedDurationText: string;
  estimatedHoursOneWay: number;
  fareOneWayMin: number; // Per person INR
  fareOneWayMax: number; // Per person INR
  fareRoundTripEstimate: number; // Midpoint per person round-trip INR
  routeSummary: string;
  hubNote: string;
  badgeText?: string;
}

export interface TransportComparison {
  originLabel: string;
  destinationName: string;
  approxDistanceKm: number;
  isSameCity: boolean;
  options: TransportOption[];
  recommendedMode: TransportMode;
  disclaimer: string;
}

const CITY_COORDS: Record<string, { label: string; lat: number; lng: number }> = {
  kolkata: { label: 'Kolkata', lat: 22.5726, lng: 88.3639 },
  howrah: { label: 'Kolkata / Howrah', lat: 22.5958, lng: 88.2636 },
  guwahati: { label: 'Guwahati', lat: 26.1445, lng: 91.7362 },
  bhubaneswar: { label: 'Bhubaneswar', lat: 20.2961, lng: 85.8245 },
  siliguri: { label: 'Siliguri / NJP', lat: 26.7271, lng: 88.3953 },
  njp: { label: 'Siliguri / NJP', lat: 26.6833, lng: 88.4426 },
  patna: { label: 'Patna', lat: 25.5941, lng: 85.1376 },
  ranchi: { label: 'Ranchi', lat: 23.3441, lng: 85.3096 },
  delhi: { label: 'Delhi', lat: 28.6139, lng: 77.209 },
  'new delhi': { label: 'New Delhi', lat: 28.6139, lng: 77.209 },
  mumbai: { label: 'Mumbai', lat: 19.076, lng: 72.8777 },
  bengaluru: { label: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  bangalore: { label: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  chennai: { label: 'Chennai', lat: 13.0827, lng: 80.2707 },
  hyderabad: { label: 'Hyderabad', lat: 17.385, lng: 78.4867 },
  pune: { label: 'Pune', lat: 18.5204, lng: 73.8567 },
  ahmedabad: { label: 'Ahmedabad', lat: 23.0225, lng: 72.5714 },
  jaipur: { label: 'Jaipur', lat: 26.9124, lng: 75.7873 },
  lucknow: { label: 'Lucknow', lat: 26.8467, lng: 80.9462 },
  varanasi: { label: 'Varanasi', lat: 25.3176, lng: 82.9739 },
  kochi: { label: 'Kochi', lat: 9.9312, lng: 76.2673 },
  shillong: { label: 'Shillong', lat: 25.5788, lng: 91.8933 },
  gangtok: { label: 'Gangtok', lat: 27.3389, lng: 88.6065 },
  darjeeling: { label: 'Darjeeling', lat: 27.041, lng: 88.2663 },
  puri: { label: 'Puri', lat: 19.8135, lng: 85.8312 },
  jorhat: { label: 'Jorhat', lat: 26.7509, lng: 94.2037 },
  silchar: { label: 'Silchar', lat: 24.8333, lng: 92.7789 },
  agartala: { label: 'Agartala', lat: 23.8315, lng: 91.2868 },
  dibrugarh: { label: 'Dibrugarh', lat: 27.4728, lng: 94.912 },
  agra: { label: 'Agra', lat: 27.1767, lng: 78.0081 },
  ayodhya: { label: 'Ayodhya', lat: 26.7922, lng: 82.1998 },
  mathura: { label: 'Mathura', lat: 27.4924, lng: 77.6737 },
  kanpur: { label: 'Kanpur', lat: 26.4499, lng: 80.3319 },
  dehradun: { label: 'Dehradun', lat: 30.3165, lng: 78.0322 },
  rishikesh: { label: 'Rishikesh', lat: 30.0869, lng: 78.2676 },
  haridwar: { label: 'Haridwar', lat: 29.9457, lng: 78.1642 },
  nainital: { label: 'Nainital', lat: 29.3803, lng: 79.4636 },
  mussoorie: { label: 'Mussoorie', lat: 30.4598, lng: 78.0644 },
};

const AIRPORT_BY_STATE: Record<string, { code: string; name: string; transferHrs: number }> = {
  WB: { code: 'CCU / IXB', name: 'Kolkata (CCU) or Bagdogra (IXB)', transferHrs: 1.5 },
  SK: { code: 'IXB / PYG', name: 'Bagdogra (IXB) / Pakyong (PYG)', transferHrs: 4.0 },
  OD: { code: 'BBI', name: 'Bhubaneswar Airport (BBI)', transferHrs: 1.2 },
  ML: { code: 'GAU / SHL', name: 'Guwahati (GAU) or Shillong (SHL)', transferHrs: 3.5 },
  AS: { code: 'GAU / JRH', name: 'Guwahati (GAU) or Jorhat (JRH)', transferHrs: 2.0 },
  UP: { code: 'LKO / VNS', name: 'Lucknow (LKO) or Varanasi (VNS)', transferHrs: 1.0 },
  UK: { code: 'DED / PGH', name: 'Dehradun (DED) or Pantnagar (PGH)', transferHrs: 2.0 },
};

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function roundTo50(n: number): number {
  return Math.max(0, Math.round(n / 50) * 50);
}

function formatDuration(hours: number): string {
  if (hours < 1) {
    return `${Math.max(20, Math.round(hours * 60))} min`;
  }
  const whole = Math.floor(hours);
  const mins = Math.round((hours - whole) * 60);
  if (mins >= 50) return `${whole + 1} hr`;
  if (mins >= 15) return `${whole} hr 30 min`;
  return `${whole} hr`;
}

function resolveOriginCoords(rawOrigin: string): { label: string; lat: number; lng: number } {
  const cleaned = rawOrigin.trim().toLowerCase();
  for (const [key, info] of Object.entries(CITY_COORDS)) {
    if (cleaned === key || cleaned.includes(key)) {
      return info;
    }
  }
  // Fallback to Kolkata hub with clear label if city is unknown
  return {
    label: rawOrigin.trim() || 'Kolkata',
    lat: 22.5726,
    lng: 88.3639,
  };
}

function getSpecificAirport(dest: Destination): { name: string; transferHrs: number } {
  if (dest.slug === 'kolkata') return { name: 'Kolkata Airport (CCU)', transferHrs: 0.75 };
  if (dest.slug === 'sundarbans') return { name: 'Kolkata Airport (CCU) + Godkhali', transferHrs: 3.5 };
  if (dest.slug === 'digha' || dest.slug === 'mandarmani') return { name: 'Kolkata Airport (CCU)', transferHrs: 4.0 };
  if (dest.slug === 'darjeeling' || dest.slug === 'kalimpong') return { name: 'Bagdogra Airport (IXB)', transferHrs: 3.0 };
  if (dest.slug === 'lachung') return { name: 'Bagdogra (IXB) via Gangtok', transferHrs: 7.5 };
  if (dest.slug === 'bhubaneswar') return { name: 'Bhubaneswar Airport (BBI)', transferHrs: 0.5 };
  if (dest.slug === 'puri' || dest.slug === 'konark') return { name: 'Bhubaneswar Airport (BBI)', transferHrs: 1.5 };
  if (dest.slug === 'chilika-lake') return { name: 'Bhubaneswar Airport (BBI)', transferHrs: 2.5 };
  if (dest.slug === 'guwahati') return { name: 'Guwahati Airport (GAU)', transferHrs: 0.75 };
  if (dest.slug === 'kaziranga') return { name: 'Jorhat (JRH) / Guwahati (GAU)', transferHrs: 3.0 };
  if (dest.slug === 'majuli') return { name: 'Jorhat (JRH) + Nimati Ferry', transferHrs: 2.5 };
  if (dest.slug === 'haflong') return { name: 'Silchar Airport (IXS)', transferHrs: 3.0 };
  if (dest.slug === 'agra') return { name: 'Agra Airport (AGR) / Delhi (DEL)', transferHrs: 1.0 };
  if (dest.slug === 'varanasi') return { name: 'Varanasi Airport (VNS)', transferHrs: 0.75 };
  if (dest.slug === 'ayodhya') return { name: 'Ayodhya Airport (AYJ)', transferHrs: 0.5 };
  if (dest.slug === 'lucknow') return { name: 'Lucknow Airport (LKO)', transferHrs: 0.5 };
  if (dest.slug === 'mathura-vrindavan') return { name: 'Agra (AGR) / Delhi (DEL)', transferHrs: 2.2 };
  if (dest.slug === 'rishikesh') return { name: 'Dehradun Airport (DED)', transferHrs: 0.75 };
  if (dest.slug === 'haridwar') return { name: 'Dehradun Airport (DED)', transferHrs: 1.0 };
  if (dest.slug === 'mussoorie') return { name: 'Dehradun Airport (DED)', transferHrs: 2.0 };
  if (dest.slug === 'nainital') return { name: 'Pantnagar Airport (PGH)', transferHrs: 2.2 };
  if (dest.slug === 'jim-corbett') return { name: 'Pantnagar Airport (PGH)', transferHrs: 2.5 };
  const fallback = AIRPORT_BY_STATE[dest.stateCode] ?? AIRPORT_BY_STATE.WB;
  return { name: fallback.name, transferHrs: fallback.transferHrs };
}

export function estimateTransportOptions(
  originRaw: string,
  destination: Destination,
  travelStyle: TravelStyle = 'balanced'
): TransportComparison {
  const origin = resolveOriginCoords(originRaw);
  const airKm = haversineKm(origin.lat, origin.lng, destination.latitude, destination.longitude);
  const isHillOrDelta =
    destination.stateCode === 'SK' ||
    destination.stateCode === 'ML' ||
    destination.stateCode === 'UK' ||
    destination.slug === 'darjeeling' ||
    destination.slug === 'kalimpong' ||
    destination.slug === 'haflong' ||
    destination.slug === 'sundarbans';

  const roadKm = Math.round(airKm * (isHillOrDelta ? 1.42 : 1.24));
  const isSameCity = airKm < 28;

  if (isSameCity) {
    return {
      originLabel: origin.label,
      destinationName: destination.name,
      approxDistanceKm: Math.max(5, roadKm),
      isSameCity: true,
      recommendedMode: 'bus',
      disclaimer:
        'You are starting right near this destination — local cab, metro, or auto is fastest.',
      options: [
        {
          mode: 'flight',
          label: 'Flight (Plane)',
          available: false,
          recommended: false,
          estimatedDurationText: 'Not needed',
          estimatedHoursOneWay: 0,
          fareOneWayMin: 0,
          fareOneWayMax: 0,
          fareRoundTripEstimate: 0,
          routeSummary: 'Origin and destination are in the same metro/region.',
          hubNote: destination.nearestHub,
        },
        {
          mode: 'train',
          label: 'Train / Local Rail',
          available: true,
          recommended: false,
          estimatedDurationText: '30–60 min',
          estimatedHoursOneWay: 0.75,
          fareOneWayMin: 50,
          fareOneWayMax: 250,
          fareRoundTripEstimate: 200,
          routeSummary: 'Use local suburban rail/metro where available.',
          hubNote: destination.nearestHub,
        },
        {
          mode: 'bus',
          label: 'Road / Bus / Cab',
          available: true,
          recommended: true,
          estimatedDurationText: '30–75 min',
          estimatedHoursOneWay: 0.85,
          fareOneWayMin: 100,
          fareOneWayMax: 600,
          fareRoundTripEstimate: 500,
          routeSummary: 'Direct local bus, taxi, or app cab.',
          hubNote: destination.nearestHub,
          badgeText: 'Best Local Option',
        },
      ],
    };
  }

  // ---- 1. FLIGHT ----
  const airport = getSpecificAirport(destination);
  const flightPractical = airKm >= 260;
  const airHours = airKm / 680;
  const flightTotalHours = airHours + 1.5 + airport.transferHrs; // check-in/buffer + last-mile transfer
  const flightOneWayMin = flightPractical ? roundTo50(2600 + airKm * 2.2) : 0;
  const flightOneWayMax = flightPractical ? roundTo50(4800 + airKm * 4.4) : 0;
  const flightRoundMid = flightPractical
    ? roundTo50(((flightOneWayMin + flightOneWayMax) / 2) * 2 + airport.transferHrs * 450)
    : 0;

  // ---- 2. TRAIN ----
  const railKm = Math.round(airKm * 1.28);
  const avgRailKmph = roadKm > 800 ? 58 : 50;
  const railLastMileHrs = isHillOrDelta ? 2.5 : destination.slug === 'puri' || destination.slug === 'kolkata' || destination.slug === 'bhubaneswar' || destination.slug === 'guwahati' ? 0.5 : 1.5;
  const trainTotalHours = railKm / avgRailKmph + railLastMileHrs;
  const trainOneWayMin = roundTo50(Math.max(150, railKm * 0.58)); // Sleeper / 2S indicative
  const trainOneWayMax = roundTo50(Math.max(450, railKm * 1.85)); // 3AC / Chair Car indicative
  const trainRoundMid = roundTo50(
    (travelStyle === 'budget' ? trainOneWayMin : travelStyle === 'comfort' || travelStyle === 'luxury' ? trainOneWayMax : (trainOneWayMin + trainOneWayMax) / 2) * 2
  );

  // ---- 3. BUS / ROAD ----
  const avgBusKmph = isHillOrDelta ? 34 : 46;
  const busAvailable = roadKm <= 1450;
  const busTotalHours = roadKm / avgBusKmph;
  const busOneWayMin = busAvailable ? roundTo50(Math.max(180, roadKm * 1.1)) : 0;
  const busOneWayMax = busAvailable ? roundTo50(Math.max(400, roadKm * 2.35)) : 0;
  const busRoundMid = busAvailable
    ? roundTo50(((busOneWayMin + busOneWayMax) / 2) * 2)
    : 0;

  // Choose recommended mode sensibly
  let recommendedMode: TransportMode = 'train';
  if (flightPractical && (airKm >= 950 || travelStyle === 'luxury' || travelStyle === 'comfort')) {
    recommendedMode = 'flight';
  } else if (roadKm <= 260 && busAvailable) {
    recommendedMode = 'bus';
  } else {
    recommendedMode = 'train';
  }

  const options: TransportOption[] = [
    {
      mode: 'flight',
      label: 'Flight (Plane)',
      available: flightPractical,
      recommended: recommendedMode === 'flight',
      estimatedDurationText: flightPractical
        ? `${formatDuration(flightTotalHours)} total`
        : 'Too short for flight',
      estimatedHoursOneWay: Number(flightTotalHours.toFixed(1)),
      fareOneWayMin: flightOneWayMin,
      fareOneWayMax: flightOneWayMax,
      fareRoundTripEstimate: flightRoundMid,
      routeSummary: flightPractical
        ? `~${formatDuration(airHours)} flight + ~${formatDuration(airport.transferHrs)} transfer via ${airport.name}`
        : `Under 260 km air distance — train or bus is quicker door-to-door.`,
      hubNote: airport.name,
      badgeText: recommendedMode === 'flight' ? 'Fastest' : flightPractical ? 'Quickest Air' : undefined,
    },
    {
      mode: 'train',
      label: 'Train',
      available: true,
      recommended: recommendedMode === 'train',
      estimatedDurationText: `${formatDuration(trainTotalHours)} total`,
      estimatedHoursOneWay: Number(trainTotalHours.toFixed(1)),
      fareOneWayMin: trainOneWayMin,
      fareOneWayMax: trainOneWayMax,
      fareRoundTripEstimate: trainRoundMid,
      routeSummary: `~${railKm} km rail + ~${formatDuration(railLastMileHrs)} last-mile transfer`,
      hubNote: destination.nearestHub,
      badgeText: recommendedMode === 'train' ? 'Best Value' : 'Sleeper / 3AC',
    },
    {
      mode: 'bus',
      label: 'Bus / Road',
      available: busAvailable,
      recommended: recommendedMode === 'bus',
      estimatedDurationText: busAvailable
        ? `${formatDuration(busTotalHours)} drive`
        : 'Too long by direct bus',
      estimatedHoursOneWay: Number(busTotalHours.toFixed(1)),
      fareOneWayMin: busOneWayMin,
      fareOneWayMax: busOneWayMax,
      fareRoundTripEstimate: busRoundMid,
      routeSummary: busAvailable
        ? `~${roadKm} km road via state bus, Volvo or shared cab${isHillOrDelta ? ' (incl. hill/ferry buffer)' : ''}`
        : `Over ${roadKm} km by road — train or flight strongly recommended.`,
      hubNote: `Road to ${destination.name}`,
      badgeText: recommendedMode === 'bus' ? 'Direct Road' : busAvailable ? 'Flexible' : undefined,
    },
  ];

  return {
    originLabel: origin.label,
    destinationName: destination.name,
    approxDistanceKm: roadKm,
    isSameCity: false,
    options,
    recommendedMode,
    disclaimer:
      'Indicative door-to-door time & per-person fare estimates calculated from hub coordinates. Live flight fares, train timings & road conditions vary — verify on official portals before booking.',
  };
}

export function getIrctcSearchUrl(): string {
  return 'https://www.irctc.co.in/nget/train-search';
}

export function getTransportCheckLink(
  mode: TransportMode,
  origin: string,
  destinationName: string,
  affiliateConfig?: AffiliateConfig
): { label: string; url: string; isAffiliate?: boolean } {
  const clId = affiliateConfig?.cuelinksPubId?.trim();
  if (mode === 'flight') {
    const query = encodeURIComponent(`flights from ${origin} to ${destinationName}`);
    const directUrl = `https://www.google.com/travel/flights?q=${query}`;
    return {
      label: 'Check Flights',
      url: clId
        ? wrapCuelinks(
            `https://www.makemytrip.com/flights/?origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destinationName)}`,
            clId
          )
        : directUrl,
      isAffiliate: Boolean(clId),
    };
  }
  if (mode === 'bus') {
    const directRedbus = affiliateConfig?.redbusAffiliateUrl?.trim() || 'https://www.redbus.in/';
    const useCl = Boolean(!affiliateConfig?.redbusAffiliateUrl?.trim() && clId);
    return {
      label: 'Check Buses (redBus)',
      url: useCl ? wrapCuelinks(directRedbus, clId) : directRedbus,
      isAffiliate: Boolean(affiliateConfig?.redbusAffiliateUrl?.trim() || useCl),
    };
  }
  // Keep IRCTC direct & official for user trust
  return {
    label: 'Check IRCTC Trains',
    url: getIrctcSearchUrl(),
    isAffiliate: false,
  };
}

export function getGoogleMapsRouteUrl(
  origin: string,
  destLat: number,
  destLng: number,
  mode?: TransportMode
): string {
  const modeParam =
    mode === 'bus' ? '&travelmode=driving' : mode === 'train' ? '&travelmode=transit' : '';
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${destLat},${destLng}${modeParam}`;
}

export interface TravelRouteStep {
  stepNumber: number;
  title: string;
  subtitle: string;
  durationText: string;
  kind: 'start' | 'main' | 'transfer' | 'arrival';
}

export interface TravelRoutePlan {
  mode: TransportMode;
  originLabel: string;
  destinationName: string;
  headline: string;
  totalDurationText: string;
  steps: TravelRouteStep[];
  mapsUrl: string;
}

const RAIL_HUB_BY_DEST: Record<string, { hub: string; lastMile: string; lastMileHrs: number }> = {
  darjeeling: { hub: 'New Jalpaiguri (NJP)', lastMile: 'Shared jeep / private cab or DHR toy train uphill to Darjeeling', lastMileHrs: 3.0 },
  kalimpong: { hub: 'New Jalpaiguri (NJP)', lastMile: 'Shared taxi or cab via Teesta Bazaar road to Kalimpong', lastMileHrs: 2.5 },
  gangtok: { hub: 'New Jalpaiguri (NJP)', lastMile: 'Shared sumo / cab along NH-10 beside Teesta river to Gangtok', lastMileHrs: 4.5 },
  pelling: { hub: 'New Jalpaiguri (NJP)', lastMile: 'Cab via Jorethang winding hill road to Pelling', lastMileHrs: 5.0 },
  lachung: { hub: 'New Jalpaiguri (NJP) → Gangtok', lastMile: 'Overnight stop/permit in Gangtok, then North Sikkim shared/private cab', lastMileHrs: 9.5 },
  namchi: { hub: 'New Jalpaiguri (NJP)', lastMile: 'Hill cab or shared jeep via Melli to Namchi', lastMileHrs: 3.5 },
  sundarbans: { hub: 'Canning Railway Station', lastMile: 'Auto/cab to Godkhali Jetty + licensed forest motor launch', lastMileHrs: 2.5 },
  digha: { hub: 'Digha Flag Station', lastMile: 'Quick e-rickshaw / auto to New Digha or Old Digha beach', lastMileHrs: 0.3 },
  mandarmani: { hub: 'Contai (Kanthi) Station', lastMile: 'Local cab / auto via coastal road to Mandarmani', lastMileHrs: 1.0 },
  konark: { hub: 'Puri Railway Station', lastMile: 'Scenic Marine Drive bus or cab (35 km) to Konark', lastMileHrs: 1.0 },
  'chilika-lake': { hub: 'Balugaon / Puri Station', lastMile: 'Cab/auto to Barkul or Satapada official OTDC boat jetty', lastMileHrs: 1.0 },
  shillong: { hub: 'Guwahati Railway Station', lastMile: 'Shared Sumo or tourist taxi via NH-6 & Umiam Lake to Shillong', lastMileHrs: 3.0 },
  cherrapunji: { hub: 'Guwahati → Shillong', lastMile: 'Shared cab from Guwahati to Shillong, then onward to Sohra', lastMileHrs: 4.5 },
  dawki: { hub: 'Guwahati → Shillong', lastMile: 'Via Shillong & East Khasi Hills road down to Umngot River', lastMileHrs: 5.5 },
  mawlynnong: { hub: 'Guwahati → Shillong', lastMile: 'Scenic drive via Shillong & Pynursla to Mawlynnong', lastMileHrs: 5.0 },
  kaziranga: { hub: 'Furkating / Guwahati Station', lastMile: 'ASTC bus or private cab to Kohora Central Range gate', lastMileHrs: 2.0 },
  majuli: { hub: 'Jorhat Town Station', lastMile: 'Cab to Nimati Ghat + Brahmaputra ferry crossing to Kamalabari', lastMileHrs: 2.0 },
  haflong: { hub: 'New Haflong Station', lastMile: 'Short town cab/auto (Vistadome scenic train available from Guwahati)', lastMileHrs: 0.4 },
  'mathura-vrindavan': { hub: 'Mathura Junction', lastMile: 'E-rickshaw / auto (~12 km) between Mathura and Vrindavan', lastMileHrs: 0.5 },
  nainital: { hub: 'Kathgodam Railway Station', lastMile: 'Shared taxi or Uttarakhand bus uphill to Nainital (34 km)', lastMileHrs: 1.3 },
  mussoorie: { hub: 'Dehradun Railway Station', lastMile: 'Hill cab or regular bus up Rajpur–Mussoorie ghat road', lastMileHrs: 1.5 },
  'jim-corbett': { hub: 'Ramnagar Railway Station', lastMile: 'Short cab ride to your resort or Bijrani/Garjiya park gate', lastMileHrs: 0.5 },
  rishikesh: { hub: 'Yog Nagari Rishikesh / Haridwar', lastMile: 'Auto/Vikram to Tapovan, Ram Jhula, or Shivpuri', lastMileHrs: 0.5 },
  ayodhya: { hub: 'Ayodhya Dham Junction', lastMile: 'Electric golf-cart / e-rickshaw to Ram Path & Saryu Ghat', lastMileHrs: 0.4 },
};

const HIGHWAY_WAYPOINT: Record<string, string> = {
  WB: 'NH-12 / NH-16 / NH-10 highway corridor',
  SK: 'Siliguri → Sevoke Coronation Bridge → NH-10 Teesta valley road',
  OD: 'NH-16 coastal highway corridor',
  ML: 'Guwahati → Khanapara → NH-6 Umiam hill highway',
  AS: 'NH-27 / NH-715 Brahmaputra valley highway',
  UP: 'Yamuna / Agra–Lucknow / Purvanchal Expressway corridor',
  UK: 'Delhi–Dehradun / Haldwani–Kumaon hill highway corridor',
};

export function getTravelRouteSteps(
  originRaw: string,
  destination: Destination,
  mode: TransportMode,
  travelStyle: TravelStyle = 'balanced'
): TravelRoutePlan {
  const comparison = estimateTransportOptions(originRaw, destination, travelStyle);
  const opt = comparison.options.find((o) => o.mode === mode) ?? comparison.options[0];
  const originLabel = comparison.originLabel;
  const mapsUrl = getGoogleMapsRouteUrl(originLabel, destination.latitude, destination.longitude, mode);

  if (comparison.isSameCity) {
    return {
      mode,
      originLabel,
      destinationName: destination.name,
      headline: `Local city transit inside ${destination.name}`,
      totalDurationText: opt.estimatedDurationText,
      mapsUrl,
      steps: [
        {
          stepNumber: 1,
          title: `Start in ${originLabel}`,
          subtitle: 'Leave with light luggage and check live traffic before heading out.',
          durationText: 'Start',
          kind: 'start',
        },
        {
          stepNumber: 2,
          title: `Local Cab / Metro / Auto to ${destination.name}`,
          subtitle: 'Direct intra-city commute — no intercity flight or long train required.',
          durationText: opt.estimatedDurationText,
          kind: 'arrival',
        },
      ],
    };
  }

  if (mode === 'flight') {
    const airport = getSpecificAirport(destination);
    const airHrs = Math.max(0.75, opt.estimatedHoursOneWay - 1.5 - airport.transferHrs);
    return {
      mode,
      originLabel,
      destinationName: destination.name,
      headline: `${originLabel} → ${airport.name} → ${destination.name}`,
      totalDurationText: opt.estimatedDurationText,
      mapsUrl,
      steps: [
        {
          stepNumber: 1,
          title: `Arrive at ${originLabel} Airport`,
          subtitle: 'Keep ~90 min buffer for check-in, baggage drop & security screening.',
          durationText: '~1 hr 30 min',
          kind: 'start',
        },
        {
          stepNumber: 2,
          title: `Direct / Connecting Flight to ${airport.name}`,
          subtitle: `Book early for lower fares (indicative ${opt.fareOneWayMin > 0 ? `₹${opt.fareOneWayMin.toLocaleString('en-IN')}+` : 'varies'}).`,
          durationText: `~${formatDuration(airHrs)}`,
          kind: 'main',
        },
        {
          stepNumber: 3,
          title: `Airport Transfer to ${destination.name}`,
          subtitle:
            destination.stateCode === 'SK' || destination.stateCode === 'ML' || destination.stateCode === 'UK'
              ? 'Take a prepaid airport taxi or shared cab along the hill highway.'
              : destination.slug === 'majuli'
                ? 'Take a cab to Nimati Ghat followed by the Brahmaputra ferry.'
                : destination.slug === 'sundarbans'
                  ? 'Drive to Godkhali Jetty and board a licensed mangrove boat.'
                  : 'Prepaid cab or app taxi straight to your stay.',
          durationText: `~${formatDuration(airport.transferHrs)}`,
          kind: 'transfer',
        },
        {
          stepNumber: 4,
          title: `Arrive in ${destination.name}`,
          subtitle: `Check in, freshen up & verify local sightseeing transport.`,
          durationText: 'Arrival',
          kind: 'arrival',
        },
      ],
    };
  }

  if (mode === 'train') {
    const railInfo = RAIL_HUB_BY_DEST[destination.slug] ?? {
      hub: destination.nearestHub.split('/')[0].trim() || `${destination.name} Railway Station`,
      lastMile: `Auto, e-rickshaw, or local cab to ${destination.name} centre`,
      lastMileHrs: 0.75,
    };
    const railHrs = Math.max(1, opt.estimatedHoursOneWay - railInfo.lastMileHrs);
    return {
      mode,
      originLabel,
      destinationName: destination.name,
      headline: `${originLabel} → ${railInfo.hub} → ${destination.name}`,
      totalDurationText: opt.estimatedDurationText,
      mapsUrl,
      steps: [
        {
          stepNumber: 1,
          title: `Board Train from ${originLabel} Junction`,
          subtitle: 'Check live platform & train availability on IRCTC before departure.',
          durationText: 'Start',
          kind: 'start',
        },
        {
          stepNumber: 2,
          title: `Rail Journey to ${railInfo.hub}`,
          subtitle: 'Overnight 3AC / Sleeper or daytime Chair Car depending on schedule.',
          durationText: `~${formatDuration(railHrs)}`,
          kind: 'main',
        },
        {
          stepNumber: 3,
          title: `Last-Mile Transfer to ${destination.name}`,
          subtitle: railInfo.lastMile,
          durationText: `~${formatDuration(railInfo.lastMileHrs)}`,
          kind: 'transfer',
        },
        {
          stepNumber: 4,
          title: `Arrive in ${destination.name}`,
          subtitle: 'Check in and head straight into your Day 1 itinerary.',
          durationText: 'Arrival',
          kind: 'arrival',
        },
      ],
    };
  }

  // BUS / ROAD
  const corridor = HIGHWAY_WAYPOINT[destination.stateCode] ?? 'National highway corridor';
  const mainDriveHrs = Math.max(1, opt.estimatedHoursOneWay * 0.88);
  const finalApproachHrs = Math.max(0.25, opt.estimatedHoursOneWay - mainDriveHrs);

  return {
    mode: 'bus',
    originLabel,
    destinationName: destination.name,
    headline: `${originLabel} → ${corridor.split('→')[0].trim()} → ${destination.name}`,
    totalDurationText: opt.estimatedDurationText,
    mapsUrl,
    steps: [
      {
        stepNumber: 1,
        title: `Depart ${originLabel} Bus Stand / Pickup Point`,
        subtitle: 'Start early morning for daylight hill views & lighter highway traffic.',
        durationText: 'Start',
        kind: 'start',
      },
      {
        stepNumber: 2,
        title: `Highway / Volvo / State Bus Drive`,
        subtitle: `Via ${corridor}. Include 1–2 short tea & meal breaks.`,
        durationText: `~${formatDuration(mainDriveHrs)}`,
        kind: 'main',
      },
      {
        stepNumber: 3,
        title: `Final Approach to ${destination.name}`,
        subtitle:
          destination.slug === 'majuli'
            ? 'Board Brahmaputra ferry at Nimati Ghat with luggage.'
            : destination.slug === 'sundarbans'
              ? 'Park at Godkhali Jetty & transfer to your reserve launch boat.'
              : destination.stateCode === 'SK' || destination.stateCode === 'ML' || destination.stateCode === 'UK'
                ? 'Expect winding mountain roads — carry motion-sickness tablets if needed.'
                : 'Last-mile local drop to your hotel or central town landmark.',
        durationText: `~${formatDuration(finalApproachHrs)}`,
        kind: 'transfer',
      },
      {
        stepNumber: 4,
        title: `Arrive in ${destination.name}`,
        subtitle: 'Check in, stretch your legs & explore nearby viewpoints.',
        durationText: 'Arrival',
        kind: 'arrival',
      },
    ],
  };
}
