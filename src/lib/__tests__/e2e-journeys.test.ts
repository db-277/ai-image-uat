import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => {
    let validatorFn = (d: unknown) => d;
    const builder = {
      validator(fn: (d: unknown) => unknown) {
        validatorFn = fn;
        return builder;
      },
      handler(fn: (ctx: { data: unknown }) => unknown) {
        return async (ctx: { data: unknown }) => fn({ data: validatorFn(ctx.data) });
      },
    };
    return builder;
  },
}));

import * as supabaseAdmin from '../server/core/supabase-admin';
import { creativeAssetUrl } from '../creatives-cdn';
import { resetJobQueueForTests, createOrGetIdempotentJob, transitionJob, getAuthorizedJob } from '../server/core/job-queue';
import {
  consumeWalletCreditsServer,
  getWalletSnapshotForUser,
  grantWalletCreditsServer,
} from '../server/wallet';

describe('UAT End-to-End Journeys & S-07 DB Role Admin Auth (Q-02, S-07)', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
    delete process.env.VITE_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    resetJobQueueForTests();
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('[Q-02] completes full wallet grant -> idempotent job creation -> credit debit -> authorized job retrieval journey', async () => {
    const userId = `e2e-user-${Date.now()}`;

    // 1. Grant plan credits (simulating verified checkout)
    const grant = await grantWalletCreditsServer({
      userId,
      bucket: 'plan',
      credits: 50,
      actionType: 'plan_grant',
      referenceId: 'order-e2e-1',
      idempotencyKey: `grant-${userId}`,
      planId: 'starter-studio',
      reason: 'E2E Starter Plan Activation',
    });
    expect(grant.ok).toBe(true);

    const snapBefore = await getWalletSnapshotForUser(userId);
    const creditsBefore = snapBefore.totalCredits;
    expect(creditsBefore).toBeGreaterThanOrEqual(50);

    // 2. Create idempotent generation job
    const first = await createOrGetIdempotentJob({
      jobId: 'JOB-E2E-1',
      traceId: 'trace-e2e-1',
      userId,
      idempotencyKey: 'idem-e2e-shoot-1',
      modelId: 'gemini-2.5-flash-image',
      provider: 'Gemini',
      configured: true,
      prompt: 'Emerald silk saree editorial shoot',
      renderImage: null,
      attempts: [],
      providerCostUsdMicros: 0,
    });
    expect(first.deduplicated).toBe(false);

    const duplicate = await createOrGetIdempotentJob({
      jobId: 'JOB-E2E-2',
      traceId: 'trace-e2e-2',
      userId,
      idempotencyKey: 'idem-e2e-shoot-1',
      modelId: 'gemini-2.5-flash-image',
      provider: 'Gemini',
      configured: true,
      prompt: 'Emerald silk saree editorial shoot',
      renderImage: null,
      attempts: [],
      providerCostUsdMicros: 0,
    });
    expect(duplicate.deduplicated).toBe(true);
    expect(duplicate.job.jobId).toBe('JOB-E2E-1');

    // 3. Debit credits idempotently
    const debit = await consumeWalletCreditsServer({
      userId,
      credits: 4,
      actionType: 'image_gen',
      referenceId: first.job.jobId,
      idempotencyKey: 'idem-debit-e2e-1',
      reason: '4K Studio Shoot',
    });
    expect(debit.ok).toBe(true);
    expect(debit.totalCreditsAfter).toBe(creditsBefore - 4);

    // 4. Transition job to succeeded & verify tenant isolation
    await transitionJob(first.job.jobId, 'running');
    await transitionJob(first.job.jobId, 'succeeded', {
      renderImage: 'data:image/png;base64,AAAA',
    });

    const ownFetch = await getAuthorizedJob(first.job.jobId, userId, false);
    expect(ownFetch.ok).toBe(true);
    if (ownFetch.ok) expect(ownFetch.job.status).toBe('succeeded');

    const otherFetch = await getAuthorizedJob(first.job.jobId, 'other-tenant-user', false);
    expect(otherFetch.ok).toBe(false);
  });

  it('[S-07 / F-02] requireAdminSession fails closed without Supabase config and rejects unverified email', async () => {
    const denied = await supabaseAdmin.requireAdminSession({
      adminEmail: 'attacker@evil.com',
    });
    expect(denied.ok).toBe(false);

    process.env.ADMIN_OWNER_EMAIL = 'owner@atelier.studio';
    const noSupabase = await supabaseAdmin.requireAdminSession({
      adminEmail: 'owner@atelier.studio',
    });
    expect(noSupabase.ok).toBe(false);
  });

  it('[R-06] creativeAssetUrl rewrites /creatives/* paths when CDN URL is configured and falls back locally otherwise', () => {
    expect(creativeAssetUrl('/creatives/env-pure-white.jpg', '')).toBe(
      '/creatives/env-pure-white.jpg'
    );
    expect(
      creativeAssetUrl(
        '/creatives/env-pure-white.jpg',
        'https://xdldpicqbirzbtzsvgec.supabase.co/storage/v1/object/public/creatives/'
      )
    ).toBe(
      'https://xdldpicqbirzbtzsvgec.supabase.co/storage/v1/object/public/creatives/env-pure-white.jpg'
    );
  });
});
