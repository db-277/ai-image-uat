import { describe, expect, it, vi } from 'vitest';
import * as supabaseAdmin from '../server/core/supabase-admin';
import { conductRegionalMarketResearch } from '../server/market-research';
import {
  CAMPAIGN_CREDIT_COST,
  MAX_CAMPAIGN_CHAT_TURNS,
  MAX_CAMPAIGN_WEEKLY_CHECKINS,
} from '../server/marketing-agent';
import {
  consumeWalletCreditsServer,
  getWalletSnapshotForUser,
  grantWalletCreditsServer,
} from '../server/wallet';

describe('ATELIER Marketing Team (Phase 3)', () => {
  it('caches regional market research for 24h to bound API COGS', async () => {
    const first = await conductRegionalMarketResearch({
      targetRegion: 'Jaipur & Delhi',
      countryCode: 'IN',
      language: 'English',
      industryNiche: 'Bridal Lehenga',
      objective: 'sales',
    });
    expect(first.cacheHit).toBe(false);
    expect(first.viralHooks.length).toBeGreaterThanOrEqual(3);

    const second = await conductRegionalMarketResearch({
      targetRegion: 'Jaipur & Delhi',
      countryCode: 'IN',
      language: 'English',
      industryNiche: 'Bridal Lehenga',
      objective: 'sales',
    });
    expect(second.cacheHit).toBe(true);
    expect(second.regionSummary).toBe(first.regionSummary);
  });

  it('enforces Starter Studio marketing gate, Growth 10-campaign quota, and 5-Cr debit', async () => {
    const spy = vi.spyOn(supabaseAdmin, 'getSupabaseServerConfig').mockReturnValue(null);

    const basicUser = `basic-user-${Date.now()}`;
    await grantWalletCreditsServer({
      userId: basicUser,
      bucket: 'plan',
      credits: 50,
      actionType: 'plan_grant',
      referenceId: 'ord_basic',
      idempotencyKey: `idem_basic_${basicUser}`,
      planId: 'starter-studio',
      reason: 'Starter plan',
    });
    const basicWallet = await getWalletSnapshotForUser(basicUser);
    expect(basicWallet.marketingAccess).toBe(false);
    expect(basicWallet.campaignQuota).toBe(0);

    const growthUser = `growth-user-${Date.now()}`;
    await grantWalletCreditsServer({
      userId: growthUser,
      bucket: 'plan',
      credits: 130,
      actionType: 'plan_grant',
      referenceId: 'ord_growth',
      idempotencyKey: `idem_growth_${growthUser}`,
      planId: 'studio-growth',
      reason: 'Growth plan',
    });
    const growthWallet = await getWalletSnapshotForUser(growthUser);
    expect(growthWallet.marketingAccess).toBe(true);
    expect(growthWallet.campaignQuota).toBe(10);

    const debit = await consumeWalletCreditsServer({
      userId: growthUser,
      credits: CAMPAIGN_CREDIT_COST,
      actionType: 'campaign_create',
      referenceId: 'camp_1',
      idempotencyKey: `idem_camp_${growthUser}`,
      reason: 'Campaign launch',
    });
    expect(debit.ok).toBe(true);
    expect(debit.totalCreditsAfter).toBe(135); // 130 plan + 10 default addon - 5

    expect(MAX_CAMPAIGN_CHAT_TURNS).toBe(20);
    expect(MAX_CAMPAIGN_WEEKLY_CHECKINS).toBe(4);
    spy.mockRestore();
  });
});
