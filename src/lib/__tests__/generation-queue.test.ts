import { describe, expect, it, vi } from 'vitest';
import { recoverFailedDispatchJob } from '../server/core/generation-consumer';
import {
  dispatchGenerationJob,
  processGenerationDlqBatch,
  processGenerationQueueBatch,
  RetryableGenerationError,
  UAT_DLQ_QUEUE,
  UAT_PRIMARY_QUEUE,
  type GenerationJobStore,
  type GenerationQueueMessage,
  type QueueMessageHandle,
  type WalletHoldClient,
} from '../server/core/generation-queue';
import type { GenerationJobRecord } from '../server/core/job-queue';

function createInMemoryHarness(initialBalance = 100) {
  const jobs = new Map<string, GenerationJobRecord>();
  const dispatchErrors = new Map<string, string>();
  const holds = new Map<string, { amount: number; status: 'held' | 'captured' | 'released' }>();
  const seenKeys = new Set<string>();
  let available = initialBalance;
  let held = 0;

  const store: GenerationJobStore = {
    async createOrGet(record) {
      if (record.idempotencyKey) {
        for (const existing of jobs.values()) {
          if (existing.userId === record.userId && existing.idempotencyKey === record.idempotencyKey) {
            return { job: existing, deduplicated: true };
          }
        }
      }
      const now = Date.now();
      const created: GenerationJobRecord = { ...record, status: 'queued', createdAtMs: now, updatedAtMs: now };
      jobs.set(created.jobId, created);
      return { job: created, deduplicated: false };
    },
    async get(jobId) {
      return jobs.get(jobId) ?? null;
    },
    async markRunning(jobId) {
      const j = jobs.get(jobId);
      if (!j) return null;
      const updated = { ...j, status: 'running' as const, updatedAtMs: Date.now() };
      jobs.set(jobId, updated);
      return updated;
    },
    async markSucceeded(jobId, renderImage) {
      const j = jobs.get(jobId);
      if (!j) return null;
      const updated = { ...j, status: 'succeeded' as const, renderImage, updatedAtMs: Date.now() };
      jobs.set(jobId, updated);
      return updated;
    },
    async markFailed(jobId, error) {
      const j = jobs.get(jobId);
      if (!j) return null;
      const updated = { ...j, status: 'failed' as const, error, updatedAtMs: Date.now() };
      jobs.set(jobId, updated);
      return updated;
    },
    async markDispatchFailed(jobId, error) {
      dispatchErrors.set(jobId, error);
      return jobs.get(jobId) ?? null;
    },
  };

  const wallet: WalletHoldClient = {
    async reserve({ costMicros, referenceId, idempotencyKey }) {
      if (seenKeys.has(idempotencyKey)) return { ok: true, deduplicated: true };
      if (available < costMicros) return { ok: false, error: 'Insufficient credits' };
      seenKeys.add(idempotencyKey);
      available -= costMicros;
      held += costMicros;
      holds.set(referenceId, { amount: costMicros, status: 'held' });
      return { ok: true, deduplicated: false };
    },
    async capture({ referenceId, idempotencyKey }) {
      if (seenKeys.has(idempotencyKey)) return { ok: true, deduplicated: true };
      const h = holds.get(referenceId);
      if (!h || h.status !== 'held') return { ok: true, deduplicated: true };
      seenKeys.add(idempotencyKey);
      held -= h.amount;
      h.status = 'captured';
      return { ok: true, deduplicated: false };
    },
    async release({ referenceId, idempotencyKey }) {
      if (seenKeys.has(idempotencyKey)) return { ok: true, deduplicated: true };
      const h = holds.get(referenceId);
      if (!h || h.status !== 'held') return { ok: true, deduplicated: true };
      seenKeys.add(idempotencyKey);
      held -= h.amount;
      available += h.amount;
      h.status = 'released';
      return { ok: true, deduplicated: false };
    },
  };

  return {
    store,
    wallet,
    jobs,
    dispatchErrors,
    holds,
    balance: () => ({ available, held }),
  };
}

function makeMessage(body: GenerationQueueMessage, attempts = 1) {
  const ack = vi.fn();
  const retry = vi.fn();
  const handle: QueueMessageHandle<GenerationQueueMessage> = {
    id: `msg-${body.jobId}-${attempts}`,
    body,
    attempts,
    ack,
    retry,
  };
  return { handle, ack, retry };
}

const baseInput = {
  jobId: 'job-1',
  traceId: 'tr-1',
  userId: 'user-1',
  idempotencyKey: 'idem-1',
  modelId: 'gemini-nano-banana-3',
  provider: 'gemini',
  prompt: 'Editorial silk saree studio shoot',
  resolution: '2K' as const,
  costMicros: 20,
};

describe('ATELIER durable generation queue (UAT)', () => {
  it('1. Normal queue processing produces one generation and captures hold once', async () => {
    const h = createInMemoryHarness(100);
    const sent: GenerationQueueMessage[] = [];

    const dispatch = await dispatchGenerationJob(baseInput, {
      store: h.store,
      wallet: h.wallet,
      queue: { send: async (m) => { sent.push(m); } },
    });

    expect(dispatch.ok).toBe(true);
    expect(h.balance()).toEqual({ available: 80, held: 20 });

    const { handle, ack, retry } = makeMessage(sent[0], 1);
    const exec = vi.fn(async () => ({ renderImage: 'renders/user-1/out.png' }));
    await processGenerationQueueBatch(
      { queue: UAT_PRIMARY_QUEUE, messages: [handle] },
      { store: h.store, wallet: h.wallet, executeGeneration: exec }
    );

    expect(exec).toHaveBeenCalledTimes(1);
    expect(ack).toHaveBeenCalledTimes(1);
    expect(retry).not.toHaveBeenCalled();
    expect(h.jobs.get('job-1')?.status).toBe('succeeded');
    expect(h.balance()).toEqual({ available: 80, held: 0 });
  });

  it('2. Duplicate delivery causes no duplicate generation or credit deduction', async () => {
    const h = createInMemoryHarness(100);
    const sent: GenerationQueueMessage[] = [];

    await dispatchGenerationJob(baseInput, {
      store: h.store,
      wallet: h.wallet,
      queue: { send: async (m) => { sent.push(m); } },
    });

    const dupDispatch = await dispatchGenerationJob(
      { ...baseInput, jobId: 'job-dup' },
      { store: h.store, wallet: h.wallet, queue: { send: async (m) => { sent.push(m); } } }
    );
    expect(dupDispatch.ok && dupDispatch.deduplicated).toBe(true);
    expect(sent).toHaveLength(1);
    expect(h.balance()).toEqual({ available: 80, held: 20 });

    const exec = vi.fn(async () => ({ renderImage: 'renders/user-1/out.png' }));
    const m1 = makeMessage(sent[0], 1);
    const m2 = makeMessage(sent[0], 2);

    await processGenerationQueueBatch(
      { queue: UAT_PRIMARY_QUEUE, messages: [m1.handle, m2.handle] },
      { store: h.store, wallet: h.wallet, executeGeneration: exec }
    );

    expect(exec).toHaveBeenCalledTimes(1);
    expect(m1.ack).toHaveBeenCalledTimes(1);
    expect(m2.ack).toHaveBeenCalledTimes(1);
    expect(h.balance()).toEqual({ available: 80, held: 0 });
  });

  it('3. Consumer restart while job is running safely retries execution', async () => {
    const h = createInMemoryHarness(100);
    const sent: GenerationQueueMessage[] = [];

    await dispatchGenerationJob(baseInput, {
      store: h.store,
      wallet: h.wallet,
      queue: { send: async (m) => { sent.push(m); } },
    });

    await h.store.markRunning('job-1'); // simulates mid-flight worker restart

    const exec = vi.fn(async () => ({ renderImage: 'renders/user-1/recovered.png' }));
    const { handle, ack } = makeMessage(sent[0], 2);
    await processGenerationQueueBatch(
      { queue: UAT_PRIMARY_QUEUE, messages: [handle] },
      { store: h.store, wallet: h.wallet, executeGeneration: exec }
    );

    expect(exec).toHaveBeenCalledTimes(1);
    expect(ack).toHaveBeenCalledTimes(1);
    expect(h.jobs.get('job-1')?.status).toBe('succeeded');
    expect(h.balance()).toEqual({ available: 80, held: 0 });
  });

  it('4. Temporary provider failure triggers controlled retry while keeping hold', async () => {
    const h = createInMemoryHarness(100);
    const sent: GenerationQueueMessage[] = [];

    await dispatchGenerationJob(baseInput, {
      store: h.store,
      wallet: h.wallet,
      queue: { send: async (m) => { sent.push(m); } },
    });

    const { handle, ack, retry } = makeMessage(sent[0], 1);
    await processGenerationQueueBatch(
      { queue: UAT_PRIMARY_QUEUE, messages: [handle] },
      {
        store: h.store,
        wallet: h.wallet,
        executeGeneration: async () => {
          throw new RetryableGenerationError('Provider 429 rate limited');
        },
        maxRetries: 3,
      }
    );

    expect(retry).toHaveBeenCalledWith({ delaySeconds: 15 });
    expect(ack).not.toHaveBeenCalled();
    expect(h.balance()).toEqual({ available: 80, held: 20 });
  });

  it('5. Exhausted retries release hold and route safely via DLQ reconciliation', async () => {
    const h = createInMemoryHarness(100);
    const sent: GenerationQueueMessage[] = [];

    await dispatchGenerationJob(baseInput, {
      store: h.store,
      wallet: h.wallet,
      queue: { send: async (m) => { sent.push(m); } },
    });

    const primary = makeMessage(sent[0], 3);
    await processGenerationQueueBatch(
      { queue: UAT_PRIMARY_QUEUE, messages: [primary.handle] },
      {
        store: h.store,
        wallet: h.wallet,
        executeGeneration: async () => {
          throw new RetryableGenerationError('Provider timeout');
        },
        maxRetries: 3,
      }
    );

    expect(primary.ack).toHaveBeenCalledTimes(1);
    expect(h.jobs.get('job-1')?.status).toBe('failed');
    expect(h.balance()).toEqual({ available: 100, held: 0 });

    const dlqMsg = makeMessage(sent[0], 1);
    await processGenerationDlqBatch(
      { queue: UAT_DLQ_QUEUE, messages: [dlqMsg.handle] },
      { store: h.store, wallet: h.wallet }
    );
    expect(dlqMsg.ack).toHaveBeenCalledTimes(1);
    expect(h.balance()).toEqual({ available: 100, held: 0 });
  });

  it('6. Terminal failure releases hold immediately without retrying', async () => {
    const h = createInMemoryHarness(100);
    const sent: GenerationQueueMessage[] = [];

    await dispatchGenerationJob(baseInput, {
      store: h.store,
      wallet: h.wallet,
      queue: { send: async (m) => { sent.push(m); } },
    });

    const { handle, ack, retry } = makeMessage(sent[0], 1);
    await processGenerationQueueBatch(
      { queue: UAT_PRIMARY_QUEUE, messages: [handle] },
      {
        store: h.store,
        wallet: h.wallet,
        executeGeneration: async () => {
          throw new Error('Policy violation: unsupported content');
        },
      }
    );

    expect(retry).not.toHaveBeenCalled();
    expect(ack).toHaveBeenCalledTimes(1);
    expect(h.jobs.get('job-1')?.status).toBe('failed');
    expect(h.balance()).toEqual({ available: 100, held: 0 });
  });

  it('7. Dispatch failure preserves persisted job row as recoverable without losing request', async () => {
    const h = createInMemoryHarness(100);

    const res = await dispatchGenerationJob(baseInput, {
      store: h.store,
      wallet: h.wallet,
      queue: {
        send: async () => {
          throw new Error('Queue temporarily unavailable');
        },
      },
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.stage).toBe('dispatch');
      expect(res.recoverable).toBe(true);
    }
    expect(h.jobs.get('job-1')?.status).toBe('queued');
    expect(h.dispatchErrors.get('job-1')).toContain('Queue temporarily unavailable');
    expect(h.balance()).toEqual({ available: 80, held: 20 });
  });

  it('8. Insufficient credits marks job failed before enqueueing anything', async () => {
    const h = createInMemoryHarness(5);
    const send = vi.fn(async () => {});

    const res = await dispatchGenerationJob(baseInput, {
      store: h.store,
      wallet: h.wallet,
      queue: { send },
    });

    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.stage).toBe('hold');
    expect(send).not.toHaveBeenCalled();
    expect(h.jobs.get('job-1')?.status).toBe('failed');
    expect(h.balance()).toEqual({ available: 5, held: 0 });
  });

  it('9. Database persistence failure never marks job succeeded or captures credits', async () => {
    const h = createInMemoryHarness(100);
    const sent: GenerationQueueMessage[] = [];

    await dispatchGenerationJob(baseInput, {
      store: h.store,
      wallet: h.wallet,
      queue: { send: async (m) => { sent.push(m); } },
    });

    const { handle, ack, retry } = makeMessage(sent[0], 1);
    await processGenerationQueueBatch(
      { queue: UAT_PRIMARY_QUEUE, messages: [handle] },
      {
        store: h.store,
        wallet: h.wallet,
        executeGeneration: async () => {
          throw new RetryableGenerationError('Failed to persist generation record: DB_ERROR');
        },
        maxRetries: 3,
      }
    );

    expect(retry).toHaveBeenCalledTimes(1);
    expect(ack).not.toHaveBeenCalled();
    expect(h.jobs.get('job-1')?.status).not.toBe('succeeded');
    expect(h.balance()).toEqual({ available: 80, held: 20 });
  });

  it('10. Recovering a dispatch-failed persisted job re-enqueues without duplicate hold', async () => {
    const h = createInMemoryHarness(100);
    const sent: GenerationQueueMessage[] = [];

    const initial = await dispatchGenerationJob(baseInput, {
      store: h.store,
      wallet: h.wallet,
      queue: {
        send: async () => {
          throw new Error('Initial queue outage');
        },
      },
    });
    expect(initial.ok).toBe(false);
    expect(h.balance()).toEqual({ available: 80, held: 20 });

    const recovered = await recoverFailedDispatchJob(
      {
        jobId: baseInput.jobId,
        traceId: baseInput.traceId,
        userId: baseInput.userId,
        idempotencyKey: baseInput.idempotencyKey,
        costMicros: baseInput.costMicros,
        resolution: baseInput.resolution,
        prompt: baseInput.prompt,
        enqueuedAt: new Date().toISOString(),
      },
      {
        store: h.store,
        queue: { send: async (m) => { sent.push(m); } },
      }
    );

    expect(recovered).toEqual({ ok: true, recovered: true });
    expect(sent).toHaveLength(1);
    expect(h.balance()).toEqual({ available: 80, held: 20 });
  });

  it('11. Concurrent requests cannot overdraw wallet balance', async () => {
    const h = createInMemoryHarness(30);
    const sent: GenerationQueueMessage[] = [];
    const queue = { send: async (m: GenerationQueueMessage) => { sent.push(m); } };

    const [r1, r2] = await Promise.all([
      dispatchGenerationJob({ ...baseInput, jobId: 'job-c1', idempotencyKey: 'idem-c1' }, { store: h.store, wallet: h.wallet, queue }),
      dispatchGenerationJob({ ...baseInput, jobId: 'job-c2', idempotencyKey: 'idem-c2' }, { store: h.store, wallet: h.wallet, queue }),
    ]);

    const okCount = [r1, r2].filter((r) => r.ok).length;
    const failCount = [r1, r2].filter((r) => !r.ok).length;
    expect(okCount).toBe(1);
    expect(failCount).toBe(1);
    expect(sent).toHaveLength(1);
    expect(h.balance()).toEqual({ available: 10, held: 20 });
  });

  it('12. Same idempotency key with different normalized payload returns idempotency_conflict', async () => {
    const h = createInMemoryHarness(100);
    const sent: GenerationQueueMessage[] = [];
    const queue = { send: async (m: GenerationQueueMessage) => { sent.push(m); } };

    const first = await dispatchGenerationJob(baseInput, { store: h.store, wallet: h.wallet, queue });
    expect(first.ok).toBe(true);

    // Same key, identical normalized prompt (extra whitespace ignored) -> deduplicated OK
    const sameNorm = await dispatchGenerationJob(
      { ...baseInput, jobId: 'job-norm', prompt: '  Editorial   silk saree studio shoot  ' },
      { store: h.store, wallet: h.wallet, queue }
    );
    expect(sameNorm.ok && sameNorm.deduplicated).toBe(true);

    // Same key, different resolution (same prompt & model) -> idempotency_conflict (409)
    const diffRes = await dispatchGenerationJob(
      { ...baseInput, jobId: 'job-diff-res', resolution: '4K' },
      { store: h.store, wallet: h.wallet, queue }
    );
    expect(diffRes.ok).toBe(false);
    if (!diffRes.ok) {
      expect(diffRes.stage).toBe('idempotency_conflict');
    }

    // Same key, different prompt -> idempotency_conflict (409)
    const conflict = await dispatchGenerationJob(
      { ...baseInput, jobId: 'job-diff', prompt: 'Completely different linen kurta shoot' },
      { store: h.store, wallet: h.wallet, queue }
    );
    expect(conflict.ok).toBe(false);
    if (!conflict.ok) {
      expect(conflict.stage).toBe('idempotency_conflict');
    }
    expect(sent).toHaveLength(1);
    expect(h.balance()).toEqual({ available: 80, held: 20 });
  });
});
