import {
  BACKDROP_LABEL_MAP,
  CASTING_MODEL_NAME_MAP,
} from '../../contracts/mobile-generation';
import { callLiveImageApi } from '../generation';
import { compileIntelligentPrompt } from '../prompt-intelligence';
import { persistGenerationToSupabase } from './generation-persist';
import { verifyOwnedStorageObject } from './storage-guard';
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

function encodeBytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Executes a queued generation message through the EXISTING `callLiveImageApi`
 * Gemini pipeline, uploads the output to private `renders` storage, and persists
 * the generation record to Supabase. Throws on storage or DB failure so credits
 * are NEVER captured without persisted output.
 *
 * When `autoPromptMode: true`, invokes existing `compileIntelligentPrompt()`.
 * Never silently falls back to manual prompting if Auto-Prompt compilation fails.
 */
export async function executeQueuedGeneration(
  msg: GenerationQueueMessage
): Promise<{ renderImage: string }> {
  const startedAt = Date.now();
  let garmentInput: { mimeType: string; data: string; label?: string } | undefined;
  let referenceInput:
    | { mimeType: string; data: string; matchMode: 'background' | 'pose' | 'lighting' | 'background_and_pose' }
    | undefined;

  if (msg.garmentImagePath) {
    const verifiedGarment = await verifyOwnedStorageObject({
      bucket: 'garments',
      objectPath: msg.garmentImagePath,
      userId: msg.userId,
    });
    if (!verifiedGarment.ok) {
      throw new Error(`Garment image verification failed: ${verifiedGarment.error}`);
    }
    garmentInput = {
      mimeType: verifiedGarment.mimeType,
      data: encodeBytesToBase64(verifiedGarment.bytes),
      label: msg.category || 'Apparel',
    };
  }

  if (msg.referenceImagePath) {
    const verifiedRef = await verifyOwnedStorageObject({
      bucket: 'garments',
      objectPath: msg.referenceImagePath,
      userId: msg.userId,
    });
    if (!verifiedRef.ok) {
      throw new Error(`Reference image verification failed: ${verifiedRef.error}`);
    }
    referenceInput = {
      mimeType: verifiedRef.mimeType,
      data: encodeBytesToBase64(verifiedRef.bytes),
      matchMode: msg.referenceMatchMode || 'background',
    };
  }

  const castingModelName =
    (msg.castingModelId && CASTING_MODEL_NAME_MAP.get(msg.castingModelId)) || 'Studio Model';
  const backdropLabel =
    (msg.backdrop && BACKDROP_LABEL_MAP.get(msg.backdrop)) || 'Minimalist Travertine Daylight Studio';
  const aspectRatio = msg.aspectRatio || '3:4';

  let finalPrompt = msg.prompt;
  let promptSource: string | undefined;
  let learnedSignals: string[] | undefined;

  if (msg.autoPromptMode) {
    const compiled = await compileIntelligentPrompt({
      oneLineComment: msg.oneLineComment || '',
      garmentDescription: msg.garmentDescription || '',
      category: msg.category || 'Apparel',
      modelName: castingModelName,
      gender: msg.gender || 'Women',
      backdrop: backdropLabel,
      aspectRatio,
      resolution: msg.resolution,
      referenceMatchMode: msg.referenceMatchMode,
      hasReferenceImage: Boolean(referenceInput),
      garmentImage: garmentInput ? { mimeType: garmentInput.mimeType, data: garmentInput.data } : undefined,
      referenceImage: referenceInput
        ? { mimeType: referenceInput.mimeType, data: referenceInput.data }
        : undefined,
    });
    finalPrompt = compiled.finalPrompt;
    promptSource = compiled.source;
    learnedSignals = compiled.learnedSignals;
  }

  const apiResult = await callLiveImageApi(
    finalPrompt,
    'gemini',
    garmentInput,
    msg.resolution,
    true,
    [],
    referenceInput,
    aspectRatio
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
    promptRedacted: finalPrompt,
    resolution: msg.resolution,
    aspectRatio,
    status: 'succeeded',
    creditsChargedMicros: msg.costMicros,
    providerCostUsdMicros: apiResult.providerCostUsdMicros,
    latencyMs: Date.now() - startedAt,
    category: msg.category,
    gender: msg.gender,
    castingModelName: msg.castingModelId ? castingModelName : undefined,
    backdrop: msg.backdrop ? backdropLabel : undefined,
    autoPromptMode: msg.autoPromptMode,
    garmentDescription: msg.garmentDescription,
    oneLineComment: msg.oneLineComment,
    referenceImagePath: msg.referenceImagePath,
    referenceMatchMode: msg.referenceMatchMode,
    promptSource,
    learnedSignals,
    sourceImagePath: msg.garmentImagePath,
    renderImagePath,
    clientSource: 'mobile',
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
