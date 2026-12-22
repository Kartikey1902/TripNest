import type { DestinationFullGuide } from './guides-types';

export const GUIDES_NORTH: Record<string, DestinationFullGuide> = {
  agra: {
    overviewParagraphs: [
      'Standing gracefully along the Yamuna River, Agra preserves the breathtaking pinnacle of Mughal architecture — led by the ivory-marble Taj Mahal glowing softly pink and gold at sunrise. Yet Agra is far more than a quick morning photo stop: the towering red-sandstone Agra Fort, tranquil Mehtab Bagh sunset gardens across the river, and the royal abandoned capital of Fatehpur Sikri weave together centuries of imperial artistry.',
      'With expressway and Gatimaan Express rail connections from Delhi taking under two hours, Agra fits effortlessly into a classic weekend escape or pairs cleanly with Mathura–Vrindavan and Lucknow.',
    ],
    howToReach: {
      air: 'Agra Airport (AGR) offers select domestic flights; Delhi IGI Airport (~230 km, 3.5 hr via Yamuna Expressway) provides the widest connectivity.',
      train: 'Agra Cantt (AGC) is connected nationwide — superfast Gatimaan / Vande Bharat Express trains reach Agra from Delhi Hazrat Nizamuddin in ~1 hr 40 min.',
      road: 'Smooth 3–3.5 hr drive from Delhi via the Yamuna Expressway, or ~4.5 hr from Lucknow via the Agra–Lucknow Expressway.',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Taj Sunrise & Agra Fort', plan: '6:00 AM East Gate entry to Taj Mahal → Traditional bedai & jalebi breakfast → Explore Agra Fort’s marble courtyards → Sunset reflection views from Mehtab Bagh across the Yamuna.' },
      { day: 'Day 2', title: 'Fatehpur Sikri & Local Crafts', plan: 'Morning excursion to UNESCO Fatehpur Sikri (Buland Darwaza & Panch Mahal) → Itmad-ud-Daulah ("Baby Taj") → Marble inlay & petha sweet shopping before departure.' },
    ],
    whereToStay: [
      { area: 'Tajganj / Fatehabad Road', bestFor: 'Early Taj entry', note: 'Wide choice from backpacker rooftops with Taj views to luxury heritage resorts.' },
      { area: 'Cantt / Central Agra', bestFor: 'Rail convenience', note: 'Easy station transfers and comfortable mid-range business hotels.' },
    ],
    seasonBreakdown: [
      { season: 'Winter (Best)', months: 'Oct–Mar', note: 'Cool pleasant walking days (10–26°C); foggy mornings occasionally soften sunrise light in Jan.' },
      { season: 'Summer', months: 'Apr–Jun', note: 'Intense heat (40°C+) — enter monuments at opening hour and rest midday.' },
      { season: 'Monsoon', months: 'Jul–Sep', note: 'Lush green Mughal gardens and dramatic clouds with softer tourist crowds.' },
    ],
    budgetTiers: {
      budget: '₹1,500–₹2,400/day (train arrival, Tajganj guesthouses & local bedai/chaat)',
      midRange: '₹3,600–₹6,500/day (4-star hotel, AC cab & licensed ASI guide)',
      comfort: '₹9,500+/day (luxury Taj-view suites & private chauffeur)',
    },
    localEtiquette: [
      'Remember: the Taj Mahal is strictly CLOSED every Friday.',
      'Leave large backpacks, food, tripods, and chargers at cloakrooms; carry only phone, water, and wallet inside.',
    ],
    faqs: [
      { q: 'Which Taj Mahal gate has the shortest queue?', a: 'East Gate (Shilpgram) is generally smoother at sunrise and offers electric shuttle rides directly to the entry.' },
    ],
  },
  varanasi: {
    overviewParagraphs: [
      'Older than history itself, Varanasi (Kashi) pulses with timeless devotion, classical music, silk weaving, and poetic riverside light along over 80 sandstone ghats curving beside the Ganges. Dawn unfolds in golden silence from wooden rowboats as pilgrims greet the morning sun; twilight explodes into glowing brass-lamp choreography during the Ganga Aarti at Dashashwamedh Ghat.',
      'Balance the lively energy of the old alleys around Kashi Vishwanath Dham with serene afternoons across quiet Assi Ghat cafés and the tranquil Buddhist stupas of Sarnath just 10 km north.',
    ],
    howToReach: {
      air: 'Lal Bahadur Shastri International Airport (VNS, ~25 km, 45–60 min) connects directly to Delhi, Mumbai, Kolkata, Bengaluru, and Hyderabad.',
      train: 'Varanasi Junction (BSB), Banaras (BSBS), and Pt. Deen Dayal Upadhyaya (DDU) connect directly to every major Indian city.',
      road: 'Linked cleanly to Ayodhya (~205 km), Prayagraj (~125 km), and Lucknow (~310 km) via smooth national highways.',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Dawn Boats & Sacred Core', plan: '5:30 AM sunrise boat from Assi Ghat → Morning Subah-e-Banaras music → Darshan at Kashi Vishwanath Dham Corridor → Kachori sabzi & lassi lunch → Evening Ganga Aarti at Dashashwamedh Ghat.' },
      { day: 'Day 2', title: 'Sarnath & Silk Lanes', plan: 'Calm morning visit to Sarnath (Dhamek Stupa & museum) → Afternoon Banarasi handloom silk alley walk → Sunset chai & tamatar chaat near Godowlia.' },
      { day: 'Day 3', title: 'Slow Ghat Walk', plan: 'Unhurried morning stroll from Assi to Tulsi & Chet Singh Ghats → BHU New Vishwanath Temple campus → Malaiyo / sweet shopping before departure.' },
    ],
    whereToStay: [
      { area: 'Assi Ghat', bestFor: 'Calm, cafés & solo', note: 'Relaxed riverside lanes, boutique heritage homes, yoga, and easy dawn boat access.' },
      { area: 'Godowlia / Dashashwamedh', bestFor: 'Old-city immersion', note: 'Close to Kashi Vishwanath & evening Aarti (expect lively foot-traffic lanes).' },
      { area: 'Cantt / Nadesar', bestFor: 'Families & car access', note: 'Spacious hotels with full parking and smooth airport/station transfers.' },
    ],
    seasonBreakdown: [
      { season: 'Winter (Peak)', months: 'Oct–Mar', note: 'Ideal brisk mornings (9–24°C), Dev Deepawali lantern spectacle in Nov, and seasonal malaiyo dessert.' },
      { season: 'Summer', months: 'Apr–Jun', note: 'Very hot afternoons — focus on 5:30–9:30 AM and sunset schedules.' },
      { season: 'Monsoon', months: 'Jul–Sep', note: 'High flowing Ganges sometimes pauses boating; check daily river-level notices.' },
    ],
    budgetTiers: {
      budget: '₹1,400–₹2,300/day (hostels near Assi, shared boats & iconic street food)',
      midRange: '₹3,200–₹6,000/day (heritage haveli stays, private dawn boat & guided walks)',
      comfort: '₹8,500+/day (luxury riverfront palaces & curated evening boat aarti)',
    },
    localEtiquette: [
      'Do not photograph funeral rituals at Manikarnika or Harishchandra Ghats — treat grieving families with dignity.',
      'Dress modestly inside temples and leave electronics in official lockers before Kashi Vishwanath entry.',
    ],
    faqs: [
      { q: 'Where should I sit for Ganga Aarti?', a: 'Reach Dashashwamedh Ghat 45 minutes early, or watch serenely from a pre-agreed anchored boat facing the steps.' },
    ],
  },
  ayodhya: {
    overviewParagraphs: [
      'Resting gently beside the wide Saryu River, Ayodhya has transformed into one of India’s most visited heritage and pilgrimage destinations. Centered around the intricately carved Nagara-style Shri Ram Janmabhoomi Mandir, the city weaves together hilltop Hanuman Garhi, ornate Kanak Bhawan, and glowing stepped riverfront evenings at Ram Ki Paidi.',
      'Clean electric golf-carts, landscaped Ram Path boulevards, and newly upgraded airport and rail terminals make planning a dignified, comfortable family trip straightforward.',
    ],
    howToReach: {
      air: 'Maharishi Valmiki International Airport (AYJ, ~10 km) connects directly to Delhi, Mumbai, Bengaluru, Ahmedabad, and Kolkata.',
      train: 'Ayodhya Dham Junction (AY) and Ayodhya Cantt receive Vande Bharat and express trains from Lucknow, Delhi, Varanasi, and Kolkata.',
      road: 'Smooth 2.5–3 hr highway drive from Lucknow (~135 km) or ~4 hr from Varanasi (~205 km).',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Temples & Saryu Aarti', plan: 'Early morning darshan at Hanuman Garhi → Shri Ram Janmabhoomi Mandir → Kanak Bhawan palace shrine → Evening illuminated walk & Saryu Aarti at Ram Ki Paidi.' },
      { day: 'Day 2', title: 'Heritage Ghats & Departure', plan: 'Calm morning boat ride on the Saryu → Dashrath Mahal & Nageshwarnath Temple → Local sattvik lunch & sweet peda/imarti stop.' },
    ],
    whereToStay: [
      { area: 'Near Ram Path / Civil Lines', bestFor: 'Families & comfort', note: 'Clean modern hotels with parking and easy e-rickshaw access to temple gates.' },
      { area: 'Near Ayodhya Dham Station', bestFor: 'Budget & short stays', note: 'Walkable dharamshalas, guesthouses, and direct pilgrim shuttles.' },
    ],
    seasonBreakdown: [
      { season: 'Winter (Best)', months: 'Oct–Mar', note: 'Cool pleasant temple walks; spectacular Deepotsav lamp lighting around Diwali.' },
      { season: 'Summer / Monsoon', months: 'Apr–Sep', note: 'Warm afternoons — schedule darshan early morning or post-sunset.' },
    ],
    budgetTiers: {
      budget: '₹1,300–₹2,100/day (dharamshalas/guesthouses, e-rickshaws & sattvik thalis)',
      midRange: '₹3,000–₹5,200/day (comfortable AC family hotel & private transfers)',
      comfort: '₹6,800+/day (boutique resorts & airport pickup packages)',
    },
    localEtiquette: [
      'Deposit mobile phones, watches, and bags in free official lockers outside Ram Janmabhoomi Mandir before queueing.',
      'Pre-plan weekday visits to avoid heavy weekend/festival surges.',
    ],
    faqs: [
      { q: 'Can Ayodhya be combined with Varanasi and Lucknow?', a: 'Yes — Lucknow (2.5 hr) → Ayodhya → Varanasi (4 hr) forms a smooth 4–5 day heritage loop.' },
    ],
  },
  lucknow: {
    overviewParagraphs: [
      'Famed for gracious Nawabi tehzeeb, poetic Urdu heritage, delicate white chikankari embroidery, and arguably North India’s finest culinary tradition, Lucknow delights travellers who love architecture and unforgettable food in equal measure. Towering vaulted arches at Bara Imambara, the iconic Rumi Darwaza gateway, and chandelier-lit Chota Imambara create a dignified, photogenic old-city core.',
      'Paired with leafy Hazratganj evening strolls, British Residency garden ruins, and legendary Chowk food lanes, Lucknow offers a remarkably relaxed, welcoming urban break.',
    ],
    howToReach: {
      air: 'Chaudhary Charan Singh International Airport (LKO, ~14 km) connects seamlessly across India and links straight to Lucknow Metro.',
      train: 'Lucknow Charbagh (LKO) and Gomti Nagar are major rail hubs served by Shatabdi, Vande Bharat, and express trains.',
      road: 'Linked cleanly via Agra–Lucknow Expressway (~4.5 hr to Agra), Purvanchal Expressway, and highways to Ayodhya (~2.5 hr) & Varanasi.',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Old Lucknow Nawabi Marvels', plan: 'Morning Bara Imambara & guided Bhool Bhulaiya maze → Rumi Darwaza & Chota Imambara → Traditional Awadhi lunch in Chowk → Evening Hazratganj promenade & chikankari shopping.' },
      { day: 'Day 2', title: 'History, Parks & Food Trail', plan: 'Calm morning walk at British Residency Ruins → Ambedkar Memorial Park architecture → Janeshwar Mishra Park → Sunset kebab/chaat tasting crawl.' },
    ],
    whereToStay: [
      { area: 'Hazratganj / Civil Lines', bestFor: 'Central heritage vibe', note: 'Close to colonial arcades, metro, cafés, and monuments.' },
      { area: 'Gomti Nagar', bestFor: 'Modern hotels & families', note: 'Wide boulevards, top 4–5 star properties, and quiet parks.' },
    ],
    seasonBreakdown: [
      { season: 'Winter (Peak Food Season!)', months: 'Oct–Mar', note: 'Crisp weather (10–25°C) plus fleeting winter makhan malai dessert in Chowk mornings.' },
      { season: 'Summer / Monsoon', months: 'Apr–Sep', note: 'Hot May–Jun afternoons; prioritize early mornings and AC Metro hops.' },
    ],
    budgetTiers: {
      budget: '₹1,400–₹2,300/day (Metro, central budget stays & legendary street chaat/kebabs)',
      midRange: '₹3,200–₹5,800/day (4-star hotel, guided monument walks & heritage dining)',
      comfort: '₹7,500+/day (luxury heritage hotels & curated private food walks)',
    },
    localEtiquette: [
      'Always hire an official guide inside Bhool Bhulaiya — the narrow rooftop maze has hundreds of nearly identical stairways.',
      'Wear modest clothing inside active imambara courtyards and respect head-covering customs where requested.',
    ],
    faqs: [
      { q: 'Are vegetarian food options good in Lucknow?', a: 'Yes — Lucknow is also famous for basket chaat, tokri chaat, paneer korma, veg galouti, and royal winter sweets.' },
    ],
  },
  'mathura-vrindavan': {
    overviewParagraphs: [
      'Twin sacred towns resting along the Yamuna just south of Delhi, Mathura and Vrindavan resonate with devotional music, glowing evening marble architecture, vibrant incense-filled lanes, and serene sunset river ghats. From Mathura’s revered Krishna Janmabhoomi to Vrindavan’s beloved Banke Bihari Temple and luminous Prem Mandir light show, every hour feels warm and atmospheric.',
      'Only ~160 km from Delhi and ~58 km from Agra, they make one of North India’s easiest, highest-value weekend escapes.',
    ],
    howToReach: {
      air: 'Nearest major airport is Delhi IGI (~160 km, ~3 hr via Yamuna Expressway) or Agra (AGR, ~58 km).',
      train: 'Mathura Junction (MTJ) is a major North–South rail hub with direct trains from Delhi (~2 hr), Mumbai, Kolkata, and Jaipur.',
      road: 'Fast 2.5–3 hr drive from Delhi NCR via Yamuna Expressway or ~1 hr from Agra.',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Mathura Heritage & Yamuna Ghat', plan: 'Morning Shri Krishna Janmabhoomi → Dwarkadhish Temple → Famous Mathura peda & lassi lunch → Evening Vishram Ghat boat ride & Yamuna Aarti.' },
      { day: 'Day 2', title: 'Vrindavan Temples & Prem Mandir', plan: 'Early Banke Bihari darshan → Quiet ISKCON Vrindavan kirtan → Nidhivan / Radha Raman lanes → Glowing illuminated evening at Prem Mandir.' },
    ],
    whereToStay: [
      { area: 'Vrindavan (Near Prem Mandir / ISKCON)', bestFor: 'Calm evening walks', note: 'Clean modern guesthouses, family hotels, and peaceful sattvik dining.' },
      { area: 'Mathura Junction / Holi Gate', bestFor: 'Transit & budget', note: 'Easy station reach and close proximity to historic markets.' },
    ],
    seasonBreakdown: [
      { season: 'Winter (Best)', months: 'Oct–Mar', note: 'Pleasant cool walking weather; colourful Holi celebrations peak in March.' },
      { season: 'Summer / Monsoon', months: 'Apr–Sep', note: 'Hot midday streets; stick to early opening and post-5 PM darshan windows.' },
    ],
    budgetTiers: {
      budget: '₹1,200–₹2,000/day (train, clean dharamshala/guesthouse & sattvik meals)',
      midRange: '₹2,800–₹4,800/day (AC family hotels, private e-rickshaws/cab & sweets)',
      comfort: '₹6,200+/day (boutique resorts in Vrindavan & private Delhi NCR car)',
    },
    localEtiquette: [
      'Keep sunglasses, spectacles, and loose wallets securely tucked inside pockets around old Vrindavan temple lanes — playful monkeys are notorious for grabbing them.',
      'Check exact Banke Bihari seasonal opening hours (morning & evening slots differ from midday).',
    ],
    faqs: [
      { q: 'How far apart are Mathura and Vrindavan?', a: 'Only ~12 km (25–35 minutes by e-rickshaw or auto).' },
    ],
  },
  rishikesh: {
    overviewParagraphs: [
      'Nestled where the turquoise-emerald Ganga rushes out of forested Himalayan foothills, Rishikesh effortlessly fuses spiritual serenity with North India’s finest soft adventure. Iconic suspension bridges, floating evening oil lamps along Triveni Ghat and Parmarth Niketan, mural-filled Beatles Ashram ruins, cozy organic river cafés, and Grade III white-water rafting make it universally loved by solo backpackers, friends, and families alike.',
      'Stay in lively Tapovan for cafés and yoga studios, or head 15 km upstream toward Shivpuri for quiet riverside camps framed by mountains.',
    ],
    howToReach: {
      air: 'Dehradun Jolly Grant Airport (DED) is just ~20 km away (35–45 min taxi straight to Rishikesh/Tapovan).',
      train: 'Yog Nagari Rishikesh (YNRK) and Haridwar Junction (~25 km) link directly to Delhi, Kolkata, Mumbai, and Lucknow.',
      road: 'Smooth 5–6 hr drive or frequent AC Volvo bus from Delhi Kashmiri Gate ISBT via Haridwar highway.',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Bridges, Cafés & Sunset Aarti', plan: 'Arrive & check into Tapovan → Ram Jhula & riverside stroll → Lunch at an organic cliff café → Soulful evening Ganga Aarti at Parmarth Niketan or Triveni Ghat.' },
      { day: 'Day 2', title: 'Rafting & Beatles Ashram', plan: 'Morning 16 km Shivpuri → NIM Beach rafting run (with safety briefing) → Warm lunch → Forested afternoon walk inside Beatles Ashram (Chaurasi Kutia).' },
      { day: 'Day 3', title: 'Sunrise Hike & Slow Farewell', plan: 'Optional sunrise trek to Kunjapuri Temple for snow-peak views → Neer Garh Waterfall dip → Relaxed café brunch before departure.' },
    ],
    whereToStay: [
      { area: 'Tapovan', bestFor: 'Solo, cafés & yoga', note: 'Walkable Himalayan café lane, hostels, yoga retreats, and quick access to rafting start points.' },
      { area: 'Shivpuri / Byasi', bestFor: 'Riverside camps', note: 'Quiet sandy beaches and mountain-ringed glamping tents upstream.' },
      { area: 'Swarg Ashram / Ram Jhula', bestFor: 'Spiritual calm', note: 'Vehicle-free ashram walkways, bookshops, and peaceful vegetarian dining.' },
    ],
    seasonBreakdown: [
      { season: 'Autumn (Best)', months: 'Sep–Nov', note: 'Clear blue post-monsoon skies, brisk emerald rapids, and mild trekking weather.' },
      { season: 'Spring', months: 'Feb–May', note: 'Prime rafting season; warm sunny days and refreshing snowmelt river water.' },
      { season: 'Winter / Monsoon', months: 'Dec–Jan & Jul–Aug', note: 'Cold winter river nights (bring fleece); rafting pauses during peak monsoon (Jul–Aug).' },
    ],
    budgetTiers: {
      budget: '₹1,600–₹2,600/day (Tapovan hostels, shared autos & local thalis)',
      midRange: '₹3,600–₹6,500/day (boutique river-view stay, 16 km rafting & cafés)',
      comfort: '₹8,500+/day (luxury wellness retreats & private riverfront cottages)',
    },
    localEtiquette: [
      'Rishikesh is strictly a vegetarian and alcohol-free spiritual town — respect local customs.',
      'Only book river rafting with Uttarakhand Tourism-registered operators displaying valid safety licences.',
    ],
    faqs: [
      { q: 'Is rafting open during monsoon?', a: 'No — commercial Ganga rafting closes roughly late June to early September due to high monsoon water flow.' },
    ],
  },
  haridwar: {
    overviewParagraphs: [
      'One of Hinduism’s seven holiest cities, Haridwar marks the sacred threshold where the Ganga descends from the Garhwal Himalaya onto the northern plains. Every twilight at Har Ki Pauri, hundreds of priests and pilgrims illuminate the flowing river with synchronized golden fire lamps and floating floral diyas.',
      'Paired with hilltop ropeways to Mansa Devi and Chandi Devi and historic kachori-and-jalebi lanes around Bara Bazaar, Haridwar makes a deeply atmospheric 1–2 day stop right next to Rishikesh.',
    ],
    howToReach: {
      air: 'Dehradun Jolly Grant Airport (DED) is ~35 km away (~1 hr drive).',
      train: 'Haridwar Junction (HW) is superbly connected with Vande Bharat, Shatabdi, and express trains from Delhi (~4.5 hr), Kolkata, and Mumbai.',
      road: 'Frequent AC buses and smooth ~4.5–5 hr highway drive from Delhi via NH-334.',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Ropeways, Bazaar & Aarti', plan: 'Morning Mansa Devi hilltop ropeway → Bara Bazaar breakfast & brass-craft browse → Chandi Devi Temple → Front-row evening Ganga Aarti at Har Ki Pauri.' },
    ],
    whereToStay: [
      { area: 'Near Har Ki Pauri', bestFor: 'Ghat atmosphere', note: 'Immediate sunrise dip and evening Aarti access along pedestrian heritage lanes.' },
      { area: 'Bhupatwala / Haridwar–Rishikesh Rd', bestFor: 'Families & parking', note: 'Modern hotels with calm grounds and smooth highway access.' },
    ],
    seasonBreakdown: [
      { season: 'Autumn / Winter', months: 'Sep–Apr', note: 'Crisp pleasant temple walks and luminous fog-softened evening ghats.' },
      { season: 'Summer / Kanwar', months: 'May–Aug', note: 'Hot daytime temperatures; Kanwar Yatra in Jul–Aug brings very dense crowds.' },
    ],
    budgetTiers: {
      budget: '₹1,200–₹2,000/day (train arrival, dharamshalas & iconic aloo puri meals)',
      midRange: '₹2,800–₹4,800/day (riverfront AC hotels, ropeways & cab to Rishikesh)',
      comfort: '₹6,500+/day (luxury boutique riverside retreats)',
    },
    localEtiquette: [
      'Hold safety chains firmly along Har Ki Pauri steps — river current is swift even in shallow stretches.',
      'Haridwar is purely vegetarian and alcohol-free within municipal limits.',
    ],
    faqs: [
      { q: 'How far is Haridwar from Rishikesh?', a: 'Only ~25 km (40–50 minutes by road or train).' },
    ],
  },
  nainital: {
    overviewParagraphs: [
      'Cradled in a lush Kumaon valley around a shimmering emerald pear-shaped lake, Nainital blends nostalgic hill-station charm with easy mountain access. Mornings invite quiet rowboat drifts beneath oak-clad slopes and ropeway climbs to Snow View Point; evenings glow along lively Mall Road while nearby sister lakes Bhimtal, Sattal, and Naukuchiatal offer quiet forest calm.',
      'Just an overnight train ride from Delhi to Kathgodam, Nainital remains one of North India’s most loved family and couple getaways.',
    ],
    howToReach: {
      air: 'Pantnagar Airport (PGH, ~68 km, 2 hr hill drive) offers selective flights; Delhi IGI (~300 km) has full national connectivity.',
      train: 'Kathgodam Railway Station (KGM, ~34 km downhill) links directly via Shatabdi & Ranikhet Express from Delhi. Take a shared cab or Uttarakhand bus (1 hr 15 min uphill).',
      road: 'Scenic 6.5–7 hr drive from Delhi via Moradabad and Haldwani.',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Naini Lake & Mall Road', plan: 'Hill climb from Kathgodam → Naini Lake boating → Naina Devi Temple visit → Evening stroll & hot bun-tikki along Mall Road.' },
      { day: 'Day 2', title: 'Snow View & Ridge Walks', plan: 'Early Snow View Point aerial ropeway → Eco Cave Gardens → Afternoon hike up to Tiffin Top (Dorothy’s Seat) for golden sunset vistas.' },
      { day: 'Day 3', title: 'Quiet Kumaon Lakes Loop', plan: 'Half-day scenic drive visiting calm forest-ringed Bhimtal, Sattal, and Naukuchiatal lakes before heading downhill.' },
    ],
    whereToStay: [
      { area: 'Mall Road / Tallital', bestFor: 'Walkable lakefront', note: 'Direct lake views and easy evening strolls (note seasonal Mall Road entry fee/timings).' },
      { area: 'Ayarpatta / Upper Hills', bestFor: 'Peace & views', note: 'Quieter heritage cottages above the town buzz.' },
      { area: 'Bhimtal / Sattal', bestFor: 'Slow retreats', note: 'Tranquil pine-forest lake resorts 20–25 km away with minimal crowds.' },
    ],
    seasonBreakdown: [
      { season: 'Spring / Early Summer', months: 'Mar–Jun', note: 'Pleasant mountain escape (12–26°C) from North India plains heat.' },
      { season: 'Autumn / Winter', months: 'Oct–Dec', note: 'Crispest snow-peak views from Snow View; possible light winter snowfall in Jan.' },
      { season: 'Monsoon', months: 'Jul–Sep', note: 'Lush misty hills with heavy rain — check highway landslide advisories.' },
    ],
    budgetTiers: {
      budget: '₹1,800–₹2,800/day (train to Kathgodam, budget lodges & shared taxis)',
      midRange: '₹3,800–₹6,800/day (lake-facing hotel, boating & Bhimtal day cab)',
      comfort: '₹8,800+/day (luxury forest resorts in Bhimtal/Nainital & private SUV)',
    },
    localEtiquette: [
      'Avoid driving directly onto Mall Road during restricted evening pedestrian hours.',
      'Pre-book parking-inclusive hotels during May–June and December holiday weekends.',
    ],
    faqs: [
      { q: 'Which nearby lake is quietest?', a: 'Sattal (cluster of seven interconnected lakes) is far quieter and greener than central Naini Lake.' },
    ],
  },
  mussoorie: {
    overviewParagraphs: [
      'Affectionately nicknamed the Queen of the Hills, Mussoorie stretches along a lofty Garhwal ridge overlooking the glittering Doon Valley to the south and soaring snow-dusted Himalayan peaks to the north. Between classic Gun Hill sunsets, refreshing Kempty Falls, and the quiet deodar-shaded bakeries of neighbouring Landour, it balances lively nostalgia with authentic pine-forest peace.',
      'Walk early along Camel’s Back Road or up to Lal Tibba in Landour during autumn and winter to witness Mussoorie’s famous glowing orange-amber "winterline" horizon phenomenon.',
    ],
    howToReach: {
      air: 'Dehradun Jolly Grant Airport (DED, ~55 km, 1.5–2 hr scenic ghat climb).',
      train: 'Dehradun Railway Station (~34 km downhill) links directly via Shatabdi, Vande Bharat, and Jan Shatabdi from Delhi (~4.5–5 hr).',
      road: 'Smooth 6–6.5 hr highway drive from Delhi via Meerut–Roorkee–Dehradun (expect weekend uphill queues on Rajpur Road).',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Gun Hill & Winterline Sunset', plan: 'Arrive from Dehradun → Check in → Mall Road stroll & Gun Hill aerial ropeway → Evening amber sunset walk along Camel’s Back Road.' },
      { day: 'Day 2', title: 'Landour Calm & Lal Tibba', plan: 'Early morning quiet pine walk up to Landour Bakehouse & Sister’s Bazaar → Panoramic snow peaks from Lal Tibba → Afternoon visit to Kempty Falls.' },
      { day: 'Day 3', title: 'Company Garden or Cloud’s End', plan: 'Peaceful forest trail toward Cloud’s End at the western tip of Mussoorie before descending to Dehradun.' },
    ],
    whereToStay: [
      { area: 'Landour', bestFor: 'Couples & quiet charm', note: 'Deodar forests, colonial heritage homes, crisp air, and minimal crowds.' },
      { area: 'Mall Road / Library Chowk', bestFor: 'Walkable convenience', note: 'Easy cab access, bustling cafés, and sweeping Doon Valley balconies.' },
    ],
    seasonBreakdown: [
      { season: 'Spring / Summer', months: 'Mar–Jun', note: 'Refreshing sunlit hills (14–27°C) far cooler than the plains.' },
      { season: 'Autumn / Winter', months: 'Sep–Dec', note: 'Clearest mountain visibility and iconic amber winterline sunsets.' },
      { season: 'Monsoon', months: 'Jul–Aug', note: 'Dreamy cloud-soaked valleys with heavy mist and occasional slippery bends.' },
    ],
    budgetTiers: {
      budget: '₹2,000–₹3,000/day (Dehradun bus, guesthouses & local Tibetan cafés)',
      midRange: '₹4,200–₹7,500/day (valley-view hotels, Landour cafés & local cab)',
      comfort: '₹9,800+/day (heritage Landour estates & luxury ridge resorts)',
    },
    localEtiquette: [
      'Start Dehradun → Mussoorie climbs before 9:30 AM on weekends to skip steep ghat traffic jams.',
      'Respect quiet residential signs around Landour’s heritage homes and schools.',
    ],
    faqs: [
      { q: 'Is Landour better than main Mussoorie?', a: 'Yes for peace, cafés, and photography — it sits right above Mussoorie without the crowded Mall Road traffic.' },
    ],
  },
  'jim-corbett': {
    overviewParagraphs: [
      'Established in 1936 as India’s oldest national park, Jim Corbett stretches across rolling sal forests, riverfront tall grasslands, steep rocky ravines, and the shimmering Ramganga River in Uttarakhand’s Kumaon foothills. It is celebrated for wild Asiatic elephants, deer herds, rich birdlife, river mahseer, and thrilling early-morning open-jeep tiger safaris.',
      'Even outside safari hours, Corbett delivers peaceful riverfront resort mornings, short forest trails to Corbett Waterfall, and dramatic hilltop views at Garjiya Devi shrine perched right in the Kosi River.',
    ],
    howToReach: {
      air: 'Pantnagar Airport (PGH, ~80 km, 2 hr drive) or Delhi IGI (~260 km, 5.5–6 hr drive).',
      train: 'Ramnagar Railway Station (RMR, ~10 km from most Dhikuli resorts) connects directly from Delhi via Ranikhet Express / Corbett Link.',
      road: '5.5–6 hr highway drive from Delhi via Moradabad and Kashipur directly to Ramnagar.',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'River Resort & Garjiya Devi', plan: 'Arrive at Ramnagar/Dhikuli → Check into jungle resort → Afternoon visit to Garjiya Devi rock shrine & Kosi River sunset → Bonfire dinner.' },
      { day: 'Day 2', title: 'Open-Jeep Safari & Waterfall', plan: '5:30 AM morning jeep safari (Bijrani, Jhirna, or pre-booked Dhikala zone) → Resort lunch & pool rest → Short forest trail to Corbett Waterfall.' },
      { day: 'Day 3', title: 'Optional Morning Birding', plan: 'Dawn riverside birding walk along Kosi banks (or second zone safari) before departing for Nainital (~65 km) or Delhi.' },
    ],
    whereToStay: [
      { area: 'Dhikuli (Kosi Riverfront)', bestFor: 'Scenic resorts', note: 'Best cluster of serene riverside lodges positioned neatly along the park edge.' },
      { area: 'Ramnagar / Bijrani Gate', bestFor: 'Budget & early gates', note: 'Convenient guesthouses close to station and morning safari pickup.' },
    ],
    seasonBreakdown: [
      { season: 'Winter (Peak)', months: 'Nov–Feb', note: 'Crisp misty jungle mornings (bring heavy jacket for 5:30 AM jeeps) and Dhikala zone open.' },
      { season: 'Spring / Hot Season', months: 'Mar–May', note: 'Dry thinner foliage gives the highest wildlife visibility near waterholes.' },
      { season: 'Monsoon (Partial Close)', months: 'Jun–Oct', note: 'Bijrani/Dhikala close during monsoon; Jhirna & Dhela usually remain open year-round.' },
    ],
    budgetTiers: {
      budget: '₹2,600–₹4,000/day (shared safari permit, guesthouses & local Kumaoni food)',
      midRange: '₹5,200–₹8,800/day (Kosi riverfront resort incl. meals & private jeep)',
      comfort: '₹11,000+/day (luxury forest lodges, naturalist guide & multi-zone safaris)',
    },
    localEtiquette: [
      'Book safari zone permits ONLY through the official Uttarakhand Forest portal (`corbettonline.uk.gov.in`) weeks in advance.',
      'Wear muted earth tones and stay strictly inside your jeep throughout the reserve.',
    ],
    faqs: [
      { q: 'Which Jim Corbett zone should I pick?', a: 'Dhikala is legendary for grasslands and overnight forest lodges; Bijrani is the top day-safari zone (open Oct–Jun); Jhirna stays open year-round.' },
    ],
  },
};
