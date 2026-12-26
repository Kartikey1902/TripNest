import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cleanupDirectInsertCandidatesAndOrphans,
  isSafeDeniedDeleteResponse,
  verifyDirectInsertDenied,
  verifyForgedImageInsertDenied,
} from './verify_phase_c3_upload_api_helpers.mjs';

test('isSafeDeniedDeleteResponse accepts explicit denials and RLS no-op 2xx only', () => {
  // Explicit 4xx denials accepted
  for (const status of [400, 401, 403, 404]) {
    assert.equal(isSafeDeniedDeleteResponse({ status, text: 'denied', json: { error: 'denied' } }), true);
  }
  // Transient 408/429 and 5xx rejected
  for (const status of [408, 429, 500, 502, 503]) {
    assert.equal(isSafeDeniedDeleteResponse({ status, text: 'err', json: null }), false);
  }
  // Empty 200/204 no-op RLS responses accepted
  assert.equal(isSafeDeniedDeleteResponse({ status: 200, text: '', json: null }), true);
  assert.equal(isSafeDeniedDeleteResponse({ status: 204, text: '  ', json: null }), true);
  assert.equal(isSafeDeniedDeleteResponse({ status: 200, text: '[]', json: [] }), true);
  assert.equal(isSafeDeniedDeleteResponse({ status: 200, text: '{}', json: {} }), true);
  // Non-empty 2xx payloads rejected (evidence of deletion or unexpected success)
  assert.equal(isSafeDeniedDeleteResponse({ status: 200, text: '[{"name":"a"}]', json: [{ name: 'a' }] }), false);
  assert.equal(isSafeDeniedDeleteResponse({ status: 200, text: '{"deleted":true}', json: { deleted: true } }), false);
  assert.equal(isSafeDeniedDeleteResponse({ status: 200, text: 'ok', json: null }), false);
});

test('cleanupDirectInsertCandidatesAndOrphans enqueues existing/inconclusive candidates even with no other tracked paths', async () => {
  const path = '11111111-2222-4aaa-8bbb-555555555555/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee.png';

  // Case 1: Candidate conclusively absent -> no enqueue, no worker call, zero failures
  {
    const records = [];
    let enqueued = 0;
    let workerCalls = 0;
    await cleanupDirectInsertCandidatesAndOrphans({
      directInsertCandidates: new Set([path]),
      orphanPaths: new Set(),
      trackedPaths: new Set(),
      objectExistsAsAdmin: async () => ({ status: 404, exists: false, conclusive: true }),
      enqueueManualOrphan: async () => {
        enqueued += 1;
        return { status: 200, json: { queue_id: 'q1' } };
      },
      runCleanupWorker: async () => {
        workerCalls += 1;
        return {
          status: 200,
          json: { leaseOrCompletionErrors: 0, liveCheckErrors: 0, pruneError: null },
        };
      },
      record: (ok, role, name) => records.push({ ok, role, name }),
    });
    assert.equal(enqueued, 0);
    assert.equal(workerCalls, 0);
    assert.equal(records.length, 0);
  }

  // Case 2: Candidate exists (lost/ambiguous direct INSERT) -> enqueued, worker runs, verified absent
  {
    const records = [];
    const enqueuedPaths = [];
    let workerCalls = 0;
    let checkCount = 0;
    await cleanupDirectInsertCandidatesAndOrphans({
      directInsertCandidates: new Set([path]),
      orphanPaths: new Set(),
      trackedPaths: new Set(),
      objectExistsAsAdmin: async () => {
        checkCount += 1;
        return checkCount === 1
          ? { status: 200, exists: true, conclusive: true }
          : { status: 404, exists: false, conclusive: true };
      },
      enqueueManualOrphan: async (p) => {
        enqueuedPaths.push(p);
        return { status: 200, json: { queue_id: 'q2' } };
      },
      runCleanupWorker: async () => {
        workerCalls += 1;
        return {
          status: 200,
          json: { leaseOrCompletionErrors: 0, liveCheckErrors: 0, pruneError: null },
        };
      },
      record: (ok, role, name) => records.push({ ok, role, name }),
    });
    assert.deepEqual(enqueuedPaths, [path]);
    assert.equal(workerCalls, 1);
    assert.ok(records.every((r) => r.ok));
    assert.equal(records.length, 3);
  }

  // Case 3: Inconclusive existence check -> fails, still enqueues, runs worker, fails if still inconclusive
  {
    const records = [];
    let enqueued = 0;
    let workerCalls = 0;
    await cleanupDirectInsertCandidatesAndOrphans({
      directInsertCandidates: new Set([path]),
      orphanPaths: new Set(),
      trackedPaths: new Set(),
      objectExistsAsAdmin: async () => ({ status: 503, exists: false, conclusive: false }),
      enqueueManualOrphan: async () => {
        enqueued += 1;
        return { status: 200, json: { queue_id: 'q3' } };
      },
      runCleanupWorker: async () => {
        workerCalls += 1;
        return {
          status: 200,
          json: { leaseOrCompletionErrors: 0, liveCheckErrors: 0, pruneError: null },
        };
      },
      record: (ok, role, name) => records.push({ ok, role, name }),
    });
    assert.equal(enqueued, 1);
    assert.equal(workerCalls, 1);
    assert.equal(records[0].ok, false); // inconclusive pre-check recorded as failure
    assert.equal(records[3].ok, false); // inconclusive post-check recorded as failure
  }
});

test('verifyDirectInsertDenied catches false-pass 4xx when object exists or check is inconclusive', async () => {
  const path = '11111111-2222-4aaa-8bbb-555555555555/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee.png';

  // Proper denial: 403 + conclusive absent
  {
    const records = [];
    const tracked = new Set();
    const orphans = new Set();
    const ok = await verifyDirectInsertDenied({
      role: 'EDITOR',
      ins: { ok: false, status: 403 },
      candidatePath: path,
      objectExistsAsAdmin: async () => ({ status: 404, exists: false, conclusive: true }),
      trackedPaths: tracked,
      orphanPaths: orphans,
      record: (r) => records.push(r),
    });
    assert.equal(ok, true);
    assert.deepEqual(records, [true]);
    assert.equal(tracked.size, 0);
    assert.equal(orphans.size, 0);
  }

  // False-pass: 403 response yet object actually exists -> MUST fail and track for orphan cleanup
  {
    const records = [];
    const tracked = new Set();
    const orphans = new Set();
    const ok = await verifyDirectInsertDenied({
      role: 'EDITOR',
      ins: { ok: false, status: 403 },
      candidatePath: path,
      objectExistsAsAdmin: async () => ({ status: 200, exists: true, conclusive: true }),
      trackedPaths: tracked,
      orphanPaths: orphans,
      record: (r) => records.push(r),
    });
    assert.equal(ok, false);
    assert.deepEqual(records, [false]);
    assert.equal(tracked.has(path), true);
    assert.equal(orphans.has(path), true);
  }

  // False-pass: 403 response yet existence check is inconclusive (503) -> MUST fail and track
  {
    const records = [];
    const tracked = new Set();
    const orphans = new Set();
    const ok = await verifyDirectInsertDenied({
      role: 'ADMIN',
      ins: { ok: false, status: 403 },
      candidatePath: path,
      objectExistsAsAdmin: async () => ({ status: 503, exists: false, conclusive: false }),
      trackedPaths: tracked,
      orphanPaths: orphans,
      record: (r) => records.push(r),
    });
    assert.equal(ok, false);
    assert.deepEqual(records, [false]);
    assert.equal(tracked.has(path), true);
    assert.equal(orphans.has(path), true);
  }
});

test('verifyForgedImageInsertDenied catches false-pass 4xx when matching row exists or query fails', async () => {
  const path = '11111111-2222-4aaa-8bbb-555555555555/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee.png';

  // Proper denial: 403 + 200 empty array
  {
    const records = [];
    const ok = await verifyForgedImageInsertDenied({
      forgedInsert: { status: 403 },
      queryMatchingRows: async () => ({ status: 200, json: [] }),
      createdImageIds: new Set(),
      trackedPaths: new Set(),
      orphanPaths: new Set(),
      record: (r) => records.push(r),
    });
    assert.equal(ok, true);
    assert.deepEqual(records, [true]);
  }

  // False-pass: 403 response yet matching DB row exists -> MUST fail and track row for cleanup
  {
    const records = [];
    const ids = new Set();
    const tracked = new Set();
    const ok = await verifyForgedImageInsertDenied({
      forgedInsert: { status: 403 },
      queryMatchingRows: async () => ({
        status: 200,
        json: [{ id: 'leaked-id', storage_path: path }],
      }),
      createdImageIds: ids,
      trackedPaths: tracked,
      orphanPaths: new Set(),
      record: (r) => records.push(r),
    });
    assert.equal(ok, false);
    assert.deepEqual(records, [false]);
    assert.equal(ids.has('leaked-id'), true);
    assert.equal(tracked.has(path), true);
  }

  // False-pass: 403 response yet follow-up verification query returns 500 -> MUST fail
  {
    const records = [];
    const ok = await verifyForgedImageInsertDenied({
      forgedInsert: { status: 403 },
      queryMatchingRows: async () => ({ status: 500, json: null }),
      createdImageIds: new Set(),
      trackedPaths: new Set(),
      orphanPaths: new Set(),
      record: (r) => records.push(r),
    });
    assert.equal(ok, false);
    assert.deepEqual(records, [false]);
  }
});
