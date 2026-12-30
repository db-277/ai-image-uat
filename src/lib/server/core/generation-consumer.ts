import { callLiveImageApi } from '../generation';
import { persistGenerationToSupabase } from './generation-persist';
import {
  DEFAULT_MAX_RETRIES,
  DEFAULT_RETRY_BASE_SECONDS,
  RetryableGenerationError,
  UAT_DLQ_QUEUE,
  processGenerationDlqBatch,
  processGenerationQueueBatch,
  type GenerationJobStore,
  type GenerationQueueMessage,
  type QueueBatchHandle,
  type QueueProducerBinding,
  type WalletHoldClient,
} from './generation-queue';
import type { GenerationJobRecord } from './job-queue';
import {
  supabaseRest,
  uploadDataUrlToSupabaseStorage,
} from './supabase-admin';

function isRetryableProviderFailure(errorMessage?: string): boolean {
  if (!errorMessage) return false;
  return /429|rate[- ]limit|timeout|timed out|50[0234]|temporarily unavailable|fetch failed|network/i.test(
    errorMessage
  );
}

/**
 * Supabase-backed job store used by Cloudflare Queues consumers (UAT).
 * Reads/writes authoritative rows in `public.generation_jobs`.
 */
export function createSupabaseGenerationJobStore(): GenerationJobStore {
  return {
    createOrGet: async () => {
      throw new Error('Consumers do not create new generation jobs');
    },
    get: async (jobId) => {
      const res = await supabaseRest<Array<{ payload_json: GenerationJobRecord }>>(
        `generation_jobs?job_id=eq.${encodeURIComponent(jobId)}&select=payload_json&limit=1`
      );
      if (!res.ok) {
        throw new Error(`Database error loading job ${jobId}: ${res.error || res.status}`);
      }
      return res.data?.[0]?.payload_json ?? null;
    },
    markRunning: async (jobId) => {
      const now = new Date().toISOString();
      const res = await supabaseRest<Array<{ payload_json: GenerationJobRecord }>>(
        `generation_jobs?job_id=eq.${encodeURIComponent(jobId)}&select=payload_json&limit=1`
      );
      if (!res.ok || !res.data?.[0]?.payload_json) return null;
      const updated: GenerationJobRecord = {
        ...res.data[0].payload_json,
        status: 'running',
        updatedAtMs: Date.now(),
      };
      const patch = await supabaseRest(`generation_jobs?job_id=eq.${encodeURIComponent(jobId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'running',
          payload_json: updated,
          updated_at: now,
        }),
      });
      if (!patch.ok) {
        throw new Error(`Database error marking job running (${jobId}): ${patch.error || patch.status}`);
      }
      return updated;
    },
    markSucceeded: async (jobId, renderImage) => {
      const now = new Date().toISOString();
      const res = await supabaseRest<Array<{ payload_json: GenerationJobRecord }>>(
        `generation_jobs?job_id=eq.${encodeURIComponent(jobId)}&select=payload_json&limit=1`
      );
      if (!res.ok || !res.data?.[0]?.payload_json) {
        throw new Error(`Cannot mark missing job succeeded (${jobId})`);
      }
      const updated: GenerationJobRecord = {
        ...res.data[0].payload_json,
        status: 'succeeded',
        renderImage,
        updatedAtMs: Date.now(),
      };
      const patch = await supabaseRest(`generation_jobs?job_id=eq.${encodeURIComponent(jobId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'succeeded',
          payload_json: updated,
          updated_at: now,
        }),
      });
      if (!patch.ok) {
        throw new Error(`Database error marking job succeeded (${jobId}): ${patch.error || patch.status}`);
      }
      return updated;
    },
    markFailed: async (jobId, error) => {
      const now = new Date().toISOString();
      const res = await supabaseRest<Array<{ payload_json: GenerationJobRecord }>>(
        `generation_jobs?job_id=eq.${encodeURIComponent(jobId)}&select=payload_json&limit=1`
      );
      const base = res.data?.[0]?.payload_json;
      const updated = base
        ? { ...base, status: 'failed' as const, error, updatedAtMs: Date.now() }
        : undefined;
      await supabaseRest(`generation_jobs?job_id=eq.${encodeURIComponent(jobId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'failed',
          ...(updated ? { payload_json: updated } : {}),
          updated_at: now,
        }),
      });
      return updated ?? null;
    },
  };
}

/**
 * Authoritative Supabase RPC wallet hold client.
 * Never duplicates credit math in JS — delegates to `service_role` Postgres RPCs.
 */
export function createSupabaseWalletHoldClient(): WalletHoldClient {
  return {
    reserve: async ({ userId, costMicros, referenceId, idempotencyKey, reason }) => {
      const res = await supabaseRest<{ ok?: boolean; deduplicated?: boolean; error?: string }>(
        'rpc/reserve_wallet_credits',
        {
          method: 'POST',
          body: JSON.stringify({
            p_user_id: userId,
            p_cost_micros: costMicros,
            p_action_type: 'image_gen',
            p_reference_id: referenceId,
            p_idempotency_key: idempotencyKey,
            p_reason: reason,
          }),
        }
      );
      if (!res.ok) return { ok: false, error: res.error || `HTTP ${res.status}` };
      return {
        ok: Boolean(res.data?.ok),
        deduplicated: res.data?.deduplicated,
        error: res.data?.error,
      };
    },
    capture: async ({ userId, referenceId, idempotencyKey, reason }) => {
      const res = await supabaseRest<{ ok?: boolean; deduplicated?: boolean; error?: string }>(
        'rpc/capture_wallet_hold',
        {
          method: 'POST',
          body: JSON.stringify({
            p_user_id: userId,
            p_reference_id: referenceId,
            p_idempotency_key: idempotencyKey,
            p_reason: reason,
          }),
        }
      );
      if (!res.ok) throw new Error(`capture_wallet_hold failed: ${res.error || res.status}`);
      return {
        ok: Boolean(res.data?.ok),
        deduplicated: res.data?.deduplicated,
        error: res.data?.error,
      };
    },
    release: async ({ userId, referenceId, idempotencyKey, reason }) => {
      const res = await supabaseRest<{ ok?: boolean; deduplicated?: boolean; error?: string }>(
        'rpc/release_wallet_hold',
        {
          method: 'POST',
          body: JSON.stringify({
            p_user_id: userId,
            p_reference_id: referenceId,
            p_idempotency_key: idempotencyKey,
            p_reason: reason,
          }),
        }
      );
      if (!res.ok) throw new Error(`release_wallet_hold failed: ${res.error || res.status}`);
      return {
        ok: Boolean(res.data?.ok),
        deduplicated: res.data?.deduplicated,
        error: res.data?.error,
      };
    },
  };
}

/**
 * Re-dispatches a previously persisted job whose initial queue.send() failed.
 * Reuses the exact same `jobId` and `idempotencyKey` so no duplicate job or
 * duplicate credit hold can occur.
 */
export async function recoverFailedDispatchJob(
  msg: GenerationQueueMessage,
  deps: { store: GenerationJobStore; queue: QueueProducerBinding<GenerationQueueMessage> }
): Promise<{ ok: boolean; recovered: boolean; reason?: string }> {
  const existing = await deps.store.get(msg.jobId);
  if (!existing) {
    return { ok: false, recovered: false, reason: 'Job not found' };
  }
  if (existing.status !== 'queued') {
    return { ok: true, recovered: false, reason: `Job already in status "${existing.status}"` };
  }
  await deps.queue.send(msg);
  return { ok: true, recovered: true };
}

/**
 * Executes a queued generation message through the EXISTING `callLiveImageApi`
 * Gemini pipeline, uploads the output to private `renders` storage, and persists
 * the generation record to Supabase. Throws on storage or DB failure so credits
 * are NEVER captured without persisted output.
 */
export async function executeQueuedGeneration(
  msg: GenerationQueueMessage
): Promise<{ renderImage: string }> {
  const startedAt = Date.now();
  const apiResult = await callLiveImageApi(
    msg.prompt,
    'gemini',
    undefined,
    msg.resolution,
    true
  );

  if (!apiResult.imageUrl) {
    const errMsg = apiResult.error || 'Gemini generation returned no image.';
    if (isRetryableProviderFailure(errMsg)) {
      throw new RetryableGenerationError(errMsg);
    }
    throw new Error(errMsg);
  }

  let renderImagePath = apiResult.imageUrl;
  if (apiResult.imageUrl.startsWith('data:')) {
    const uploadedPath = await uploadDataUrlToSupabaseStorage({
      bucket: 'renders',
      objectPath: `${msg.userId}/${msg.jobId}.png`,
      dataUrl: apiResult.imageUrl,
    });
    if (!uploadedPath) {
      throw new RetryableGenerationError('Failed to persist rendered image to storage.');
    }
    renderImagePath = uploadedPath;
  }

  const persisted = await persistGenerationToSupabase({
    id: msg.jobId,
    traceId: msg.traceId,
    userId: msg.userId,
    modelId: apiResult.modelId,
    promptRedacted: msg.prompt,
    resolution: msg.resolution,
    aspectRatio: '3:4',
    status: 'succeeded',
    creditsChargedMicros: msg.costMicros,
    providerCostUsdMicros: apiResult.providerCostUsdMicros,
    latencyMs: Date.now() - startedAt,
    renderImagePath,
    attempts: apiResult.attempts,
  });

  if (!persisted.persisted) {
    throw new RetryableGenerationError(
      `Failed to persist generation record: ${persisted.error || 'DB_ERROR'}`
    );
  }

  return { renderImage: renderImagePath };
}

/**
 * Unified Cloudflare Queues entry point handler for `ai-image-uat`.
 */
export async function handleGenerationQueueBatch(
  batch: QueueBatchHandle<GenerationQueueMessage>
): Promise<void> {
  const store = createSupabaseGenerationJobStore();
  const wallet = createSupabaseWalletHoldClient();

  if (batch.queue === UAT_DLQ_QUEUE) {
    await processGenerationDlqBatch(batch, { store, wallet });
    return;
  }

  await processGenerationQueueBatch(batch, {
    store,
    wallet,
    executeGeneration: executeQueuedGeneration,
    maxRetries: DEFAULT_MAX_RETRIES,
    retryBaseSeconds: DEFAULT_RETRY_BASE_SECONDS,
  });
}
