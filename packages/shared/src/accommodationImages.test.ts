import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_ACCOMMODATION_IMAGE_BYTES,
  buildAccommodationStoragePath,
  detectAccommodationImageSignature,
  isCanonicalAccommodationStoragePath,
  isExternalAccommodationImage,
  isStorageAccommodationImage,
  looksLikeSvgBytes,
  shouldClearCoverOnImageDelete,
  validateAccommodationImageFile,
  validateAccommodationImageMetadata,
} from './accommodations.ts';
import type {
  AccommodationImage,
  ExternalAccommodationImage,
  StorageAccommodationImage,
} from './types.ts';

function asciiBytes(text: string): Uint8Array {
  return new Uint8Array([...text].map((ch) => ch.charCodeAt(0)));
}

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

function makeFtypBox(majorBrand: string, compatBrands: string[], overrideBoxSize?: number): Uint8Array {
  const declaredSize = overrideBoxSize ?? 16 + compatBrands.length * 4;
  const buf = new Uint8Array(16 + compatBrands.length * 4);
  buf[0] = (declaredSize >>> 24) & 0xff;
  buf[1] = (declaredSize >>> 16) & 0xff;
  buf[2] = (declaredSize >>> 8) & 0xff;
  buf[3] = declaredSize & 0xff;
  buf.set(asciiBytes('ftyp'), 4);
  buf.set(asciiBytes(majorBrand.padEnd(4, ' ').slice(0, 4)), 8);
  // minor_version = 0 (bytes 12..15)
  compatBrands.forEach((brand, idx) => {
    buf.set(asciiBytes(brand.padEnd(4, ' ').slice(0, 4)), 16 + idx * 4);
  });
  return buf;
}

const VALID_JPEG = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9,
]);
const VALID_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const VALID_WEBP = concatBytes(
  asciiBytes('RIFF'),
  new Uint8Array([0x24, 0x00, 0x00, 0x00]),
  asciiBytes('WEBP'),
  asciiBytes('VP8L')
);
const VALID_AVIF_MAJOR = makeFtypBox('avif', ['mif1', 'miaf']);
const VALID_AVIF_COMPAT = makeFtypBox('mif1', ['miaf', 'avif']);
const VALID_AVIS_COMPAT = makeFtypBox('mif1', ['msf1', 'avis']);
const HEIC_ONLY = makeFtypBox('heic', ['mif1', 'heix']);

const ACC_UUID = '11111111-2222-4aaa-8bbb-555555555555';
const OBJ_UUID = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';

test('detectAccommodationImageSignature detects JPEG, PNG, WebP, and AVIF/AVIS', () => {
  assert.deepEqual(detectAccommodationImageSignature(VALID_JPEG), {
    ext: 'jpg',
    mimeType: 'image/jpeg',
  });
  assert.deepEqual(detectAccommodationImageSignature(VALID_PNG), {
    ext: 'png',
    mimeType: 'image/png',
  });
  assert.deepEqual(detectAccommodationImageSignature(VALID_WEBP), {
    ext: 'webp',
    mimeType: 'image/webp',
  });
  assert.deepEqual(detectAccommodationImageSignature(VALID_AVIF_MAJOR), {
    ext: 'avif',
    mimeType: 'image/avif',
  });
  assert.deepEqual(detectAccommodationImageSignature(VALID_AVIF_COMPAT), {
    ext: 'avif',
    mimeType: 'image/avif',
  });
  assert.deepEqual(detectAccommodationImageSignature(VALID_AVIS_COMPAT), {
    ext: 'avif',
    mimeType: 'image/avif',
  });
});

test('AVIF ftyp validation rejects malformed, unbounded, truncated, and HEIC-only boxes and scans past 512 bytes', () => {
  assert.equal(detectAccommodationImageSignature(HEIC_ONLY), null);
  assert.equal(detectAccommodationImageSignature(makeFtypBox('avif', [], 0)), null);
  assert.equal(detectAccommodationImageSignature(makeFtypBox('avif', [], 1)), null);
  assert.equal(detectAccommodationImageSignature(makeFtypBox('avif', [], 12)), null);
  assert.equal(detectAccommodationImageSignature(makeFtypBox('avif', ['mif1'], 19)), null);
  // Truncated header (< 16 bytes)
  assert.equal(detectAccommodationImageSignature(VALID_AVIF_MAJOR.slice(0, 12)), null);
  // Truncated ftyp box with major-brand claim (boxSize=64 > bytes.length=20)
  assert.equal(detectAccommodationImageSignature(makeFtypBox('avif', ['mif1'], 64)), null);
  // Truncated ftyp box with compatible-brand claim (boxSize=64 > bytes.length=20)
  assert.equal(detectAccommodationImageSignature(makeFtypBox('mif1', ['avif'], 64)), null);
  // Declared boxSize larger than buffer without avif in buffered prefix
  const overstatedBox = makeFtypBox('mif1', ['miaf'], 64);
  assert.equal(detectAccommodationImageSignature(overstatedBox), null);
  // Declared boxSize exceeding 5 MiB limit (even when buffer matches declared boxSize)
  const oversizedFtyp = new Uint8Array(MAX_ACCOMMODATION_IMAGE_BYTES + 4);
  const oversizedSize = oversizedFtyp.length;
  oversizedFtyp[0] = (oversizedSize >>> 24) & 0xff;
  oversizedFtyp[1] = (oversizedSize >>> 16) & 0xff;
  oversizedFtyp[2] = (oversizedSize >>> 8) & 0xff;
  oversizedFtyp[3] = oversizedSize & 0xff;
  oversizedFtyp.set(asciiBytes('ftyp'), 4);
  oversizedFtyp.set(asciiBytes('avif'), 8);
  assert.equal(detectAccommodationImageSignature(oversizedFtyp), null);
  // Valid compatible brand placed after byte 512 inside a complete ftyp box <= 5 MiB must be accepted
  const manyDummyBrands = Array.from({ length: 140 }, () => 'mp41'); // 16 + 560 = 576
  manyDummyBrands.push('avif'); // bytes 576..579, total boxSize = 580
  const lateAvifFtyp = makeFtypBox('mif1', manyDummyBrands);
  assert.equal(lateAvifFtyp.length, 580);
  assert.deepEqual(detectAccommodationImageSignature(lateAvifFtyp), {
    ext: 'avif',
    mimeType: 'image/avif',
  });
});

test('SVG content sniffing rejects SVG payloads even when renamed to .jpg or .png', () => {
  const plainSvg = asciiBytes('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
  const xmlSvg = asciiBytes('<?xml version="1.0" encoding="UTF-8"?>\n<!-- c --><svg viewBox="0 0 1 1"/>');
  const bomSvg = concatBytes(new Uint8Array([0xef, 0xbb, 0xbf]), asciiBytes('  <!DOCTYPE svg PUBLIC "x">'));

  assert.equal(looksLikeSvgBytes(plainSvg), true);
  assert.equal(looksLikeSvgBytes(xmlSvg), true);
  assert.equal(looksLikeSvgBytes(bomSvg), true);
  assert.equal(looksLikeSvgBytes(VALID_PNG), false);

  const renamedRes = validateAccommodationImageFile({
    bytes: xmlSvg,
    fileName: 'harmless.jpg',
    declaredMimeType: 'image/jpeg',
  });
  assert.equal(renamedRes.ok, false);
  assert.match(renamedRes.error, /SVG/i);

  const extRes = validateAccommodationImageFile({
    bytes: VALID_PNG,
    fileName: 'vector.SVGZ',
    declaredMimeType: 'image/png',
  });
  assert.equal(extRes.ok, false);

  const mimeRes = validateAccommodationImageFile({
    bytes: VALID_PNG,
    fileName: 'ok.png',
    declaredMimeType: 'image/svg+xml',
  });
  assert.equal(mimeRes.ok, false);
});

test('validateAccommodationImageFile enforces real-buffer 5 MiB limit, empty File.type allowance, and MIME parity', () => {
  // 0-byte buffer fails
  const emptyRes = validateAccommodationImageFile({
    bytes: new Uint8Array(0),
    fileName: 'empty.jpg',
    declaredMimeType: 'image/jpeg',
  });
  assert.equal(emptyRes.ok, false);

  // Exact 5 MiB real buffer passes and reports actual byteLength
  const exactMaxJpeg = new Uint8Array(MAX_ACCOMMODATION_IMAGE_BYTES);
  exactMaxJpeg.set(VALID_JPEG, 0);
  assert.deepEqual(
    validateAccommodationImageFile({
      bytes: exactMaxJpeg,
      fileName: 'photo.JPG',
      declaredMimeType: 'image/jpeg',
    }),
    { ok: true, ext: 'jpg', mimeType: 'image/jpeg', sizeBytes: MAX_ACCOMMODATION_IMAGE_BYTES }
  );

  // 5 MiB + 1 byte real buffer fails
  const overMaxJpeg = new Uint8Array(MAX_ACCOMMODATION_IMAGE_BYTES + 1);
  overMaxJpeg.set(VALID_JPEG, 0);
  const overMaxRes = validateAccommodationImageFile({
    bytes: overMaxJpeg,
    fileName: 'photo.jpg',
    declaredMimeType: 'image/jpeg',
  });
  assert.equal(overMaxRes.ok, false);

  // Empty File.type allowed when bytes prove a supported format (e.g. AVIF)
  assert.deepEqual(
    validateAccommodationImageFile({
      bytes: VALID_AVIF_COMPAT,
      fileName: 'stay.avif',
      declaredMimeType: '',
    }),
    { ok: true, ext: 'avif', mimeType: 'image/avif', sizeBytes: VALID_AVIF_COMPAT.length }
  );

  // Conflicting non-empty File.type rejected
  const mismatch = validateAccommodationImageFile({
    bytes: VALID_PNG,
    fileName: 'photo.jpg',
    declaredMimeType: 'image/jpeg',
  });
  assert.equal(mismatch.ok, false);
  assert.match(mismatch.error, /does not match/i);

  // Unsupported MIME rejected even if bytes are valid
  const gifMime = validateAccommodationImageFile({
    bytes: VALID_PNG,
    fileName: 'photo.gif',
    declaredMimeType: 'image/gif',
  });
  assert.equal(gifMime.ok, false);

  // Truncated/garbage bytes rejected
  const garbage = validateAccommodationImageFile({
    bytes: asciiBytes('not an image at all'),
    fileName: 'fake.jpg',
    declaredMimeType: '',
  });
  assert.equal(garbage.ok, false);
});

test('buildAccommodationStoragePath enforces canonical lowercase UUID paths and extensions', () => {
  const okRes = buildAccommodationStoragePath(ACC_UUID, OBJ_UUID, 'webp');
  assert.deepEqual(okRes, { ok: true, path: `${ACC_UUID}/${OBJ_UUID}.webp` });
  assert.equal(isCanonicalAccommodationStoragePath(okRes.path), true);

  assert.equal(buildAccommodationStoragePath(ACC_UUID.toUpperCase(), OBJ_UUID, 'jpg').ok, false);
  assert.equal(buildAccommodationStoragePath(ACC_UUID, OBJ_UUID.toUpperCase(), 'jpg').ok, false);
  assert.equal(buildAccommodationStoragePath('not-a-uuid', OBJ_UUID, 'png').ok, false);
  assert.equal(isCanonicalAccommodationStoragePath(`${ACC_UUID}/${OBJ_UUID}/nested.jpg`), false);
  assert.equal(isCanonicalAccommodationStoragePath(`${ACC_UUID}/${OBJ_UUID}.svg`), false);
});

test('AccommodationImage discriminated union guards & nullable cover-clear behavior', () => {
  const externalImg: ExternalAccommodationImage = {
    id: 'img-1',
    accommodationId: ACC_UUID,
    sourceType: 'url',
    imageUrl: '/images/stay.jpg',
    storagePath: null,
    mimeType: null,
    fileSizeBytes: null,
    caption: 'Front view',
    sourceName: 'Owner',
    usageRights: 'Authorized',
    displayOrder: 0,
    createdAt: '2026-12-27T00:00:00Z',
  };
  const storageImg: StorageAccommodationImage = {
    id: 'img-2',
    accommodationId: ACC_UUID,
    sourceType: 'storage',
    imageUrl: null,
    storagePath: `${ACC_UUID}/${OBJ_UUID}.png`,
    mimeType: 'image/png',
    fileSizeBytes: 1024,
    caption: 'Room',
    sourceName: 'Owner',
    usageRights: 'Authorized',
    displayOrder: 1,
    createdAt: '2026-12-27T00:01:00Z',
  };
  const list: AccommodationImage[] = [externalImg, storageImg];
  assert.equal(isExternalAccommodationImage(list[0]), true);
  assert.equal(isStorageAccommodationImage(list[1]), true);

  assert.equal(shouldClearCoverOnImageDelete('/images/stay.jpg', null, ['/images/stay.jpg']), false);
  assert.equal(
    shouldClearCoverOnImageDelete('/images/stay.jpg', externalImg.imageUrl, [storageImg.imageUrl]),
    true
  );
  assert.equal(
    validateAccommodationImageMetadata({ sourceName: '  ', usageRights: 'Authorized', displayOrder: 0 }),
    'Source name is required.'
  );
  assert.equal(
    validateAccommodationImageMetadata({ sourceName: 'Owner', usageRights: '  ', displayOrder: 0 }),
    'Usage rights are required.'
  );
});
