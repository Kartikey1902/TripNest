import type { Attraction, Destination } from '../types';

export const MEDIA_FOOD_PATHS = {
  thali: '/images/food-thali.jpg',
  momos: '/images/food-momos-thukpa.jpg',
  chaat: '/images/food-street-chaat.jpg',
  biryani: '/images/food-biryani-rice.jpg',
  seafood: '/images/food-seafood.jpg',
  sweets: '/images/food-sweets.jpg',
  tea: '/images/food-tea-chai.jpg',
  cafe: '/images/food-bakery-cafe.jpg',
} as const;

export const MEDIA_STAY_PATHS = {
  hill: '/images/stay-hill-cottage.jpg',
  heritage: '/images/stay-heritage-boutique.jpg',
  beach: '/images/stay-beach-resort.jpg',
  wildlife: '/images/stay-wildlife-lodge.jpg',
  riverside: '/images/stay-riverside-ghat.jpg',
  city: '/images/stay-city-hotel.jpg',
} as const;

export const MEDIA_ATTR_PATHS = {
  waterfall: '/images/attr-waterfall.jpg',
  wildlife: '/images/attr-wildlife-safari.jpg',
  temple: '/images/attr-temple-spiritual.jpg',
  viewpoint: '/images/attr-viewpoint-ridge.jpg',
  victoriaMemorial: '/images/attr-victoria-memorial.jpg',
  nohkalikai: '/images/attr-nohkalikai-falls.jpg',
  tsomgoLake: '/images/attr-tsomgo-lake.jpg',
  rootBridge: '/images/attr-living-root-bridge.jpg',
  dawkiUmngot: '/images/attr-dawki-umngot.jpg',
  kazirangaRhino: '/images/attr-kaziranga-rhino.jpg',
  toyTrain: '/images/attr-darjeeling-toy-train.jpg',
} as const;

/**
 * Returns a relevant local editorial food photo path for any dish label.
 */
export function getFoodImage(dishName: string): string {
  const s = dishName.toLowerCase();

  if (/momo|thukpa|tingmo|shapta|siddu|noodle/.test(s)) {
    return MEDIA_FOOD_PATHS.momos;
  }
  if (/fish|pomfret|prawn|chingri|crab|ilish|paturi|seafood|smoked fish/.test(s)) {
    return MEDIA_FOOD_PATHS.seafood;
  }
  if (
    /sweet|mishti|rosogolla|rasagola|petha|jalebi|khaja|chhena|pitha|rabri|imarti|shahi tukda|makhan malai|malaiyo|peda|bal mithai|singori|kheer|lassi|curd|jaggery|cake|honey/.test(
      s
    )
  ) {
    return MEDIA_FOOD_PATHS.sweets;
  }
  if (/tea|chai|brew|squash|juice|coconut/.test(s)) {
    return MEDIA_FOOD_PATHS.tea;
  }
  if (/coffee|bakery|bakehouse|pie|pancake|chocolate|cheese|jackfruit|pineapple|orange|fruit|dalmoth|fritter/.test(s)) {
    return MEDIA_FOOD_PATHS.cafe;
  }
  if (/biryani|jadoh|sticky rice|kebab|pakhala|rice/.test(s)) {
    return MEDIA_FOOD_PATHS.biryani;
  }
  if (
    /roll|phuchka|jhal muri|chaat|kachori|bedai|paratha|pakora|puri|vada|tikki|dahibara|aloodum|aloo ke gutke|mudhi|sel roti|roti|paan/.test(
      s
    )
  ) {
    return MEDIA_FOOD_PATHS.chaat;
  }

  return MEDIA_FOOD_PATHS.thali;
}

/**
 * Returns a relevant local editorial photo for a stay area card.
 */
export function getStayAreaImage(
  destination: Destination,
  area: string,
  bestFor: string,
  index = 0
): string {
  const text = `${area} ${bestFor} ${destination.categoryName}`.toLowerCase();

  const pool: string[] = [];

  if (/beach|coast|sea|marine|ocean|shore|mandarmani|digha|puri/.test(text)) {
    pool.push(MEDIA_STAY_PATHS.beach, '/images/dest-mandarmani.jpg', '/images/dest-digha.jpg');
  } else if (/wildlife|safari|jungle|forest|corbett|kaziranga|sundarbans|eco|gate|dhikala|kohora/.test(text)) {
    pool.push(MEDIA_STAY_PATHS.wildlife, MEDIA_ATTR_PATHS.wildlife, '/images/dest-corbett.jpg');
  } else if (/river|ghat|lake|bank|island|sangam|assi|dashashwamedh|tapovan|swarg|harki|naini|chilika|majuli/.test(text)) {
    pool.push(MEDIA_STAY_PATHS.riverside, destination.coverImage, '/images/dest-nainital.jpg');
  } else if (/hill|ridge|mountain|valley|tea|estate|snow|mall|chowrasta|landour|sohra|lachung|pelling|namchi|shillong|nainital|mussoorie|darjeeling|kalimpong/.test(text)) {
    pool.push(MEDIA_STAY_PATHS.hill, MEDIA_ATTR_PATHS.viewpoint, destination.coverImage);
  } else if (/heritage|colonial|fort|taj|palace|old|temple|dham|historic|bada|hazratganj|park street|chowk|ballygunge/.test(text)) {
    pool.push(MEDIA_STAY_PATHS.heritage, destination.coverImage, MEDIA_STAY_PATHS.city);
  } else {
    pool.push(MEDIA_STAY_PATHS.city, MEDIA_STAY_PATHS.heritage, destination.coverImage);
  }

  // Always mix in secondary variety so adjacent stay cards don't repeat identically
  if (index === 1 && pool[1] === pool[0]) {
    return MEDIA_STAY_PATHS.city;
  }
  return pool[index % pool.length] ?? MEDIA_STAY_PATHS.heritage;
}

/**
 * Returns a relevant local editorial photo for an attraction card, avoiding exact repeats in a grid.
 */
export function getAttractionImage(
  destination: Destination,
  attraction: Attraction,
  index = 0
): string {
  const text = `${attraction.name} ${attraction.category} ${attraction.description}`.toLowerCase();

  // Exact flagship landmark photos first
  if (/victoria memorial/.test(text)) return MEDIA_ATTR_PATHS.victoriaMemorial;
  if (/nohkalikai/.test(text)) return MEDIA_ATTR_PATHS.nohkalikai;
  if (/living root bridge|nongriat|double-decker|riwai root/.test(text)) return MEDIA_ATTR_PATHS.rootBridge;
  if (/umngot|dawki/.test(text)) return MEDIA_ATTR_PATHS.dawkiUmngot;
  if (/tsomgo|changu/.test(text)) return MEDIA_ATTR_PATHS.tsomgoLake;
  if (/batasia|toy train|darjeeling himalayan railway/.test(text)) return MEDIA_ATTR_PATHS.toyTrain;
  if (/kaziranga|one-horned rhino|kohora|bagori/.test(text)) return MEDIA_ATTR_PATHS.kazirangaRhino;
  if (/konark|sun temple|chandrabhaga/.test(text)) return '/images/dest-konark.jpg';
  if (/ward's lake|wards lake|umiam/.test(text)) return '/images/dest-shillong.jpg';
  if (/umananda|peacock island|brahmaputra|kamakhya/.test(text)) return '/images/dest-guwahati.jpg';
  if (/haflong lake/.test(text)) return '/images/dest-haflong.jpg';
  if (/taj mahal|mehtab bagh/.test(text)) return '/images/dest-agra.jpg';
  if (/dashashwamedh|assi ghat|kashi vishwanath/.test(text)) return '/images/dest-varanasi.jpg';
  if (/ram janmabhoomi|saryu|ram ki paidi/.test(text)) return '/images/dest-ayodhya.jpg';
  if (/bara imambara|chota imambara|rumi darwaza/.test(text)) return '/images/dest-lucknow.jpg';
  if (/laxman jhula|lakshman jhula|ram jhula|triveni ghat/.test(text)) return '/images/dest-rishikesh.jpg';
  if (/har ki pauri/.test(text)) return '/images/dest-haridwar.jpg';
  if (/naini lake|snow view/.test(text)) return '/images/dest-nainital.jpg';
  if (/dhikala|bijrani|corbett/.test(text)) return '/images/dest-corbett.jpg';
  if (/jagannath|golden beach|puri beach/.test(text)) return '/images/dest-puri.jpg';
  if (/satra|kamalabari|auniati|majuli/.test(text)) return '/images/dest-majuli.jpg';
  if (/deolo|zang dhok|durpin|kalimpong/.test(text)) return '/images/dest-kalimpong.jpg';
  if (/mawlynnong|sky walk/.test(text)) return '/images/dest-mawlynnong.jpg';

  if (/waterfall|falls|seven sisters|elephant falls|kempty/.test(text)) {
    return index % 2 === 0 ? MEDIA_ATTR_PATHS.nohkalikai : MEDIA_ATTR_PATHS.waterfall;
  }
  if (/safari|tiger|rhino|elephant|wildlife|bird|dolphin|deer|national park|sanctuary|mangrove|zoo/.test(text)) {
    return index % 2 === 0 ? MEDIA_ATTR_PATHS.kazirangaRhino : MEDIA_ATTR_PATHS.wildlife;
  }
  if (/temple|mandir|ghat|aarti|ashram|monastery|stupa|cathedral|church|mosque|math|spiritual|pilgrim|dham|shrine/.test(text)) {
    const spiritualPool = [
      MEDIA_ATTR_PATHS.temple,
      destination.coverImage,
      '/images/dest-bhubaneswar.jpg',
      '/images/dest-varanasi.jpg',
    ];
    return spiritualPool[index % spiritualPool.length];
  }
  if (/beach|sea|coast|shore|bay|island|sunset point/.test(text) && /beach|coast|sea|shore/.test(text)) {
    const beachPool = ['/images/dest-digha.jpg', '/images/dest-mandarmani.jpg', '/images/dest-chilika.jpg'];
    return beachPool[index % beachPool.length];
  }
  if (/lake|river|boat|bridge|cruise|lagoon|water/.test(text)) {
    const waterPool = ['/images/dest-nainital.jpg', '/images/dest-chilika.jpg', '/images/dest-sundarbans.jpg', '/images/dest-rishikesh.jpg'];
    return waterPool[index % waterPool.length];
  }
  if (/cafe|market|bazaar|food|street|bakery|tea garden|estate|shopping|chowrasta|mall road/.test(text)) {
    const culturePool = [MEDIA_FOOD_PATHS.tea, MEDIA_FOOD_PATHS.chaat, MEDIA_FOOD_PATHS.cafe, MEDIA_STAY_PATHS.heritage];
    return culturePool[index % culturePool.length];
  }
  if (/viewpoint|peak|sunrise|valley|pass|ridge|ropeway|trek|adventure|raft|cave|cliff|hill/.test(text)) {
    const viewPool = [MEDIA_ATTR_PATHS.viewpoint, '/images/dest-pelling.jpg', '/images/dest-lachung.jpg', '/images/dest-mussoorie.jpg'];
    return viewPool[index % viewPool.length];
  }
  if (/fort|palace|mahal|memorial|museum|monument|heritage|ruin|arch|tomb|imambara|house/.test(text)) {
    const heritagePool = [destination.coverImage, MEDIA_STAY_PATHS.heritage, '/images/dest-agra.jpg', '/images/dest-lucknow.jpg', '/images/dest-kolkata.jpg'];
    return heritagePool[index % heritagePool.length];
  }

  const fallbackPool = [
    destination.coverImage,
    MEDIA_ATTR_PATHS.viewpoint,
    MEDIA_STAY_PATHS.heritage,
    MEDIA_ATTR_PATHS.temple,
  ];
  return fallbackPool[index % fallbackPool.length];
}
