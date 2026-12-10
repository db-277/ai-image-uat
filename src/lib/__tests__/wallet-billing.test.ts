import { describe, expect, it, vi } from 'vitest';
import * as supabaseAdmin from '../server/core/supabase-admin';
import {
  calculateCustomTopupCredits,
  CREDIT_COSTS,
  DEFAULT_ADDON_PACKS,
  DEFAULT_PRODUCT_PLANS,
  formatCurrencyPrice,
} from '../plans';
import { verifyRazorpayHmacSha256 } from '../server/razorpay';
import {
  consumeWalletCreditsServer,
  getWalletSnapshotForUser,
  grantWalletCreditsServer,
} from '../server/wallet';

describe('Unified Plans, Wallet & Razorpay Billing', () => {
  it('enforces locked plan credits, campaign bifurcation, and >= ₹7.65/Cr floor', () => {
    expect(DEFAULT_PRODUCT_PLANS.map((p) => [p.id, p.credits, p.priceInr, p.campaignQuota])).toEqual([
      ['starter-studio', 50, 399, 0],
      ['studio-growth', 130, 999, 10],
      ['atelier-pro', 235, 1799, 25],
    ]);

    for (const plan of [...DEFAULT_PRODUCT_PLANS, ...DEFAULT_ADDON_PACKS]) {
      expect(plan.pricePerCredit).toBeGreaterThanOrEqual(7.65);
    }

    expect(CREDIT_COSTS).toEqual({
      IMAGE_1K: 1,
      IMAGE_2K: 2,
      IMAGE_4K: 4,
      MARKETING_CAMPAIGN: 5,
      VIDEO_REEL_15S: 18,
    });
  });

  it('computes custom top-ups with ₹100 minimum at ₹8/Cr and formats INR/USD', () => {
    expect(calculateCustomTopupCredits(99)).toBe(0);
    expect(calculateCustomTopupCredits(100)).toBe(12);
    expect(calculateCustomTopupCredits(160)).toBe(20);
    expect(formatCurrencyPrice(999, 'INR', 0.01176)).toBe('₹999');
    expect(formatCurrencyPrice(999, 'USD', 0.01176)).toBe('$11.75');
  });

  it('burns plan_credits first and preserves rollover addon_credits idempotently', async () => {
    const spy = vi.spyOn(supabaseAdmin, 'getSupabaseServerConfig').mockReturnValue(null);
    const userId = `test-user-${Date.now()}`;
    await grantWalletCreditsServer({
      userId,
      bucket: 'addon',
      credits: 25,
      actionType: 'addon_purchase',
      referenceId: 'ord_addon_1',
      idempotencyKey: `idem_addon_${userId}`,
      reason: 'Test addon pack',
    });

    await grantWalletCreditsServer({
      userId,
      bucket: 'plan',
      credits: 50,
      actionType: 'plan_grant',
      referenceId: 'ord_plan_1',
      idempotencyKey: `idem_plan_${userId}`,
      planId: 'starter-studio',
      reason: 'Test starter plan',
    });

    const before = await getWalletSnapshotForUser(userId);
    expect(before.planCredits).toBe(50);
    expect(before.addonCredits).toBe(35); // 10 welcome + 25 addon

    // Spend 60 Cr: burns all 50 planCredits + 10 addonCredits
    const debit = await consumeWalletCreditsServer({
      userId,
      credits: 60,
      actionType: 'image_gen',
      referenceId: 'job_1',
      idempotencyKey: `idem_debit_${userId}`,
      reason: 'Test spend',
    });
    expect(debit.ok).toBe(true);

    // Duplicate idempotency key must not double-charge
    const dup = await consumeWalletCreditsServer({
      userId,
      credits: 60,
      actionType: 'image_gen',
      referenceId: 'job_1',
      idempotencyKey: `idem_debit_${userId}`,
      reason: 'Test spend duplicate',
    });
    expect(dup.ok).toBe(true);

    const after = await getWalletSnapshotForUser(userId);
    expect(after.planCredits).toBe(0);
    expect(after.addonCredits).toBe(25);
    expect(after.totalCredits).toBe(25);
    spy.mockRestore();
  });

  it('verifies Razorpay HMAC-SHA256 signatures accurately', async () => {
    const secret = 'rzp_test_secret_123';
    const payload = 'order_ABC|pay_XYZ';
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
    const hex = Array.from(new Uint8Array(sig))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    expect(await verifyRazorpayHmacSha256(payload, hex, secret)).toBe(true);
    expect(await verifyRazorpayHmacSha256(payload, 'deadbeef', secret)).toBe(false);
  });
});
