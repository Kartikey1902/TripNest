// ============================================================================
// TripNest — Supabase Edge Function: upload-accommodation-image
//   - Verify caller JWT (`verify_jwt = true` recommended at gateway).
//   - Validates real bytes (5 MiB max, JPEG/PNG/WebP/AVIF only, SVG rejected).
//   - Uploads via server-only service_role key (upsert: false) to private bucket.
//   - Inserts accommodation_images row with CALLER JWT for real auth.uid() audit.
//   - Never logs secrets, service keys, or JWTs.
// ============================================================================

import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
import {
  ACCOMMODATION_IMAGES_BUCKET,
  handleUploadAccommodationImage,
  type CallerIdentity,
} from '../_shared/accommodationImageCore.ts';

function isDefiniteHttpError(status: number | undefined, code: string | undefined): boolean {
  if (typeof status === 'number' && status >= 400 && status < 500 && status !== 408 && status !== 429) {
    return true;
  }
  // Known PostgreSQL deterministic constraint/authorization errors
  return Boolean(code && ['42501', '23505', '23514', '23503', '22P02', '22023'].includes(code));
}

Deno.serve(async (req: Request) => {
  const supabaseUrl = Deno.env.get('SUPABASE_URL')?.trim() ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')?.trim() ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim() ?? '';
  const allowedOrigin = Deno.env.get('ALLOWED_ORIGIN')?.trim() || null;

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return new Response(
      JSON.stringify({ error: 'Server upload configuration is incomplete.' }),
      { status: 500, headers: { 'content-type': 'application/json' } }
    );
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const makeCallerClient = (accessToken: string) =>
    createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

  return handleUploadAccommodationImage(req, {
    allowedOrigin,
    generateUuid: () => crypto.randomUUID(),
    authenticateCaller: async (bearerToken: string): Promise<CallerIdentity | null> => {
      const { data, error } = await makeCallerClient(bearerToken).auth.getUser(bearerToken);
      if (error || !data?.user?.id) return null;
      return { userId: data.user.id, accessToken: bearerToken };
    },
    checkAccommodationEligibility: async (caller, accommodationId) => {
      const { data: roleRows, error: roleErr } = await serviceClient
        .from('admin_roles')
        .select('role')
        .eq('user_id', caller.userId);
      if (roleErr) {
        return { allowed: false, status: 500, error: 'Could not verify user role.' };
      }
      const roles = (roleRows ?? []).map((r) => (r as { role?: unknown }).role);
      const isSuperAdmin = roles.includes('admin');
      const isEditor = roles.includes('editor');
      if (!isSuperAdmin && !isEditor) {
        return { allowed: false, status: 403, error: 'CMS admin or editor role is required.' };
      }

      const { data: acc, error: accErr } = await serviceClient
        .from('accommodations')
        .select('id, listing_status, is_sample_data')
        .eq('id', accommodationId)
        .maybeSingle();
      if (accErr) {
        return { allowed: false, status: 500, error: 'Could not verify accommodation.' };
      }
      if (!acc) {
        return { allowed: false, status: 404, error: 'Accommodation not found.' };
      }
      if (!isSuperAdmin && (acc.listing_status !== 'draft' || acc.is_sample_data === true)) {
        return {
          allowed: false,
          status: 403,
          error: 'Editors may only upload images to draft, non-sample accommodations.',
        };
      }
      return { allowed: true, isSuperAdmin };
    },
    createUploadIntent: async (input) => {
      const { data, error } = await serviceClient
        .from('storage_upload_intents')
        .insert({
          bucket_id: ACCOMMODATION_IMAGES_BUCKET,
          accommodation_id: input.accommodationId,
          storage_path: input.storagePath,
          mime_type: input.mimeType,
          file_size_bytes: input.fileSizeBytes,
          created_by: input.createdBy,
          status: 'uploading',
        })
        .select('id')
        .single();
      if (error || !data?.id) {
        return { ok: false, error: 'Could not register upload intent.' };
      }
      return { ok: true, intentId: String(data.id) };
    },
    markIntentFailedDefinite: async (intentId, errorMsg) => {
      await serviceClient
        .from('storage_upload_intents')
        .update({ status: 'failed_definite', last_error: errorMsg.slice(0, 500) })
        .eq('id', intentId)
        .eq('status', 'uploading');
    },
    abandonIntentAndEnqueue: async (intentId, errorMsg) => {
      const { data, error } = await serviceClient.rpc(
        'abandon_storage_upload_intent_and_enqueue',
        { p_intent_id: intentId, p_error: errorMsg.slice(0, 500) }
      );
      if (error) return { ok: false };
      const outcome = (data as Record<string, unknown> | null)?.outcome;
      return { ok: outcome === 'enqueued' || outcome === 'already_enqueued' };
    },
    uploadToStorage: async (input) => {
      const { error } = await serviceClient.storage
        .from(input.bucketId)
        .upload(input.storagePath, input.bytes, {
          contentType: input.contentType,
          upsert: false,
          cacheControl: '3600',
        });
      if (!error) return { ok: true };
      const status = (error as { statusCode?: number | string }).statusCode;
      const numStatus = typeof status === 'string' ? Number(status) : status;
      return {
        ok: false,
        kind: isDefiniteHttpError(numStatus, undefined) ? 'definite_reject' : 'ambiguous',
        error: error.message,
      };
    },
    insertImageRowAsCaller: async (caller, row) => {
      const callerClient = makeCallerClient(caller.accessToken);
      const { data, error } = await callerClient
        .from('accommodation_images')
        .insert(row)
        .select('*')
        .single();
      if (!error && data) {
        return { ok: true, row: data as Record<string, unknown> };
      }
      const pgCode = (error as { code?: string } | null)?.code;
      const status = (error as { status?: number } | null)?.status;
      return {
        ok: false,
        kind: isDefiniteHttpError(status, pgCode) ? 'definite_reject' : 'ambiguous',
        error: error?.message ?? 'Could not save image metadata.',
      };
    },
    createSignedPreviewUrl: async (bucketId, storagePath, ttlSeconds) => {
      const { data, error } = await serviceClient.storage
        .from(bucketId)
        .createSignedUrl(storagePath, ttlSeconds);
      if (error || !data?.signedUrl) return null;
      return data.signedUrl;
    },
  });
});
