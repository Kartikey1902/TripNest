import type { AffiliateConfig } from './affiliates';

function wrapCuelinks(targetUrl: string, pubId?: string): string {
  const cleanId = pubId?.trim();
  if (!cleanId) return targetUrl;
  return `https://linksredirect.com/?pub_id=${encodeURIComponent(cleanId)}&source=linkkit&url=${encodeURIComponent(targetUrl)}`;
}

export interface StayPartnerLink {
  id: 'booking' | 'agoda' | 'makemytrip' | 'airbnb';
  label: string;
  subtitle: string;
  url: string;
  isAffiliate: boolean;
}

/**
 * Generates honest third-party accommodation search links for any destination.
 * Supports either a plain Booking.com `aid` string (backwards compatible) or a full AffiliateConfig.
 * No live prices are scraped; links fall back directly to official sites when env IDs are unset.
 */
export function getStayPartnerLinks(
  destinationName: string,
  stateName: string,
  configOrAid?: string | AffiliateConfig
): StayPartnerLink[] {
  const config: AffiliateConfig =
    typeof configOrAid === 'string' ? { bookingAid: configOrAid } : (configOrAid ?? {});

  const q = `${destinationName}, ${stateName}, India`;
  const encoded = encodeURIComponent(q);
  const shortEncoded = encodeURIComponent(destinationName);

  const aid = config.bookingAid?.trim();
  const agodaCid = config.agodaCid?.trim();
  const clId = config.cuelinksPubId?.trim();

  const bookingDirect = `https://www.booking.com/searchresults.html?ss=${encoded}${
    aid ? `&aid=${encodeURIComponent(aid)}` : ''
  }`;
  const agodaDirect = `https://www.agoda.com/search?textToSearch=${encoded}${
    agodaCid ? `&cid=${encodeURIComponent(agodaCid)}` : ''
  }`;
  const mmtDirect = `https://www.makemytrip.com/hotels/hotel-listing/?searchText=${encoded}`;
  const airbnbDirect = `https://www.airbnb.co.in/s/${shortEncoded}--India/homes`;

  return [
    {
      id: 'booking',
      label: 'Check Booking.com',
      subtitle: 'Hotels, resorts & homestays',
      url: aid ? bookingDirect : wrapCuelinks(bookingDirect, clId),
      isAffiliate: Boolean(aid || clId),
    },
    {
      id: 'agoda',
      label: 'Check Agoda',
      subtitle: 'Budget to boutique deals',
      url: agodaCid ? agodaDirect : wrapCuelinks(agodaDirect, clId),
      isAffiliate: Boolean(agodaCid || clId),
    },
    {
      id: 'makemytrip',
      label: 'Check MakeMyTrip',
      subtitle: 'Indian domestic stays & offers',
      url: wrapCuelinks(mmtDirect, clId),
      isAffiliate: Boolean(clId),
    },
    {
      id: 'airbnb',
      label: 'Browse Airbnb',
      subtitle: 'Villas, cottages & local hosts',
      url: wrapCuelinks(airbnbDirect, clId),
      isAffiliate: Boolean(clId),
    },
  ];
}
