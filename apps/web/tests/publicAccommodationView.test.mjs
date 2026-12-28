import assert from 'node:assert/strict';
import test from 'node:test';
import { isValidHttpUrl } from '../../../packages/shared/src/accommodations.ts';
import {
  formatVerifiedDate,
  getAuthorizedContactLinks,
  getPublicAccommodationActionLinks,
  getScopedSectionState,
  getVisibleAmenities,
  resolvePublicAccommodationsViewState,
} from '../src/lib/publicAccommodationView.ts';

function makePublicAccommodation(overrides = {}) {
  return {
    id: '11111111-2222-4aaa-8bbb-555555555551',
    destinationId: '22222222-3333-4bbb-8ccc-666666666666',
    destinationSlug: 'darjeeling',
    name: 'Pine Ridge Homestay',
    slug: 'pine-ridge-homestay',
    category: 'homestay',
    addressLine: '12 Observatory Hill Road',
    locality: 'Mall Road',
    latitude: 27.041,
    longitude: 88.2663,
    description: 'Family-run hillside stay with quiet morning views.',
    amenities: ['Wi-Fi', 'Heating'],
    priceRangeLabel: 'mid_range',
    indicativePriceMin: 2500,
    indicativePriceMax: 4200,
    currency: 'INR',
    bookingProvider: 'Direct Property',
    externalWebsiteUrl: 'https://pineridge.example.com',
    bookingUrl: 'https://pineridge.example.com/book',
    contactPhone: '+91-90000-00000',
    contactEmail: 'hello@pineridge.example.com',
    contactAuthorized: false,
    coverImageUrl: 'https://images.example.com/cover.jpg',
    coverImageSource: 'Owner provided',
    isFeatured: false,
    isSponsored: false,
    isVerified: true,
    lastVerifiedAt: '2026-12-20',
    createdAt: '2026-12-20T10:00:00.000Z',
    updatedAt: '2026-12-21T10:00:00.000Z',
    ...overrides,
  };
}

test('resolvePublicAccommodationsViewState keeps error, empty, and ready strictly distinct', () => {
  const ready = resolvePublicAccommodationsViewState(
    { ok: true, data: [makePublicAccommodation()], skippedRowCount: 0 },
    'Darjeeling'
  );
  assert.equal(ready.status, 'ready');
  if (ready.status === 'ready') {
    assert.equal(ready.items.length, 1);
    assert.equal(ready.skippedRowCount, 0);
  }

  const empty = resolvePublicAccommodationsViewState(
    { ok: true, data: [], skippedRowCount: 0 },
    'Darjeeling'
  );
  assert.deepEqual(empty, { status: 'empty', skippedRowCount: 0 });

  const queryErr = resolvePublicAccommodationsViewState(
    { ok: false, code: 'query_error', error: 'permission denied for relation ...' },
    'Darjeeling'
  );
  assert.equal(queryErr.status, 'error');
  if (queryErr.status === 'error') {
    assert.equal(queryErr.canRetry, true);
    assert.equal(queryErr.message.includes('permission denied'), false);
    assert.equal(queryErr.message.toLowerCase().includes('no stays'), false);
  }

  const responseErr = resolvePublicAccommodationsViewState(
    { ok: false, code: 'invalid_response', error: 'bad shape' },
    'Darjeeling'
  );
  assert.equal(responseErr.status, 'error');
  if (responseErr.status === 'error') {
    assert.equal(responseErr.canRetry, true);
  }

  const notConfigured = resolvePublicAccommodationsViewState(
    { ok: false, code: 'not_configured', error: 'Supabase missing' },
    'Darjeeling'
  );
  assert.equal(notConfigured.status, 'error');
  if (notConfigured.status === 'error') {
    assert.equal(notConfigured.canRetry, false);
  }

  const invalidSlug = resolvePublicAccommodationsViewState(
    { ok: false, code: 'invalid_destination_slug', error: 'bad slug' },
    'Darjeeling'
  );
  assert.equal(invalidSlug.status, 'error');
  if (invalidSlug.status === 'error') {
    assert.equal(invalidSlug.canRetry, false);
  }
});

test('formatVerifiedDate formats valid YYYY-MM-DD dates in UTC and rejects invalid values', () => {
  assert.equal(formatVerifiedDate('2026-12-20'), '20 Dec 2026');
  assert.equal(formatVerifiedDate('2026-01-01'), '1 Jan 2026');
  assert.equal(formatVerifiedDate('2026-02-31'), null);
  assert.equal(formatVerifiedDate('2026-12-20T10:00:00Z'), null);
  assert.equal(formatVerifiedDate(null), null);
});

test('getAuthorizedContactLinks hides unauthorized contacts and validates tel/mailto hrefs', () => {
  assert.deepEqual(
    getAuthorizedContactLinks({
      contactAuthorized: false,
      contactPhone: '+91-90000-00000',
      contactEmail: 'private@example.com',
    }),
    { phone: null, email: null }
  );

  assert.deepEqual(
    getAuthorizedContactLinks({
      contactAuthorized: true,
      contactPhone: '+91 (900) 00-00000',
      contactEmail: 'hello@pineridge.example.com',
    }),
    {
      phone: { display: '+91 (900) 00-00000', href: 'tel:+919000000000' },
      email: { display: 'hello@pineridge.example.com', href: 'mailto:hello@pineridge.example.com' },
    }
  );

  assert.deepEqual(
    getAuthorizedContactLinks({
      contactAuthorized: true,
      contactPhone: 'Ask at reception',
      contactEmail: 'not-an-email',
    }),
    {
      phone: { display: 'Ask at reception', href: null },
      email: { display: 'not-an-email', href: null },
    }
  );
});

test('getPublicAccommodationActionLinks validates URLs, avoids duplicate links, and marks sponsored rel', () => {
  const unsponsored = getPublicAccommodationActionLinks(
    {
      bookingUrl: 'https://pineridge.example.com/book',
      bookingProvider: 'Direct Property',
      externalWebsiteUrl: 'https://pineridge.example.com',
      isSponsored: false,
    },
    isValidHttpUrl
  );
  assert.deepEqual(unsponsored, [
    {
      kind: 'booking',
      label: 'Book via Direct Property',
      href: 'https://pineridge.example.com/book',
      rel: 'noopener noreferrer',
    },
    {
      kind: 'website',
      label: 'Website',
      href: 'https://pineridge.example.com',
      rel: 'noopener noreferrer',
    },
  ]);

  const sponsored = getPublicAccommodationActionLinks(
    {
      bookingUrl: 'https://pineridge.example.com',
      bookingProvider: null,
      externalWebsiteUrl: 'https://pineridge.example.com',
      isSponsored: true,
    },
    isValidHttpUrl
  );
  assert.deepEqual(sponsored, [
    {
      kind: 'booking',
      label: 'Booking Link',
      href: 'https://pineridge.example.com',
      rel: 'noopener noreferrer sponsored',
    },
  ]);

  const unsafe = getPublicAccommodationActionLinks(
    {
      bookingUrl: 'javascript:alert(1)',
      bookingProvider: 'Evil',
      externalWebsiteUrl: '//evil.example/site',
      isSponsored: false,
    },
    isValidHttpUrl
  );
  assert.deepEqual(unsafe, []);
});

test('getVisibleAmenities trims blanks and reports hidden count accurately', () => {
  assert.deepEqual(
    getVisibleAmenities(['Wi-Fi', '  ', 'Heating', 'Breakfast', 'Parking', 'Garden', 'Tea', 'Balcony'], 6),
    {
      visible: ['Wi-Fi', 'Heating', 'Breakfast', 'Parking', 'Garden', 'Tea'],
      hiddenCount: 1,
    }
  );
  assert.deepEqual(getVisibleAmenities(['Wi-Fi'], 6), {
    visible: ['Wi-Fi'],
    hiddenCount: 0,
  });
});

test('getScopedSectionState returns loading when stored state belongs to a different destination slug', () => {
  const darjeelingReady = {
    destinationSlug: 'darjeeling',
    state: {
      status: 'ready',
      items: [makePublicAccommodation({ destinationSlug: 'darjeeling' })],
      skippedRowCount: 0,
    },
  };
  const darjeelingError = {
    destinationSlug: 'darjeeling',
    state: {
      status: 'error',
      message: 'Failed',
      canRetry: true,
    },
  };
  const darjeelingEmpty = {
    destinationSlug: 'darjeeling',
    state: {
      status: 'empty',
      skippedRowCount: 0,
    },
  };

  // Initial mount before effect runs
  assert.deepEqual(getScopedSectionState(null, 'darjeeling'), { status: 'loading' });
  // Active slug matches stored state
  assert.equal(getScopedSectionState(darjeelingReady, 'darjeeling'), darjeelingReady.state);
  // Client-side navigation to another slug must never leak prior cards, errors, or empty state
  assert.deepEqual(getScopedSectionState(darjeelingReady, 'gangtok'), { status: 'loading' });
  assert.deepEqual(getScopedSectionState(darjeelingError, 'gangtok'), { status: 'loading' });
  assert.deepEqual(getScopedSectionState(darjeelingEmpty, 'gangtok'), { status: 'loading' });
});
