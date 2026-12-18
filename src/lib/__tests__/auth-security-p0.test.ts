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
import { resetSecurityLimitersForTests } from '../server/core/security';
import {
  cancelGenerationJobServerFn,
  getGenerationJobStatusServerFn,
  runCatalogShootServerFn,
} from '../server/generation';
import { loginServerFn, registerServerFn, verifyOtpServerFn } from '../server/auth';
import { consumeWalletCreditsServer, getWalletSnapshotForUser } from '../server/wallet';

describe('P0 Authorization & Security Hardening (S-01, S-02, S-04, S-05, Q-01)', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
    resetSecurityLimitersForTests();
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('[S-01 / S-02] rejects generation when accessToken is missing or forged even if userId is supplied', async () => {
    vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValue(null);

    const basePayload = {
      userId: 'spoofed-user-123',
      userEmail: 'spoof@example.com',
      productName: 'Emerald Silk Saree',
      category: 'Sarees',
      aiModel: 'gemini-nano-banana',
      gender: 'Female',
      modelName: 'Kavya',
      backdrop: 'Studio Neutral',
      aspectRatio: '4:5',
      resolution: '1K',
    };

    const noToken = await runCatalogShootServerFn({ data: basePayload });
    expect(noToken.ok).toBe(false);
    expect(noToken.error).toMatch(/Unauthorized/i);

    const forgedToken = await runCatalogShootServerFn({
      data: {
        ...basePayload,
        accessToken: 'forged.jwt.token',
      },
    });
    expect(forgedToken.ok).toBe(false);
    expect(forgedToken.error).toMatch(/Unauthorized/i);
  });

  it('[S-01] rejects job status and cancel when accessToken is missing or invalid', async () => {
    vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValue(null);

    const status = await getGenerationJobStatusServerFn({
      data: { jobId: 'AT-1001', userId: 'spoofed-user-123' },
    });
    expect(status).toBeNull();

    const cancelled = await cancelGenerationJobServerFn({
      data: { jobId: 'AT-1001', accessToken: 'bad-token', userId: 'spoofed-user-123' },
    });
    expect(cancelled).toBeNull();
  });

  it('[S-04 / S-05] uses distinct rate-limit buckets per auth action and fails closed without AUTH_TOKEN_SECRET in production', async () => {
    delete process.env.VITE_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.AUTH_TOKEN_SECRET;
    delete process.env.SUPABASE_JWT_SECRET;
    process.env.NODE_ENV = 'production';

    const email = `bucket-${Date.now()}@atelier.studio`;
    // Exhaust login rate limit (8 attempts)
    for (let i = 0; i < 8; i++) {
      await loginServerFn({ data: { email, password: 'WrongPassword1!' } });
    }
    const ninthLogin = await loginServerFn({ data: { email, password: 'WrongPassword1!' } });
    expect(ninthLogin.success).toBe(false);
    expect(ninthLogin.error).toMatch(/Too many attempts/i);

    // Register bucket must remain independent of login bucket
    const reg = await registerServerFn({
      data: { email, fullName: 'Bucket Tester', password: 'StrongPassword123!' },
    });
    expect(reg.success).toBe(true);

    // Token signing (verifyOtpServerFn) must fail closed in production when AUTH_TOKEN_SECRET is unset (S-04)
    const devOtp = 'devOtp' in reg && reg.devOtp ? reg.devOtp : '000000';
    await expect(
      verifyOtpServerFn({
        data: { email, otp: devOtp },
      })
    ).rejects.toThrow(/AUTH_TOKEN_SECRET is required in production/i);
  });

  it('[A-04] fails closed on wallet snapshot & credit consumption in production when Supabase is unconfigured', async () => {
    delete process.env.VITE_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.NODE_ENV = 'production';

    await expect(getWalletSnapshotForUser('user-prod-no-db')).rejects.toThrow(
      /Billing ledger unavailable in production/i
    );

    const debit = await consumeWalletCreditsServer({
      userId: 'user-prod-no-db',
      credits: 1,
      actionType: 'image_gen',
      referenceId: 'ref-1',
      idempotencyKey: 'idem-1',
      reason: 'test',
    });
    expect(debit.ok).toBe(false);
    expect(debit.error).toMatch(/Billing ledger unavailable in production/i);
  });
});
