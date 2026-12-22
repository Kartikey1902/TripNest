import type { DestinationFullGuide } from './guides-types';

export const GUIDES_EAST: Record<string, DestinationFullGuide> = {
  kolkata: {
    overviewParagraphs: [
      'Kolkata rewards travellers who slow down and walk. Formerly the capital of British India, the City of Joy layers grand neoclassical marble monuments alongside century-old terracotta lanes, riverside ghats, thriving book stalls, and warm adda culture over cutting chai. Whether you arrive for classic Durga Puja artistry, historic tramways, or legendary street food, Kolkata feels deeply expressive and welcoming.',
      'Geographically, Kolkata is also Eastern India’s strongest transit gateway — connecting seamlessly to Darjeeling, Sikkim, Sundarbans, Digha, and Odisha by rail, road, and air. Plan at least two full days to balance North Kolkata’s heritage mansions and flower markets with South Kolkata’s museums, galleries, and Park Street evenings.',
    ],
    howToReach: {
      air: 'Netaji Subhas Chandra Bose International Airport (CCU) connects directly to every major Indian metro. Use prepaid taxis, app cabs, or AC airport buses into central Kolkata (40–60 min).',
      train: 'Howrah Junction (HWH) and Sealdah (SDAH) are among India’s busiest rail hubs, linked effortlessly to Delhi, Mumbai, Bengaluru, Chennai, Puri, and NJP.',
      road: 'Well linked via NH-16 (Odisha/Chennai corridor), NH-19 (Delhi/Varanasi), and NH-12 (North Bengal). Esplanade and Karunamoyee serve long-distance Volvo and WBTC buses.',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Old Kolkata & Hooghly Ghats', plan: 'Dawn walk at Mullick Ghat flower market beside Howrah Bridge → Kumartuli artisan quarter → College Street & Indian Coffee House → Evening boat ride at Prinsep Ghat.' },
      { day: 'Day 2', title: 'Colonial Core & Culture', plan: 'St. Paul’s Cathedral & Victoria Memorial grounds → Indian Museum galleries → Lunch & heritage walk around Park Street → Sunset café hop in Hindustan Park or South City.' },
      { day: 'Day 3', title: 'Temples, Markets & Slow Farewell', plan: 'Morning visit to Dakshineswar Kali Temple & Belur Math across the river → New Market shopping for cotton sarees & Darjeeling tea → Final sweet crawl for mishti doi & rosogolla.' },
    ],
    whereToStay: [
      { area: 'Park Street & Esplanade', bestFor: 'First-time visitors', note: 'Central metro access, historic cafés, and easy cab connections to most monuments.' },
      { area: 'Ballygunge & Southern Avenue', bestFor: 'Families & calm stays', note: 'Leafy residential avenues, boutique hotels, Rabindra Sarobar walks, and great bakeries.' },
      { area: 'Salt Lake / New Town', bestFor: 'Business & airport hops', note: 'Modern wide boulevards, quiet hotels, and quick 20–30 min access to CCU airport.' },
    ],
    seasonBreakdown: [
      { season: 'Winter (Peak)', months: 'Nov–Feb', note: 'Crisp pleasant mornings (12–24°C), ideal for walking tours, river cruises, and food trails.' },
      { season: 'Spring / Autumn', months: 'Mar & Oct', note: 'Festive energy during Durga Puja (Oct); warmer afternoons — schedule walks early.' },
      { season: 'Summer / Monsoon', months: 'Apr–Sep', note: 'Hot humid summers and heavy July–August rain; carry umbrellas and use the AC Metro.' },
    ],
    budgetTiers: {
      budget: '₹1,400–₹2,200/day (hostels, Metro, iconic street food & free heritage walks)',
      midRange: '₹3,200–₹5,500/day (boutique 3-star stay, app cabs, sit-down Bengali meals)',
      comfort: '₹7,000+/day (heritage colonial hotels, guided private walks & fine dining)',
    },
    localEtiquette: [
      'Take off footwear before entering temples such as Dakshineswar and Kalighat.',
      'Ask permission before photographing potters at Kumartuli or worshippers along ghats.',
      'Keep small change ready for ferries, yellow taxis, and busy street-food stalls.',
    ],
    faqs: [
      { q: 'Is the Kolkata Metro easy for tourists?', a: 'Yes — it is fast, air-conditioned, affordable, and links North, Central, and South Kolkata cleanly while bypassing rush-hour traffic.' },
      { q: 'How many days are enough for Kolkata?', a: '2–3 full days cover the signature landmarks comfortably; add a 4th day for Shantiniketan or Dakshineswar–Belur Math at an unhurried pace.' },
    ],
  },
  darjeeling: {
    overviewParagraphs: [
      'Perched along a crescent Himalayan ridge at roughly 2,042 metres, Darjeeling blends misty emerald tea estates, colonial-era stone bungalows, Tibetan Buddhist monasteries, and crisp sunrise views of Mount Kanchenjunga. The town still moves to a charming mountain rhythm defined by hot momos, brass prayer wheels, and the gentle whistle of the UNESCO-listed Darjeeling Himalayan Railway.',
      'Beyond Chowrasta and Mall Road, Darjeeling’s real magic lies in early mornings: watching pink dawn alpenglow touch the world’s third-highest peak from Tiger Hill, touring heritage orthodox tea gardens, and sipping fresh first-flush Darjeeling tea while clouds drift across deep valleys.',
    ],
    howToReach: {
      air: 'Bagdogra Airport (IXB) is ~70 km downhill (2.5–3.5 hr scenic hill drive via Kurseong or Mirik). Prepaid taxis and shared Sumo jeeps operate continuously outside the terminal.',
      train: 'New Jalpaiguri (NJP) is the primary broad-gauge railhead (~72 km). From NJP take a shared jeep (₹250–₹400) or private cab uphill, or book the heritage DHR narrow-gauge toy train.',
      road: 'Regular NBSTC buses, private cars, and shared jeeps climb from Siliguri Tenzing Norgay Bus Terminus via Hill Cart Road or Rohini Road (3–4 hr depending on fog and traffic).',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Arrival & Chowrasta Promenade', plan: 'Hill climb from NJP/Bagdogra → Check in & rest → Late afternoon tea & baked treats at Glenary’s or Keventer’s → Sunset stroll around Chowrasta Mall Road.' },
      { day: 'Day 2', title: 'Sunrise Peaks & Heritage Rail', plan: '4:00 AM drive to Tiger Hill → Batasia Loop war memorial & Ghoom Monastery → Midday Darjeeling Himalayan Railway joy ride → Peace Pagoda & Japanese Temple.' },
      { day: 'Day 3', title: 'Tea Estates & Local Craft', plan: 'Guided morning tour & tasting at Happy Valley Tea Estate → Himalayan Mountaineering Institute & Zoo → Tibetan Refugee Self Help Centre → Souvenir tea shopping.' },
      { day: 'Day 4', title: 'Optional Mirik / Lepchajagat Loop', plan: 'Quiet morning detour through cedar forests at Lepchajagat or Mirik Lake before heading downhill toward NJP/Bagdogra or onward to Sikkim.' },
    ],
    whereToStay: [
      { area: 'Near Mall Road / Chowrasta', bestFor: 'Walkability & cafés', note: 'Car-free promenade access, mountain-facing bakeries, and lively evening walks.' },
      { area: 'Gandhi Road & Observatory Hill', bestFor: 'Kanchenjunga views', note: 'Slightly quieter boutique hotels perched cleanly for sunrise balconies.' },
      { area: 'Tea Estate Homestays (Lebong / Makaibari)', bestFor: 'Slow travellers', note: 'Peaceful misty garden surroundings far from town traffic — ideal for couples.' },
    ],
    seasonBreakdown: [
      { season: 'Spring (First Flush)', months: 'Mar–May', note: 'Mild sunny days (10–20°C), blooming rhododendrons, and vibrant tea-plucking season.' },
      { season: 'Autumn (Clearest Skies)', months: 'Oct–Dec', note: 'Crisp air and the sharpest unobstructed views of Kanchenjunga; pack warm layers.' },
      { season: 'Monsoon', months: 'Jun–Sep', note: 'Lush moody greenery with frequent heavy fog and occasional landslide delays on hill roads.' },
    ],
    budgetTiers: {
      budget: '₹1,800–₹2,800/day (shared jeeps from NJP, guesthouses & local Tibetan eateries)',
      midRange: '₹3,800–₹6,500/day (view-facing 3-star hotel, private sightseeing cab & tea tours)',
      comfort: '₹8,500+/day (heritage colonial estates, private SUV & curated tea tastings)',
    },
    localEtiquette: [
      'Maintain silence inside monastery prayer halls and walk clockwise around stupas and prayer wheels.',
      'Dress warmly before 4:00 AM Tiger Hill departures — ridge winds drop sharply even in autumn.',
      'Avoid single-use plastic bottles on mountain roads; refill at filtered hotel stations.',
    ],
    faqs: [
      { q: 'Do I need to pre-book the Toy Train joy ride?', a: 'Yes, especially for October–December and March–May. Book via IRCTC weeks ahead for steam or diesel joy rides between Darjeeling and Ghoom.' },
      { q: 'Is Darjeeling safe for solo travellers?', a: 'Yes — it is widely considered friendly and welcoming. Plan hill arrivals before dusk so winding roads are easy to navigate.' },
    ],
  },
  kalimpong: {
    overviewParagraphs: [
      'Quieter, greener, and slightly warmer than neighbouring Darjeeling, Kalimpong rests at 1,250 metres overlooking the turquoise Teesta river gorge. Known for rare Himalayan orchids, artisan cheese dairies, peaceful Tibetan monasteries, and historic British-era stone cottages, it appeals deeply to slow travellers and families who want views without dense crowds.',
      'Kalimpong is also the gateway to serene offbeat villages like Lava, Lolegaon, Rishop, and Pedong — making it effortless to combine classic monastery walks with untouched pine forests.',
    ],
    howToReach: {
      air: 'Bagdogra Airport (IXB) is ~78 km away (2.5–3 hr drive via Sevoke and Teesta Bazaar along the scenic river valley).',
      train: 'New Jalpaiguri (NJP) is ~72 km away. Shared Sumo taxis leave frequently from Siliguri/NJP directly to Kalimpong Motor Stand.',
      road: 'Connected cleanly to both Darjeeling (~50 km, 2.5 hr) and Gangtok (~75 km, 3 hr) via well-paved mountain corridors.',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Town Ridge & Monasteries', plan: 'Arrive from NJP/Bagdogra → Visit Zang Dhok Palri Phodang Monastery → Explore Pine View Cactus Nursery → Evening stroll & momos around Main Haat Bazaar.' },
      { day: 'Day 2', title: 'Deolo Sunrise & Heritage Homes', plan: 'Early sunrise from Deolo Hill (optional paragliding in clear weather) → Dr. Graham’s Homes campus → Morgan House viewpoint → Cheese & bakery tasting stop.' },
      { day: 'Day 3', title: 'Offbeat Forest Excursion', plan: 'Day loop to Lava monastery & Neora Valley forest edge or tranquil Delo–Pedong ridge before departure.' },
    ],
    whereToStay: [
      { area: 'Deolo / Upper Ridge', bestFor: 'Mountain views', note: 'Panoramic dawn skies, cool breeze, and peaceful resort cottages.' },
      { area: 'Near Town Centre', bestFor: 'Budget & convenience', note: 'Walkable access to bakeries, shared taxi stands, and local eateries.' },
      { area: 'Lava / Lolegaon Villages', bestFor: 'Nature lovers', note: 'Rustic homestays surrounded by thick pine forests and bird calls.' },
    ],
    seasonBreakdown: [
      { season: 'Spring', months: 'Mar–May', note: 'Flowering orchids, pleasant daytime warmth (15–24°C), ideal for ridge hikes.' },
      { season: 'Autumn / Early Winter', months: 'Oct–Dec', note: 'Sharpest snow views across Kanchenjunga and comfortable sunlit afternoons.' },
      { season: 'Monsoon', months: 'Jun–Sep', note: 'Lush misty slopes and quieter hotels, though valley roads see occasional mist and rain.' },
    ],
    budgetTiers: {
      budget: '₹1,600–₹2,400/day (shared cabs, family homestays & local bazaar meals)',
      midRange: '₹3,200–₹5,500/day (heritage bungalows or scenic ridge hotels with cab)',
      comfort: '₹7,000+/day (boutique mountain retreats with private guided excursions)',
    },
    localEtiquette: [
      'Local shops close relatively early around 7:30–8:00 PM; plan dinners accordingly.',
      'Ask before photographing monks inside Zang Dhok Palri Phodang monastery.',
    ],
    faqs: [
      { q: 'Should I choose Kalimpong or Darjeeling?', a: 'Choose Kalimpong for quieter streets, milder weather, and nurseries; choose Darjeeling for iconic tea estates, cafés, and the Toy Train.' },
      { q: 'Can I combine Kalimpong with Gangtok?', a: 'Yes — Kalimpong sits right between Siliguri and Gangtok, making it a smooth 1–2 night stopover.' },
    ],
  },
  digha: {
    overviewParagraphs: [
      'Digha is West Bengal’s classic, effortlessly reachable seaside escape on the Bay of Bengal — treasured for wide flat beaches, swaying casuarina groves, budget-friendly coastal stays, and bustling evening seafood stalls. Only ~185 km from Kolkata, it serves as a relaxed weekend reset for families, college groups, and road-trippers.',
      'For calmer water and cleaner walks, shift focus to New Digha, Udaipur beach along the Odisha border, or the quiet fishing harbour at Shankarpur just a short drive east.',
    ],
    howToReach: {
      air: 'Nearest major airport is Kolkata (CCU), roughly 195 km north (4.5–5 hr drive via NH-16 and Contai highway).',
      train: 'Direct express trains (like Tamralipta & Kandari Express) link Howrah directly to Digha Flag Station in ~3.5 hours — the easiest, cheapest route.',
      road: 'Frequent WBTC/SBSTC AC Volvo and private buses depart Esplanade/Howrah every hour (4.5–5 hr smooth highway drive).',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Coastal Arrival & Sunset', plan: 'Morning train from Howrah → Check in at New Digha → Marine Aquarium visit → Golden-hour beach walk and fresh pomfret fry by the promenade.' },
      { day: 'Day 2', title: 'Border Beaches & Harbour', plan: 'Sunrise stroll at New Digha → Quiet casuarina walk at Udaipur Beach → Afternoon drive to Shankarpur Fishing Harbour for twilight reflections.' },
    ],
    whereToStay: [
      { area: 'New Digha', bestFor: 'Families & cleaner beach', note: 'Wider sandy stretch, modern mid-range resorts, and walking access to the railway station.' },
      { area: 'Old Digha', bestFor: 'Budget & lively markets', note: 'Close to seawall viewpoints, seafood stalls, and souvenir shops.' },
      { area: 'Shankarpur / Tajpur', bestFor: 'Quiet retreats', note: 'Peaceful tree-lined resorts just 12–15 km away from busy town crowds.' },
    ],
    seasonBreakdown: [
      { season: 'Winter (Best)', months: 'Oct–Mar', note: 'Pleasant breezy beach weather (16–28°C), calm mornings, and clear sunsets.' },
      { season: 'Summer', months: 'Apr–Jun', note: 'Hot humid afternoons; stay indoors midday and enjoy early mornings and nights.' },
      { season: 'Monsoon', months: 'Jul–Sep', note: 'Dramatic waves and lush greenery, though rough seas limit swimming.' },
    ],
    budgetTiers: {
      budget: '₹1,200–₹2,000/day (train travel, budget lodges & Bengali thali meals)',
      midRange: '₹2,600–₹4,500/day (AC New Digha resort, local autos & seafood dinners)',
      comfort: '₹5,500+/day (sea-facing resort suites with private car from Kolkata)',
    },
    localEtiquette: [
      'Obey lifeguard red-flag zones and avoid swimming during high tide or rough monsoon surges.',
      'Dispose of snack wrappers and plastic bottles in promenade bins to protect coastal red crabs.',
    ],
    faqs: [
      { q: 'Is Digha or Mandarmani better?', a: 'Digha is cheaper, directly connected by train, and livelier; Mandarmani is quieter with more sea-facing resorts and wider open sand.' },
      { q: 'Are 2 days enough for Digha?', a: 'Yes — 1 night / 2 days or a long weekend comfortably covers Digha, Udaipur, and Shankarpur.' },
    ],
  },
  mandarmani: {
    overviewParagraphs: [
      'Stretching along a peaceful Bay of Bengal horizon in Purba Medinipur, Mandarmani trades crowded boardwalks for long quiet shorelines, shimmering tidal flats dotted with tiny red crabs, and laid-back palm-shaded resorts. It is a favourite weekend retreat for couples, families, and groups driving down from Kolkata for unhurried sunsets and fresh coastal seafood.',
      'Even better, Mandarmani pairs smoothly with tranquil neighbouring Tajpur Beach and the quiet Mohana river estuary at the far eastern end of the shoreline.',
    ],
    howToReach: {
      air: 'Kolkata Airport (CCU) is ~185 km north (4–4.5 hr private cab drive).',
      train: 'Nearest railheads are Contai (Kanthi, ~28 km) and Digha (~30 km). Take a local cab or auto directly to your Mandarmani resort.',
      road: 'Smooth 4–4.5 hr drive from Kolkata via NH-16 and Chaulkhola junction — the most convenient door-to-door way for families and groups.',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Beachfront Slow Down', plan: 'Arrive by noon → Check into a sea-facing stay → Lazy afternoon under palms → Golden sunset shoreline walk & candlelit grilled seafood dinner.' },
      { day: 'Day 2', title: 'Estuary & Tajpur Cove', plan: 'Early morning red-crab walk on wet tidal sands → Drive to quiet Mohana River Estuary → Afternoon visit to Tajpur casuarina cove → Return evening drive.' },
    ],
    whereToStay: [
      { area: 'Central Mandarmani Beachfront', bestFor: 'Couples & families', note: 'Direct beach-facing resorts with pools, lawns, and open sunrise views.' },
      { area: 'Near Mohana End', bestFor: 'Maximum peace', note: 'Quieter boutique stays near dunes and the river-meets-sea estuary.' },
    ],
    seasonBreakdown: [
      { season: 'Winter (Peak)', months: 'Oct–Mar', note: 'Ideal breezy weather, cool sea-view evenings, and calm golden horizons.' },
      { season: 'Summer', months: 'Apr–Jun', note: 'Humid afternoons; great pool-and-evening-breeze stays with lower weekday rates.' },
      { season: 'Monsoon', months: 'Jul–Sep', note: 'Dramatic cloudscapes and quiet empty beaches; verify coastal tide advisories.' },
    ],
    budgetTiers: {
      budget: '₹1,800–₹2,800/day (train to Contai, homestay & simple Bengali coastal food)',
      midRange: '₹3,800–₹6,500/day (beach-access resort with pool, breakfast & crab curry dinners)',
      comfort: '₹8,000+/day (luxury sea-view villas & private round-trip cab from Kolkata)',
    },
    localEtiquette: [
      'Do NOT drive cars or bikes on the soft intertidal beach sand — it violates coastal regulations and harms red crab habitats.',
      'Check high-tide timings before planning long evening walks near the estuary.',
    ],
    faqs: [
      { q: 'Can I reach Mandarmani by public transport?', a: 'Yes — take a train/bus to Contai or Digha and catch a short 45-min local cab to your resort.' },
      { q: 'Is pre-booking needed on weekends?', a: 'Yes, especially for Saturday nights between November and January.' },
    ],
  },
  sundarbans: {
    overviewParagraphs: [
      'A UNESCO World Heritage Site and the world’s largest tidal mangrove forest, the Sundarbans is an unforgettable labyrinth of emerald creeks, tangled aerial roots, mudbanks, estuarine crocodiles, spotted deer, vibrant kingfishers, and the elusive Royal Bengal tiger. Exploring it by slow wooden motor launch feels completely distinct from any other Indian wildlife park.',
      'Life here moves with the rising and falling tides. Quiet dawn departures from Sajnekhali, forest boardwalks at Dobanki, and golden reflections along narrow creeks create an atmospheric nature sanctuary just a few hours southeast of Kolkata.',
    ],
    howToReach: {
      air: 'Kolkata Airport (CCU) is ~115 km from Godkhali Jetty (3–3.5 hr drive depending on traffic).',
      train: 'Take a Sealdah South local train to Canning (~1 hr 15 min), then shared auto/magic van to Godkhali Jetty (~1 hr), where reserve boats depart.',
      road: 'Drive or book a licensed operator cab from Kolkata via Baruipur/Basanti Highway straight to Godkhali Jetty (~3 hr).',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Delta Entry & Creeks', plan: 'Early drive to Godkhali Jetty → Board licensed boat → Collect official forest permits at Sajnekhali → Afternoon cruise past Pirkhali creek → Sunset watch at resort.' },
      { day: 'Day 2', title: 'Watchtowers & Canopy Walk', plan: 'Dawn safari to Sudhanyakhali Watchtower → Slow tide cruise through narrow mangrove channels → Dobanki elevated canopy walk → Folk music evening on shore.' },
      { day: 'Day 3', title: 'Village Walk & Return', plan: 'Morning nature walk around Gosaba/Pakiralay village & honey co-op → Leisurely boat ride back to Godkhali Jetty → Return drive to Kolkata.' },
    ],
    whereToStay: [
      { area: 'Pakiralay / Gosaba Island', bestFor: 'Easy jetty access', note: 'Wide choice of eco-resorts and homestays directly opposite Sajnekhali permit office.' },
      { area: 'Bali / Satjelia Island', bestFor: 'Quiet eco-retreats', note: 'Deeper delta ambience surrounded by paddy fields and village walks.' },
    ],
    seasonBreakdown: [
      { season: 'Winter (Peak)', months: 'Nov–Feb', note: 'Cool crisp mornings, migratory birds, active crocodile basking on sunlit mudbanks.' },
      { season: 'Spring', months: 'Mar–Apr', note: 'Warm days but prime wildlife movement near sweet-water ponds.' },
      { season: 'Monsoon', months: 'Jun–Sep', note: 'Lush dramatic rain skies; verify boat schedules & cyclone advisories carefully.' },
    ],
    budgetTiers: {
      budget: '₹2,600–₹3,800/day (shared group launch package incl. meals, stay & permits)',
      midRange: '₹4,800–₹7,500/day (eco-lodge AC cottage, shared/semi-private boat & guide)',
      comfort: '₹9,500+/day (private boat launch, naturalist guide & boutique river resort)',
    },
    localEtiquette: [
      'Maintain strict silence inside creek watchtower zones — loud music or shouting drives wildlife away.',
      'Carry zero single-use plastics into the Tiger Reserve; bring a refillable flask.',
      'Always travel only with government-registered boats and licensed forest guides.',
    ],
    faqs: [
      { q: 'Are permits required for Sundarbans?', a: 'Yes — official boat and visitor entry permits are issued via authorised Forest Department counters (Sajnekhali/Godkhali). Carry valid photo ID.' },
      { q: 'Will I definitely see a Royal Bengal tiger?', a: 'Sightings are rare because tigers move discreetly through dense mangroves — treat the trip as a holistic delta, birding, and ecosystem experience.' },
    ],
  },
  gangtok: {
    overviewParagraphs: [
      'Clean, polite, and perched neatly along a pine-covered ridge, Gangtok seamlessly balances Tibetan Buddhist heritage with lively pedestrian boulevards, bakeries, cable car views, and high-altitude excursions to glacial lakes. Unlike many busy hill towns, MG Marg stays remarkably tidy and vehicle-free, creating a warm evening social square framed by mountains.',
      'Gangtok also serves as the essential permit and staging hub for East Sikkim highlights (Tsomgo Lake, Baba Mandir, Nathula Pass) and dramatic North Sikkim journeys to Lachung and Lachen.',
    ],
    howToReach: {
      air: 'Bagdogra Airport (IXB, ~125 km, 4.5–5 hr drive) has reliable year-round flights. Pakyong Airport (PYG, ~30 km) operates weather-dependent seasonal flights.',
      train: 'New Jalpaiguri (NJP, ~120 km) is the main rail hub connected across India. Take a shared Sumo (₹400–₹500) or private cab along NH-10 beside the Teesta.',
      road: 'Scenic 4.5–5 hr hill drive from Siliguri/NJP or ~4 hr from Darjeeling/Kalimpong. Start before 11:00 AM to arrive in daylight.',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Arrival & MG Marg Evening', plan: 'Scenic Teesta-valley climb from NJP/IXB → Check in → Confirm next-day Tsomgo permit → Evening café stroll along illuminated MG Marg.' },
      { day: 'Day 2', title: 'Tsomgo Glacial Lake Excursion', plan: 'Early departure to Tsomgo (Changu) Lake at 3,753 m → Baba Harbhajan Mandir (optional Nathula Pass if permit approved & Indian citizen) → Warm thukpa dinner back in town.' },
      { day: 'Day 3', title: 'Monasteries & Ropeway', plan: 'Morning drive to historic Rumtek Monastery → Namgyal Institute of Tibetology → Gangtok Ropeway aerial ride → Tashi Viewpoint sunset.' },
      { day: 'Day 4', title: 'Local Crafts or North Sikkim Departure', plan: 'Handicraft Directorate & Banjhakri Falls visit before departure, or onward morning drive toward Lachung/Pelling.' },
    ],
    whereToStay: [
      { area: 'Around MG Marg', bestFor: 'Walkability & cafés', note: 'Immediate access to restaurants, ATMs, and local tour desks for permits.' },
      { area: 'Upper Ridge / Development Area', bestFor: 'Mountain views', note: 'Quieter boutique stays with panoramic morning views toward Kanchenjunga.' },
      { area: 'Ranka / Rumtek Side', bestFor: 'Peaceful retreats', note: 'Forest-ringed resorts ideal for families wanting silence away from town traffic.' },
    ],
    seasonBreakdown: [
      { season: 'Spring', months: 'Mar–May', note: 'Rhododendrons bloom near Tsomgo, clear bright mornings, comfortable temperatures.' },
      { season: 'Autumn / Early Winter', months: 'Oct–Dec', note: 'Crystal-clear Himalayan visibility and crisp nights (pack thermals for lake trips).' },
      { season: 'Winter Snow', months: 'Jan–Feb', note: 'Frequent snow around Tsomgo Lake; check road clearance advisories daily.' },
    ],
    budgetTiers: {
      budget: '₹2,200–₹3,400/day (shared Sumos, hostels/guesthouses & Tibetan cafés)',
      midRange: '₹4,500–₹7,500/day (view-facing 3-star hotels, permit tour packages & cabs)',
      comfort: '₹9,500+/day (luxury ridge resorts, private SUV & curated dining)',
    },
    localEtiquette: [
      'Carry original Voter ID, Passport, or Driving Licence (Aadhaar alone is sometimes not accepted for border permits) plus 4 passport photos.',
      'Smoking and littering in public streets carry strict fines in Sikkim — respect the clean civic culture.',
    ],
    faqs: [
      { q: 'Are permits needed for Tsomgo Lake and Nathula Pass?', a: 'Yes — Protected Area Permits must be arranged a day prior through a registered Sikkim tour operator. Nathula is closed on Mondays and Tuesdays.' },
      { q: 'How many days should I spend in Gangtok?', a: '3 days cover Gangtok + Tsomgo comfortably; allow 5–6 days if adding Lachung or Pelling.' },
    ],
  },
  pelling: {
    overviewParagraphs: [
      'Set in tranquil West Sikkim, Pelling offers arguably the closest, most dramatic unobstructed views of Mount Kanchenjunga without doing a multi-day trek. Crisp mornings here open directly onto towering pink-and-gold snow walls rising behind misty pine ridges and 17th-century monastery spires.',
      'Alongside the famous glass skywalk and towering Chenrezig statue, Pelling’s quieter forest trails to the Rabdentse ruins and sacred Khecheopalri Wishing Lake deliver genuine Himalayan calm.',
    ],
    howToReach: {
      air: 'Bagdogra Airport (IXB) is ~140 km away (5–5.5 hr drive via Jorethang and Legship).',
      train: 'New Jalpaiguri (NJP, ~135 km) is the main railhead; hire a private cab or shared jeep via Siliguri/Jorethang.',
      road: 'Well linked from Gangtok (~115 km, 4.5 hr) and Darjeeling (~75 km, 3.5–4 hr).',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Ridge Arrival & Sunset', plan: 'Scenic hill climb to Pelling → Check into north-west facing balcony stay → Calm twilight stroll in Upper Pelling.' },
      { day: 'Day 2', title: 'Monasteries, Skywalk & Ruins', plan: 'Sunrise over Kanchenjunga → Pemayangtse Monastery → Forest trail into Rabdentse Ruins → Chenrezig Statue & Glass Skywalk → Helipad viewpoint sunset.' },
      { day: 'Day 3', title: 'Sacred Lake & Waterfalls', plan: 'Morning drive to Khecheopalri Wishing Lake → Rimbi & Kanchenjunga waterfalls → Optional Singshore suspension bridge before departing.' },
    ],
    whereToStay: [
      { area: 'Upper Pelling', bestFor: 'Best Kanchenjunga views', note: 'Highest elevation ridge with sweeping unobstructed sunrise vistas.' },
      { area: 'Middle / Lower Pelling', bestFor: 'Value & transport access', note: 'Quieter budget lodges close to local eateries and taxi stands.' },
    ],
    seasonBreakdown: [
      { season: 'Autumn (Best)', months: 'Oct–Dec', note: 'Sharpest snow-peak visibility right after monsoon clears the air.' },
      { season: 'Spring', months: 'Mar–May', note: 'Mild sunny weather and blooming hillside orchids and rhododendrons.' },
      { season: 'Monsoon', months: 'Jun–Sep', note: 'Cloudy valleys hide the peaks most days; bring rain protection and buffer time.' },
    ],
    budgetTiers: {
      budget: '₹2,100–₹3,200/day (guesthouses, shared transfers & homestyle Sikkimese food)',
      midRange: '₹4,200–₹7,000/day (mountain-facing hotel rooms & private local sightseeing cab)',
      comfort: '₹8,500+/day (luxury resort chalets with fireplace & private SUV)',
    },
    localEtiquette: [
      'Walk gently and keep quiet around sacred Khecheopalri Lake; never throw coins or trash into the water.',
      'Wake up around 5:30 AM for peak views before afternoon valley clouds roll across Kanchenjunga.',
    ],
    faqs: [
      { q: 'Is the glass skywalk suitable for children and seniors?', a: 'Yes — the ramp is wide, sturdy, and well-railed with scenic resting platforms along the climb.' },
      { q: 'Can I travel directly from Darjeeling to Pelling?', a: 'Yes — it is a scenic ~3.5–4 hour mountain drive, ideal for pairing both hill stations.' },
    ],
  },
  lachung: {
    overviewParagraphs: [
      'Tucked high in North Sikkim near the Tibetan border at roughly 2,700 metres, Lachung feels like a living postcard: timber-framed stone cottages beside a rushing turquoise glacial river, apple orchards, fluttering prayer flags, and dramatic snow-draped peaks piercing crisp blue skies.',
      'Lachung serves as the essential basecamp for Yumthang Valley (Valley of Flowers) and Yumesamdong (Zero Point at 4,600+ metres) — offering surreal alpine landscapes and winter snow just a few hours beyond Gangtok.',
    ],
    howToReach: {
      air: 'Nearest major airport is Bagdogra (IXB). Travel first to Gangtok (4.5–5 hr), arrange your mandatory North Sikkim permit, then drive north to Lachung (5.5–6.5 hr).',
      train: 'New Jalpaiguri (NJP) → Gangtok → Lachung. Direct one-day transit from NJP to Lachung is not practical; always break journey in Gangtok.',
      road: 'Rough yet thrilling mountain roads from Gangtok via Mangan and Chungthang. Most travellers use package SUVs (Bolero/Innova) arranged with permits in Gangtok.',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Gangtok → Lachung Scenic Drive', plan: 'Morning departure past Seven Sisters & Naga Falls → Lunch at Chungthang → Bhim Nala Waterfall stop → Evening walk near Lachung river & homestay dinner.' },
      { day: 'Day 2', title: 'Yumthang Valley & Zero Point', plan: 'Early 6:30 AM climb to Yumthang Valley (3,564 m) → Optional add-on to Yumesamdong Zero Point (snow almost year-round) → Hot thukpa lunch → Rest in village.' },
      { day: 'Day 3', title: 'Lachung Monastery & Return', plan: 'Morning stroll to Lachung Monastery & wooden bridge → Scenic return drive back toward Gangtok by evening.' },
    ],
    whereToStay: [
      { area: 'Lachung Village Riverside', bestFor: 'Views & homestay warmth', note: 'Cosy wooden lodges with heater/room-warmer options and homemade hot meals.' },
    ],
    seasonBreakdown: [
      { season: 'Spring (Flowers)', months: 'Apr–Jun', note: 'Yumthang erupts in vivid pink, red, and white rhododendrons with pleasant daytime sun.' },
      { season: 'Autumn', months: 'Oct–Nov', note: 'Crisp blue skies, golden larches, and stark snow-capped mountain horizons.' },
      { season: 'Winter (Heavy Snow)', months: 'Dec–Mar', note: 'Deep snow blanket; carry heavy woollens and confirm road openings after snowfall.' },
    ],
    budgetTiers: {
      budget: '₹3,200–₹4,500/day (shared North Sikkim package covering SUV, meals, stay & permits)',
      midRange: '₹5,500–₹8,500/day (comfortable riverside lodge & smaller private vehicle)',
      comfort: '₹10,500+/day (private Innova/Xylo & boutique heated mountain lodges)',
    },
    localEtiquette: [
      'Acclimatise slowly and drink plenty of warm water; avoid rushing uphill at Zero Point to prevent altitude headache.',
      'Zero Point permit fees are usually paid separately on top of standard Yumthang packages — confirm in advance.',
    ],
    faqs: [
      { q: 'Are foreign nationals allowed in Lachung?', a: 'Yes, with a minimum group of 2 and a Protected Area Permit arranged via a registered tour operator. Zero Point is restricted to Indian nationals.' },
      { q: 'Is there mobile network in Lachung?', a: 'Signal is patchy; BSNL/Jio work intermittently. Download offline maps and inform family before leaving Gangtok.' },
    ],
  },
  namchi: {
    overviewParagraphs: [
      'Meaning "Sky High" in Bhutia, South Sikkim’s serene headquarters Namchi combines towering spiritual monuments, manicured ridge gardens, gentle hills, and close access to Sikkim’s celebrated organic Temi Tea Estate. Less crowded than Gangtok and far easier for seniors and families, it delivers panoramic calm with easy road access.',
      'On clear mornings, golden sunlight illuminates both the 45-metre Padmasambhava statue at Samdruptse Hill and distant Mount Kanchenjunga peaks rising above rolling pine valleys.',
    ],
    howToReach: {
      air: 'Bagdogra Airport (IXB) is ~100 km downhill (~3.5 hr smooth mountain climb via Melli).',
      train: 'New Jalpaiguri (NJP, ~96 km) connects seamlessly via shared Sumo jeeps and private taxis (~3.5 hr).',
      road: 'Easily paired with Ravangla (~26 km), Darjeeling (~55 km), or Gangtok (~78 km) in a relaxed South–West Sikkim loop.',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Hilltop Monuments', plan: 'Arrive by midday → Samdruptse Hill giant statue → Siddheshwar Dham (Char Dham) temple park → Sunset stroll at Namchi Rock Garden.' },
      { day: 'Day 2', title: 'Temi Tea Garden & Ravangla', plan: 'Morning drive to organic Temi Tea Estate (cherry blossoms in Nov!) → Tasting stop → Optional detour to Ravangla Buddha Park before departure.' },
    ],
    whereToStay: [
      { area: 'Central Namchi / Upper Bazar', bestFor: 'Walkability', note: 'Close to clean cafés, taxi stands, and local eateries.' },
      { area: 'Near Temi Tea Garden', bestFor: 'Boutique serenity', note: 'Tranquil plantation cottages overlooking sweeping terraced slopes.' },
    ],
    seasonBreakdown: [
      { season: 'Autumn (Cherry Blossoms)', months: 'Oct–Dec', note: 'Bright clear skies and soft pink blossoms lining Temi Tea Estate in November.' },
      { season: 'Spring', months: 'Mar–May', note: 'Mild sunlit days ideal for walking spacious temple complexes and gardens.' },
      { season: 'Monsoon', months: 'Jun–Sep', note: 'Misty lush tea hills with fewer crowds and quiet homestays.' },
    ],
    budgetTiers: {
      budget: '₹1,800–₹2,600/day (shared Sumos, tidy lodges & homestyle meals)',
      midRange: '₹3,500–₹5,800/day (scenic boutique hotels & private sightseeing cab)',
      comfort: '₹7,200+/day (Temi estate bungalows & private chauffeured loop)',
    },
    localEtiquette: [
      'Dress modestly inside Siddheshwar Dham and monastery halls.',
      'Keep voice low around Samdruptse Hill prayer spaces.',
    ],
    faqs: [
      { q: 'Is Namchi worth an overnight stay?', a: 'Yes — staying 1–2 nights lets you catch clear Kanchenjunga sunrises and explore Temi Tea Garden without rushing.' },
    ],
  },
  puri: {
    overviewParagraphs: [
      'Set beside the rhythmic surf of the Bay of Bengal, Puri is both one of India’s four sacred Char Dham pilgrimage centres and a remarkably relaxed coastal holiday town. The 12th-century Shree Jagannath Temple towers gracefully over vibrant historic lanes, while the spotless Blue Flag Golden Beach draws sunrise walkers, families, and surfers alike.',
      'Just outside town lies Raghurajpur — an extraordinary living heritage village where virtually every household practises traditional Pattachitra palm-leaf painting, giving Puri far richer cultural depth than a typical beach stop.',
    ],
    howToReach: {
      air: 'Biju Patnaik International Airport, Bhubaneswar (BBI) is ~60 km away (1.5 hr smooth highway drive via NH-316).',
      train: 'Puri Railway Station is a major terminal with direct express trains from Kolkata, Delhi, Mumbai, Bengaluru, Chennai, and Guwahati.',
      road: 'Regular AC Volvo and state buses connect Bhubaneswar (~1.5 hr) and Konark (~1 hr along scenic Marine Drive).',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Temple Heritage & Golden Beach', plan: 'Morning darshan at Shree Jagannath Temple (early hour) → Traditional Odia lunch & khaja sweet stop → Sunset walk & sea breeze along Blue Flag Golden Beach.' },
      { day: 'Day 2', title: 'Craft Village & Konark Drive', plan: 'Morning visit to Raghurajpur Pattachitra village → Scenic Marine Drive coastal run to Konark Sun Temple & Chandrabhaga Beach → Evening lighthouse sunset.' },
      { day: 'Day 3', title: 'Optional Chilika Dolphin Loop', plan: 'Early morning boat excursion to Satapada (50 km) to spot Irrawaddy dolphins across Chilika Lagoon before returning to Puri station.' },
    ],
    whereToStay: [
      { area: 'Marine Drive / Chakratirtha Road', bestFor: 'Calm sea-facing stays', note: 'Quieter boutique resorts, clean sand, and great sunrise balconies.' },
      { area: 'Swargadwar / New Marine Drive', bestFor: 'Walkable & budget', note: 'Lively markets, easy temple autos, and wide range of family hotels.' },
    ],
    seasonBreakdown: [
      { season: 'Winter (Best)', months: 'Oct–Mar', note: 'Cool breezy beach mornings (18–28°C) and ideal heritage sightseeing weather.' },
      { season: 'Summer / Rath Yatra', months: 'Apr–Jul', note: 'Hot sunny days; iconic Rath Yatra festival draws massive crowds in Jun–Jul.' },
      { season: 'Monsoon', months: 'Aug–Sep', note: 'Lush greenery and lower hotel rates; check coastal weather advisories.' },
    ],
    budgetTiers: {
      budget: '₹1,400–₹2,200/day (train arrival, guesthouses & hearty Odia dalma/mahaprasad)',
      midRange: '₹3,200–₹5,500/day (sea-view hotel, AC cab for Konark/Chilika & cafés)',
      comfort: '₹7,500+/day (beachfront heritage resorts & private guided tours)',
    },
    localEtiquette: [
      'Leave mobile phones, cameras, smartwatches, and leather belts safely at your hotel or official locker before entering Jagannath Temple.',
      'Confirm official temple/guide rules politely — only Hindus may enter the inner sanctum of Shree Jagannath Temple.',
    ],
    faqs: [
      { q: 'What is the cleanest beach in Puri?', a: 'The Blue Flag-certified Golden Beach stretch offers lifeguards, clean seating, and minimal littering — ideal at sunrise.' },
      { q: 'Can I cover Konark and Chilika from Puri?', a: 'Yes — Puri makes the best 3-day base for the entire Odisha Golden Triangle.' },
    ],
  },
  konark: {
    overviewParagraphs: [
      'Konark is home to one of India’s greatest sculptural triumphs: the 13th-century UNESCO World Heritage Sun Temple designed as a colossal sandstone chariot pulled by seven carved horses on 24 intricate sundial wheels. Every inch tells stories of ancient astronomy, music, dance, and coastal Kalinga artistry.',
      'Beyond the temple precinct, serene casuarina-lined Chandrabhaga Beach and the quiet Ramchandi estuary along Marine Drive offer a peaceful coastal counterpoint far removed from city noise.',
    ],
    howToReach: {
      air: 'Bhubaneswar Airport (BBI) is ~65 km away (~1 hr 45 min drive).',
      train: 'Nearest railway station is Puri (~35 km, 1 hr cab/bus along Marine Drive).',
      road: 'Regular buses and tourist taxis connect Puri (~1 hr) and Bhubaneswar (~1.5 hr) effortlessly.',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Sun Temple & Coastline', plan: 'Early 7:00 AM Sun Temple visit with an official ASI guide → ASI Archaeological Museum → Relaxed lunch → Ramchandi Estuary & Chandrabhaga Beach sunset.' },
    ],
    whereToStay: [
      { area: 'Near Chandrabhaga / Marine Drive', bestFor: 'Calm overnighters', note: 'Peaceful eco-cottages and OTDC stays; most visitors also stay comfortably in Puri.' },
    ],
    seasonBreakdown: [
      { season: 'Winter (Best)', months: 'Oct–Mar', note: 'Cool sunlight highlights sandstone carvings brilliantly; Konark Dance Festival runs in Dec.' },
      { season: 'Summer / Monsoon', months: 'Apr–Sep', note: 'Warm afternoons — visit early morning for soft light and comfortable walking.' },
    ],
    budgetTiers: {
      budget: '₹1,300–₹2,000/day (bus from Puri, ASI ticket & simple local meals)',
      midRange: '₹2,800–₹4,800/day (private cab loop from Puri + licensed guide)',
      comfort: '₹6,000+/day (boutique eco-resort stay near Chandrabhaga Beach)',
    },
    localEtiquette: [
      'Avoid leaning on or climbing delicate sandstone carvings; follow ASI preservation guidelines.',
      'Hire only authorised guides wearing official ID badges near the entry gate.',
    ],
    faqs: [
      { q: 'Is half a day enough for Konark?', a: 'Yes — 3–4 hours comfortably cover the Sun Temple, museum, and Chandrabhaga Beach, though staying one night catches magical dawn light.' },
    ],
  },
  bhubaneswar: {
    overviewParagraphs: [
      'Affectionately called India’s Temple City, Bhubaneswar preserves hundreds of graceful sandstone Kalinga shrines around ancient Bindusagar Lake alongside the 2nd-century BCE rock-cut Jain caves of Udayagiri & Khandagiri. Calm, green, and thoughtfully planned, the city pairs ancient sculpture with contemporary museums, wide avenues, and excellent culinary traditions.',
      'Its world-class Tribal Museum, evening illumination at Dhauli Shanti Stupa, and seamless connectivity to Puri, Konark, and Chilika make it the ideal starting hub for Odisha.',
    ],
    howToReach: {
      air: 'Biju Patnaik International Airport (BBI) sits right inside the city (15–20 min to central hotels) with frequent direct flights across India.',
      train: 'Bhubaneswar Railway Station (BBS) is a major East Coast hub linked directly to Kolkata, Delhi, Mumbai, Hyderabad, and Chennai.',
      road: 'Connected directly to NH-16 and the modern 4-lane highway south to Puri (60 km) and Konark (65 km).',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Old Town Temples & Caves', plan: 'Morning heritage walk covering Mukteshwar & Lingaraj Precinct → Odisha State Tribal Museum (don’t miss!) → Afternoon hike up Udayagiri & Khandagiri Jain Caves.' },
      { day: 'Day 2', title: 'Peace Stupa & Day Loop', plan: 'Sunrise / early Dhauli Shanti Stupa visit → Nandankanan Zoological Park or Ekamra Haat handicraft market → Authentic Odia pakhala & rasagola tasting.' },
    ],
    whereToStay: [
      { area: 'Jaydev Vihar / Nayapalli', bestFor: 'Central convenience', note: 'Modern hotels near cafés, Tribal Museum, and easy airport/highway access.' },
      { area: 'Old Town / Near Station', bestFor: 'Budget & temple walks', note: 'Quick dawn access to Bindusagar Lake and sandstone shrines.' },
    ],
    seasonBreakdown: [
      { season: 'Winter (Peak)', months: 'Oct–Mar', note: 'Pleasant cool weather (16–29°C) perfect for walking ancient stone precincts.' },
      { season: 'Summer', months: 'Apr–Jun', note: 'Intense daytime heat; plan temple visits before 9:30 AM and after 4:30 PM.' },
      { season: 'Monsoon', months: 'Jul–Sep', note: 'Rich green hills around Dhauli & caves with moderate showers.' },
    ],
    budgetTiers: {
      budget: '₹1,400–₹2,200/day (Mo Bus transit, budget hotels & traditional Odia meals)',
      midRange: '₹3,200–₹5,500/day (4-star business hotel, app cabs & museum circuit)',
      comfort: '₹6,800+/day (luxury urban resorts & private chauffeur for Golden Triangle)',
    },
    localEtiquette: [
      'Inner sanctum entry at Lingaraj Temple is restricted to Hindus; non-Hindus can view gracefully from the dedicated elevated platform.',
      'Check Monday closures before scheduling museum visits.',
    ],
    faqs: [
      { q: 'Is the Odisha State Tribal Museum worth visiting?', a: 'Yes — it is widely considered one of India’s finest living museums of indigenous dwellings, textiles, and crafts.' },
    ],
  },
  'chilika-lake': {
    overviewParagraphs: [
      'Spanning over 1,100 sq km along Odisha’s coastline, Chilika Lake is Asia’s largest brackish-water lagoon — an extraordinarily peaceful mosaic of shallow islands, traditional fishing hamlets, flocks of migratory flamingos and pelicans in winter, and rare playful Irrawaddy dolphins near the sea mouth at Satapada.',
      'For bird-lovers and photographers, the community-led wetland sanctuary of Mangalajodi along Chilika’s northern edge offers silent hand-rowed country-boat safaris that rank among India’s finest eco-tourism experiences.',
    ],
    howToReach: {
      air: 'Bhubaneswar Airport (BBI) is ~98 km to Barkul/Balugaon or ~108 km to Satapada (2–2.5 hr drive).',
      train: 'Balugaon Railway Station is the closest railhead for Barkul and Mangalajodi; Puri (~50 km) connects cleanly to Satapada.',
      road: 'Well-paved roads link Puri → Satapada (~1.5 hr) and Bhubaneswar → Barkul/Mangalajodi (~2 hr via NH-16).',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Dolphin Safari & Kalijai Island', plan: 'Early morning boat from Satapada jetty for Irrawaddy dolphin spotting & Rajhans sea mouth → Afternoon cruise to serene Kalijai Island Temple → Sunset lagoon views.' },
      { day: 'Day 2', title: 'Mangalajodi Dawn Wetlands', plan: '6:00 AM silent hand-rowed boat glide with local community birding guide through reedbeds teeming with winter waterfowl → Fresh local lunch before departure.' },
    ],
    whereToStay: [
      { area: 'Barkul / Rambha', bestFor: 'Lagoon sunrise stays', note: 'Scenic OTDC and boutique lakeside resorts facing calm open water.' },
      { area: 'Mangalajodi Eco-Village', bestFor: 'Birders & photographers', note: 'Simple peaceful cottages beside the wetlands with dawn boat access.' },
    ],
    seasonBreakdown: [
      { season: 'Winter (Peak Birding)', months: 'Nov–Feb', note: 'Hundreds of thousands of migratory birds arrive; crisp pleasant boat mornings.' },
      { season: 'Spring / Autumn', months: 'Mar & Oct', note: 'Fewer crowds and calm dolphin-spotting waters.' },
      { season: 'Summer / Monsoon', months: 'Apr–Sep', note: 'Hot midday sun in summer; rough winds occasionally pause afternoon boating.' },
    ],
    budgetTiers: {
      budget: '₹1,600–₹2,400/day (train to Balugaon, shared jetty boats & local thalis)',
      midRange: '₹3,200–₹5,500/day (lakeside stay, private boat & Mangalajodi guide)',
      comfort: '₹6,800+/day (luxury Rambha waterfront resort & private AC transfers)',
    },
    localEtiquette: [
      'Use only official OTDC/approved boat jetties with posted rate charts and wear provided life jackets.',
      'Ask boatmen not to chase dolphins closely — maintain respectful wildlife distance.',
    ],
    faqs: [
      { q: 'Which side is better: Satapada or Mangalajodi?', a: 'Satapada is best for Irrawaddy dolphins and sea-mouth views; Mangalajodi is unbeatable for quiet winter birding.' },
    ],
  },
  shillong: {
    overviewParagraphs: [
      'Known affectionately as the Scotland of the East, Shillong charms visitors with pine-scented hills, timber colonial cottages, lively indie music culture, warm artisan coffee shops, and emerald Umiam Lake greeting you along the approach road. It is one of Northeast India’s most approachable, culturally rich cities.',
      'Shillong works equally well as a standalone café-and-canyon weekend or the central base for day loops to Cherrapunji, Laitlum Canyons, Dawki, and Mawlynnong.',
    ],
    howToReach: {
      air: 'Guwahati Airport (GAU, ~118 km, 3–3.5 hr drive) offers frequent flights from all metros. Shillong Umroi Airport (SHL, ~30 km) has selective regional flights.',
      train: 'Guwahati Railway Station (~98 km) is the main broad-gauge hub. Shared Sumos and Winger vans depart continuously from Paltan Bazaar directly to Shillong.',
      road: 'Smooth scenic 4-lane NH-6 mountain highway climbing past Umiam Lake from Guwahati (~3 hr).',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Lakes, Museums & Café Night', plan: 'Stop at Umiam Lake viewpoint en route → Check in → Don Bosco Indigenous Cultures Museum → Evening stroll around Ward’s Lake & acoustic cafés near Police Bazar/Laitumkhrah.' },
      { day: 'Day 2', title: 'Laitlum Canyons & Elephant Falls', plan: 'Early sunrise drive to dramatic Laitlum Canyons → Local Khasi jadoh lunch → Elephant Falls & Shillong Peak panorama → Live-music evening.' },
      { day: 'Day 3', title: 'Day Trip Hub', plan: 'Easy scenic day run to Cherrapunji waterfalls OR Dawki + Mawlynnong clean village circuit.' },
    ],
    whereToStay: [
      { area: 'Laitumkhrah', bestFor: 'Cafés & vibe', note: 'Shillong’s stylish indie neighbourhood filled with bakeries, music, and boutique guesthouses.' },
      { area: 'Police Bazar', bestFor: 'Transport & budget', note: 'Central shared-cab hub close to local markets and hotels.' },
      { area: 'Near Umiam Lake', bestFor: 'Resort calm', note: 'Lake-facing hillside resorts 25–30 min north of city traffic.' },
    ],
    seasonBreakdown: [
      { season: 'Autumn / Winter', months: 'Oct–Mar', note: 'Crisp sunny skies, vibrant cherry blossoms in November, and cool mountain evenings.' },
      { season: 'Spring', months: 'Apr–May', note: 'Pleasant lush days ideal before heavy monsoon rains arrive.' },
      { season: 'Monsoon', months: 'Jun–Sep', note: 'Cloud-draped romantic hills with heavy rain — pack sturdy umbrellas and waterproof shoes.' },
    ],
    budgetTiers: {
      budget: '₹2,000–₹3,200/day (shared Sumo from Guwahati, hostels & Khasi eateries)',
      midRange: '₹4,200–₹7,200/day (boutique guesthouse, café hopping & hired day cab)',
      comfort: '₹8,800+/day (luxury pine resorts by Umiam Lake & private SUV)',
    },
    localEtiquette: [
      'Most shops and markets close by 8:00 PM — finish shopping and plan dinners early.',
      'Respect local traffic lanes and honk-free mountain etiquette; Shillong drivers are famously polite.',
    ],
    faqs: [
      { q: 'Is Shillong safe for solo female travellers?', a: 'Yes — Meghalaya’s matrilineal Khasi culture makes Shillong widely respected as one of India’s safest and most hospitable hill towns.' },
    ],
  },
  cherrapunji: {
    overviewParagraphs: [
      'Locally known as Sohra, Cherrapunji sits atop dramatic cloud-swept limestone cliffs plunging straight into emerald Bangladesh plains. Famous for centuries as one of the wettest places on Earth, it delivers soaring waterfalls like Nohkalikai, ancient illuminated limestone caves, and the extraordinary living root bridges hand-woven over generations by Khasi villagers.',
      'Give Cherrapunji at least two nights rather than a rushed day trip from Shillong: sunrise above misty canyons and the unforgettable trek down to the Double Decker Root Bridge in Nongriat deserve unhurried energy.',
    ],
    howToReach: {
      air: 'Fly into Guwahati (GAU, ~150 km / 4.5–5 hr drive via Shillong) or Shillong Umroi (SHL).',
      train: 'Guwahati Railway Station → Shared Sumo to Shillong → onward shared cab or private taxi to Sohra (~2 hr from Shillong).',
      road: 'Stunning cliffside drive from Shillong (~55 km, 2 hr) passing Mawkdok Dympep Valley viewpoint.',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Caves, Falls & Canyon Rim', plan: 'Arrive from Shillong → Nohkalikai Falls jade plunge viewpoint → Mawsmai & Arwah limestone caves → Sunset cliff walk near Wei Sawdong.' },
      { day: 'Day 2', title: 'Double Decker Root Bridge Trek', plan: 'Start by 7:00 AM from Tyrna village → 3,000-step rainforest descent to Nongriat Double Decker Root Bridge (optional Rainbow Falls add-on) → Climb back up by late afternoon.' },
      { day: 'Day 3', title: 'Seven Sisters & Slow Morning', plan: 'Morning Seven Sisters Falls & Eco Park → Local honey tasting → Depart toward Dawki or back to Shillong.' },
    ],
    whereToStay: [
      { area: 'Sohra Plateau / Rim Resorts', bestFor: 'Cliff & waterfall views', note: 'Panoramic valley lodges glowing in drifting clouds.' },
      { area: 'Tyrna / Nongriat Homestays', bestFor: 'Trekkers', note: 'Basic eco-homestays ideal for splitting the Double Decker hike over 2 easy days.' },
    ],
    seasonBreakdown: [
      { season: 'Post-Monsoon (Best)', months: 'Sep–Nov', note: 'Full roaring waterfalls combined with clear sunny breaks for photography.' },
      { season: 'Winter / Spring', months: 'Dec–May', note: 'Pleasant dry trekking weather and crisp distant views across valleys.' },
      { season: 'Peak Monsoon', months: 'Jun–Aug', note: 'Unmatched dramatic cascades & fog, though trails are slick and visibility shifts fast.' },
    ],
    budgetTiers: {
      budget: '₹2,000–₹3,000/day (shared Sumo, village homestays & Khasi thalis)',
      midRange: '₹4,200–₹6,800/day (scenic Sohra cottages, local trekking guide & private cab)',
      comfort: '₹8,500+/day (cliffside luxury eco-resorts & dedicated SUV)',
    },
    localEtiquette: [
      'Pack shoes with strong wet grip — limestone steps down to Nongriat become slippery even outside monsoon.',
      'Hire local village guides for Nongriat/Rainbow Falls trails to support community conservation.',
    ],
    faqs: [
      { q: 'How tough is the Double Decker Root Bridge trek?', a: 'Moderate-to-challenging: ~3,000 stone steps each way (~4–6 hrs round-trip). Carry water, electrolytes, and start early.' },
    ],
  },
  dawki: {
    overviewParagraphs: [
      'Sitting quietly beside the India–Bangladesh border in West Jaintia Hills, Dawki became famous across India for the astonishing clarity of the Umngot River — where between November and April, bright emerald-jade water turns so transparent that wooden boats appear to float in mid-air above smooth river pebbles.',
      'For an even richer, calmer experience than crowded Dawki town, stay 8 km upstream in the adventure village of Shnongpdeng for riverside tent camping, cliff-side kayaking, and starry nights.',
    ],
    howToReach: {
      air: 'Guwahati Airport (GAU, ~175 km, 5–5.5 hr drive via Shillong).',
      train: 'Guwahati Railway Station → Shillong → onward road via Pynursla / Mawlynnong to Dawki.',
      road: '82 km (~2.5–3 hr) scenic descent from Shillong; easily linked with Mawlynnong & Krang Shuri waterfall.',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Umngot Boating & Camping', plan: 'Morning drive from Shillong stopping at Mawlynnong or Krang Shuri → Transparent river boat ride at Dawki → Upstream check-in & sunset kayaking at Shnongpdeng camp.' },
      { day: 'Day 2', title: 'Suspension Bridge & Morning Paddle', plan: 'Calm dawn riverside tea & pebble walk → Historic 1932 Dawki Suspension Bridge photo stop → Return uphill to Shillong.' },
    ],
    whereToStay: [
      { area: 'Shnongpdeng Riverside Camps', bestFor: 'Adventure & serenity', note: 'Scenic clean tents and river huts 8 km upstream with calm swimming pools.' },
      { area: 'Dawki Town', bestFor: 'Short transit stays', note: 'Basic guesthouses; most travellers prefer Shnongpdeng or returning to Shillong.' },
    ],
    seasonBreakdown: [
      { season: 'Winter (Crystal Clear!)', months: 'Nov–Mar', note: 'Peak transparency on Umngot River, cool dry camping nights, best photography.' },
      { season: 'Spring', months: 'Apr–May', note: 'Warm afternoons and clear pre-monsoon river pools.' },
      { season: 'Monsoon', months: 'Jun–Sep', note: 'Muddy fast-flowing river (not clear!) and limited boating — avoid if clarity is your main goal.' },
    ],
    budgetTiers: {
      budget: '₹1,800–₹2,800/day (shared Sumo, riverside tent camp & simple meals)',
      midRange: '₹3,600–₹5,800/day (private riverside cottage, kayaking & day cab from Shillong)',
      comfort: '₹7,000+/day (curated glamping tent & private SUV loop)',
    },
    localEtiquette: [
      'Always wear a life jacket while boating or kayaking, even in calm shallow-looking pools.',
      'Respect border fencing markers and zero-litter village rules at Shnongpdeng.',
    ],
    faqs: [
      { q: 'When is Dawki river water actually crystal clear?', a: 'Mid-November through March offers peak transparency; monsoon silt clouds the water from June to October.' },
    ],
  },
  mawlynnong: {
    overviewParagraphs: [
      'Celebrated across Asia as one of the cleanest community-maintained villages, Mawlynnong rests amidst lush betel-nut groves and orchid gardens in Meghalaya’s East Khasi Hills. Spotless stone pathways lined with woven bamboo dustbins, blooming hibiscus hedges, and warm Khasi hospitality create an uplifting, unhurried afternoon escape.',
      'A short 15-minute trail in nearby Riwai reveals an accessible single-decker living root bridge — perfect for families and travellers who want to experience Khasi bio-engineering without a strenuous multi-hour trek.',
    ],
    howToReach: {
      air: 'Guwahati Airport (GAU, ~170 km / ~5 hr drive via Shillong).',
      train: 'Guwahati Railway Station → Shillong → road via Pynursla to Mawlynnong.',
      road: '78 km (~2.5 hr) from Shillong; almost everyone combines Mawlynnong and Dawki (35 km apart) in one smooth loop.',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Garden Village & Root Bridge', plan: 'Stroll flower-lined lanes & Church of the Epiphany → Climb Bamboo Skywalk overlooking Bangladesh plains → Walk 15 min to Riwai Living Root Bridge → Home-cooked Khasi lunch.' },
    ],
    whereToStay: [
      { area: 'Mawlynnong Village Homestays', bestFor: 'Slow cultural stays', note: 'Spotless family-run bamboo cottages surrounded by crickets and garden air.' },
    ],
    seasonBreakdown: [
      { season: 'Autumn / Winter', months: 'Oct–Mar', note: 'Lush spotless gardens, cool pleasant walking weather, sharp skywalk views.' },
      { season: 'Monsoon', months: 'Jun–Sep', note: 'Deep emerald jungle vibes and full mountain streams beneath Riwai root bridge.' },
    ],
    budgetTiers: {
      budget: '₹1,600–₹2,400/day (shared loop cab, bamboo homestay & home-cooked meals)',
      midRange: '₹3,200–₹5,000/day (private day cab from Shillong incl. Dawki stop)',
      comfort: '₹6,200+/day (curated Northeast private SUV & boutique stays)',
    },
    localEtiquette: [
      'Do not pluck flowers or litter anywhere — cleanliness is a deeply cherished community effort.',
      'Support local residents by eating at village kitchens and paying nominal parking/skywalk entry fees cheerfully.',
    ],
    faqs: [
      { q: 'Is Riwai Living Root Bridge easy to reach?', a: 'Yes — it takes just 10–15 minutes along stone steps, suitable for families and older travellers.' },
    ],
  },
  guwahati: {
    overviewParagraphs: [
      'Straddling the mighty Brahmaputra river, Guwahati serves as Northeast India’s energetic gateway — balancing ancient hilltop temple devotion at Kamakhya with tranquil sunset river cruises, world-class handloom silk heritage at nearby Sualkuchi, and unforgettable Assamese thali dining.',
      'Most travellers pass through Guwahati on the way to Meghalaya or Kaziranga, yet spending 1–2 unhurried days here unlocks serene island ferries, warm riverfront energy, and rich regional culture.',
    ],
    howToReach: {
      air: 'Lokpriya Gopinath Bordoloi International Airport (GAU) is the largest airport in Northeast India (~22 km from city centre), linked directly to every Indian metro.',
      train: 'Guwahati (GHY) and Kamakhya (KYQ) junctions connect seamlessly to Kolkata, Delhi, Mumbai, Bengaluru, and Upper Assam.',
      road: 'Hub of NH-27 and NH-6 connecting Shillong (~3 hr), Kaziranga (~4.5 hr), and Tezpur.',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Sacred Hills & River Sunset', plan: 'Early morning visit to Kamakhya Temple (Nilachal Hill) → Midday Assamese thali lunch → Ferry to Umananda Peacock Island → Brahmaputra golden sunset cruise.' },
      { day: 'Day 2', title: 'Handloom Heritage & Museums', plan: 'Morning excursion to Sualkuchi golden Muga silk weaving village (35 km) → Assam State Museum → Evening souvenir tea & gamusa shopping at Fancy Bazar.' },
    ],
    whereToStay: [
      { area: 'Paltan Bazaar / Fancy Bazar', bestFor: 'Transit & budget', note: 'Walking access to railway station, Shillong shared Sumos, and local markets.' },
      { area: 'GS Road / Beltola', bestFor: 'Comfort & cafés', note: 'Modern hotels, stylish Assamese restaurants, and quick airport/highway reach.' },
      { area: 'Uzan Bazar / Riverfront', bestFor: 'Calm scenic charm', note: 'Leafy riverside lanes close to ferry ghats and sunset promenades.' },
    ],
    seasonBreakdown: [
      { season: 'Winter (Best)', months: 'Oct–Mar', note: 'Cool crisp afternoons, clear Brahmaputra sunsets, and lively cultural festivals (Bihu in Jan/Apr).' },
      { season: 'Summer / Monsoon', months: 'Apr–Sep', note: 'Humid rains; river levels swell dramatically during monsoon.' },
    ],
    budgetTiers: {
      budget: '₹1,500–₹2,300/day (shared city buses, budget stays & traditional thalis)',
      midRange: '₹3,200–₹5,500/day (comfortable GS Road hotel, app cabs & sunset cruise)',
      comfort: '₹7,200+/day (Brahmaputra-facing 5-star stays & private excursions)',
    },
    localEtiquette: [
      'Dress modestly at Kamakhya Temple and arrive before 7:30 AM for shorter morning queues.',
      'Be cautious of peak evening traffic around GS Road and Dispur when timing airport transfers.',
    ],
    faqs: [
      { q: 'How far is Kamakhya Temple from the airport?', a: 'Roughly 20 km (35–50 minutes by cab or prepaid airport taxi).' },
    ],
  },
  kaziranga: {
    overviewParagraphs: [
      'A UNESCO World Heritage wildlife jewel along the Brahmaputra floodplains, Kaziranga National Park shelters two-thirds of the world’s greater one-horned rhinoceroses alongside wild Asiatic elephants, swamp deer, water buffalo, tigers, and hundreds of bird species across towering golden elephant grass and mirror-calm wetlands.',
      'Splitting your stay across at least two safari ranges — such as Kohora (Central) and Bagori (Western) — maximizes both dramatic grassland vistas and intimate wildlife encounters.',
    ],
    howToReach: {
      air: 'Jorhat Airport (JRH) is closest (~95 km, 2 hr drive); Guwahati Airport (GAU, ~215 km, 4.5–5 hr drive) offers far more daily flight options.',
      train: 'Furkating Junction (~75 km) or Guwahati Railway Station (~195 km), followed by private taxi or ASTC bus along NH-715.',
      road: 'Scenic 4.5 hr highway drive from Guwahati directly to Kohora tourist hub.',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Arrival & Tea Garden Sunset', plan: 'Drive from Guwahati/Jorhat → Check into Kohora lodge → Evening Hathikuli organic tea estate walk & Orchid & Biodiversity Park cultural show.' },
      { day: 'Day 2', title: 'Dual Range Safaris', plan: '6:00 AM morning jeep safari in Kohora (Central Range) → Rest & hearty Assamese lunch → 2:00 PM afternoon safari in Bagori (Western Range) wetlands.' },
      { day: 'Day 3', title: 'Eastern Range Birding & Return', plan: 'Optional dawn Agoratoli (Eastern Range) birding safari before heading onward to Majuli or back to Guwahati.' },
    ],
    whereToStay: [
      { area: 'Kohora Central Hub', bestFor: 'First-time visitors', note: 'Closest access to Central range gate, restaurants, and Orchid Park.' },
      { area: 'Bagori / Western Fringe', bestFor: 'Quiet jungle lodges', note: 'Peaceful eco-resorts nestled beside rice paddies and forest hills.' },
    ],
    seasonBreakdown: [
      { season: 'Winter (Peak)', months: 'Nov–Feb', note: 'Misty golden dawn grasslands, crisp open-jeep weather, and peak migratory birds.' },
      { season: 'Spring', months: 'Mar–Apr', note: 'Tall grass is trimmed back, giving the clearest rhino and swamp-deer sightings.' },
      { season: 'Closed (Monsoon)', months: 'May–Oct', note: 'Park closes annually due to Brahmaputra floods — always verify opening dates.' },
    ],
    budgetTiers: {
      budget: '₹2,800–₹4,200/day (shared jeep safari, guesthouses & local Assamese meals)',
      midRange: '₹5,500–₹8,800/day (eco-lodge cottages & private jeep safaris)',
      comfort: '₹11,000+/day (luxury wildlife estates, expert naturalist & private SUV)',
    },
    localEtiquette: [
      'Wear muted earth tones (olive, beige, brown); avoid bright neon clothing and strong perfumes.',
      'Stay seated inside safari jeeps at all times and silence phones during sightings.',
    ],
    faqs: [
      { q: 'Which Kaziranga range is best?', a: 'Kohora (Central) is great for open grassland scenery and rhinos; Bagori (Western) often offers very close wetland sightings.' },
    ],
  },
  majuli: {
    overviewParagraphs: [
      'Floating in the braided embrace of the mighty Brahmaputra, Majuli is the world’s largest river island — a rare sanctuary of slow travel where bicycles outnumber cars, centuries-old neo-Vaishnavite monasteries (satras) preserve classical dance and intricate clay-mask theatre, and Mising communities welcome guests into bamboo stilt homes.',
      'Life shifts gracefully to river ferry schedules and vast pastel sunsets across shimmering sandbanks — ideal for travellers seeking authentic culture far from commercial tourist crowds.',
    ],
    howToReach: {
      air: 'Fly into Jorhat Airport (JRH) → cab to Nimati Ghat (~14 km, 35 min) → scenic government/private Brahmaputra ferry to Kamalabari Ghat (~1 hr 15 min).',
      train: 'Jorhat Town Railway Station → auto/cab to Nimati Ghat → river ferry across to Majuli.',
      road: 'Approach via Jorhat and Nimati Ghat; Ro-Ro car ferries carry vehicles on scheduled timings (verify in advance).',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Ferry Crossing & Satras', plan: 'Morning ferry from Nimati Ghat → Rent a bicycle near Kamalabari → Visit Auniati & Kamalabari Satras → Sunset by Brahmaputra sandbanks.' },
      { day: 'Day 2', title: 'Mask Artisans & Pottery', plan: 'Interactive clay-mask workshop at Samaguri Satra → Cycle past rice fields to Salmora pottery village → Mising bamboo stilt village lunch.' },
    ],
    whereToStay: [
      { area: 'Garmur / Kamalabari', bestFor: 'Bamboo eco-cottages', note: 'Peaceful stays run by warm local hosts with cycling rentals included.' },
    ],
    seasonBreakdown: [
      { season: 'Winter (Best)', months: 'Oct–Mar', note: 'Cool sunny cycling weather, stable ferry crossings, and Raas Festival in Nov.' },
      { season: 'Summer / Monsoon', months: 'May–Sep', note: 'High swirling rivers cause frequent ferry disruptions — plan cautiously.' },
    ],
    budgetTiers: {
      budget: '₹1,600–₹2,400/day (ferry, bicycle hire, bamboo homestays & local meals)',
      midRange: '₹3,200–₹5,200/day (boutique eco-camp & hired local auto/guide)',
      comfort: '₹6,200+/day (curated cultural lodge & private transfers via Jorhat)',
    },
    localEtiquette: [
      'Dress modestly inside satras and remove shoes before entering prayer halls.',
      'Reach Nimati Ghat 30 minutes early — river ferries follow strict daylight schedules.',
    ],
    faqs: [
      { q: 'Can I ride a bicycle across Majuli?', a: 'Yes — flat quiet lanes make Majuli one of India’s loveliest cycling destinations.' },
    ],
  },
  haflong: {
    overviewParagraphs: [
      'Assam’s only hill station, Haflong sits peacefully among the misty green ridges of Dima Hasao — nicknamed the Switzerland of the East for its tranquil central lake, swaying hanging bridge, lush orange orchards, and quiet indigenous Dimasa villages free from heavy tourist rush.',
      'Even getting there is memorable: the glass-roofed Vistadome train from Guwahati snakes across dramatic jungle viaducts and emerald tunnels directly into New Haflong.',
    ],
    howToReach: {
      air: 'Silchar Airport (IXS, ~100 km, 3 hr scenic drive) or Guwahati Airport (GAU, ~340 km).',
      train: 'The scenic Guwahati → New Haflong Vistadome Express is the undisputed highlight and connects smoothly with regional rail.',
      road: 'Accessible via NH-27 highway from Silchar (~3 hr) or Guwahati (~7–8 hr).',
    },
    suggestedSchedule: [
      { day: 'Day 1', title: 'Lakeside Arrival & Viewpoints', plan: 'Scenic Vistadome arrival → Check in near Haflong Lake → Evening stroll across the hanging bridge & Jatinga Ridge sunset.' },
      { day: 'Day 2', title: 'Waterfalls & Dimasa Culture', plan: 'Day excursion to wide Panimoor Waterfall (check road status) → Ethnic Village & traditional textile craft stop → Quiet hilltop sunset.' },
    ],
    whereToStay: [
      { area: 'Near Haflong Lake', bestFor: 'Scenic walkability', note: 'Peaceful hillside lodges overlooking misty morning waters.' },
    ],
    seasonBreakdown: [
      { season: 'Autumn / Winter', months: 'Oct–Mar', note: 'Clear ridges, crisp morning mist, and fresh winter orange harvests.' },
      { season: 'Spring', months: 'Mar–Apr', note: 'Mild blooming hills ideal before heavy rains.' },
      { season: 'Monsoon', months: 'Jun–Sep', note: 'Roaring waterfalls but check landslide advisories on Lumding–Haflong rail/roads.' },
    ],
    budgetTiers: {
      budget: '₹1,600–₹2,400/day (train arrival, town lodges & Dimasa homestyle food)',
      midRange: '₹3,200–₹5,000/day (lakeside stay & private day cab to Panimoor)',
      comfort: '₹6,200+/day (boutique eco-retreats & private transfers)',
    },
    localEtiquette: [
      'Support local handloom artisans directly when buying Dimasa textiles.',
      'Confirm live highway/rail status during peak monsoon months.',
    ],
    faqs: [
      { q: 'Is the Vistadome train worth booking?', a: 'Absolutely — panoramic glass ceilings wind through tunnels, waterfalls, and deep valleys throughout Dima Hasao.' },
    ],
  },
};
