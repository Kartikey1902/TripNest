import type { AffiliateConfig } from '@tripnest/shared';

export const WEB_AFFILIATE_CONFIG: AffiliateConfig = {
  bookingAid: process.env.NEXT_PUBLIC_BOOKING_AID,
  cuelinksPubId: process.env.NEXT_PUBLIC_CUELINKS_PUB_ID,
  agodaCid: process.env.NEXT_PUBLIC_AGODA_CID,
  redbusAffiliateUrl: process.env.NEXT_PUBLIC_REDBUS_AFFILIATE_URL,
};
