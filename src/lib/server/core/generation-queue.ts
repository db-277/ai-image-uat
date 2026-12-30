import type { GenerationJobRecord } from './job-queue';

export const UAT_PRIMARY_QUEUE = 'atelier-generation-uat';
export const UAT_DLQ_QUEUE = 'atelier-generation-uat-dlq';
export const DEFAULT_MAX_RETRIES = 3;
export const DEFAULT_RETRY_BASE_SECONDS = 15;

export interface GenerationQueueMessage {
  jobId: string;
  traceId: string;
  userId: string;
  idempotencyKey: string;
  costMicros: number;
  resolution: '1K' | '2K' | '4K';
  prompt: string;
  enqueuedAt: string;
}

export interface QueueProducerBinding<T = GenerationQueueMessage> {
  send(message: T): Promise<void>;
}

export interface QueueMessageHandle<T = GenerationQueueMessage> {
  readonly id: string;
  readonly body: T;
  readonly attempts: number;
  ack(): void;
  retry(options?: { delaySeconds?: number }): void;
}

export interface QueueBatchHandle<T = GenerationQueueMessage> {
  readonly queue: string;
  readonly messages: readonly QueueMessageHandle<T>[];
}

export class RetryableGenerationError extends Error {
  readonly retryable = true;
  constructor(message: string) {
    super(message);
    this.name = 'RetryableGenerationError';
  }
}

export interface WalletHoldClient {
  reserve(input: {
    userId: string;
    costMicros: number;
    referenceId: string;
    idempotencyKey: string;
    reason: string;
  }): Promise<{ ok: boolean; deduplicated?: boolean; error?: string }>;
  capture(input: {
    userId: string;
    referenceId: string;
    idempotencyKey: string;
    reason: string;
  }): Promise<{ ok: boolean; deduplicated?: boolean; error?: string }>;
  release(input: {
    userId: string;
    referenceId: string;
    idempotencyKey: string;
    reason: string;
  }): Promise<{ ok: boolean; deduplicated?: boolean; error?: string }>;
}

export interface GenerationJobStore {
  createOrGet(
    record: Omit<GenerationJobRecord, 'status' | 'createdAtMs' | 'updatedAtMs'>
  ): Promise<{ job: GenerationJobRecord; deduplicated: boolean }>;
  get(jobId: string): Promise<GenerationJobRecord | null>;
  markRunning(jobId: string): Promise<GenerationJobRecord | null>;
  markSucceeded(jobId: string, renderImage: string): Promise<GenerationJobRecord | null>;
  markFailed(jobId: string, error: string): Promise<GenerationJobRecord | null>;
  markDispatchFailed?(jobId: string, error: string): Promise<GenerationJobRecord | null>;
}

export interface DispatchDependencies {
  store: GenerationJobStore;
  wallet: WalletHoldClient;
  queue: QueueProducerBinding<GenerationQueueMessage>;
}

export interface DispatchInput {
  jobId: string;
  traceId: string;
  userId: string;
  userEmail?: string;
  idempotencyKey: string;
  modelId: string;
  provider: string;
  prompt: string;
  resolution: '1K' | '2K' | '4K';
  costMicros: number;
}

export type DispatchResult =
  | { ok: true; job: GenerationJobRecord; deduplicated: boolean; queued: true }
  | {
      ok: false;
      stage: 'hold' | 'dispatch' | 'idempotency_conflict';
      job: GenerationJobRecord;
      error: string;
      recoverable: boolean;
    };

function normalizePrompt(prompt: string): string {
  return prompt.trim().replace(/\s+/g, ' ');
}

/**
 * Durable generation producer flow:
 * 1. Persist job row BEFORE hold/dispatch so no request is ever lost.
 * 2. Atomically reserve credits via hold RPC using deterministic idempotency key.
 * 3. Enqueue onto Cloudflare Queue. If dispatch fails, retain job record as
 *    recoverable and release the hold if requested or allow safe re-dispatch.
 */
export async function dispatchGenerationJob(
  input: DispatchInput,
  deps: DispatchDependencies
): Promise<DispatchResult> {
  // 1. Persist job first
  const { job, deduplicated } = await deps.store.createOrGet({
    jobId: input.jobId,
    traceId: input.traceId,
    userId: input.userId,
    userEmail: input.userEmail,
    idempotencyKey: input.idempotencyKey,
    modelId: input.modelId,
    provider: input.provider,
    configured: true,
    prompt: input.prompt,
    renderImage: null,
    attempts: [],
    providerCostUsdMicros: 0,
  });

  if (deduplicated) {
    const samePrompt = normalizePrompt(job.prompt) === normalizePrompt(input.prompt);
    const sameModel = job.modelId === input.modelId;
    if (!samePrompt || !sameModel) {
      return {
        ok: false,
        stage: 'idempotency_conflict',
        job,
        error: 'Idempotency key was already used with a different generation payload.',
        recoverable: false,
      };
    }
    return { ok: true, job, deduplicated: true, queued: true };
  }

  // 2. Reserve wallet credits atomically
  const hold = await deps.wallet.reserve({
    userId: input.userId,
    costMicros: input.costMicros,
    referenceId: job.jobId,
    idempotencyKey: `hold:${job.jobId}`,
    reason: `AI generation hold (${input.resolution})`,
  });

  if (!hold.ok) {
    const failed = await deps.store.markFailed(job.jobId, hold.error || 'Insufficient credits');
    return {
      ok: false,
      stage: 'hold',
      job: failed || job,
      error: hold.error || 'Insufficient credits',
      recoverable: false,
    };
  }

  // 3. Dispatch to durable queue
  const message: GenerationQueueMessage = {
    jobId: job.jobId,
    traceId: job.traceId,
    userId: job.userId,
    idempotencyKey: input.idempotencyKey,
    costMicros: input.costMicros,
    resolution: input.resolution,
    prompt: input.prompt,
    enqueuedAt: new Date().toISOString(),
  };

  try {
    await deps.queue.send(message);
    return { ok: true, job, deduplicated: false, queued: true };
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Queue dispatch failed';
    // Keep job record intact and marked recoverable so reconciliation can re-enqueue
    // without losing the user's request or double-reserving credits.
    const marked = (await deps.store.markDispatchFailed?.(job.jobId, reason)) || job;
    return {
      ok: false,
      stage: 'dispatch',
      job: marked,
      error: `Dispatch failed: ${reason}`,
      recoverable: true,
    };
  }
}

export interface ConsumerDependencies {
  store: GenerationJobStore;
  wallet: WalletHoldClient;
  executeGeneration: (msg: GenerationQueueMessage) => Promise<{ renderImage: string }>;
  maxRetries?: number;
  retryBaseSeconds?: number;
}

export function computeRetryDelaySeconds(attempt: number, baseSeconds = DEFAULT_RETRY_BASE_SECONDS): number {
  const safeAttempt = Math.max(1, attempt);
  return Math.min(300, baseSeconds * Math.pow(2, safeAttempt - 1));
}

/**
 * Idempotent primary queue consumer (`atelier-generation-uat`).
 * - Terminal jobs are immediately acked (prevents duplicate generation/billing).
 * - Success transitions job -> succeeded and captures hold exactly once.
 * - Retryable failures retry with bounded exponential backoff (hold stays active).
 * - Terminal failures or exhausted retries mark failed, release hold, and ack.
 */
export async function processGenerationQueueBatch(
  batch: QueueBatchHandle<GenerationQueueMessage>,
  deps: ConsumerDependencies
): Promise<{ acked: string[]; retried: string[] }> {
  const maxRetries = deps.maxRetries ?? DEFAULT_MAX_RETRIES;
  const retryBase = deps.retryBaseSeconds ?? DEFAULT_RETRY_BASE_SECONDS;
  const acked: string[] = [];
  const retried: string[] = [];

  for (const msg of batch.messages) {
    const body = msg.body;
    const existing = await deps.store.get(body.jobId);

    if (!existing) {
      // Unknown job — ack to avoid poison-pill loops, no wallet mutation.
      msg.ack();
      acked.push(body.jobId);
      continue;
    }

    if (
      existing.status === 'succeeded' ||
      existing.status === 'failed' ||
      existing.status === 'cancelled'
    ) {
      msg.ack();
      acked.push(body.jobId);
      continue;
    }

    await deps.store.markRunning(body.jobId);

    try {
      const result = await deps.executeGeneration(body);
      await deps.store.markSucceeded(body.jobId, result.renderImage);
      await deps.wallet.capture({
        userId: body.userId,
        referenceId: body.jobId,
        idempotencyKey: `capture:${body.jobId}`,
        reason: `AI generation captured (${body.resolution})`,
      });
      msg.ack();
      acked.push(body.jobId);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Generation failed';
      const isRetryable = err instanceof RetryableGenerationError;
      const attemptsExhausted = msg.attempts >= maxRetries;

      if (isRetryable && !attemptsExhausted) {
        msg.retry({ delaySeconds: computeRetryDelaySeconds(msg.attempts, retryBase) });
        retried.push(body.jobId);
      } else {
        await deps.store.markFailed(body.jobId, message);
        await deps.wallet.release({
          userId: body.userId,
          referenceId: body.jobId,
          idempotencyKey: `release:${body.jobId}`,
          reason: attemptsExhausted
            ? `AI generation exhausted retries: ${message}`
            : `AI generation failed: ${message}`,
        });
        msg.ack();
        acked.push(body.jobId);
      }
    }
  }

  return { acked, retried };
}

/**
 * Dead-letter queue consumer (`atelier-generation-uat-dlq`).
 * Ensures any message routed to DLQ marks the job failed for reconciliation
 * and releases any held credits idempotently.
 */
export async function processGenerationDlqBatch(
  batch: QueueBatchHandle<GenerationQueueMessage>,
  deps: Pick<ConsumerDependencies, 'store' | 'wallet'>
): Promise<{ acked: string[] }> {
  const acked: string[] = [];

  for (const msg of batch.messages) {
    const body = msg.body;
    const existing = await deps.store.get(body.jobId);

    if (existing && existing.status !== 'succeeded' && existing.status !== 'failed' && existing.status !== 'cancelled') {
      await deps.store.markFailed(body.jobId, 'Routed to dead-letter queue after exhausting retries.');
    }

    if (!existing || existing.status !== 'succeeded') {
      await deps.wallet.release({
        userId: body.userId,
        referenceId: body.jobId,
        idempotencyKey: `release:${body.jobId}`,
        reason: 'Dead-letter queue reconciliation release',
      });
    }

    msg.ack();
    acked.push(body.jobId);
  }

  return { acked };
}
