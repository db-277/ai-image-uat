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
        return async (ctx: { data: unknown }) => {
          const parsed = validatorFn(ctx.data);
          return fn({ data: parsed });
        };
      },
    };
    return builder;
  },
}));

import * as supabaseAdmin from '../server/core/supabase-admin';
import { resetSecurityLimitersForTests } from '../server/core/security';
import { runAdminQaDiagnosticsServerFn } from '../server/admin-qa';
import { getMyBrandProfile, upsertBrandProfile } from '../server/marketing/brand';
import { getCuratedTrendIdeas } from '../server/marketing/trends-calendar';
import { runContentSafetyChecks } from '../server/marketing/safety';
import {
  decideApprovalItem,
  listMyApprovals,
  submitDraftToApprovalInbox,
} from '../server/marketing/approvals';
import * as walletServer from '../server/wallet';
import * as marketResearch from '../server/market-research';
import {
  analyzeCampaignIdea,
  CAMPAIGN_CREDIT_COST,
  createMarketingCampaign,
  generateCampaignPromoVisual,
  listMyCampaigns,
  MAX_CAMPAIGN_CHAT_TURNS,
  MAX_CAMPAIGN_WEEKLY_CHECKINS,
  parseCampaignIntent,
  runWeeklyGrowthCheckin,
  saveCampaignWorkflowState,
  sendCampaignPartnerMessage,
} from '../server/marketing-agent';

describe('Marketing & Promotional Studio — Positive & Negative Test Cases', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
    delete process.env.GEMINI_API_KEY;
    delete process.env.SERPAPI_KEY;
    delete process.env.APIFY_API_TOKEN;
    delete process.env.META_AD_LIBRARY_TOKEN;
    delete process.env.TAVILY_API_KEY;
    delete process.env.VITE_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    resetSecurityLimitersForTests();

    // Clear global research & dev campaign caches between tests
    const g = globalThis as Record<string, unknown>;
    delete g.__atelierResearchCache;
    delete g.__atelierDevCampaigns;
    delete g.__atelierDevCampaignMsgs;
    delete g.__atelierDevCampaignCheckins;
    delete g.__atelierBrandProfiles;
    delete g.__atelierContentApprovals;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    process.env = originalEnv;
  });

  // =========================================================================
  // 1. GLOBAL MARKET RESEARCH & AD SPY (POSITIVE + NEGATIVE)
  // =========================================================================
  describe('Global Market Research & Ad Spy (market-research.ts)', () => {
    it('[POSITIVE] returns full trendSignals, scrapedAds, hookWriteups & 24h cacheHit on repeat call', async () => {
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline'));

      const first = await marketResearch.conductRegionalMarketResearch({
        targetRegion: 'Surat',
        countryCode: 'IN',
        language: 'Gujarati',
        industryNiche: 'Silk Sarees',
        objective: 'launch',
        competitors: 'Raw Mango',
      });

      expect(first.cacheHit).toBe(false);
      expect(first.scrapedAds.length).toBeGreaterThanOrEqual(3);
      expect(first.hookWriteups.length).toBeGreaterThanOrEqual(4);
      expect(first.trendSignals?.googleTrends.length).toBeGreaterThan(0);
      expect(first.trendSignals?.instagramTrends.length).toBeGreaterThan(0);
      expect(first.trendSignals?.metaAdTrends.length).toBeGreaterThan(0);

      const second = await marketResearch.conductRegionalMarketResearch({
        targetRegion: 'Surat',
        countryCode: 'IN',
        language: 'Gujarati',
        industryNiche: 'Silk Sarees',
        objective: 'launch',
        competitors: 'Raw Mango',
      });
      expect(second.cacheHit).toBe(true);

      // Distinct competitor/region invalidates cache key
      const third = await marketResearch.conductRegionalMarketResearch({
        targetRegion: 'London',
        countryCode: 'UK',
        language: 'English',
        industryNiche: 'Linen Co-ord',
        objective: 'sales',
      });
      expect(third.cacheHit).toBe(false);
    });

    it('[POSITIVE] merges live SerpApi Google Trends, Apify Meta Ads & Gemini grounded JSON', async () => {
      process.env.SERPAPI_KEY = 'test-serp';
      process.env.APIFY_API_TOKEN = 'test-apify';
      process.env.GEMINI_API_KEY = 'test-gemini';

      globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('serpapi.com')) {
          return new Response(
            JSON.stringify({
              related_queries: { rising: [{ query: 'mulberry silk saree', value: '+220%' }] },
            }),
            { status: 200 }
          );
        }
        if (url.includes('api.apify.com')) {
          return new Response(
            JSON.stringify([
              {
                adArchiveID: '991',
                pageName: 'Studio Loom',
                snapshot: { body: { text: 'Handwoven festive silk' }, cta_text: 'Shop Now' },
                publisherPlatform: ['Instagram'],
              },
            ]),
            { status: 200 }
          );
        }
        if (url.includes('generativelanguage.googleapis.com')) {
          return new Response(
            JSON.stringify({
              candidates: [
                {
                  content: {
                    parts: [
                      {
                        text: '```json\n{"regionSummary":"Strong demand in Surat","targetAudienceSnapshot":"25-40 festive buyers","trendingFormats":["Reels"],"viralHooks":["Hook A"],"seasonalOpportunities":["Diwali"],"competitorAngles":["Gap 1"],"recommendedChannels":["Instagram"],"scrapedAds":[],"hookWriteups":[],"trendSignals":{"googleTrends":[],"instagramTrends":["Reel transitions"],"metaAdTrends":["Advantage+"]}}\n```',
                      },
                    ],
                  },
                },
              ],
            }),
            { status: 200 }
          );
        }
        return new Response('', { status: 404 });
      }) as typeof fetch;

      const brief = await marketResearch.conductRegionalMarketResearch({
        targetRegion: 'Surat',
        countryCode: 'IN',
        language: 'Gujarati',
        industryNiche: 'Silk Sarees',
        objective: 'sales',
      });

      expect(brief.dataSourceSummary).toContain('Apify Global Meta Ads (1)');
      expect(brief.dataSourceSummary).toContain('SerpApi Google Trends');
      expect(brief.dataSourceSummary).toContain('Gemini 2.5 Flash Google Grounding');
      expect(brief.scrapedAds[0]?.brandName).toBe('Studio Loom');
      expect(brief.trendSignals?.googleTrends[0]).toContain('mulberry silk saree');
    });

    it('[NEGATIVE] gracefully degrades when external APIs return HTTP 500 or malformed JSON', async () => {
      process.env.SERPAPI_KEY = 'test-serp';
      process.env.APIFY_API_TOKEN = 'test-apify';
      process.env.GEMINI_API_KEY = 'test-gemini';

      globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('generativelanguage.googleapis.com')) {
          return new Response(
            JSON.stringify({
              candidates: [{ content: { parts: [{ text: 'NOT VALID JSON {{' }] } }],
            }),
            { status: 200 }
          );
        }
        return new Response('Server Error', { status: 500 });
      }) as typeof fetch;

      const brief = await marketResearch.conductRegionalMarketResearch({
        targetRegion: 'Dubai',
        countryCode: 'AE',
        language: 'Arabic',
        industryNiche: 'Abaya Couture',
        objective: 'launch',
      });

      expect(brief.regionSummary).toContain('Dubai');
      expect(brief.dataSourceSummary).toBe('Category Benchmark Library');
      expect(brief.scrapedAds.length).toBeGreaterThanOrEqual(3);
      expect(brief.hookWriteups.length).toBeGreaterThanOrEqual(4);
    });
  });

  // =========================================================================
  // 2. CONVERSATIONAL INTENT PARSER (POSITIVE + NEGATIVE)
  // =========================================================================
  describe('parseCampaignIntent (0 Cr)', () => {
    it('[POSITIVE] extracts product, region, countryCode, language & objective from free text', async () => {
      vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValue({
        id: 'user-1',
        email: 'demo@atelier.studio',
      });

      const parsed = await parseCampaignIntent({
        data: {
          accessToken: 'valid-token',
          message: 'Launch my festive silk saree drop in Surat in Gujarati',
        },
      });

      expect(parsed.ready).toBe(true);
      expect(parsed.targetRegion).toContain('Surat');
      expect(parsed.countryCode).toBe('IN');
      expect(parsed.language).toBe('Gujarati');
      expect(parsed.objective).toBe('launch');
    });

    it('[NEGATIVE] marks ready=false and asks follow-up when target region is missing', async () => {
      vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValue({
        id: 'user-1',
        email: 'demo@atelier.studio',
      });

      const parsed = await parseCampaignIntent({
        data: {
          accessToken: 'valid-token',
          message: 'Help me sell this velvet dress',
        },
      });

      expect(parsed.ready).toBe(false);
      expect(parsed.followUpQuestion).toContain('Which city or country');
    });

    it('[NEGATIVE] rejects unauthorized / invalid access tokens', async () => {
      vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValue(null);

      await expect(
        parseCampaignIntent({
          data: { accessToken: 'bad-token', message: 'Launch saree in Mumbai' },
        })
      ).rejects.toThrow(/Unauthorized/i);
    });

    it('[NEGATIVE] enforces 30/hr rate limit on parseCampaignIntent against bot spam', async () => {
      vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValue({
        id: 'bot-user',
        email: 'bot@atelier.studio',
      });

      for (let i = 0; i < 30; i++) {
        await parseCampaignIntent({
          data: { accessToken: 'valid-token', message: 'Launch saree in Mumbai' },
        });
      }

      await expect(
        parseCampaignIntent({
          data: { accessToken: 'valid-token', message: 'Launch saree in Mumbai' },
        })
      ).rejects.toThrow(/Rate limit reached/i);
    });
  });

  // =========================================================================
  // 3. CAMPAIGN CREATION, QUOTAS, CREDITS & AUTO-REFUND
  // =========================================================================
  describe('createMarketingCampaign (5 Cr)', () => {
    const proWallet: walletServer.WalletSnapshot = {
      userId: 'user-1',
      planId: 'atelier-pro',
      planName: 'Atelier Pro',
      planCredits: 235,
      addonCredits: 100,
      totalCredits: 335,
      campaignQuota: 25,
      campaignsUsedThisMonth: 2,
      marketingAccess: true,
      planStartedAt: null,
      planExpiresAt: null,
      preferredCurrency: 'INR',
    };

    it('[POSITIVE] creates campaign with multi-format publish kit, projections & debits 5 Cr', async () => {
      vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValue({
        id: 'user-1',
        email: 'demo@atelier.studio',
      });
      vi.spyOn(walletServer, 'getWalletSnapshotForUser').mockResolvedValue(proWallet);
      const consumeSpy = vi
        .spyOn(walletServer, 'consumeWalletCreditsServer')
        .mockResolvedValue({ ok: true, totalCreditsAfter: 330 });

      const res = await createMarketingCampaign({
        data: {
          accessToken: 'valid-token',
          title: 'Diwali Silk Drop',
          targetRegion: 'Surat',
          countryCode: 'IN',
          language: 'Gujarati',
          industryNiche: 'Silk Sarees',
          objective: 'launch',
        },
      });

      expect(consumeSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          credits: CAMPAIGN_CREDIT_COST,
          actionType: 'campaign_create',
        })
      );
      expect(res.totalCreditsAfter).toBe(330);
      expect(res.campaign.playbook.promotionalAssets?.length).toBe(5);
      expect(res.campaign.playbook.promotionalAssets?.map((a) => a.format)).toEqual([
        'ad_photo',
        'story',
        'carousel',
        'before_after',
        'informative',
      ]);
      for (const asset of res.campaign.playbook.promotionalAssets || []) {
        expect(asset.whereToPost.length).toBeGreaterThan(3);
        expect(asset.whenToPost.length).toBeGreaterThan(3);
        expect(asset.howToPublish.length).toBeGreaterThan(5);
        expect(asset.hashtags.length).toBeGreaterThan(0);
        expect(asset.cta.length).toBeGreaterThan(2);
      }
      expect(res.campaign.playbook.growthProjections?.targetRoas).toBeTruthy();
      expect(res.campaign.playbook.reelScripts[0]?.beats?.length).toBe(4);
    });

    it('[NEGATIVE] blocks Starter Studio plan (marketingAccess=false)', async () => {
      vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValue({
        id: 'user-starter',
        email: 'starter@atelier.studio',
      });
      vi.spyOn(walletServer, 'getWalletSnapshotForUser').mockResolvedValue({
        ...proWallet,
        planId: 'starter-studio',
        campaignQuota: 0,
        marketingAccess: false,
      });

      await expect(
        createMarketingCampaign({
          data: {
            accessToken: 'valid-token',
            title: 'Blocked Campaign',
            targetRegion: 'Mumbai',
            countryCode: 'IN',
            language: 'English',
            industryNiche: 'Kurtis',
            objective: 'sales',
          },
        })
      ).rejects.toThrow(/requires Studio Growth/i);
    });

    it('[NEGATIVE] blocks when monthly campaign quota is reached & add-on credits < 5', async () => {
      vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValue({
        id: 'user-quota',
        email: 'quota@atelier.studio',
      });
      vi.spyOn(walletServer, 'getWalletSnapshotForUser').mockResolvedValue({
        ...proWallet,
        campaignQuota: 10,
        campaignsUsedThisMonth: 10,
        addonCredits: 2,
      });

      await expect(
        createMarketingCampaign({
          data: {
            accessToken: 'valid-token',
            title: 'Over Quota',
            targetRegion: 'Delhi',
            countryCode: 'IN',
            language: 'English',
            industryNiche: 'Kurtis',
            objective: 'sales',
          },
        })
      ).rejects.toThrow(/Monthly campaign quota \(10\) reached/i);
    });

    it('[NEGATIVE] blocks when total credits < 5', async () => {
      vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValue({
        id: 'user-low',
        email: 'low@atelier.studio',
      });
      vi.spyOn(walletServer, 'getWalletSnapshotForUser').mockResolvedValue({
        ...proWallet,
        planCredits: 2,
        addonCredits: 2,
        totalCredits: 4,
      });

      await expect(
        createMarketingCampaign({
          data: {
            accessToken: 'valid-token',
            title: 'Low Credits',
            targetRegion: 'Delhi',
            countryCode: 'IN',
            language: 'English',
            industryNiche: 'Kurtis',
            objective: 'sales',
          },
        })
      ).rejects.toThrow(/Insufficient credits \(5 Cr required\)/i);
    });

    it('[NEGATIVE] automatically refunds 5 Cr if market research fails mid-flight', async () => {
      vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValue({
        id: 'user-refund',
        email: 'refund@atelier.studio',
      });
      vi.spyOn(walletServer, 'getWalletSnapshotForUser').mockResolvedValue(proWallet);
      vi.spyOn(walletServer, 'consumeWalletCreditsServer').mockResolvedValue({
        ok: true,
        totalCreditsAfter: 330,
      });
      const refundSpy = vi
        .spyOn(walletServer, 'grantWalletCreditsServer')
        .mockResolvedValue({ ok: true, totalCreditsAfter: 335 });
      vi.spyOn(marketResearch, 'conductRegionalMarketResearch').mockRejectedValue(
        new Error('Upstream crash')
      );

      await expect(
        createMarketingCampaign({
          data: {
            accessToken: 'valid-token',
            title: 'Crash Refund Test',
            targetRegion: 'Mumbai',
            countryCode: 'IN',
            language: 'English',
            industryNiche: 'Dresses',
            objective: 'sales',
          },
        })
      ).rejects.toThrow('Upstream crash');

      expect(refundSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          bucket: 'addon',
          credits: CAMPAIGN_CREDIT_COST,
          actionType: 'refund',
        })
      );
    });
  });

  // =========================================================================
  // 4. WORKFLOW STATE, PROMO VISUAL GEN, CHAT & WEEKLY GROWTH AUDIT
  // =========================================================================
  describe('Workflow State, Visual Generation, Partner Chat & Growth Audit', () => {
    async function seedCampaign() {
      vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValue({
        id: 'user-1',
        email: 'demo@atelier.studio',
      });
      vi.spyOn(walletServer, 'getWalletSnapshotForUser').mockResolvedValue({
        userId: 'user-1',
        planId: 'atelier-pro',
        planName: 'Atelier Pro',
        planCredits: 235,
        addonCredits: 100,
        totalCredits: 335,
        campaignQuota: 25,
        campaignsUsedThisMonth: 0,
        marketingAccess: true,
        planStartedAt: null,
        planExpiresAt: null,
        preferredCurrency: 'INR',
      });
      vi.spyOn(walletServer, 'consumeWalletCreditsServer').mockResolvedValue({
        ok: true,
        totalCreditsAfter: 330,
      });
      const created = await createMarketingCampaign({
        data: {
          accessToken: 'valid-token',
          title: 'Test Campaign',
          targetRegion: 'Mumbai',
          countryCode: 'IN',
          language: 'English',
          industryNiche: 'Tailored Blazers',
          objective: 'sales',
        },
      });
      return created.campaign;
    }

    it('[POSITIVE] persists approvedAngleIds, competitorNotes & workflowStage', async () => {
      const camp = await seedCampaign();
      const updated = await saveCampaignWorkflowState({
        data: {
          accessToken: 'valid-token',
          campaignId: camp.id,
          approvedAngleIds: ['ad-bench-1', 'ad-bench-2'],
          competitorNotes: 'https://instagram.com/reel/xyz',
          workflowStage: 2,
        },
      });

      expect(updated.brandKitSnapshot.approvedAngleIds).toEqual(['ad-bench-1', 'ad-bench-2']);
      expect(updated.brandKitSnapshot.competitorNotes).toBe('https://instagram.com/reel/xyz');
      expect(updated.brandKitSnapshot.workflowStage).toBe(2);
    });

    it('[NEGATIVE] rejects out-of-range workflowStage and unknown campaignId', async () => {
      await seedCampaign();

      await expect(
        saveCampaignWorkflowState({
          data: {
            accessToken: 'valid-token',
            campaignId: 'non-existent-id',
            workflowStage: 2,
          },
        })
      ).rejects.toThrow(/Campaign not found/i);

      await expect(
        saveCampaignWorkflowState({
          data: {
            accessToken: 'valid-token',
            campaignId: 'any',
            workflowStage: 9,
          },
        })
      ).rejects.toThrow();
    });

    it('[POSITIVE] generateCampaignPromoVisual debits 1 Cr and attaches imageUrl to promo asset', async () => {
      const camp = await seedCampaign();
      process.env.GEMINI_API_KEY = 'test-gemini';
      vi.spyOn(walletServer, 'consumeWalletCreditsServer').mockResolvedValue({
        ok: true,
        totalCreditsAfter: 329,
      });
      globalThis.fetch = vi.fn(async () => {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [{ inlineData: { mimeType: 'image/png', data: 'AQID' } }],
                },
              },
            ],
          }),
          { status: 200 }
        );
      }) as typeof fetch;

      const res = await generateCampaignPromoVisual({
        data: {
          accessToken: 'valid-token',
          campaignId: camp.id,
          assetId: 'promo-ad-photo',
          prompt: 'Editorial studio blazer',
          aspectRatio: '4:5',
        },
      });

      expect(res.imageUrl).toBe('data:image/png;base64,AQID');
      expect(res.totalCreditsAfter).toBe(329);

      const list = await listMyCampaigns({ data: { accessToken: 'valid-token' } });
      const updatedAsset = list.campaigns[0]?.playbook.promotionalAssets?.find(
        (a) => a.id === 'promo-ad-photo'
      );
      expect(updatedAsset?.generatedImageUrl).toBe('data:image/png;base64,AQID');
    });

    it('[NEGATIVE] generateCampaignPromoVisual refunds 1 Cr when image generation returns empty', async () => {
      const camp = await seedCampaign();
      vi.spyOn(walletServer, 'consumeWalletCreditsServer').mockResolvedValue({
        ok: true,
        totalCreditsAfter: 329,
      });
      const refundSpy = vi
        .spyOn(walletServer, 'grantWalletCreditsServer')
        .mockResolvedValue({ ok: true, totalCreditsAfter: 330 });

      await expect(
        generateCampaignPromoVisual({
          data: {
            accessToken: 'valid-token',
            campaignId: camp.id,
            assetId: 'promo-ad-photo',
            prompt: 'Editorial studio blazer',
            aspectRatio: '4:5',
          },
        })
      ).rejects.toThrow(/empty output/i);

      expect(refundSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          bucket: 'addon',
          credits: 1,
          actionType: 'refund',
        })
      );
    });

    it('[POSITIVE & NEGATIVE] Partner Chat enforces 20-turn cap and persists messages', async () => {
      const camp = await seedCampaign();

      for (let i = 1; i <= MAX_CAMPAIGN_CHAT_TURNS; i++) {
        const res = await sendCampaignPartnerMessage({
          data: {
            accessToken: 'valid-token',
            campaignId: camp.id,
            message: `Turn ${i}: make hook sharper`,
          },
        });
        expect(res.chatTurnsUsed).toBe(i);
      }

      const listed = await listMyCampaigns({ data: { accessToken: 'valid-token' } });
      expect(listed.messagesByCampaign[camp.id]?.length).toBe(MAX_CAMPAIGN_CHAT_TURNS * 2);

      // 21st turn must be blocked
      await expect(
        sendCampaignPartnerMessage({
          data: {
            accessToken: 'valid-token',
            campaignId: camp.id,
            message: 'Turn 21 should fail',
          },
        })
      ).rejects.toThrow(/limit \(20 turns\) reached/i);
    });

    it('[POSITIVE & NEGATIVE] Weekly Growth Audit computes SCALE / KEEP / KILL verdicts and enforces 4-checkin cap', async () => {
      const camp = await seedCampaign();

      const scale = await runWeeklyGrowthCheckin({
        data: {
          accessToken: 'valid-token',
          campaignId: camp.id,
          reach: 50000,
          ctrPercent: 2.2,
          spendInr: 10000,
          conversions: 20,
        },
      });
      expect(scale.checkin.aiDiagnosis).toContain('[SCALE]');

      const keep = await runWeeklyGrowthCheckin({
        data: {
          accessToken: 'valid-token',
          campaignId: camp.id,
          reach: 30000,
          ctrPercent: 1.4,
          spendInr: 8000,
          conversions: 5,
        },
      });
      expect(keep.checkin.aiDiagnosis).toContain('[KEEP & ITERATE]');

      const kill = await runWeeklyGrowthCheckin({
        data: {
          accessToken: 'valid-token',
          campaignId: camp.id,
          reach: 20000,
          ctrPercent: 0.6,
          spendInr: 6000,
          conversions: 0,
        },
      });
      expect(kill.checkin.aiDiagnosis).toContain('[KILL & SWAP HOOK]');

      await runWeeklyGrowthCheckin({
        data: {
          accessToken: 'valid-token',
          campaignId: camp.id,
          reach: 20000,
          ctrPercent: 1.5,
          spendInr: 6000,
          conversions: 4,
        },
      });

      // 5th check-in must be blocked
      await expect(
        runWeeklyGrowthCheckin({
          data: {
            accessToken: 'valid-token',
            campaignId: camp.id,
            reach: 10000,
            ctrPercent: 1.5,
          },
        })
      ).rejects.toThrow(new RegExp(`All ${MAX_CAMPAIGN_WEEKLY_CHECKINS} Weekly Growth Check-ins`));

      // Negative metric must fail Zod validation
      await expect(
        runWeeklyGrowthCheckin({
          data: {
            accessToken: 'valid-token',
            campaignId: camp.id,
            ctrPercent: -1,
          },
        })
      ).rejects.toThrow();
    });
  });

  // =========================================================================
  // 5. ADMIN E2E QA DIAGNOSTICS SUITE (POSITIVE + NEGATIVE)
  // =========================================================================
  describe('Admin E2E QA Diagnostics Suite (admin-qa.ts)', () => {
    it('[POSITIVE] runs full backend QA probes with 0 failures for verified admin owner', async () => {
      vi.spyOn(supabaseAdmin, 'requireAdminSession').mockResolvedValue({
        ok: true,
        email: 'dbhatt929@gmail.com',
      });
      vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValue(null);
      globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/rest/v1/')) {
          return new Response(JSON.stringify({ message: 'permission denied' }), { status: 401 });
        }
        return new Response(JSON.stringify({ rates: { INR: 84.5 } }), { status: 200 });
      }) as typeof fetch;

      const report = await runAdminQaDiagnosticsServerFn({
        data: { adminEmail: 'dbhatt929@gmail.com', accessToken: 'owner-token' },
      });

      expect(report.checks.filter((c) => c.status === 'FAIL')).toEqual([]);
      expect(report.failed).toBe(0);
      expect(report.passed).toBeGreaterThanOrEqual(7);
      expect(report.checks.some((c) => c.caseType === 'POSITIVE')).toBe(true);
      expect(report.checks.some((c) => c.caseType === 'NEGATIVE')).toBe(true);
    });

    it('[NEGATIVE] blocks non-owner from executing Admin QA Diagnostics', async () => {
      vi.spyOn(supabaseAdmin, 'requireAdminSession').mockResolvedValue({
        ok: false,
        error: 'Forbidden: non-owner account',
      });

      await expect(
        runAdminQaDiagnosticsServerFn({
          data: { adminEmail: 'attacker@example.com' },
        })
      ).rejects.toThrow(/Forbidden/i);
    });
  });

  // =========================================================================
  // 6. PHASE 1: BRAND PROFILE, CURATED CALENDAR, SAFETY & APPROVAL INBOX (0 CR)
  // =========================================================================
  describe('Phase 1 Content Studio Guardrails (0 Cr)', () => {
    it('[POSITIVE] saves Brand Profile (buyerType, lockedOffers, bannedWords) & generates curated calendar ideas', async () => {
      vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValue({
        id: 'user-brand-1',
        email: 'brand@atelier.studio',
      });

      const saved = await upsertBrandProfile({
        data: {
          accessToken: 'valid-token',
          brandName: 'LoomHouse',
          buyerType: 'wholesale',
          tone: 'Trade & Craft',
          lockedOffers: 'MOQ 25 pieces',
          bannedWords: 'cheap, replica',
          aiDisclosureEnabled: true,
        },
      });
      expect(saved.buyerType).toBe('wholesale');
      expect(saved.bannedWords).toBe('cheap, replica');

      const fetched = await getMyBrandProfile({ data: { accessToken: 'valid-token' } });
      expect(fetched.brandName).toBe('LoomHouse');

      const ideas = getCuratedTrendIdeas({
        countryCode: 'IN',
        buyerType: 'wholesale',
        industryNiche: 'Mulberry Silk',
      });
      expect(ideas.length).toBeGreaterThanOrEqual(2);
      expect(ideas[0]?.source).toContain('Calendar');
      expect(ideas[0]?.buyerFocus).toContain('MOQ');
    });

    it('[NEGATIVE & POSITIVE] blocks approving drafts with banned words until edited clean', async () => {
      vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValue({
        id: 'user-app-1',
        email: 'app@atelier.studio',
      });

      await upsertBrandProfile({
        data: {
          accessToken: 'valid-token',
          brandName: 'LoomHouse',
          buyerType: 'brand',
          tone: 'Editorial',
          lockedOffers: 'Free shipping above ₹2,999',
          bannedWords: 'cheap',
          aiDisclosureEnabled: true,
        },
      });

      const safetyCheck = runContentSafetyChecks({
        caption: 'Get this cheap dress at 50% off!',
        cta: 'Shop now',
        brand: {
          bannedWords: 'cheap',
          lockedOffers: 'Free shipping above ₹2,999',
          aiDisclosureEnabled: true,
        },
      });
      expect(safetyCheck.passed).toBe(false);
      expect(safetyCheck.flags.some((f) => f.code === 'BANNED_WORD')).toBe(true);
      expect(safetyCheck.flags.some((f) => f.code === 'UNVERIFIED_OFFER')).toBe(true);

      const submitted = await submitDraftToApprovalInbox({
        data: {
          accessToken: 'valid-token',
          campaignId: 'camp-1',
          assetId: 'promo-ad-photo',
          formatLabel: 'Ad Photo (4:5)',
          title: 'Hero Promo',
          caption: 'This cheap silk look is live.',
          hashtags: ['#ATELIER'],
          cta: 'Shop Now',
        },
      });
      expect(submitted.status).toBe('pending');
      expect(submitted.aiDisclosureLabel).toContain('AI-generated model');

      // Cannot approve while banned word is present
      await expect(
        decideApprovalItem({
          data: {
            accessToken: 'valid-token',
            approvalId: submitted.id,
            decision: 'approved',
          },
        })
      ).rejects.toThrow(/banned brand term/i);

      // Edit caption clean and approve
      const approved = await decideApprovalItem({
        data: {
          accessToken: 'valid-token',
          approvalId: submitted.id,
          decision: 'approved',
          editedCaption: 'This handcrafted silk look is live.',
        },
      });
      expect(approved.status).toBe('approved');

      const inbox = await listMyApprovals({ data: { accessToken: 'valid-token' } });
      expect(inbox[0]?.status).toBe('approved');
    });

    it('[POSITIVE & NEGATIVE] persists selectedFormat dropdown & optional uploadedMedia without requiring Creation History', async () => {
      vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValue({
        id: 'user-media-1',
        email: 'media@atelier.studio',
      });
      vi.spyOn(walletServer, 'getWalletSnapshotForUser').mockResolvedValue({
        userId: 'user-media-1',
        planId: 'atelier-pro',
        planName: 'Atelier Pro',
        planCredits: 100,
        addonCredits: 0,
        totalCredits: 100,
        campaignQuota: 25,
        campaignsUsedThisMonth: 0,
        marketingAccess: true,
        planStartedAt: null,
        planExpiresAt: null,
        preferredCurrency: 'INR',
      });
      vi.spyOn(walletServer, 'consumeWalletCreditsServer').mockResolvedValue({
        ok: true,
        totalCreditsAfter: 95,
      });

      const created = await createMarketingCampaign({
        data: {
          accessToken: 'valid-token',
          title: 'Silk Saree Reel Drop',
          targetRegion: 'Surat',
          countryCode: 'IN',
          language: 'English',
          industryNiche: 'Festive Silk Sarees',
          objective: 'sales',
          selectedFormat: 'reels',
          attachedAssetUrls: [],
          uploadedMedia: [
            {
              name: 'saree-teaser.mp4',
              mimeType: 'video/mp4',
              url: 'data:video/mp4;base64,AAAA',
            },
          ],
        },
      });

      expect(created.campaign.brandKitSnapshot?.selectedFormat).toBe('reels');
      expect(created.campaign.brandKitSnapshot?.attachedAssetUrls).toEqual([]);
      expect(created.campaign.brandKitSnapshot?.uploadedMedia).toHaveLength(1);
      expect(created.campaign.brandKitSnapshot?.uploadedMedia?.[0]?.name).toBe('saree-teaser.mp4');

      await expect(
        createMarketingCampaign({
          data: {
            accessToken: 'valid-token',
            title: 'Too Many Uploads',
            targetRegion: 'Surat',
            countryCode: 'IN',
            language: 'English',
            industryNiche: 'Festive Silk Sarees',
            objective: 'sales',
            uploadedMedia: [1, 2, 3, 4, 5].map((i) => ({
              name: `img-${i}.png`,
              mimeType: 'image/png',
              url: 'data:image/png;base64,AAAA',
            })),
          },
        })
      ).rejects.toThrow();
    });

    it('[POSITIVE & NEGATIVE] analyzeCampaignIdea (0 Cr) returns trend-backed go-ahead & recommendations', async () => {
      vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValue({
        id: 'user-idea-1',
        email: 'idea@atelier.studio',
      });
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline'));

      const analysis = await analyzeCampaignIdea({
        data: {
          accessToken: 'valid-token',
          idea: 'Festive emerald mulberry silk saree drop for Diwali weddings',
          targetRegion: 'Surat',
          countryCode: 'IN',
          language: 'English',
          objective: 'sales',
          selectedFormat: 'reels',
        },
      });

      expect(analysis.verdict).toBe('strong_go');
      expect(analysis.headline).toContain('Surat');
      expect(analysis.recommendedAngles.length).toBeGreaterThanOrEqual(2);
      expect(analysis.trendingSignals.googleTrend.length).toBeGreaterThan(0);
      expect(analysis.trendingSignals.instagramTrend.length).toBeGreaterThan(0);
      expect(analysis.trendingSignals.viralHook.length).toBeGreaterThan(0);
      expect(analysis.recommendedFormat).toBe('reels');

      vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValueOnce(null);
      await expect(
        analyzeCampaignIdea({
          data: {
            accessToken: 'bad-token',
            idea: 'Silk saree',
            targetRegion: 'Surat',
            countryCode: 'IN',
            language: 'English',
            objective: 'sales',
          },
        })
      ).rejects.toThrow(/Unauthorized/i);
    });

    it('[POSITIVE & NEGATIVE] fetchReferenceUrlContext extracts public page metadata and blocks localhost/private URLs', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        text: async () =>
          '<html><head><title>LoomHouse Silk Lookbook</title><meta name="description" content="Handwoven Banarasi silk drapes for festive weddings."></head><body>Explore emerald sarees.</body></html>',
      }) as unknown as typeof fetch;

      const summary = await marketResearch.fetchReferenceUrlContext('https://loomhouse.example.com/lookbook');
      expect(summary).toContain('loomhouse.example.com');
      expect(summary).toContain('LoomHouse Silk Lookbook');
      expect(summary).toContain('Handwoven Banarasi silk drapes');

      const blocked = await marketResearch.fetchReferenceUrlContext('http://127.0.0.1:8080/internal');
      expect(blocked).toBe('');
    });
  });
});
