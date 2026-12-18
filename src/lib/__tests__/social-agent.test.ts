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
import * as walletServer from '../server/wallet';
import { fetchMarketSocialSignals, fetchReferenceUrlContext } from '../server/social-trends';
import {
  chatWithSocialAgent,
  generateSocialPostKit,
  SOCIAL_KIT_CREDIT_COST,
} from '../server/social-agent';

describe('Social Media Agent (Muse/Grok Conversational Studio)', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
    delete process.env.GEMINI_API_KEY;
    delete process.env.TAVILY_API_KEY;
    resetSecurityLimitersForTests();
    const g = globalThis as Record<string, unknown>;
    delete g.__atelierSocialSignalsCache;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    process.env = originalEnv;
  });

  it('[POSITIVE & NEGATIVE] fetchReferenceUrlContext extracts public metadata and blocks localhost/private IPs', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      text: async () =>
        '<html><head><title>Surat Silk Edit</title><meta name="description" content="Handwoven festive sarees."></head></html>',
    }) as unknown as typeof fetch;

    const summary = await fetchReferenceUrlContext('https://brand.example.com/sarees');
    expect(summary).toContain('brand.example.com');
    expect(summary).toContain('Surat Silk Edit');

    expect(await fetchReferenceUrlContext('http://127.0.0.1:8080/secret')).toBe('');
    expect(await fetchReferenceUrlContext('http://localhost/admin')).toBe('');
  });

  it('[POSITIVE & NEGATIVE] chatWithSocialAgent guides user with market-specific trends (0 Cr) and rejects invalid tokens', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline'));
    vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValue({
      id: 'social-user-1',
      email: 'social@atelier.studio',
    });

    const res = await chatWithSocialAgent({
      data: {
        accessToken: 'valid-token',
        messages: [{ role: 'user', content: 'Launch my emerald silk saree in Surat in Gujarati' }],
      },
    });

    expect(res.detectedRegion).toBe('Surat');
    expect(res.detectedLanguage).toBe('Gujarati');
    expect(res.reply).toContain('Surat');
    expect(res.quickReplies.length).toBeGreaterThanOrEqual(2);
    expect(res.signals.instagramTrends.length).toBeGreaterThan(0);
    expect(res.signals.pillars.marketResearch).toContain('Surat');
    expect(res.signals.pillars.competitorAnalysis.length).toBeGreaterThan(0);
    expect(res.signals.pillars.consumerIntelligence.length).toBeGreaterThan(0);
    expect(res.signals.pillars.marketingStrategy.length).toBeGreaterThan(0);
    expect(res.signals.pillars.businessAnalytics.length).toBeGreaterThan(0);
    expect(res.signals.opportunities.length).toBeGreaterThan(0);

    vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValueOnce(null);
    await expect(
      chatWithSocialAgent({
        data: {
          accessToken: 'bad-token',
          messages: [{ role: 'user', content: 'Silk saree' }],
        },
      })
    ).rejects.toThrow(/Unauthorized/i);
  });

  it('[POSITIVE & NEGATIVE] generateSocialPostKit debits 5 Cr and blocks when credits are insufficient', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline'));
    vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValue({
      id: 'social-user-2',
      email: 'social2@atelier.studio',
    });
    vi.spyOn(walletServer, 'getWalletSnapshotForUser').mockResolvedValueOnce({
      userId: 'social-user-2',
      planId: 'studio-growth',
      planName: 'Studio Growth',
      planCredits: 100,
      addonCredits: 0,
      totalCredits: 100,
      campaignQuota: 10,
      campaignsUsedThisMonth: 0,
      marketingAccess: true,
      planStartedAt: null,
      planExpiresAt: null,
      preferredCurrency: 'INR',
    });
    const consumeSpy = vi
      .spyOn(walletServer, 'consumeWalletCreditsServer')
      .mockResolvedValue({ ok: true, totalCreditsAfter: 95 });

    const kit = await generateSocialPostKit({
      data: {
        accessToken: 'valid-token',
        messages: [{ role: 'user', content: 'Promote linen co-ord set in London' }],
        selectedFormat: 'full_pack',
      },
    });

    expect(consumeSpy).toHaveBeenCalledWith(
      expect.objectContaining({ credits: SOCIAL_KIT_CREDIT_COST })
    );
    expect(kit.cards).toHaveLength(4);
    expect(kit.cards[0]?.hashtags.length).toBeGreaterThan(0);
    expect(kit.totalCreditsAfter).toBe(95);

    vi.spyOn(walletServer, 'getWalletSnapshotForUser').mockResolvedValueOnce({
      userId: 'social-user-2',
      planId: 'starter-studio',
      planName: 'Starter Studio',
      planCredits: 2,
      addonCredits: 0,
      totalCredits: 2,
      campaignQuota: 0,
      campaignsUsedThisMonth: 0,
      marketingAccess: false,
      planStartedAt: null,
      planExpiresAt: null,
      preferredCurrency: 'INR',
    });

    await expect(
      generateSocialPostKit({
        data: {
          accessToken: 'valid-token',
          messages: [{ role: 'user', content: 'Promote linen co-ord set in London' }],
          selectedFormat: 'reels',
        },
      })
    ).rejects.toThrow(/Insufficient credits/i);
  });

  it('[POSITIVE] fetchMarketSocialSignals caches repeat lookups', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline'));
    const a = await fetchMarketSocialSignals({
      topic: 'Kurti',
      region: 'Mumbai',
      countryCode: 'IN',
      language: 'English',
    });
    const b = await fetchMarketSocialSignals({
      topic: 'Kurti',
      region: 'Mumbai',
      countryCode: 'IN',
      language: 'English',
    });
    expect(a.bestPostingWindow).toBe(b.bestPostingWindow);
  });
});
