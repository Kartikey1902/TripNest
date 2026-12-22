import type { FeedbackPost, TravelVlog, VlogPlatform } from '../types';

export const SEED_FEEDBACK_POSTS: FeedbackPost[] = [
  {
    id: 'fb-1',
    authorName: 'Ananya Roy',
    destinationSlug: 'darjeeling',
    destinationName: 'Darjeeling',
    rating: 5,
    title: 'Spot-on budget estimate for our 4-day trip!',
    message:
      'Used TripNest to plan Kolkata to Darjeeling with 3 friends. The train + shared jeep split was almost identical to what we actually spent, and the Tiger Hill sunrise reminder saved us!',
    tripMonth: 'November 2026',
    createdAt: '2026-11-28T10:15:00Z',
  },
  {
    id: 'fb-2',
    authorName: 'Rohan Kulkarni',
    destinationSlug: 'cherrapunji',
    destinationName: 'Cherrapunji',
    rating: 5,
    title: 'Double Decker Root Bridge checklist was a lifesaver',
    message:
      'Packing grippy shoes and starting before 7:30 AM made the trek manageable even in humid weather. Wei Sawdong falls was way quieter than we expected.',
    tripMonth: 'October 2026',
    createdAt: '2026-10-22T09:00:00Z',
  },
  {
    id: 'fb-3',
    authorName: 'Prashant Verma',
    destinationSlug: 'varanasi',
    destinationName: 'Varanasi',
    rating: 5,
    title: 'Morning boat ride from Assi Ghat felt magical',
    message:
      'Loved the clear evening aarti tips and local food suggestions (kachori sabzi and malaiyo!). Very helpful not having to bounce between 5 different travel blogs.',
    tripMonth: 'December 2026',
    createdAt: '2026-12-09T18:40:00Z',
  },
  {
    id: 'fb-4',
    authorName: 'Meera Nair',
    destinationSlug: 'rishikesh',
    destinationName: 'Rishikesh',
    rating: 4,
    title: 'Great rafting & café sequence for a weekend',
    message:
      'The Delhi to Rishikesh transport comparison helped us pick an overnight train + local cab instead of overpriced weekend buses. Would love even more offbeat café tags!',
    tripMonth: 'November 2026',
    createdAt: '2026-11-14T15:20:00Z',
  },
  {
    id: 'fb-5',
    authorName: 'Sourav Das',
    destinationSlug: 'puri',
    destinationName: 'Puri',
    rating: 4,
    title: 'Smooth family loop with Konark & Chilika',
    message:
      'Having the official temple locker advice and sunrise Golden Beach note made travelling with parents effortless. Clean layout and honest indicative prices.',
    tripMonth: 'October 2026',
    createdAt: '2026-10-08T12:10:00Z',
  },
];

export const SEED_TRAVEL_VLOGS: TravelVlog[] = [
  {
    id: 'vlog-1',
    creatorName: 'Subham Travels',
    destinationSlug: 'darjeeling',
    destinationName: 'Darjeeling',
    title: 'Darjeeling in 3 Days — Tea Gardens, Toy Train & Tiger Hill',
    description:
      'Complete ground walk covering sunrise timings, Chowrasta cafés, and budget shared-jeep fares from NJP station.',
    videoUrl: 'https://www.youtube.com/results?search_query=Darjeeling+3+day+travel+vlog',
    platform: 'youtube',
    durationLabel: '8:42',
    thumbnailUrl: '/images/state-west-bengal.jpg',
    likesCount: 124,
    createdAt: '2026-12-04T08:00:00Z',
  },
  {
    id: 'vlog-2',
    creatorName: 'Wander Northeast',
    destinationSlug: 'dawki',
    destinationName: 'Dawki',
    title: 'Floating on Glass-Clear Umngot River (Dawki & Shnongpdeng)',
    description:
      'Winter boat footage, camping tips upstream in Shnongpdeng, and honest ferry/kayaking cost notes.',
    videoUrl: 'https://www.youtube.com/results?search_query=Dawki+Shnongpdeng+travel+vlog',
    platform: 'youtube',
    durationLabel: '6:18',
    thumbnailUrl: '/images/state-meghalaya.jpg',
    likesCount: 218,
    createdAt: '2026-12-01T14:30:00Z',
  },
  {
    id: 'vlog-3',
    creatorName: 'Himalayan Frames',
    destinationSlug: 'lachung',
    destinationName: 'Lachung',
    title: 'North Sikkim Snow Valley — Lachung, Yumthang & Zero Point',
    description:
      'What to pack, Protected Area Permit steps in Gangtok, and highway conditions between Chungthang and Lachung.',
    videoUrl: 'https://www.youtube.com/results?search_query=Lachung+Yumthang+Valley+vlog',
    platform: 'youtube',
    durationLabel: '11:05',
    thumbnailUrl: '/images/dest-lachung.jpg',
    likesCount: 186,
    createdAt: '2026-11-26T09:15:00Z',
  },
  {
    id: 'vlog-4',
    creatorName: 'Coastal Trails IN',
    destinationSlug: 'sundarbans',
    destinationName: 'Sundarbans',
    title: 'Inside the Sundarbans Mangroves — Boat Safari Diary',
    description:
      'Silent dawn creeks, Sajnekhali permit desk, Dobanki canopy walk, and wildlife spotting guide.',
    videoUrl: 'https://www.youtube.com/results?search_query=Sundarbans+boat+safari+travel+vlog',
    platform: 'youtube',
    durationLabel: '7:24',
    thumbnailUrl: '/images/dest-sundarbans.jpg',
    likesCount: 93,
    createdAt: '2026-11-18T11:45:00Z',
  },
  {
    id: 'vlog-5',
    creatorName: 'Ghats & Stories',
    destinationSlug: 'varanasi',
    destinationName: 'Varanasi',
    title: '48 Hours in Varanasi — Dawn Boats, Aarti & Street Food',
    description:
      'A calm visual guide through Assi Ghat, old silk alleys, kachori breakfasts, and Sarnath.',
    videoUrl: 'https://www.youtube.com/results?search_query=Varanasi+48+hours+travel+vlog',
    platform: 'youtube',
    durationLabel: '9:12',
    thumbnailUrl: '/images/dest-varanasi.jpg',
    likesCount: 164,
    createdAt: '2026-12-11T17:00:00Z',
  },
  {
    id: 'vlog-6',
    creatorName: 'Hills & Rapids',
    destinationSlug: 'rishikesh',
    destinationName: 'Rishikesh',
    title: 'Rishikesh Weekend Reel — Shivpuri Rafting & Beatles Ashram',
    description:
      'Quick visual itinerary covering Grade III rapids, river cafés in Tapovan, and sunset at Parmarth Niketan.',
    videoUrl: 'https://www.instagram.com/explore/tags/rishikeshtravel/',
    platform: 'instagram',
    durationLabel: '1:15',
    thumbnailUrl: '/images/dest-rishikesh.jpg',
    likesCount: 142,
    createdAt: '2026-12-14T16:20:00Z',
  },
];

export function detectVideoPlatform(url: string): VlogPlatform {
  const lower = url.toLowerCase();
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'youtube';
  if (lower.includes('instagram.com')) return 'instagram';
  return 'other';
}

export function extractYouTubeEmbedUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.replace('/', '').trim();
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (parsed.hostname.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}`;
      if (parsed.pathname.startsWith('/shorts/')) {
        const id = parsed.pathname.split('/shorts/')[1]?.split('/')[0];
        return id ? `https://www.youtube.com/embed/${id}` : null;
      }
      if (parsed.pathname.startsWith('/embed/')) {
        return rawUrl;
      }
    }
    return null;
  } catch {
    return null;
  }
}
