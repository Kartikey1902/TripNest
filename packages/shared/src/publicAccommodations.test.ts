import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildReorderedImages,
  formatAccommodationLocality,
  formatIndicativePriceRange,
  getAccommodationCategoryLabel,
  getAccommodationPriceRangeLabel,
  isAccommodationEligibleForPublic,
  isValidImagePathOrUrl,
  isValidPublicAccommodationImageUrl,
  mapPublicAccommodationImageRow,
  mapPublicAccommodationRow,
  selectPublicAccommodationCover,
  shouldClearCoverOnImageDelete,
  sortPublicAccommodationImages,
  sortPublicAccommodations,
  validateAccommodationGovernance,
} from './accommodations.ts';
import type { PublicAccommodation, PublicAccommodationImage } from './types.ts';

const ACC_ID = '11111111-2222-4aaa-8bbb-555555555555';
const DEST_ID = '22222222-3333-4bbb-8ccc-666666666666';
const IMG_ID_1 = '33333333-4444-4ccc-8ddd-777777777777';
const IMG_ID_2 = '44444444-5555-4ddd-8eee-888888888888';

function makePublicRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: ACC_ID,
    destination_id: DEST_ID,
    destination_slug: 'darjeeling',
    name: 'Pine Ridge Homestay',
    slug: 'pine-ridge-homestay',
    category: 'homestay',
    address_line: '12 Observatory Hill Road',
    locality: 'Mall Road',
    latitude: 27.041,
    longitude: 88.2663,
    description: 'Family-run hillside stay with quiet morning views.',
    amenities: ['Wi-Fi', '  Heating  ', ''],
    price_range_label: 'mid_range',
    indicative_price_min: 2500,
    indicative_price_max: 4200,
    currency: 'inr',
    booking_provider: 'Direct Property',
    external_website_url: 'https://pineridge.example.com',
    booking_url: 'https://pineridge.example.com/book',
    contact_phone: '+91-90000-00000',
    contact_email: 'hello@pineridge.example.com',
    contact_authorized: true,
    cover_image_url: 'https://images.example.com/cover.jpg',
    cover_image_source: 'Owner provided',
    is_featured: false,
    is_sponsored: false,
    is_verified: true,
    last_verified_at: '2026-12-20',
    created_at: '2026-12-20T10:00:00.000Z',
    updated_at: '2026-12-21T10:00:00.000Z',
    ...overrides,
  };
}

function makePublicImageRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: IMG_ID_1,
    accommodation_id: ACC_ID,
    image_url: 'https://images.example.com/room-1.jpg',
    caption: 'Mountain-facing room',
    source_name: 'Owner provided',
    usage_rights: 'Authorized by owner',
    display_order: 0,
    created_at: '2026-12-20T11:00:00.000Z',
    storage_path: null,
    mime_type: null,
    file_size_bytes: null,
    ...overrides,
  };
}

function makeMapped(overrides: Partial<PublicAccommodation> = {}): PublicAccommodation {
  const res = mapPublicAccommodationRow(makePublicRow());
  if (!res.ok) throw new Error(res.error);
  return { ...res.data, ...overrides };
}

test('mapPublicAccommodationRow maps valid approved public fields and strips private keys', () => {
  const res = mapPublicAccommodationRow(
    makePublicRow({
      partner_id: '99999999-9999-4999-8999-999999999999',
      verified_source: 'Internal phone call',
      internal_notes: 'Confidential margin',
      storage_path: `${ACC_ID}/${IMG_ID_1}.jpg`,
      listing_status: 'published',
      is_sample_data: false,
    })
  );

  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.data.id, ACC_ID);
  assert.equal(res.data.destinationId, DEST_ID);
  assert.equal(res.data.destinationSlug, 'darjeeling');
  assert.equal(res.data.currency, 'INR');
  assert.deepEqual(res.data.amenities, ['Wi-Fi', 'Heating']);
  assert.equal(res.data.contactPhone, '+91-90000-00000');
  assert.equal(res.data.contactEmail, 'hello@pineridge.example.com');
  assert.equal(res.data.isVerified, true);

  const keys = Object.keys(res.data);
  assert.equal(keys.length, 30);
  for (const forbidden of [
    'partnerId',
    'partner_id',
    'verifiedSource',
    'verified_source',
    'isSampleData',
    'is_sample_data',
    'listingStatus',
    'listing_status',
    'internal_notes',
    'storage_path',
    'storagePath',
  ]) {
    assert.equal(keys.includes(forbidden), false, `Forbidden key leaked: ${forbidden}`);
  }
});

test('mapPublicAccommodationRow masks unauthorized contacts and rejects ineligible rows', () => {
  const masked = mapPublicAccommodationRow(
    makePublicRow({
      contact_authorized: false,
      contact_phone: '+91-99999-99999',
      contact_email: 'private@example.com',
    })
  );
  assert.equal(masked.ok, true);
  if (masked.ok) {
    assert.equal(masked.data.contactAuthorized, false);
    assert.equal(masked.data.contactPhone, null);
    assert.equal(masked.data.contactEmail, null);
  }

  assert.equal(mapPublicAccommodationRow(makePublicRow({ is_verified: false })).ok, false);
  assert.equal(mapPublicAccommodationRow(makePublicRow({ is_verified: null })).ok, false);
  assert.equal(mapPublicAccommodationRow(makePublicRow({ is_verified: undefined })).ok, false);
  assert.equal(mapPublicAccommodationRow(makePublicRow({ listing_status: 'draft' })).ok, false);
  assert.equal(mapPublicAccommodationRow(makePublicRow({ listing_status: 'paused' })).ok, false);
  assert.equal(mapPublicAccommodationRow(makePublicRow({ listing_status: 'archived' })).ok, false);
  assert.equal(mapPublicAccommodationRow(makePublicRow({ listing_status: null })).ok, false);
  assert.equal(mapPublicAccommodationRow(makePublicRow({ is_sample_data: true })).ok, false);
  assert.equal(mapPublicAccommodationRow(makePublicRow({ is_sample_data: null })).ok, false);

  // contact_authorized must be a strict boolean (reject null, undefined, and non-booleans)
  for (const badAuth of [null, undefined, 'true', 1, {}]) {
    assert.equal(
      mapPublicAccommodationRow(
        makePublicRow({
          contact_authorized: badAuth,
          contact_phone: '+91-99999-99999',
          contact_email: 'private@example.com',
        })
      ).ok,
      false
    );
  }
});

test('mapPublicAccommodationRow rejects unsafe URLs, bad coordinates, and invalid prices', () => {
  assert.equal(
    mapPublicAccommodationRow(makePublicRow({ booking_url: 'javascript:alert(1)' })).ok,
    false
  );
  assert.equal(
    mapPublicAccommodationRow(makePublicRow({ external_website_url: '//evil.example/a' })).ok,
    false
  );
  assert.equal(
    mapPublicAccommodationRow(makePublicRow({ external_website_url: 'https://user:pass@example.com' })).ok,
    false
  );
  assert.equal(
    mapPublicAccommodationRow(makePublicRow({ cover_image_url: 'data:image/svg+xml,<svg/>' })).ok,
    false
  );
  assert.equal(mapPublicAccommodationRow(makePublicRow({ latitude: 91 })).ok, false);
  assert.equal(mapPublicAccommodationRow(makePublicRow({ longitude: -181 })).ok, false);
  assert.equal(mapPublicAccommodationRow(makePublicRow({ latitude: Number.NaN })).ok, false);
  assert.equal(mapPublicAccommodationRow(makePublicRow({ latitude: '27.04' })).ok, false);
  assert.equal(mapPublicAccommodationRow(makePublicRow({ indicative_price_min: -100 })).ok, false);
  assert.equal(mapPublicAccommodationRow(makePublicRow({ indicative_price_max: 2500.5 })).ok, false);
  assert.equal(
    mapPublicAccommodationRow(makePublicRow({ indicative_price_min: Number.NaN })).ok,
    false
  );
  assert.equal(
    mapPublicAccommodationRow(makePublicRow({ indicative_price_min: Number.POSITIVE_INFINITY })).ok,
    false
  );
  assert.equal(
    mapPublicAccommodationRow(makePublicRow({ indicative_price_max: Number.NEGATIVE_INFINITY })).ok,
    false
  );
  assert.equal(
    mapPublicAccommodationRow(
      makePublicRow({ indicative_price_min: 5000, indicative_price_max: 3000 })
    ).ok,
    false
  );
  assert.equal(mapPublicAccommodationRow(makePublicRow({ currency: 'RUPEES' })).ok, false);
  assert.equal(mapPublicAccommodationRow(makePublicRow({ last_verified_at: '2026-02-31' })).ok, false);
});

test('isValidPublicAccommodationImageUrl enforces HTTPS, approved /images/ paths, and blocks Storage/traversal', () => {
  const validUrls = [
    'https://images.example.com/room.jpg',
    'https://cdn.example.com/photo.webp?w=800&q=80',
    'https://cdn.example.com/caf%C3%A9.jpg',
    'https://cdn.example.com/save-50%25-off.jpg',
    '/images/stay-hill-cottage.jpg',
    '/images/darjeeling/room-1.avif',
  ];
  for (const url of validUrls) {
    assert.equal(isValidPublicAccommodationImageUrl(url), true, `Expected valid: ${url}`);
  }

  const invalidUrls = [
    '',
    '   ',
    'http://images.example.com/room.jpg',
    '//evil.example/a.jpg',
    '/a',
    '/admin/photo.jpg',
    '/images/',
    '/images/../secret.jpg',
    '/images/%2e%2e/secret.jpg',
    '/images/sub/%2e%2e/secret.jpg',
    '/images/sub%2f..%2fsecret.jpg',
    '/images/foo\\bar.jpg',
    '/images/has space.jpg',
    '/images/photo.jpg?token=abc',
    'https://example.com/a\\b.jpg',
    'https://example.com/%E0%A4%A',
    'https://user:pass@example.com/a.jpg',
    'https://example.com/images/../secret.jpg',
    'https://example.com/images/%2e%2e/secret.jpg',
    'https://example.com/images/sub%2f..%2fsecret.jpg',
    '/images/%252e%252e/secret.jpg',
    'https://example.com/images/%252e%252e/secret.jpg',
    'https://example.com/images/%252e./secret.jpg',
    'https://example.com/images/%252e%252e/secret%25.jpg',
    'https://example.com/images/%25252e%25252e/secret.jpg',
    'https://example.com/images/%252525252525252e%252525252525252e/secret.jpg',
    '/images/sub%252f..%252fsecret.jpg',
    'https://example.com/images/sub%252f..%252fsecret.jpg',
    'https://example.com/images/sub%252F..%252Fsecret.jpg',
    '/images/foo%255cbar.jpg',
    'https://example.com/images/foo%255cbar.jpg',
    'https://example.com/images/foo%255Cbar.jpg',
    'javascript:alert(1)',
    'data:image/svg+xml,<svg/>',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
    `/storage/v1/object/authenticated/accommodation-images/${ACC_ID}/${IMG_ID_1}.jpg`,
    `/storage/v1/object/sign/accommodation-images/${ACC_ID}/${IMG_ID_1}.jpg?token=abc`,
    `https://demo.supabase.co/storage/v1/object/authenticated/accommodation-images/${ACC_ID}/${IMG_ID_1}.jpg`,
    `https://demo.supabase.co/storage/v1/object/sign/accommodation-images/${ACC_ID}/${IMG_ID_1}.jpg?token=abc`,
    `https://demo.supabase.co/storage/v1/object/public/accommodation-images/${ACC_ID}/${IMG_ID_1}.jpg`,
    `https://demo.supabase.co/storage/v1/render/image/authenticated/accommodation-images/${ACC_ID}/${IMG_ID_1}.jpg`,
    `https://demo.supabase.co/storage/v1/%256fbject/authenticated/accommodation-images/${ACC_ID}/${IMG_ID_1}.jpg`,
    `https://demo.supabase.co/storage/v1/object/sign/%2561ccommodation-images/${ACC_ID}/${IMG_ID_1}.jpg?token=abc`,
    `/%25311111111-2222-4aaa-8bbb-555555555555/${IMG_ID_1}.jpg`,
    `https://example.com/%25311111111-2222-4aaa-8bbb-555555555555/${IMG_ID_1}.jpg`,
    `${ACC_ID}/${IMG_ID_1}.jpg`,
    `/${ACC_ID}/${IMG_ID_1}.jpg`,
  ];
  for (const url of invalidUrls) {
    assert.equal(isValidPublicAccommodationImageUrl(url), false, `Expected invalid: ${url}`);
  }

  // Confirm cover_image_url and image_url apply the strict public validator
  assert.equal(
    mapPublicAccommodationRow(makePublicRow({ cover_image_url: 'http://images.example.com/a.jpg' })).ok,
    false
  );
  assert.equal(
    mapPublicAccommodationRow(
      makePublicRow({
        cover_image_url: `https://demo.supabase.co/storage/v1/object/sign/accommodation-images/${ACC_ID}/${IMG_ID_1}.jpg?token=abc`,
      })
    ).ok,
    false
  );
  assert.equal(
    mapPublicAccommodationImageRow(
      makePublicImageRow({ image_url: 'http://images.example.com/room.jpg' })
    ).ok,
    false
  );
  assert.equal(
    mapPublicAccommodationImageRow(
      makePublicImageRow({ image_url: '/images/../secret.jpg' })
    ).ok,
    false
  );
  assert.equal(
    mapPublicAccommodationRow(
      makePublicRow({ cover_image_url: 'https://example.com/images/%252e%252e/secret.jpg' })
    ).ok,
    false
  );
  assert.equal(
    mapPublicAccommodationImageRow(
      makePublicImageRow({ image_url: 'https://example.com/images/sub%252f..%252fsecret.jpg' })
    ).ok,
    false
  );

  // Confirm Phase C's shared validator remains unchanged
  assert.equal(isValidImagePathOrUrl('/a'), true);
  assert.equal(isValidImagePathOrUrl('http://images.example.com/a.jpg'), true);
});

test('mapPublicAccommodationRow handles missing optional fields safely without inventing values', () => {
  const res = mapPublicAccommodationRow(
    makePublicRow({
      address_line: null,
      locality: '   ',
      latitude: null,
      longitude: null,
      amenities: null,
      price_range_label: null,
      indicative_price_min: null,
      indicative_price_max: null,
      currency: null,
      booking_provider: null,
      external_website_url: null,
      booking_url: null,
      contact_phone: null,
      contact_email: null,
      contact_authorized: false,
      cover_image_url: null,
      cover_image_source: null,
      last_verified_at: null,
    })
  );
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.data.addressLine, null);
  assert.equal(res.data.locality, null);
  assert.equal(res.data.latitude, null);
  assert.equal(res.data.longitude, null);
  assert.deepEqual(res.data.amenities, []);
  assert.equal(res.data.priceRangeLabel, null);
  assert.equal(res.data.indicativePriceMin, null);
  assert.equal(res.data.indicativePriceMax, null);
  assert.equal(res.data.currency, 'INR');
  assert.equal(res.data.bookingUrl, null);
  assert.equal(res.data.coverImageUrl, null);
  assert.equal(res.data.lastVerifiedAt, null);
});

test('mapPublicAccommodationImageRow accepts URL-backed images, strips private keys, and rejects any Storage metadata', () => {
  const validHttps = mapPublicAccommodationImageRow(
    makePublicImageRow({
      admin_notes: 'internal only',
      uploaded_by: '99999999-9999-4999-8999-999999999999',
      partner_id: '88888888-8888-4888-8888-888888888888',
    })
  );
  assert.equal(validHttps.ok, true);
  if (validHttps.ok) {
    assert.deepEqual(Object.keys(validHttps.data).sort(), [
      'accommodationId',
      'caption',
      'createdAt',
      'displayOrder',
      'id',
      'imageUrl',
      'sourceName',
      'usageRights',
    ]);
  }

  const validRel = mapPublicAccommodationImageRow(
    makePublicImageRow({ id: IMG_ID_2, image_url: '/images/stay-hill-cottage.jpg', caption: null })
  );
  assert.equal(validRel.ok, true);

  // Independently populated Storage metadata must fail even with a valid image_url
  const storageMetaCases: Array<Record<string, unknown>> = [
    {
      image_url: null,
      storage_path: `${ACC_ID}/${IMG_ID_1}.jpg`,
      mime_type: 'image/jpeg',
      file_size_bytes: 12345,
    },
    { storage_path: `${ACC_ID}/${IMG_ID_1}.jpg` },
    { storage_path: '' },
    { storage_path: '   ' },
    { mime_type: 'image/jpeg' },
    { mime_type: '' },
    { file_size_bytes: 12345 },
    { file_size_bytes: 0 },
  ];
  for (const overrides of storageMetaCases) {
    assert.equal(
      mapPublicAccommodationImageRow(makePublicImageRow(overrides)).ok,
      false,
      `Expected rejection for Storage metadata: ${JSON.stringify(overrides)}`
    );
  }
  assert.equal(
    mapPublicAccommodationImageRow(makePublicImageRow({ image_url: 'javascript:alert(1)' })).ok,
    false
  );
  assert.equal(mapPublicAccommodationImageRow(makePublicImageRow({ display_order: -1 })).ok, false);
});

test('mapPublicAccommodationRow and mapPublicAccommodationImageRow reject empty and malformed inputs', () => {
  for (const bad of [null, undefined, '', 42, [], {}]) {
    assert.equal(mapPublicAccommodationRow(bad).ok, false);
    assert.equal(mapPublicAccommodationImageRow(bad).ok, false);
  }
});

test('sortPublicAccommodations orders featured, then sponsored, then name deterministically', () => {
  const input = [
    makeMapped({ id: '4', slug: 'zeta', name: 'Zeta Inn', isFeatured: false, isSponsored: false }),
    makeMapped({ id: '3', slug: 'beta-s', name: 'Beta Stay', isFeatured: false, isSponsored: true }),
    makeMapped({ id: '2', slug: 'alpha-f', name: 'Alpha Lodge', isFeatured: true, isSponsored: false }),
    makeMapped({ id: '1', slug: 'omega-fs', name: 'Omega Resort', isFeatured: true, isSponsored: true }),
    makeMapped({ id: '5', slug: 'alpha-a', name: 'alpha Camp', isFeatured: false, isSponsored: false }),
    makeMapped({ id: '6', slug: 'alpha-s', name: 'Alpha Suites', isFeatured: false, isSponsored: true }),
  ];

  const sorted = sortPublicAccommodations(input);
  assert.deepEqual(
    sorted.map((item) => item.id),
    ['1', '2', '6', '3', '5', '4']
  );
  // Ensure original array was not mutated
  assert.equal(input[0].id, '4');

  // Equal-name tie-breakers: exact name code-point, slug, then id
  const ties = [
    makeMapped({ id: 'b', slug: 'pine-a', name: 'Pine Ridge', isFeatured: false, isSponsored: false }),
    makeMapped({ id: 'a', slug: 'pine-a', name: 'Pine Ridge', isFeatured: false, isSponsored: false }),
    makeMapped({ id: 'c', slug: 'pine-b', name: 'Pine Ridge', isFeatured: false, isSponsored: false }),
    makeMapped({ id: 'd', slug: 'pine-0', name: 'pine ridge', isFeatured: false, isSponsored: false }),
  ];
  const sortedTies = sortPublicAccommodations(ties);
  assert.deepEqual(
    sortedTies.map((item) => item.id),
    ['a', 'b', 'c', 'd']
  );
  assert.equal(ties[0].id, 'b');
});

test('display helpers format indicative prices, labels, locality, and safe cover selection', () => {
  assert.equal(getAccommodationCategoryLabel('boutique_stay'), 'Boutique Stay');
  assert.equal(getAccommodationPriceRangeLabel('mid_range'), 'Mid-Range');
  assert.equal(getAccommodationPriceRangeLabel(null), null);

  assert.equal(formatIndicativePriceRange(2500, 4200, 'INR'), '₹2,500 – ₹4,200 (indicative)');
  assert.equal(formatIndicativePriceRange(3000, 3000, 'INR'), '₹3,000 (indicative)');
  assert.equal(formatIndicativePriceRange(2500, null, 'INR'), 'From ₹2,500 (indicative)');
  assert.equal(formatIndicativePriceRange(null, 4200, 'INR'), 'Up to ₹4,200 (indicative)');
  assert.equal(formatIndicativePriceRange(null, null, 'INR'), null);
  assert.equal(formatIndicativePriceRange(5000, 2000, 'INR'), null);
  assert.equal(formatIndicativePriceRange(-10, 100, 'INR'), null);
  assert.equal(formatIndicativePriceRange(Number.NaN, 100, 'INR'), null);
  assert.equal(formatIndicativePriceRange(100, Number.POSITIVE_INFINITY, 'INR'), null);
  assert.equal(formatIndicativePriceRange(Number.NEGATIVE_INFINITY, 100, 'INR'), null);
  assert.equal(formatIndicativePriceRange(100, 200, 'USD'), '$100 – $200 (indicative)');
  assert.equal(formatIndicativePriceRange(100, 200, 'INVALID'), null);
  assert.equal(formatIndicativePriceRange(100, 200, '12A'), null);
  assert.equal(formatIndicativePriceRange(100, 200, ''), null);

  assert.equal(formatAccommodationLocality('  Mall Road ', '12 Road'), 'Mall Road');
  assert.equal(formatAccommodationLocality('  ', '12 Road'), '12 Road');
  assert.equal(formatAccommodationLocality(null, ' '), null);

  const imgLate: PublicAccommodationImage = {
    id: IMG_ID_2,
    accommodationId: ACC_ID,
    imageUrl: 'https://images.example.com/late.jpg',
    caption: 'Late',
    sourceName: 'Owner',
    usageRights: 'Authorized',
    displayOrder: 2,
    createdAt: '2026-12-20T12:00:00.000Z',
  };
  const imgFirst: PublicAccommodationImage = {
    id: IMG_ID_1,
    accommodationId: ACC_ID,
    imageUrl: 'https://images.example.com/first.jpg',
    caption: 'First',
    sourceName: 'Wikimedia',
    usageRights: 'CC-BY',
    displayOrder: 1,
    createdAt: '2026-12-20T11:00:00.000Z',
  };
  const imgInput = [imgLate, imgFirst];
  assert.deepEqual(
    sortPublicAccommodationImages(imgInput).map((i) => i.id),
    [IMG_ID_1, IMG_ID_2]
  );
  // Ensure sortPublicAccommodationImages does not mutate input array
  assert.equal(imgInput[0].id, IMG_ID_2);

  assert.deepEqual(
    selectPublicAccommodationCover(
      { coverImageUrl: 'https://images.example.com/cover.jpg', coverImageSource: 'Owner' },
      [imgLate, imgFirst]
    ),
    { url: 'https://images.example.com/cover.jpg', source: 'Owner', caption: null }
  );
  assert.deepEqual(
    selectPublicAccommodationCover(
      { coverImageUrl: null, coverImageSource: null },
      [imgLate, imgFirst]
    ),
    { url: 'https://images.example.com/first.jpg', source: 'Wikimedia', caption: 'First' }
  );
  // Invalid cover falls back to first valid URL-backed gallery image, skipping invalid gallery entries
  const imgBad: PublicAccommodationImage = {
    ...imgFirst,
    id: '55555555-6666-4eee-8fff-999999999999',
    displayOrder: 0,
    imageUrl: `https://demo.supabase.co/storage/v1/object/authenticated/accommodation-images/${ACC_ID}/${IMG_ID_1}.jpg`,
  };
  assert.deepEqual(
    selectPublicAccommodationCover(
      { coverImageUrl: 'http://insecure.example/cover.jpg', coverImageSource: 'Legacy' },
      [imgLate, imgBad, imgFirst]
    ),
    { url: 'https://images.example.com/first.jpg', source: 'Wikimedia', caption: 'First' }
  );
  assert.equal(
    selectPublicAccommodationCover(
      { coverImageUrl: 'javascript:alert(1)', coverImageSource: null },
      []
    ),
    null
  );
});

test('existing Phase C governance helpers remain unchanged', () => {
  assert.equal(
    isAccommodationEligibleForPublic({
      listingStatus: 'published',
      isVerified: true,
      isSampleData: false,
    }),
    true
  );
  assert.equal(
    isAccommodationEligibleForPublic({
      listingStatus: 'published',
      isVerified: true,
      isSampleData: true,
    }),
    false
  );
  assert.ok(
    validateAccommodationGovernance({
      listingStatus: 'published',
      isSampleData: true,
      isVerified: true,
      lastVerifiedAt: '2026-12-20',
    })
  );
  assert.equal(shouldClearCoverOnImageDelete('/a.jpg', '/a.jpg', ['/b.jpg']), true);
  assert.equal(shouldClearCoverOnImageDelete('/a.jpg', null, ['/b.jpg']), false);
  assert.deepEqual(
    buildReorderedImages(
      [
        { id: 'a', displayOrder: 0, createdAt: '2026-01-01T00:00:00Z' },
        { id: 'b', displayOrder: 1, createdAt: '2026-01-01T00:00:01Z' },
      ],
      1,
      0
    ),
    [
      { id: 'b', displayOrder: 0 },
      { id: 'a', displayOrder: 1 },
    ]
  );
});
