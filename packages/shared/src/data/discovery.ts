import type { Destination, ExpenseEstimate, ItineraryItem, PlannerInput, TravelStyle } from '../types';

function inr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export const MONTH_LABELS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export const MONTH_FULL_LABELS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export interface MoodCollection {
  id: string;
  title: string;
  subtitle: string;
  accent: string;
  emoji: string;
  href: string;
  filter: (d: Destination) => boolean;
}

export const MOOD_COLLECTIONS: MoodCollection[] = [
  {
    id: 'budget-weekend',
    title: 'Under ₹6,000 Weekend',
    subtitle: 'Quick escapes easy on the wallet',
    accent: '#1f6f54',
    emoji: '💸',
    href: '/destinations?style=weekend',
    filter: (d) => d.budgetMin <= 6000 && d.recommendedDaysMin <= 2,
  },
  {
    id: 'hidden-gems',
    title: 'No-Crowd Hidden Gems',
    subtitle: 'Peaceful villages, ruins & river islands',
    accent: '#b46f1c',
    emoji: '✨',
    href: '/destinations?gems=1',
    filter: (d) => d.isHiddenGem,
  },
  {
    id: 'snow-monasteries',
    title: 'Snow & Monasteries',
    subtitle: 'Himalayan peaks & quiet prayer flags',
    accent: '#2c4c6b',
    emoji: '🏔️',
    href: '/destinations?state=SK',
    filter: (d) => d.stateCode === 'SK' || d.slug === 'darjeeling' || d.slug === 'kalimpong',
  },
  {
    id: 'waterfalls-rivers',
    title: 'Waterfalls & Cliffs',
    subtitle: 'Root bridges, caves & jade rivers',
    accent: '#16697a',
    emoji: '💧',
    href: '/destinations?category=waterfalls-valleys',
    filter: (d) => d.categorySlug === 'waterfalls-valleys' || d.stateCode === 'ML',
  },
  {
    id: 'heritage-sacred',
    title: 'Sacred & Heritage',
    subtitle: 'Ancient temples, ghats & crafts',
    accent: '#9e5c2b',
    emoji: '🏛️',
    href: '/destinations?category=heritage-culture',
    filter: (d) => d.categorySlug === 'heritage-culture' || d.categorySlug === 'spiritual',
  },
  {
    id: 'wildlife-deltas',
    title: 'Wildlife & Deltas',
    subtitle: 'Mangroves, rhinos & bird lagoons',
    accent: '#3a6639',
    emoji: '🦏',
    href: '/destinations?category=nature-wildlife',
    filter: (d) => d.categorySlug === 'nature-wildlife' || d.categorySlug === 'islands-riverine',
  },
];

export interface CircuitTemplate {
  id: string;
  title: string;
  regionLabel: string;
  stops: string[];
  primarySlug: string;
  durationDays: number;
  travellerCount: number;
  estimatedBudget: number;
  travelStyle: TravelStyle;
  pace: 'relaxed' | 'moderate' | 'packed';
  startLocation: string;
  highlight: string;
  coverImage: string;
}

export const CIRCUIT_TEMPLATES: CircuitTemplate[] = [
  {
    id: 'meghalaya-classic',
    title: '5-Day Meghalaya Classic',
    regionLabel: 'Meghalaya Loop',
    stops: ['Shillong', 'Cherrapunji', 'Mawlynnong', 'Dawki'],
    primarySlug: 'cherrapunji',
    durationDays: 5,
    travellerCount: 2,
    estimatedBudget: 38000,
    travelStyle: 'adventure',
    pace: 'moderate',
    startLocation: 'Guwahati',
    highlight: 'Root bridges, Nohkalikai Falls, clean village & transparent Umngot river.',
    coverImage: '/images/dest-cherrapunji.jpg',
  },
  {
    id: 'sikkim-darjeeling',
    title: '6-Day Sikkim + Darjeeling',
    regionLabel: 'Eastern Himalaya',
    stops: ['Darjeeling', 'Gangtok', 'Pelling'],
    primarySlug: 'gangtok',
    durationDays: 6,
    travellerCount: 2,
    estimatedBudget: 48000,
    travelStyle: 'balanced',
    pace: 'moderate',
    startLocation: 'Kolkata',
    highlight: 'Tea gardens, toy train, Tsomgo alpine lake & Kanchenjunga viewpoints.',
    coverImage: '/images/dest-pelling.jpg',
  },
  {
    id: 'odisha-golden-triangle',
    title: '3-Day Odisha Golden Triangle',
    regionLabel: 'Odisha Coast & Heritage',
    stops: ['Bhubaneswar', 'Konark', 'Puri', 'Chilika Lake'],
    primarySlug: 'puri',
    durationDays: 3,
    travellerCount: 4,
    estimatedBudget: 32000,
    travelStyle: 'heritage',
    pace: 'packed',
    startLocation: 'Kolkata',
    highlight: 'UNESCO Sun Temple, Jagannath heritage, Golden Beach & dolphin lagoon.',
    coverImage: '/images/state-odisha.jpg',
  },
  {
    id: 'assam-wild-river',
    title: '4-Day Assam Wild & River Island',
    regionLabel: 'Brahmaputra Trail',
    stops: ['Guwahati', 'Kaziranga', 'Majuli'],
    primarySlug: 'kaziranga',
    durationDays: 4,
    travellerCount: 2,
    estimatedBudget: 36000,
    travelStyle: 'nature',
    pace: 'moderate',
    startLocation: 'Guwahati',
    highlight: 'One-horned rhino safari paired with Majuli’s mask-making satras.',
    coverImage: '/images/state-assam.jpg',
  },
  {
    id: 'kolkata-sundarbans',
    title: '3-Day Kolkata + Sundarbans',
    regionLabel: 'West Bengal Delta',
    stops: ['Kolkata', 'Sundarbans'],
    primarySlug: 'sundarbans',
    durationDays: 3,
    travellerCount: 4,
    estimatedBudget: 34000,
    travelStyle: 'weekend',
    pace: 'moderate',
    startLocation: 'Kolkata',
    highlight: 'Heritage walks, street food icons & UNESCO mangrove creek safaris.',
    coverImage: '/images/dest-sundarbans.jpg',
  },
  {
    id: 'up-heritage-trail',
    title: '5-Day UP Heritage & Ganga Trail',
    regionLabel: 'Uttar Pradesh',
    stops: ['Agra', 'Lucknow', 'Ayodhya', 'Varanasi'],
    primarySlug: 'varanasi',
    durationDays: 5,
    travellerCount: 2,
    estimatedBudget: 34000,
    travelStyle: 'heritage',
    pace: 'moderate',
    startLocation: 'Delhi',
    highlight: 'Taj Mahal sunrise, Nawabi cuisine, Ram Mandir & sacred Ganga Aarti.',
    coverImage: '/images/dest-varanasi.jpg',
  },
  {
    id: 'uttarakhand-hills-ganga',
    title: '4-Day Uttarakhand Hills & Ganga',
    regionLabel: 'Uttarakhand',
    stops: ['Haridwar', 'Rishikesh', 'Mussoorie'],
    primarySlug: 'rishikesh',
    durationDays: 4,
    travellerCount: 2,
    estimatedBudget: 28000,
    travelStyle: 'adventure',
    pace: 'moderate',
    startLocation: 'Delhi',
    highlight: 'Evening Aarti, white-water rafting & serene Landour mountain views.',
    coverImage: '/images/dest-rishikesh.jpg',
  },
];

export const DESTINATION_FOODS: Record<string, string[]> = {
  kolkata: ['Kathi Rolls', 'Kolkata Biryani', 'Phuchka', 'Mishti Doi & Rosogolla'],
  darjeeling: ['First-Flush Tea', 'Steamed Momos', 'Thukpa', 'Churpi & Glenary’s Bakery'],
  kalimpong: ['Kalimpong Lollipop Cheese', 'Tingmo & Shapta', 'Local Plum Wine (non-alc juice)', 'Darjeeling Brew'],
  digha: ['Fresh Pomfret Fry', 'Prawn Malai Curry', 'Jhal Muri', 'Coconut Water'],
  mandarmani: ['Grilled Coastal Crab', 'Fish Paturi', 'Bengali Thali', 'Evening Chai & Pakora'],
  sundarbans: ['Local Mangrove Honey', 'Bhapa Ilish (seasonal)', 'Chingri Curry', 'Desi Rice Thali'],
  gangtok: ['Phagshapa', 'Gundruk Soup', 'Sel Roti', 'Sikkimese Momos'],
  pelling: ['Kinema Curry', 'Sinki Soup', 'Kodo Roti', 'Organic Cardamom Tea'],
  lachung: ['Hot Thukpa', 'Yak Cheese Snack', 'Buckwheat Pancakes', 'Ginger Honey Tea'],
  namchi: ['Temi Estate Tea', 'Veg Momos', 'Niguro (fiddlehead fern)', 'Sel Roti'],
  puri: ['Mahaprasad (Abadha)', 'Khaja', 'Chhena Poda', 'Dalma'],
  konark: ['Dahibara Aloodum', 'Chhena Jhili', 'Coastal Fish Fry', 'Kheer'],
  bhubaneswar: ['Pakhala Bhata', 'Dalma & Santula', 'Rasagola (Odisha)', 'Mudhi Mansa'],
  'chilika-lake': ['Chilika Crab Curry', 'Fresh Prawn Roast', 'Pakhala Lunch', 'Jaggery Sweet Pitha'],
  shillong: ['Jadoh Rice', 'Dohneiiong', 'Smoked Pork / Veg Tungrymbai', 'Artisan Café Coffee'],
  cherrapunji: ['Khasi Thali', 'Local Honey', 'Sohra Orange Squash', 'Bamboo Shoot Curry'],
  dawki: ['Riverside Khasi Meal', 'Hot Instant Noodles & Chai', 'Fresh Pineapple', 'Smoked Fish'],
  mawlynnong: ['Home-cooked Khasi Lunch', 'Organic Jackfruit', 'Betel-leaf Fresh Tea', 'Banana Fritters'],
  guwahati: ['Assamese Thali (Khar & Tenga)', 'Masor Tenga', 'Pitha', 'Upper Assam CTC Tea'],
  kaziranga: ['Assamese Duck/Veg Thali', 'Duck Curry / Bamboo Shoot', 'Organic Hathikuli Tea', 'Jolpan'],
  majuli: ['Apong-free Rice Cake', 'Mising Boiled Veg & Herbs', 'River Fish Fry', 'Fresh Curd & Jaggery'],
  haflong: ['Dimasa Bamboo Dish', 'Sticky Rice', 'Hilltop Herbal Tea', 'Local Orange Harvest'],
  agra: ['Agra Petha', 'Bedai & Jalebi', 'Mughlai Paratha', 'Dalmoth'],
  varanasi: ['Kachori Sabzi', 'Malaiyo (winter)', 'Tamatar Chaat', 'Banarasi Paan & Lassi'],
  ayodhya: ['Sattvik Thali', 'Rabri & Imarti', 'Chaat & Dahi Bhalla', 'Kheer'],
  lucknow: ['Tunday Galouti Kebab', 'Awadhi Biryani', 'Basket Chaat', 'Shahi Tukda & Makhan Malai'],
  'mathura-vrindavan': ['Mathura Peda', 'Kulhad Lassi', 'Kachori & Aloo Sabzi', 'Rabri'],
  rishikesh: ['Garhwali Thali', 'Chotiwala Sattvik Meal', 'Aloo Puri', 'Organic Café Bowls'],
  haridwar: ['Aloo Puri & Kachori', 'Kanji Vada', 'Rabri & Malai Lassi', 'Jalebi'],
  nainital: ['Bal Mithai', 'Singori', 'Bhatt Ki Churkani', 'Hot Bun Tikki & Chai'],
  mussoorie: ['Landour Bakehouse Pies', 'Siddu & Momos', 'Garhwali Aloo Ke Gutke', 'Hot Chocolate'],
  'jim-corbett': ['Kumaoni Thali', 'Kafuli Spinach Curry', 'Raita with Mustard', 'Bal Mithai'],
};

export interface SeasonalBadgeInfo {
  status: 'Peak' | 'Good' | 'Off-Season';
  note: string;
}

export function getSeasonalStatus(dest: Destination, month1To12: number): SeasonalBadgeInfo {
  if (dest.bestMonths.includes(month1To12)) {
    return { status: 'Peak', note: `Ideal season in ${MONTH_FULL_LABELS[month1To12 - 1]}` };
  }
  const monsoon = month1To12 >= 6 && month1To12 <= 8;
  if (dest.slug === 'kaziranga' && month1To12 >= 5 && month1To12 <= 10) {
    return { status: 'Off-Season', note: 'Safari ranges usually close May–Oct (verify dates)' };
  }
  if (dest.slug === 'cherrapunji' && monsoon) {
    return { status: 'Good', note: 'Peak monsoon waterfalls — pack heavy rain gear' };
  }
  if (monsoon) {
    return { status: 'Off-Season', note: 'Heavy monsoon rains possible; check road status' };
  }
  return { status: 'Good', note: 'Shoulder month — fewer crowds, mild transitions' };
}

export function getDestinationsForMonth(destinations: Destination[], month1To12: number): Destination[] {
  return destinations
    .filter((d) => d.publishedStatus === 'published' && d.bestMonths.includes(month1To12))
    .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || a.budgetMin - b.budgetMin);
}

export interface PackingGroup {
  category: string;
  items: string[];
}

export function getPackingChecklist(dest: Destination, travelStyle?: TravelStyle): PackingGroup[] {
  const docs = [
    'Valid Govt Photo ID (Aadhaar / Voter ID / Passport / DL)',
    'Offline downloaded map & hotel/train booking screenshots',
    'Sufficient UPI + small cash notes (patchy networks in hills/islands)',
  ];
  if (dest.permitsInfo) {
    docs.unshift('4–6 passport-size photos + ID photocopies for official permits');
    docs.push('Pre-verified permit copy (check official tourism portal before departure)');
  }

  const clothing: string[] = [];
  if (dest.stateCode === 'SK' || dest.stateCode === 'UK' || dest.slug === 'darjeeling' || dest.slug === 'kalimpong' || dest.slug === 'haflong') {
    clothing.push('Warm fleece / thermal inner layer', 'Windproof jacket & woollen cap/gloves', 'Comfortable layered outfits');
  } else if (dest.categorySlug === 'beaches-coast' || dest.slug === 'puri' || dest.slug === 'konark') {
    clothing.push('Light breathable cotton clothes', 'Swimwear / flip-flops & beach towel', 'Wide-brim hat & UV sunglasses');
  } else {
    clothing.push('Breathable daywear + 1 light evening jacket', 'Compact umbrella or packable rain poncho');
  }

  if (dest.stateCode === 'ML' || travelStyle === 'adventure') {
    clothing.push('Grippy trekking / waterproof trail shoes', 'Quick-dry socks (2–3 extra pairs)');
  } else {
    clothing.push('Well-broken-in walking shoes');
  }

  if (dest.categorySlug === 'nature-wildlife') {
    clothing.push('Muted earth-tone clothing for safaris/watchtowers');
  }

  const essentials = [
    'Power bank (10,000–20,000 mAh) & charging cable',
    'Reusable water bottle (minimise plastic in eco zones)',
    'Sunscreen (SPF 30+), lip balm & insect repellent',
    'Personal medicines, motion-sickness tablets & basic first-aid',
  ];
  if (dest.categorySlug === 'nature-wildlife' || dest.slug === 'pelling' || dest.slug === 'lachung') {
    essentials.push('Binoculars / telephoto lens for wildlife & peaks');
  }

  return [
    { category: 'Documents & Permits', items: docs },
    { category: 'Clothing & Footwear', items: clothing },
    { category: 'Health & Gear Essentials', items: essentials },
  ];
}

export interface SeoGuide {
  slug: string;
  title: string;
  subtitle: string;
  eyebrow: string;
  intro: string;
  heroImage: string;
  match: (d: Destination) => boolean;
}

export const SEO_GUIDES: SeoGuide[] = [
  {
    slug: 'weekend-trips-from-kolkata-under-6000',
    title: 'Weekend Trips from Kolkata Under ₹6,000',
    subtitle: 'Easy 2–3 day coastal, heritage & short escapes that stay light on your wallet.',
    eyebrow: 'Budget Weekend Guide',
    intro:
      'Short on leave and looking for value? These curated Eastern India getaways sit within easy train or road reach and carry indicative per-person starting estimates under ₹6,500.',
    heroImage: '/images/dest-digha.jpg',
    match: (d) => d.budgetMin <= 6500 && d.recommendedDaysMin <= 2,
  },
  {
    slug: 'best-places-in-sikkim',
    title: 'Best Places to Visit in Sikkim',
    subtitle: 'Monasteries, glacial lakes, Kanchenjunga viewpoints & snow valleys.',
    eyebrow: 'Sikkim State Guide',
    intro:
      'From Gangtok’s clean ridge cafés to West Sikkim’s skywalks and North Sikkim’s alpine flowers, compare every key Sikkim base with honest permit advisories.',
    heroImage: '/images/dest-pelling.jpg',
    match: (d) => d.stateCode === 'SK',
  },
  {
    slug: 'hidden-gems-eastern-india',
    title: 'Top Hidden Gems in Eastern India',
    subtitle: 'Quieter river islands, clean villages, pine ridges & offbeat wetlands.',
    eyebrow: 'Offbeat Discovery',
    intro:
      'Swap peak-season crowds for unhurried culture, bamboo skywalks, cycling trails, and misty valleys hand-picked across all five launch states.',
    heroImage: '/images/dest-namchi.jpg',
    match: (d) => d.isHiddenGem,
  },
  {
    slug: 'winter-escapes-eastern-india',
    title: 'Best Winter Escapes (Nov–Feb)',
    subtitle: 'Clear mountain skies, dolphin lagoons, mangrove cruises & rhino safaris.',
    eyebrow: 'Seasonal Pick',
    intro:
      'Winter is arguably the finest season across Eastern India — Kaziranga opens, Dawki’s river turns glass-clear, Chilika hosts migratory birds, and Kolkata comes alive.',
    heroImage: '/images/dest-chilika.jpg',
    match: (d) => d.bestMonths.includes(12) && d.bestMonths.includes(1),
  },
  {
    slug: 'meghalaya-waterfalls-and-caves',
    title: 'Meghalaya Waterfalls, Caves & Root Bridges',
    subtitle: 'Everything you need to plan Shillong, Cherrapunji, Dawki & Mawlynnong.',
    eyebrow: 'Meghalaya Circuit',
    intro:
      'Combine the Scotland of the East with Asia’s cleanest village, dramatic cliff plunges, and crystal-clear river kayaking in one smooth loop.',
    heroImage: '/images/dest-cherrapunji.jpg',
    match: (d) => d.stateCode === 'ML',
  },
  {
    slug: 'uttarakhand-hills-ganga-wildlife',
    title: 'Best Places in Uttarakhand',
    subtitle: 'Sacred Ganga towns, serene mountain lakes, Landour walks & tiger safaris.',
    eyebrow: 'Uttarakhand Guide',
    intro:
      'From Rishikesh rapids and Haridwar’s Har Ki Pauri to Nainital lakes, Mussoorie’s winterline, and Jim Corbett safaris — plan your North India hill escape easily.',
    heroImage: '/images/dest-mussoorie.jpg',
    match: (d) => d.stateCode === 'UK',
  },
  {
    slug: 'uttar-pradesh-heritage-spiritual-trail',
    title: 'Uttar Pradesh Heritage & Spiritual Trail',
    subtitle: 'Explore Agra, Varanasi, Ayodhya, Lucknow & Mathura–Vrindavan.',
    eyebrow: 'Uttar Pradesh Guide',
    intro:
      'India’s iconic blend of Mughal marvels, living riverfront ghats, sacred temples, and legendary Awadhi street food — ideal for long weekends from Delhi, Kolkata & Lucknow.',
    heroImage: '/images/dest-agra.jpg',
    match: (d) => d.stateCode === 'UP',
  },
];

export function parseNaturalLanguageTripPrompt(
  rawPrompt: string,
  destinations: Destination[]
): Partial<PlannerInput> & { matchedLabel?: string } {
  const text = rawPrompt.trim().toLowerCase();
  if (!text) return {};

  // 1. Extract origin FIRST so "from Guwahati" is never mistaken for destination
  let startLocation: string | undefined;
  let searchText = text;
  const fromMatch = text.match(/\bfrom\s+([a-z][a-z\s]{2,18}?)(?=\s+(?:to|for|under|with|in|on|via)\b|$)/);
  if (fromMatch) {
    const rawCity = fromMatch[1].trim();
    startLocation = rawCity.charAt(0).toUpperCase() + rawCity.slice(1);
    searchText = text.replace(fromMatch[0], ' ');
  }

  // 2. Match destination directly by name/slug or state
  let matched = destinations.find(
    (d) => searchText.includes(d.name.toLowerCase()) || searchText.includes(d.slug.toLowerCase())
  );

  if (!matched) {
    if (searchText.includes('meghalaya') || searchText.includes('waterfall') || searchText.includes('root bridge')) {
      matched = destinations.find((d) => d.slug === 'cherrapunji');
    } else if (searchText.includes('sikkim') || searchText.includes('snow') || searchText.includes('monaster')) {
      matched = destinations.find((d) => d.slug === 'gangtok');
    } else if (searchText.includes('odisha') || searchText.includes('temple') || searchText.includes('jagannath')) {
      matched = destinations.find((d) => d.slug === 'puri');
    } else if (searchText.includes('assam') || searchText.includes('rhino') || searchText.includes('safari')) {
      matched = destinations.find((d) => d.slug === 'kaziranga');
    } else if (searchText.includes('beach') || searchText.includes('sea')) {
      matched = destinations.find((d) => d.slug === 'mandarmani');
    } else if (searchText.includes('tea') || searchText.includes('bengal') || searchText.includes('hill')) {
      matched = destinations.find((d) => d.slug === 'darjeeling');
    } else if (searchText.includes('mangrove') || searchText.includes('tiger') || searchText.includes('delta')) {
      matched = destinations.find((d) => d.slug === 'sundarbans');
    } else if (searchText.includes('uttarakhand') || searchText.includes('rafting')) {
      matched = destinations.find((d) => d.slug === 'rishikesh');
    } else if (searchText.includes('taj') || searchText.includes('mughal')) {
      matched = destinations.find((d) => d.slug === 'agra');
    } else if (searchText.includes('uttar pradesh') || searchText.includes('ganga') || searchText.includes('kashi')) {
      matched = destinations.find((d) => d.slug === 'varanasi');
    } else if (searchText.includes('corbett')) {
      matched = destinations.find((d) => d.slug === 'jim-corbett');
    } else if (searchText.includes('vrindavan') || searchText.includes('mathura')) {
      matched = destinations.find((d) => d.slug === 'mathura-vrindavan');
    }
  }

  // 2. Days
  const dayMatch = text.match(/(\d{1,2})\s*-?\s*(?:day|days|d)\b/);
  const durationDays = dayMatch
    ? Math.max(1, Math.min(14, Number(dayMatch[1])))
    : text.includes('weekend')
      ? 3
      : undefined;

  // 3. Travellers
  const paxMatch = text.match(/(?:for|with)\s+(\d{1,2})(?:\s*(?:people|friends|pax|adults|travellers|travelers|persons))?\b/);
  let travellerCount: number | undefined;
  if (paxMatch) {
    travellerCount = Math.max(1, Math.min(30, Number(paxMatch[1])));
  } else if (text.includes('solo')) {
    travellerCount = 1;
  } else if (text.includes('couple') || text.includes('honeymoon')) {
    travellerCount = 2;
  } else if (text.includes('family')) {
    travellerCount = 4;
  }

  // 4. Budget (handles 25k, ₹25,000, 30000, etc.)
  let totalBudget: number | undefined;
  const kMatch = text.match(/(?:under|budget|within|rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)\s*k\b/);
  const numMatch = text.match(/(?:under|budget|within|rs\.?|inr|₹)\s*([\d,]{4,7})/);
  if (kMatch) {
    totalBudget = Math.round(Number(kMatch[1]) * 1000);
  } else if (numMatch) {
    totalBudget = Math.round(Number(numMatch[1].replace(/,/g, '')));
  }

  // 5. Travel style
  let travelStyle: TravelStyle | undefined;
  if (text.includes('budget') || text.includes('cheap') || text.includes('backpack')) travelStyle = 'budget';
  else if (text.includes('luxury') || text.includes('honeymoon')) travelStyle = 'luxury';
  else if (text.includes('comfort') || text.includes('family')) travelStyle = 'comfort';
  else if (text.includes('adventure') || text.includes('trek') || text.includes('waterfall')) travelStyle = 'adventure';
  else if (text.includes('heritage') || text.includes('temple') || text.includes('history')) travelStyle = 'heritage';
  else if (text.includes('spiritual') || text.includes('monaster')) travelStyle = 'spiritual';
  else if (text.includes('nature') || text.includes('peaceful') || text.includes('slow')) travelStyle = 'nature';
  else if (text.includes('weekend')) travelStyle = 'weekend';

  return {
    destinationSlug: matched?.slug,
    matchedLabel: matched?.name,
    durationDays,
    travellerCount,
    totalBudget,
    travelStyle,
    startLocation,
    includeHiddenGems: text.includes('hidden') || text.includes('offbeat') || text.includes('quiet') ? true : undefined,
  };
}

export function formatWhatsAppShareText(
  trip: {
    tripName: string;
    destinationName: string;
    stateName: string;
    startLocation: string;
    durationDays: number;
    travellerCount: number;
    estimatedTotal: number;
    itinerary: ItineraryItem[];
    expenses: ExpenseEstimate[];
  },
  splitCount?: number
): string {
  const split = Math.max(1, splitCount ?? trip.travellerCount);
  const perHead = Math.round(trip.estimatedTotal / split);

  const lines: string[] = [
    `🌿 *${trip.tripName}*`,
    `📍 ${trip.startLocation} → ${trip.destinationName}, ${trip.stateName}`,
    `🗓️ ${trip.durationDays} Day(s) · 👥 ${trip.travellerCount} Traveller(s)`,
    `💰 Est. Total: *${inr(trip.estimatedTotal)}* (~*${inr(perHead)}* each for ${split})`,
    '',
    '🗺️ *Day-Wise Highlights*',
  ];

  const days = [...new Set(trip.itinerary.map((i) => i.dayNumber))].sort((a, b) => a - b);
  for (const day of days) {
    const items = trip.itinerary.filter((i) => i.dayNumber === day);
    const summary = items.map((i) => `${i.timeSlot}: ${i.activityTitle}`).join(' | ');
    lines.push(`• *Day ${day}:* ${summary}`);
  }

  lines.push('', '📊 *Budget Split (Indicative)*');
  for (const exp of trip.expenses) {
    lines.push(`• ${exp.label}: ${inr(exp.estimatedAmount)}`);
  }

  lines.push('', '_Planned with TripNest (indicative estimates — verify live fares & permits)._');
  return lines.join('\n');
}

export function getWhatsAppUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
