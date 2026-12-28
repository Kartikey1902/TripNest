export type TravelStyle =
  | 'budget'
  | 'balanced'
  | 'comfort'
  | 'luxury'
  | 'adventure'
  | 'nature'
  | 'heritage'
  | 'spiritual'
  | 'weekend';

export type TripPace = 'relaxed' | 'moderate' | 'packed';

export type PublishedStatus = 'draft' | 'published' | 'archived';

export type ExpenseCategory =
  | 'transport'
  | 'accommodation'
  | 'food'
  | 'local_travel'
  | 'activities'
  | 'other';

export interface Country {
  id: string;
  countryName: string;
  countryCode: string;
}

export interface StateRegion {
  id: string;
  countryId: string;
  stateName: string;
  stateCode: string;
  region: string;
  tagline: string;
  description: string;
  heroImage: string;
}

export interface Category {
  id: string;
  categoryName: string;
  slug: string;
  description: string;
}

export interface Attraction {
  id: string;
  destinationId: string;
  name: string;
  description: string;
  category: string;
  visitDurationHours: number;
  latitude: number;
  longitude: number;
  entryFeeEstimate: number;
  bestTimeOfDay: 'morning' | 'afternoon' | 'evening' | 'anytime';
  isHiddenGem: boolean;
}

export interface DestinationImage {
  id: string;
  destinationId: string;
  imageUrl: string;
  caption: string;
  displayOrder: number;
  sourceName: string;
  usageRights: string;
}

export interface Destination {
  id: string;
  stateId: string;
  stateCode: string;
  stateName: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  bestTime: string;
  bestMonths: number[];
  budgetMin: number; // Per person indicative total in INR
  budgetMax: number; // Per person indicative total in INR
  recommendedDaysMin: number;
  recommendedDaysMax: number;
  latitude: number;
  longitude: number;
  coverImage: string;
  coverImageSource: string;
  travelTips: string[];
  permitsInfo?: string;
  officialSourceUrl?: string;
  lastCheckedAt: string;
  travelStyles: TravelStyle[];
  nearestHub: string;
  isFeatured: boolean;
  isHiddenGem: boolean;
  publishedStatus: PublishedStatus;
  attractions: Attraction[];
  images?: DestinationImage[];
}

export interface DestinationFilters {
  query?: string;
  stateCode?: string;
  categorySlug?: string;
  travelStyle?: TravelStyle | '';
  maxBudget?: number | null;
  maxDays?: number | null;
  hiddenGemsOnly?: boolean;
  sortBy?: 'featured' | 'budget_asc' | 'budget_desc' | 'duration_asc' | 'name_asc';
  includeUnpublished?: boolean;
}

export interface PlannerInput {
  destinationSlug: string;
  startLocation: string;
  durationDays: number;
  travellerCount: number;
  totalBudget: number; // Total trip budget for all travellers in INR
  travelStyle: TravelStyle;
  pace: TripPace;
  startDate?: string;
  tripName?: string;
  includeHiddenGems?: boolean;
}

export interface ItineraryItem {
  id: string;
  dayNumber: number;
  attractionId?: string | null;
  activityTitle: string;
  description: string;
  timeSlot: 'Morning' | 'Afternoon' | 'Evening';
  estimatedCost: number; // Total for all travellers in INR
  sequenceNumber: number;
  latitude?: number;
  longitude?: number;
  notes?: string;
}

export interface ExpenseEstimate {
  id: string;
  category: ExpenseCategory;
  label: string;
  estimatedAmount: number; // Total for all travellers in INR
  perPersonAmount: number;
  notes: string;
}

export type BudgetStatus = 'tight' | 'balanced' | 'comfortable';

export interface GeneratedTripPlan {
  tripName: string;
  destination: Destination;
  startLocation: string;
  durationDays: number;
  travellerCount: number;
  startDate?: string;
  endDate?: string;
  travelStyle: TravelStyle;
  pace: TripPace;
  userBudget: number;
  estimatedTotal: number;
  estimatedPerPerson: number;
  budgetDifference: number; // userBudget - estimatedTotal
  budgetStatus: BudgetStatus;
  itinerary: ItineraryItem[];
  expenses: ExpenseEstimate[];
  assumptions: string[];
  suggestions: string[];
  disclaimer: string;
  generatedAt: string;
  engineMode: 'deterministic_rules';
}

export interface SavedTrip {
  id: string;
  userId?: string;
  tripName: string;
  startLocation: string;
  destinationId: string;
  destinationSlug: string;
  destinationName: string;
  stateName: string;
  startDate?: string;
  endDate?: string;
  durationDays: number;
  travellerCount: number;
  budget: number;
  estimatedTotal: number;
  travelStyle: TravelStyle;
  pace: TripPace;
  notes?: string;
  isShared: boolean;
  shareSlug: string;
  itinerary: ItineraryItem[];
  expenses: ExpenseEstimate[];
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  profileImage?: string;
  preferredTravelStyle: TravelStyle;
  preferredBudgetTier: 'budget' | 'moderate' | 'premium';
  homeCity: string;
  isAdmin?: boolean;
  adminRole?: 'admin' | 'editor' | null;
}

export interface AdminMutationResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface AdminAuditLogEntry {
  id: string;
  adminUserId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface FeedbackPost {
  id: string;
  userId?: string;
  authorName: string;
  destinationSlug: string;
  destinationName: string;
  rating: number; // 1–5
  title: string;
  message: string;
  tripMonth?: string;
  createdAt: string;
}

export type VlogPlatform = 'youtube' | 'instagram' | 'other';

export interface TravelVlog {
  id: string;
  userId?: string;
  creatorName: string;
  destinationSlug: string;
  destinationName: string;
  title: string;
  description: string;
  videoUrl: string;
  platform: VlogPlatform;
  durationLabel: string;
  thumbnailUrl: string;
  likesCount: number;
  createdAt: string;
}

// ============================================================================
// Phase C: Partners & Accommodations (no affiliate commissions/payments yet)
// ============================================================================

export type PartnerType =
  | 'ota'
  | 'direct_hotel'
  | 'direct_homestay'
  | 'resort'
  | 'tour_operator'
  | 'activity_provider'
  | 'local_business';

export type PartnerStatus = 'draft' | 'active' | 'paused' | 'archived';

export interface PartnerRecord {
  id: string;
  name: string;
  slug: string;
  partnerType: PartnerType;
  websiteUrl?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  status: PartnerStatus;
  notes?: string;
  isSampleData: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AccommodationCategory =
  | 'hotel'
  | 'homestay'
  | 'resort'
  | 'guesthouse'
  | 'hostel'
  | 'boutique_stay'
  | 'eco_lodge'
  | 'camp';

export type AccommodationStatus = 'draft' | 'published' | 'paused' | 'archived';

export type AccommodationPriceRange = 'budget' | 'mid_range' | 'boutique' | 'luxury';

export interface Accommodation {
  id: string;
  destinationId: string;
  partnerId?: string | null;
  name: string;
  slug: string;
  category: AccommodationCategory;
  addressLine?: string;
  locality?: string;
  latitude?: number | null;
  longitude?: number | null;
  description: string;
  amenities: string[];
  priceRangeLabel?: AccommodationPriceRange | null;
  indicativePriceMin?: number | null;
  indicativePriceMax?: number | null;
  currency: string;
  bookingProvider?: string;
  externalWebsiteUrl?: string;
  bookingUrl?: string;
  contactPhone?: string;
  contactEmail?: string;
  contactAuthorized: boolean;
  coverImageUrl?: string;
  coverImageSource?: string;
  listingStatus: AccommodationStatus;
  isFeatured: boolean;
  isSponsored: boolean;
  isVerified: boolean;
  isSampleData: boolean;
  lastVerifiedAt?: string | null;
  verifiedSource?: string;
  createdAt: string;
  updatedAt: string;
}

export type AccommodationImageMimeType =
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp'
  | 'image/avif';

export type AccommodationImageExtension = 'jpg' | 'png' | 'webp' | 'avif';

export interface AccommodationImageBase {
  id: string;
  accommodationId: string;
  caption: string;
  sourceName: string;
  usageRights: string;
  displayOrder: number;
  createdAt: string;
  updatedAt?: string;
}

export interface ExternalAccommodationImage extends AccommodationImageBase {
  sourceType: 'url';
  imageUrl: string;
  storagePath: null;
  mimeType: null;
  fileSizeBytes: null;
}

export interface StorageAccommodationImage extends AccommodationImageBase {
  sourceType: 'storage';
  imageUrl: null;
  storagePath: string;
  mimeType: AccommodationImageMimeType;
  fileSizeBytes: number;
}

export type AccommodationImage = ExternalAccommodationImage | StorageAccommodationImage;

// ============================================================================
// Phase D: Public Read-Only Accommodation Contract (URL-backed images only)
// Mirrors public.public_accommodations — never includes partner_id,
// verified_source, is_sample_data, listing_status, or private Storage metadata.
// ============================================================================

export interface PublicAccommodation {
  id: string;
  destinationId: string;
  destinationSlug: string;
  name: string;
  slug: string;
  category: AccommodationCategory;
  addressLine: string | null;
  locality: string | null;
  latitude: number | null;
  longitude: number | null;
  description: string;
  amenities: string[];
  priceRangeLabel: AccommodationPriceRange | null;
  indicativePriceMin: number | null;
  indicativePriceMax: number | null;
  currency: string;
  bookingProvider: string | null;
  externalWebsiteUrl: string | null;
  bookingUrl: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  contactAuthorized: boolean;
  coverImageUrl: string | null;
  coverImageSource: string | null;
  isFeatured: boolean;
  isSponsored: boolean;
  isVerified: true;
  lastVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublicAccommodationImage {
  id: string;
  accommodationId: string;
  imageUrl: string;
  caption: string | null;
  sourceName: string;
  usageRights: string;
  displayOrder: number;
  createdAt: string;
}

export interface PublicImageSelection {
  url: string;
  source: string | null;
  caption: string | null;
}
