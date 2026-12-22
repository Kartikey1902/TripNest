import type { AffiliateConfig } from '@tripnest/shared';

export const MOBILE_AFFILIATE_CONFIG: AffiliateConfig = {
  bookingAid: process.env.EXPO_PUBLIC_BOOKING_AID,
  cuelinksPubId: process.env.EXPO_PUBLIC_CUELINKS_PUB_ID,
  agodaCid: process.env.EXPO_PUBLIC_AGODA_CID,
  redbusAffiliateUrl: process.env.EXPO_PUBLIC_REDBUS_AFFILIATE_URL,
};
