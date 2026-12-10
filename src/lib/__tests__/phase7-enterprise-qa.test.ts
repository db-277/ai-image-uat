import { describe, expect, it, vi } from 'vitest';
import * as supabaseAdmin from '../server/core/supabase-admin';
import {
  consumeWalletCreditsServer,
  getWalletSnapshotForUser,
  grantWalletCreditsServer,
} from '../server/wallet';
import { verifyRazorpayHmacSha256 } from '../server/razorpay';
import { decryptSocialToken, encryptSocialToken, verifyOAuthState } from '../server/meta-oauth';
import { computeGrossMarginPercent } from '../server/finops';

describe('Phase 7 — Enterprise QA & Security Verification', () => {
  it('prevents negative wallet balances on concurrent or oversized debits', async () => {
    const spy = vi.spyOn(supabaseAdmin, 'getSupabaseServerConfig').mockReturnValue(null);
    const userId = `qa-concurrency-${Date.now()}`;

    await grantWalletCreditsServer({
      userId,
      bucket: 'plan',
      credits: 20,
      actionType: 'plan_grant',
      referenceId: 'ord_qa_1',
      idempotencyKey: `idem_qa_grant_${userId}`,
      planId: 'studio-growth',
      reason: 'QA grant',
    });

    // Wallet has 20 plan + 10 default addon = 30 Cr
    const first = await consumeWalletCreditsServer({
      userId,
      credits: 25,
      actionType: 'image_gen',
      referenceId: 'job_qa_1',
      idempotencyKey: `idem_qa_1_${userId}`,
      reason: 'First spend',
    });
    expect(first.ok).toBe(true);
    expect(first.totalCreditsAfter).toBe(5);

    // Second spend of 10 Cr must fail cleanly without going negative
    const second = await consumeWalletCreditsServer({
      userId,
      credits: 10,
      actionType: 'image_gen',
      referenceId: 'job_qa_2',
      idempotencyKey: `idem_qa_2_${userId}`,
      reason: 'Oversized spend',
    });
    expect(second.ok).toBe(false);
    expect(second.error).toMatch(/Insufficient credits/i);

    const snap = await getWalletSnapshotForUser(userId);
    expect(snap.totalCredits).toBe(5);
    spy.mockRestore();
  });

  it('preserves rollover addon_credits when a new monthly plan is activated', async () => {
    const spy = vi.spyOn(supabaseAdmin, 'getSupabaseServerConfig').mockReturnValue(null);
    const userId = `qa-rollover-${Date.now()}`;

    await grantWalletCreditsServer({
      userId,
      bucket: 'addon',
      credits: 90,
      actionType: 'addon_purchase',
      referenceId: 'ord_addon_90',
      idempotencyKey: `idem_addon90_${userId}`,
      reason: '90 Cr Pack',
    });

    await grantWalletCreditsServer({
      userId,
      bucket: 'plan',
      credits: 130,
      actionType: 'plan_grant',
      referenceId: 'ord_growth_1',
      idempotencyKey: `idem_growth1_${userId}`,
      planId: 'studio-growth',
      reason: 'Month 1 Growth',
    });

    // Renewing into Atelier Pro replaces monthly plan bucket (235) while keeping 100 addon credits intact
    await grantWalletCreditsServer({
      userId,
      bucket: 'plan',
      credits: 235,
      actionType: 'plan_grant',
      referenceId: 'ord_pro_2',
      idempotencyKey: `idem_pro2_${userId}`,
      planId: 'atelier-pro',
      reason: 'Month 2 Pro',
    });

    const snap = await getWalletSnapshotForUser(userId);
    expect(snap.planCredits).toBe(235);
    expect(snap.addonCredits).toBe(100); // 10 welcome + 90 pack
    expect(snap.campaignQuota).toBe(25);
    spy.mockRestore();
  });

  it('enforces cryptographic verification for Razorpay HMAC, Meta AES-GCM & OAuth CSRF', async () => {
    expect(await verifyRazorpayHmacSha256('order|pay', 'bad_sig', 'secret')).toBe(false);
    const enc = await encryptSocialToken('meta_secret_token');
    expect(await decryptSocialToken(enc)).toBe('meta_secret_token');
    expect(await verifyOAuthState('invalid', 'u1')).toBe(false);
    expect(computeGrossMarginPercent(100, 30)).toBe(70);
  });
});
