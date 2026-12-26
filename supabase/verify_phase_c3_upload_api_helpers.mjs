// Pure, zero-network helper functions shared by `verify_phase_c3_upload_api.mjs`
// and its unit tests. Contains no top-level side effects and makes no network calls.

/**
 * Accepts explicit 4xx denials (excluding transient 408/429) OR documented
 * Supabase RLS-filtered 200/204 no-op DELETE responses (empty body / [] / {}).
 * Rejects 5xx errors and any 2xx response carrying non-empty payload data.
 */
export function isSafeDeniedDeleteResponse(del) {
  if (del.status >= 400 && del.status < 500 && del.status !== 408 && del.status !== 429) {
    return true;
  }
  if (del.status === 200 || del.status === 204) {
    if (String(del.text ?? '').trim() === '') return true;
    if (Array.isArray(del.json) && del.json.length === 0) return true;
    if (
      del.json !== null &&
      typeof del.json === 'object' &&
      !Array.isArray(del.json) &&
      Object.keys(del.json).length === 0
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Immediately verifies a direct Storage INSERT probe did NOT create an object,
 * even when the Storage response returned 4xx. Tracks any existing or inconclusive
 * candidate in `trackedPaths` and `orphanPaths` for orphan-RPC + worker cleanup.
 */
export async function verifyDirectInsertDenied({
  role,
  ins,
  candidatePath,
  objectExistsAsAdmin,
  trackedPaths,
  orphanPaths,
  record,
}) {
  if (ins.ok) {
    trackedPaths.add(candidatePath);
    orphanPaths.add(candidatePath);
  }

  let check;
  let checkThrew = false;
  try {
    check = await objectExistsAsAdmin(candidatePath);
  } catch (err) {
    checkThrew = true;
    check = {
      status: err instanceof Error ? err.message : 'error',
      exists: false,
      conclusive: false,
    };
  }

  if (check.exists || !check.conclusive) {
    trackedPaths.add(candidatePath);
    orphanPaths.add(candidatePath);
  }

  const httpDenied =
    ins.status >= 400 && ins.status < 500 && ins.status !== 408 && ins.status !== 429;
  const ok = httpDenied && !checkThrew && check.conclusive && !check.exists;
  record(
    ok,
    role,
    'Direct Storage INSERT denied and object absent',
    `HTTP ${ins.status}, exists=${check.exists}, conclusive=${check.conclusive}, signStatus=${check.status}`
  );
  return ok;
}

/**
 * Verifies a forged PostgREST `accommodation_images` INSERT both returned a
 * denial status AND left zero matching database rows. Tracks any leaked rows
 * so `finally` cleans them up.
 */
export async function verifyForgedImageInsertDenied({
  forgedInsert,
  queryMatchingRows,
  createdImageIds,
  trackedPaths,
  orphanPaths,
  record,
}) {
  let queryRes;
  let queryThrew = false;
  try {
    queryRes = await queryMatchingRows();
  } catch (err) {
    queryThrew = true;
    queryRes = {
      status: err instanceof Error ? err.message : 'error',
      json: null,
    };
  }

  const rows = !queryThrew && queryRes.status === 200 && Array.isArray(queryRes.json)
    ? queryRes.json
    : null;

  if (rows) {
    for (const row of rows) {
      const hasId = Boolean(row?.id && typeof row.id === 'string');
      const hasPath = Boolean(row?.storage_path && typeof row.storage_path === 'string');
      if (hasId) createdImageIds.add(row.id);
      if (hasPath) {
        trackedPaths.add(row.storage_path);
        if (!hasId) orphanPaths.add(row.storage_path);
      }
    }
  }

  const httpDenied = forgedInsert.status === 403 || forgedInsert.status === 400;
  const noRows = rows !== null && rows.length === 0;
  const ok = httpDenied && noRows;
  record(
    ok,
    'EDITOR',
    'Direct storage_path INSERT without intent denied and left no row',
    `HTTP ${forgedInsert.status}, queryStatus=${queryRes.status}, matchingRows=${rows ? rows.length : 'inconclusive'}`
  );
  return ok;
}

/**
 * Checks every pre-registered direct Storage INSERT candidate path after DB fixture
 * cleanup. Any existing or inconclusively checked candidate is added to `orphanPaths`
 * and `trackedPaths`, enqueued via `queue_manual_orphan_storage_cleanup`, processed
 * by the cleanup worker, and conclusively verified absent. Never directly deletes
 * Storage objects.
 */
export async function cleanupDirectInsertCandidatesAndOrphans({
  directInsertCandidates,
  orphanPaths,
  trackedPaths,
  objectExistsAsAdmin,
  enqueueManualOrphan,
  runCleanupWorker,
  record,
}) {
  const pathsToVerify = new Set(trackedPaths);
  const pathsToEnqueue = new Set(orphanPaths);

  for (const candidatePath of directInsertCandidates) {
    if (pathsToEnqueue.has(candidatePath) || pathsToVerify.has(candidatePath)) {
      continue;
    }
    try {
      const check = await objectExistsAsAdmin(candidatePath);
      if (!check.conclusive) {
        record(
          false,
          'CLEANUP',
          'Inconclusive existence check for direct-INSERT candidate; enqueueing for safety',
          `signStatus=${check.status}`
        );
        pathsToEnqueue.add(candidatePath);
        pathsToVerify.add(candidatePath);
      } else if (check.exists) {
        pathsToEnqueue.add(candidatePath);
        pathsToVerify.add(candidatePath);
      }
    } catch (err) {
      record(
        false,
        'CLEANUP',
        'Existence check threw for direct-INSERT candidate; enqueueing for safety',
        err instanceof Error ? err.message : 'error'
      );
      pathsToEnqueue.add(candidatePath);
      pathsToVerify.add(candidatePath);
    }
  }

  for (const orphanPath of pathsToEnqueue) {
    pathsToVerify.add(orphanPath);
    try {
      const enq = await enqueueManualOrphan(orphanPath);
      const enqOk =
        enq.status >= 200 &&
        enq.status < 300 &&
        typeof enq.json?.queue_id === 'string' &&
        enq.json.queue_id.trim().length > 0;
      record(
        enqOk,
        'CLEANUP',
        'Enqueued orphan object via queue_manual_orphan_storage_cleanup',
        `HTTP ${enq.status}`
      );
    } catch (err) {
      record(
        false,
        'CLEANUP',
        'Failed enqueueing orphan object',
        err instanceof Error ? err.message : 'error'
      );
    }
  }

  if (pathsToVerify.size > 0) {
    try {
      const workerRes = await runCleanupWorker();
      const workerOk =
        workerRes.status === 200 &&
        workerRes.json?.leaseOrCompletionErrors === 0 &&
        workerRes.json?.liveCheckErrors === 0 &&
        workerRes.json?.pruneError === null;
      record(workerOk, 'CLEANUP', 'Cleanup worker processed queued deletions', `HTTP ${workerRes.status}`);
    } catch (err) {
      record(false, 'CLEANUP', 'Cleanup worker call failed', err instanceof Error ? err.message : 'error');
    }

    let leftover = 0;
    let inconclusive = 0;
    let checkErrors = 0;
    for (const p of pathsToVerify) {
      try {
        const check = await objectExistsAsAdmin(p);
        if (!check.conclusive) inconclusive += 1;
        else if (check.exists) leftover += 1;
      } catch {
        checkErrors += 1;
      }
    }
    record(
      leftover === 0 && inconclusive === 0 && checkErrors === 0,
      'CLEANUP',
      'All tracked Storage objects conclusively verified absent after cleanup',
      `checked=${pathsToVerify.size}, leftover=${leftover}, inconclusive=${inconclusive}, checkErrors=${checkErrors}`
    );
  }
}
