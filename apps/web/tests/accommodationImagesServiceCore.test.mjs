import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACCOMMODATION_IMAGES_BUCKET,
  DEFAULT_SIGNED_URL_TTL_SECONDS,
  MAX_ACCOMMODATION_IMAGE_BYTES,
  createAccommodationImageSignedUrlsCore,
  deleteAccommodationImageCore,
  mapAccommodationImageRowStrict,
  queueManualOrphanStorageCleanupCore,
  uploadAccommodationImageCore,
} from '../src/lib/accommodationImagesServiceCore.ts';

const ACC_ID = '11111111-2222-4aaa-8bbb-555555555555';
const OBJ_PATH = `${ACC_ID}/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee.png`;

test('mapAccommodationImageRowStrict maps valid URL and Storage rows and rejects invalid combinations', () => {
  const urlImg = mapAccommodationImageRowStrict({
    id: 'i1',
    accommodation_id: ACC_ID,
    image_url: '/images/stay.jpg',
    storage_path: null,
    mime_type: null,
    file_size_bytes: null,
    caption: 'View',
    source_name: 'Owner',
    usage_rights: 'Authorized',
    display_order: 0,
    created_at: '2026-12-27T00:00:00Z',
  });
  assert.equal(urlImg.sourceType, 'url');
  assert.equal(urlImg.imageUrl, '/images/stay.jpg');
  assert.equal(urlImg.storagePath, null);

  const storageImg = mapAccommodationImageRowStrict({
    id: 'i2',
    accommodation_id: ACC_ID,
    image_url: null,
    storage_path: OBJ_PATH,
    mime_type: 'image/png',
    file_size_bytes: 2048,
    caption: 'Room',
    source_name: 'Owner',
    usage_rights: 'Authorized',
    display_order: 1,
    created_at: '2026-12-27T00:01:00Z',
  });
  assert.equal(storageImg.sourceType, 'storage');
  assert.equal(storageImg.imageUrl, null);
  assert.equal(storageImg.storagePath, OBJ_PATH);

  // Both sources set -> throw
  assert.throws(() =>
    mapAccommodationImageRowStrict({
      id: 'bad1',
      accommodation_id: ACC_ID,
      image_url: '/images/a.jpg',
      storage_path: OBJ_PATH,
      mime_type: 'image/png',
      file_size_bytes: 2048,
      display_order: 0,
    }),
    /both image_url and storage_path/
  );
  // Neither source set -> throw
  assert.throws(() =>
    mapAccommodationImageRowStrict({
      id: 'bad2',
      accommodation_id: ACC_ID,
      image_url: null,
      storage_path: null,
      display_order: 0,
    }),
    /neither image_url nor storage_path/
  );
  // URL row with stray mime_type -> throw
  assert.throws(() =>
    mapAccommodationImageRowStrict({
      id: 'bad3',
      accommodation_id: ACC_ID,
      image_url: '/images/a.jpg',
      mime_type: 'image/jpeg',
      display_order: 0,
    }),
    /storage metadata must be null/
  );
  // Storage row with bad file_size_bytes (0 or > 5 MiB) -> throw
  assert.throws(() =>
    mapAccommodationImageRowStrict({
      id: 'bad4',
      accommodation_id: ACC_ID,
      storage_path: OBJ_PATH,
      mime_type: 'image/png',
      file_size_bytes: 0,
      display_order: 0,
    })
  );
  assert.throws(() =>
    mapAccommodationImageRowStrict({
      id: 'bad5',
      accommodation_id: ACC_ID,
      storage_path: OBJ_PATH,
      mime_type: 'image/png',
      file_size_bytes: MAX_ACCOMMODATION_IMAGE_BYTES + 1,
      display_order: 0,
    })
  );
  // Non-canonical/unsafe storage path -> throw
  assert.throws(() =>
    mapAccommodationImageRowStrict({
      id: 'bad6',
      accommodation_id: ACC_ID,
      storage_path: `${ACC_ID}/../escape.png`,
      mime_type: 'image/png',
      file_size_bytes: 1024,
      display_order: 0,
    })
  );
  // Storage folder UUID mismatch -> throw
  assert.throws(() =>
    mapAccommodationImageRowStrict({
      id: 'bad7',
      accommodation_id: '99999999-2222-4aaa-8bbb-555555555555',
      storage_path: OBJ_PATH,
      mime_type: 'image/png',
      file_size_bytes: 1024,
      display_order: 0,
    })
  );
  // MIME / extension mismatch -> throw
  assert.throws(() =>
    mapAccommodationImageRowStrict({
      id: 'bad8',
      accommodation_id: ACC_ID,
      storage_path: OBJ_PATH,
      mime_type: 'image/jpeg',
      file_size_bytes: 1024,
      display_order: 0,
    })
  );
  // Invalid display_order (negative, fractional, NaN, non-numeric string) -> throw
  for (const badOrder of [-1, 1.5, Number.NaN, 'abc', null]) {
    assert.throws(() =>
      mapAccommodationImageRowStrict({
        id: 'bad-order',
        accommodation_id: ACC_ID,
        image_url: '/images/a.jpg',
        display_order: badOrder,
      })
    );
  }
});

test('uploadAccommodationImageCore rejects oversized/empty declared size before reading bytes or fetching', async () => {
  for (const badSize of [0, MAX_ACCOMMODATION_IMAGE_BYTES + 1]) {
    let readCalled = false;
    let fetchCalled = false;
    const fakeFile = {
      name: 'huge.png',
      type: 'image/png',
      size: badSize,
      arrayBuffer: async () => {
        readCalled = true;
        return new ArrayBuffer(0);
      },
    };
    const res = await uploadAccommodationImageCore(
      {
        accommodationId: ACC_ID,
        file: fakeFile,
        caption: '',
        sourceName: 'Owner',
        usageRights: 'Authorized',
        displayOrder: 0,
      },
      {
        edgeFunctionUrl: 'https://example.supabase.co/functions/v1/upload-accommodation-image',
        getAccessToken: async () => 'tok',
        validateFileBytes: () => ({ ok: true }),
        validateMetadata: () => null,
        fetchImpl: async () => {
          fetchCalled = true;
          return new Response('{}');
        },
      }
    );
    assert.equal(res.ok, false);
    assert.equal(readCalled, false, `Expected arrayBuffer not called for size=${badSize}`);
    assert.equal(fetchCalled, false, `Expected fetch not called for size=${badSize}`);
  }
});

test('uploadAccommodationImageCore pre-validates client bytes and posts to Edge Function', async () => {
  let calledFetch = false;
  const badRes = await uploadAccommodationImageCore(
    {
      accommodationId: ACC_ID,
      file: new File([new Uint8Array([1, 2, 3])], 'bad.jpg', { type: 'image/jpeg' }),
      caption: '',
      sourceName: 'Owner',
      usageRights: 'Authorized',
      displayOrder: 0,
    },
    {
      edgeFunctionUrl: 'https://example.supabase.co/functions/v1/upload-accommodation-image',
      getAccessToken: async () => 'tok',
      validateFileBytes: () => ({ ok: false, error: 'Bad signature' }),
      validateMetadata: () => null,
      fetchImpl: async () => {
        calledFetch = true;
        return new Response('{}');
      },
    }
  );
  assert.equal(badRes.ok, false);
  assert.equal(badRes.error, 'Bad signature');
  assert.equal(calledFetch, false);

  const okRes = await uploadAccommodationImageCore(
    {
      accommodationId: ACC_ID,
      file: new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'room.png', { type: 'image/png' }),
      caption: 'Room',
      sourceName: 'Owner',
      usageRights: 'Authorized',
      displayOrder: 1,
    },
    {
      edgeFunctionUrl: 'https://example.supabase.co/functions/v1/upload-accommodation-image',
      getAccessToken: async () => 'tok-123',
      validateFileBytes: () => ({ ok: true }),
      validateMetadata: () => null,
      fetchImpl: async (url, init) => {
        assert.equal(String(url), 'https://example.supabase.co/functions/v1/upload-accommodation-image');
        assert.equal(init?.headers?.Authorization, 'Bearer tok-123');
        return new Response(
          JSON.stringify({
            image: {
              id: 'img-99',
              accommodation_id: ACC_ID,
              image_url: null,
              storage_path: OBJ_PATH,
              mime_type: 'image/png',
              file_size_bytes: 4,
              caption: 'Room',
              source_name: 'Owner',
              usage_rights: 'Authorized',
              display_order: 1,
              created_at: '2026-12-27T00:00:00Z',
            },
            signedUrl: 'https://signed.example/preview',
            signedUrlExpiresInSeconds: 300,
          }),
          { status: 201 }
        );
      },
    }
  );
  assert.equal(okRes.ok, true);
  assert.equal(okRes.data?.image.sourceType, 'storage');
  assert.equal(okRes.data?.signedUrlExpiresInSeconds, 300);

  // Server timeout/reconciliation flag propagates honestly
  const ambRes = await uploadAccommodationImageCore(
    {
      accommodationId: ACC_ID,
      file: new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'room.png', { type: 'image/png' }),
      caption: '',
      sourceName: 'Owner',
      usageRights: 'Authorized',
      displayOrder: 0,
    },
    {
      edgeFunctionUrl: 'https://example.supabase.co/functions/v1/upload-accommodation-image',
      getAccessToken: async () => 'tok-123',
      validateFileBytes: () => ({ ok: true }),
      validateMetadata: () => null,
      fetchImpl: async () =>
        new Response(
          JSON.stringify({ error: 'Timed out', cleanupQueued: false, reconciliationPending: true }),
          { status: 504 }
        ),
    }
  );
  assert.equal(ambRes.ok, false);
  assert.equal(ambRes.cleanupQueued, false);
  assert.equal(ambRes.reconciliationPending, true);
});

test('createAccommodationImageSignedUrlsCore requests deduplicated 300s ephemeral signed URLs', async () => {
  let receivedArgs = null;
  const res = await createAccommodationImageSignedUrlsCore(
    [OBJ_PATH, OBJ_PATH, ''],
    async (bucket, paths, ttl) => {
      receivedArgs = { bucket, paths, ttl };
      return {
        data: [{ path: OBJ_PATH, signedUrl: 'https://signed.example/1' }],
        error: null,
      };
    }
  );
  assert.equal(res.ok, true);
  assert.deepEqual(receivedArgs, {
    bucket: ACCOMMODATION_IMAGES_BUCKET,
    paths: [OBJ_PATH],
    ttl: DEFAULT_SIGNED_URL_TTL_SECONDS,
  });
  assert.deepEqual(res.data, { [OBJ_PATH]: 'https://signed.example/1' });
});

test('deleteAccommodationImageCore deletes DB row only and reports cleanupQueued honestly', async () => {
  const storageRes = await deleteAccommodationImageCore('img-s', async () => ({
    data: [{ id: 'img-s', storage_path: OBJ_PATH }],
    error: null,
  }));
  assert.deepEqual(storageRes, { ok: true, data: { cleanupQueued: true } });

  const urlRes = await deleteAccommodationImageCore('img-u', async () => ({
    data: [{ id: 'img-u', storage_path: null }],
    error: null,
  }));
  assert.deepEqual(urlRes, { ok: true, data: { cleanupQueued: false } });

  const deniedRes = await deleteAccommodationImageCore('img-d', async () => ({
    data: [],
    error: null,
  }));
  assert.equal(deniedRes.ok, false);
});

test('queueManualOrphanStorageCleanupCore invokes RPC with trimmed path', async () => {
  let call = null;
  const res = await queueManualOrphanStorageCleanupCore(`  ${OBJ_PATH}  `, async (fn, args) => {
    call = { fn, args };
    return { data: { queue_id: 'q-123', storage_path: OBJ_PATH }, error: null };
  });
  assert.deepEqual(call, {
    fn: 'queue_manual_orphan_storage_cleanup',
    args: { p_storage_path: OBJ_PATH },
  });
  assert.deepEqual(res, { ok: true, data: { queueId: 'q-123', storagePath: OBJ_PATH } });
});
