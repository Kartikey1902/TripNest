// ============================================================================
// TripNest — Supabase Edge Function: process-storage-cleanup
//   - DEPLOYMENT REQUIREMENT: Deploy with gateway JWT verification DISABLED
//     (`--no-verify-jwt` / `verify_jwt = false` in `supabase/config.toml`)
//     because callers authenticate via `x-cleanup-worker-secret` without a user JWT.
//   - Strictly rejects requests missing or failing the constant-time
//     CLEANUP_WORKER_SECRET check (HTTP 401; HTTP 503 if secret is unset).
//   - Reconciles expired upload intents, claims leased batches atomically,
//     verifies NO live accommodation_images row references each path, deletes
//     strictly from `accommodation-images`, and optionally prunes aged records.
//   - Surfaces all RPC, lease-mismatch, live-check, and prune errors loudly
//     (HTTP 500, never silent zeros or success-shaped HTTP 200).
//   - Never logs secrets, service keys, or JWTs.
// ============================================================================

import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
import {
  ACCOMMODATION_IMAGES_BUCKET,
  handleProcessStorageCleanup,
  parseClaimedCleanupBatch,
  parseCompleteCleanupItemResult,
  parseLiveImageRowCheck,
  parsePruneCleanupRecordsResult,
  parseReconcileExpiredIntentsResult,
} from '../_shared/accommodationImageCore.ts';

Deno.serve(async (req: Request) => {
  const supabaseUrl = Deno.env.get('SUPABASE_URL')?.trim() ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim() ?? '';
  const workerSecret = Deno.env.get('CLEANUP_WORKER_SECRET');

  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(
      JSON.stringify({ error: 'Cleanup worker server configuration is incomplete.' }),
      { status: 500, headers: { 'content-type': 'application/json' } }
    );
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return handleProcessStorageCleanup(req, {
    workerSecret,
    generateWorkerId: () => crypto.randomUUID(),
    reconcileExpiredIntents: async (limit) => {
      const { data, error } = await serviceClient.rpc(
        'reconcile_expired_storage_upload_intents',
        { p_limit: limit }
      );
      if (error) {
        throw new Error(`reconcile_expired_storage_upload_intents failed: ${error.message}`);
      }
      return parseReconcileExpiredIntentsResult(data);
    },
    claimBatch: async (leaseOwner, batchSize, leaseSeconds) => {
      const { data, error } = await serviceClient.rpc('claim_storage_cleanup_batch', {
        p_lease_owner: leaseOwner,
        p_batch_size: batchSize,
        p_lease_seconds: leaseSeconds,
      });
      if (error) {
        throw new Error(`claim_storage_cleanup_batch failed: ${error.message}`);
      }
      return parseClaimedCleanupBatch(data);
    },
    hasLiveImageRow: async (storagePath) => {
      const { data, error } = await serviceClient
        .from('accommodation_images')
        .select('id')
        .eq('storage_path', storagePath)
        .limit(1);
      if (error) {
        // Fail safe: bubble error so the worker retries instead of risking live data loss
        throw new Error(`Could not verify live image reference: ${error.message}`);
      }
      return parseLiveImageRowCheck(data);
    },
    deleteStorageObject: async (bucketId, storagePath) => {
      if (bucketId !== ACCOMMODATION_IMAGES_BUCKET) {
        return { ok: false, error: 'Refused delete outside accommodation-images bucket.' };
      }
      const { error } = await serviceClient.storage.from(bucketId).remove([storagePath]);
      if (!error) return { ok: true };
      const msg = error.message ?? '';
      if (/not\s*found/i.test(msg) || /no such object/i.test(msg)) {
        return { ok: true, alreadyMissing: true };
      }
      return { ok: false, error: msg || 'Storage remove failed.' };
    },
    completeItem: async ({ id, leaseOwner, outcome, error }) => {
      const { data, error: rpcErr } = await serviceClient.rpc('complete_storage_cleanup_item', {
        p_id: id,
        p_lease_owner: leaseOwner,
        p_outcome: outcome,
        p_error: error ?? null,
      });
      if (rpcErr) {
        throw new Error(`complete_storage_cleanup_item failed: ${rpcErr.message}`);
      }
      return parseCompleteCleanupItemResult(data);
    },
    pruneOldRecords: async () => {
      const { data, error } = await serviceClient.rpc('prune_storage_cleanup_records');
      if (error) {
        throw new Error(`prune_storage_cleanup_records failed: ${error.message}`);
      }
      return parsePruneCleanupRecordsResult(data);
    },
  });
});
