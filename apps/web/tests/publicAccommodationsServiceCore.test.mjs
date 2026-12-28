import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isValidSlug,
  mapPublicAccommodationRow,
  sortPublicAccommodations,
} from '../../../packages/shared/src/accommodations.ts';
import {
  PUBLIC_ACCOMMODATIONS_COLUMNS,
  PUBLIC_ACCOMMODATIONS_SELECT,
  PUBLIC_ACCOMMODATIONS_VIEW,
  fetchPublicAccommodationsByDestinationSlugCore,
} from '../src/lib/publicAccommodationsServiceCore.ts';

const ACC_ID_1 = '11111111-2222-4aaa-8bbb-555555555551';
const ACC_ID_2 = '11111111-2222-4aaa-8bbb-555555555552';
const ACC_ID_3 = '11111111-2222-4aaa-8bbb-555555555553';
const ACC_ID_4 = '11111111-2222-4aaa-8bbb-555555555554';
const DEST_ID = '22222222-3333-4bbb-8ccc-666666666666';

function makePublicRow(overrides = {}) {
  return {
    id: ACC_ID_1,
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
    amenities: ['Wi-Fi', 'Heating'],
    price_range_label: 'mid_range',
    indicative_price_min: 2500,
    indicative_price_max: 4200,
    currency: 'INR',
    booking_provider: 'Direct Property',
    external_website_url: 'https://pineridge.example.com',
    booking_url: 'https://pineridge.example.com/book',
    contact_phone: '+91-90000-00000',
    contact_email: 'hello@pineridge.example.com',
    contact_authorized: false,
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

function makeMockClient(responseOrFn) {
  const calls = [];
  const client = {
    from(relation) {
      return {
        select(columns) {
          return {
            async eq(column, value) {
              calls.push({ relation, columns, column, value });
              if (typeof responseOrFn === 'function') {
                return responseOrFn({ relation, columns, column, value });
              }
              return responseOrFn;
            },
          };
        },
      };
    },
  };
  return { client, calls };
}

function makeDeps(client, overrides = {}) {
  return {
    client,
    isConfigured: true,
    isValidSlug,
    mapRow: mapPublicAccommodationRow,
    sortRows: sortPublicAccommodations,
    ...overrides,
  };
}

test('PUBLIC_ACCOMMODATIONS_SELECT projects exactly the 30 approved public columns', () => {
  assert.equal(PUBLIC_ACCOMMODATIONS_VIEW, 'public_accommodations');
  assert.equal(PUBLIC_ACCOMMODATIONS_COLUMNS.length, 30);
  assert.equal(PUBLIC_ACCOMMODATIONS_SELECT.includes('*'), false);

  for (const forbidden of [
    'partner_id',
    'verified_source',
    'is_sample_data',
    'listing_status',
    'storage_path',
    'mime_type',
    'file_size_bytes',
    'internal_notes',
  ]) {
    assert.equal(
      PUBLIC_ACCOMMODATIONS_COLUMNS.includes(forbidden),
      false,
      `Forbidden column present: ${forbidden}`
    );
  }
});

test('queries only public_accommodations by normalized destination_slug and maps/sorts deterministically', async () => {
  const { client, calls } = makeMockClient({
    data: [
      makePublicRow({
        id: ACC_ID_1,
        slug: 'zeta-inn',
        name: 'Zeta Inn',
        is_featured: false,
        is_sponsored: false,
        partner_id: '99999999-9999-4999-8999-999999999999',
        verified_source: 'Private phone note',
        contact_authorized: false,
        contact_phone: '+91-99999-99999',
        contact_email: 'private@example.com',
      }),
      makePublicRow({
        id: ACC_ID_2,
        slug: 'alpha-sponsored',
        name: 'Alpha Sponsored',
        is_featured: false,
        is_sponsored: true,
      }),
      makePublicRow({
        id: ACC_ID_3,
        slug: 'beta-featured',
        name: 'Beta Featured',
        is_featured: true,
        is_sponsored: false,
        contact_authorized: true,
        contact_phone: '+91-90000-00001',
        contact_email: 'stay@betafeatured.example.com',
      }),
      makePublicRow({
        id: ACC_ID_4,
        slug: 'gamma-featured-sponsored',
        name: 'Gamma Featured Sponsored',
        is_featured: true,
        is_sponsored: true,
      }),
    ],
    error: null,
  });

  const result = await fetchPublicAccommodationsByDestinationSlugCore(
    '  Darjeeling  ',
    makeDeps(client)
  );

  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], {
    relation: 'public_accommodations',
    columns: PUBLIC_ACCOMMODATIONS_SELECT,
    column: 'destination_slug',
    value: 'darjeeling',
  });

  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.skippedRowCount, 0);
  assert.deepEqual(
    result.data.map((item) => item.id),
    [ACC_ID_4, ACC_ID_3, ACC_ID_2, ACC_ID_1]
  );

  // Contact masking and private-key stripping preserved through shared mapper
  const zeta = result.data.find((item) => item.id === ACC_ID_1);
  assert.ok(zeta);
  assert.equal(zeta.contactPhone, null);
  assert.equal(zeta.contactEmail, null);
  assert.equal('partner_id' in zeta, false);
  assert.equal('verified_source' in zeta, false);

  const beta = result.data.find((item) => item.id === ACC_ID_3);
  assert.ok(beta);
  assert.equal(beta.contactPhone, '+91-90000-00001');
  assert.equal(beta.contactEmail, 'stay@betafeatured.example.com');
});

test('returns empty data array cleanly when public_accommodations has no matching rows', async () => {
  const { client, calls } = makeMockClient({ data: [], error: null });

  const result = await fetchPublicAccommodationsByDestinationSlugCore(
    'kalimpong',
    makeDeps(client)
  );

  assert.equal(calls.length, 1);
  assert.equal(calls[0].relation, 'public_accommodations');
  assert.equal(calls[0].column, 'destination_slug');
  assert.equal(calls[0].value, 'kalimpong');
  assert.deepEqual(result, { ok: true, data: [], skippedRowCount: 0 });
});

test('surfaces Supabase query errors explicitly instead of returning empty results', async () => {
  const { client } = makeMockClient({
    data: null,
    error: { message: 'permission denied for view public_accommodations' },
  });

  const result = await fetchPublicAccommodationsByDestinationSlugCore(
    'darjeeling',
    makeDeps(client)
  );

  assert.deepEqual(result, {
    ok: false,
    code: 'query_error',
    error: 'permission denied for view public_accommodations',
  });
});

test('surfaces blank error objects and thrown exceptions explicitly', async () => {
  const blankErr = makeMockClient({ data: null, error: { message: '   ' } });
  const blankRes = await fetchPublicAccommodationsByDestinationSlugCore(
    'darjeeling',
    makeDeps(blankErr.client)
  );
  assert.deepEqual(blankRes, {
    ok: false,
    code: 'query_error',
    error: 'Failed to load public accommodations.',
  });

  const thrownErr = makeMockClient(() => {
    throw new Error('Network request failed');
  });
  const thrownRes = await fetchPublicAccommodationsByDestinationSlugCore(
    'darjeeling',
    makeDeps(thrownErr.client)
  );
  assert.deepEqual(thrownRes, {
    ok: false,
    code: 'query_error',
    error: 'Network request failed',
  });

  const nonErrorThrow = makeMockClient(() => {
    throw 'unexpected string failure';
  });
  const nonErrorRes = await fetchPublicAccommodationsByDestinationSlugCore(
    'darjeeling',
    makeDeps(nonErrorThrow.client)
  );
  assert.deepEqual(nonErrorRes, {
    ok: false,
    code: 'query_error',
    error: 'Failed to load public accommodations.',
  });
});

test('returns not_configured without querying when Supabase client is unavailable', async () => {
  const nullClientRes = await fetchPublicAccommodationsByDestinationSlugCore(
    'darjeeling',
    makeDeps(null)
  );
  assert.equal(nullClientRes.ok, false);
  if (!nullClientRes.ok) {
    assert.equal(nullClientRes.code, 'not_configured');
  }

  const { client, calls } = makeMockClient({ data: [], error: null });
  const disabledRes = await fetchPublicAccommodationsByDestinationSlugCore(
    'darjeeling',
    makeDeps(client, { isConfigured: false })
  );
  assert.equal(calls.length, 0);
  assert.equal(disabledRes.ok, false);
  if (!disabledRes.ok) {
    assert.equal(disabledRes.code, 'not_configured');
  }
});

test('rejects invalid destination slugs before querying', async () => {
  const { client, calls } = makeMockClient({ data: [], error: null });

  for (const badSlug of ['', '   ', '../etc', 'darjeeling!', 'bad/slug', 'darjeeling--hills']) {
    const res = await fetchPublicAccommodationsByDestinationSlugCore(badSlug, makeDeps(client));
    assert.equal(res.ok, false, `Expected invalid slug rejection: ${JSON.stringify(badSlug)}`);
    if (!res.ok) {
      assert.equal(res.code, 'invalid_destination_slug');
    }
  }
  assert.equal(calls.length, 0);
});

test('rejects non-array data payloads explicitly as invalid_response', async () => {
  for (const badData of [null, undefined, {}, '[]', 42]) {
    const { client } = makeMockClient({ data: badData, error: null });
    const res = await fetchPublicAccommodationsByDestinationSlugCore(
      'darjeeling',
      makeDeps(client)
    );
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.code, 'invalid_response');
    }
  }
});

test('skips ineligible, unsafe-URL, malformed, and wrong-destination rows while keeping valid rows', async () => {
  const { client } = makeMockClient({
    data: [
      makePublicRow({ id: ACC_ID_1, slug: 'valid-stay', name: 'Valid Stay' }),
      makePublicRow({ id: ACC_ID_2, slug: 'unverified-stay', is_verified: false }),
      makePublicRow({ id: ACC_ID_3, slug: 'wrong-dest', destination_slug: 'gangtok' }),
      makePublicRow({
        id: ACC_ID_4,
        slug: 'bad-cover',
        cover_image_url: 'https://example.com/images/%252e%252e/secret.jpg',
      }),
      makePublicRow({ id: 'not-a-uuid', slug: 'bad-id' }),
      makePublicRow({ id: ACC_ID_2, slug: 'sample-stay', is_sample_data: true }),
    ],
    error: null,
  });

  const res = await fetchPublicAccommodationsByDestinationSlugCore(
    'darjeeling',
    makeDeps(client)
  );

  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.skippedRowCount, 5);
  assert.deepEqual(
    res.data.map((item) => item.slug),
    ['valid-stay']
  );
});
