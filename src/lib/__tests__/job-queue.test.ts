import { beforeEach, describe, expect, it } from 'vitest';
import {
  cancelAuthorizedJob,
  canTransitionJob,
  createOrGetIdempotentJob,
  getAuthorizedJob,
  resetJobQueueForTests,
  transitionJob,
} from '../server/core/job-queue';

describe('Durable Async Generation Job Queue', () => {
  beforeEach(() => {
    resetJobQueueForTests();
  });

  it('creates queued jobs and deduplicates by idempotencyKey per user', async () => {
    const first = await createOrGetIdempotentJob({
      jobId: 'AT-1001',
      traceId: 'tr_1',
      userId: 'user-1',
      idempotencyKey: 'idem-abc',
      modelId: 'gemini-nano-banana-2.1',
      provider: 'Google Gemini',
      configured: true,
      prompt: 'red silk dress',
      renderImage: null,
      attempts: [],
      providerCostUsdMicros: 0,
    });
    expect(first.deduplicated).toBe(false);
    expect(first.job.status).toBe('queued');

    const dup = await createOrGetIdempotentJob({
      jobId: 'AT-1002',
      traceId: 'tr_2',
      userId: 'user-1',
      idempotencyKey: 'idem-abc',
      modelId: 'gemini-nano-banana-2.1',
      provider: 'Google Gemini',
      configured: true,
      prompt: 'red silk dress',
      renderImage: null,
      attempts: [],
      providerCostUsdMicros: 0,
    });
    expect(dup.deduplicated).toBe(true);
    expect(dup.job.jobId).toBe('AT-1001');
  });

  it('enforces explicit state transitions and rejects terminal mutations', async () => {
    expect(canTransitionJob('queued', 'running')).toBe(true);
    expect(canTransitionJob('succeeded', 'failed')).toBe(false);

    await createOrGetIdempotentJob({
      jobId: 'AT-2001',
      traceId: 'tr_2001',
      userId: 'user-1',
      modelId: 'gemini-nano-banana-2.1',
      provider: 'Google Gemini',
      configured: true,
      prompt: 'blazer',
      renderImage: null,
      attempts: [],
      providerCostUsdMicros: 0,
    });

    const running = await transitionJob('AT-2001', 'running');
    expect(running?.status).toBe('running');

    const done = await transitionJob('AT-2001', 'succeeded', {
      renderImage: 'data:image/png;base64,AAAA',
    });
    expect(done?.status).toBe('succeeded');

    const invalid = await transitionJob('AT-2001', 'failed', { error: 'should not overwrite' });
    expect(invalid?.status).toBe('succeeded');
  });

  it('enforces cross-account job ownership and cancellation rules', async () => {
    await createOrGetIdempotentJob({
      jobId: 'AT-3001',
      traceId: 'tr_3001',
      userId: 'user-1',
      modelId: 'gemini-nano-banana-2.1',
      provider: 'Google Gemini',
      configured: true,
      prompt: 'coat',
      renderImage: null,
      attempts: [],
      providerCostUsdMicros: 0,
    });

    const crossRead = await getAuthorizedJob('AT-3001', 'user-2', false);
    expect(crossRead.ok).toBe(false);

    const crossCancel = await cancelAuthorizedJob('AT-3001', 'user-2', false);
    expect(crossCancel.ok).toBe(false);

    const ownerCancel = await cancelAuthorizedJob('AT-3001', 'user-1', false);
    expect(ownerCancel.ok).toBe(true);
    if (ownerCancel.ok) {
      expect(ownerCancel.job.status).toBe('cancelled');
    }
  });
});
