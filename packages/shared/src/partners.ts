export interface StayPartnerLink {
  id: 'booking' | 'makemytrip' | 'airbnb';
  label: string;
  subtitle: string;
  url: string;
}

/**
 * Generates honest third-party accommodation search links for any destination.
 * No live prices are scraped; optional affiliate tags can be appended via env vars later.
 */
export function getStayPartnerLinks(
  destinationName: string,
  stateName: string,
  bookingAid?: string
): StayPartnerLink[] {
  const q = `${destinationName}, ${stateName}, India`;
  const encoded = encodeURIComponent(q);
  const shortEncoded = encodeURIComponent(destinationName);

  const aidParam = bookingAid ? `&aid=${encodeURIComponent(bookingAid)}` : '';

  return [
    {
      id: 'booking',
      label: 'Check Booking.com',
      subtitle: 'Hotels, resorts & homestays',
      url: `https://www.booking.com/searchresults.html?ss=${encoded}${aidParam}`,
    },
    {
      id: 'makemytrip',
      label: 'Check MakeMyTrip',
      subtitle: 'Indian domestic stays & deals',
      url: `https://www.makemytrip.com/hotels/hotel-listing/?searchText=${encoded}`,
    },
    {
      id: 'airbnb',
      label: 'Browse Airbnb',
      subtitle: 'Villas, cottages & local hosts',
      url: `https://www.airbnb.co.in/s/${shortEncoded}--India/homes`,
    },
  ];
}
