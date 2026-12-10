import { createServerFn } from '@tanstack/react-start';
import { CREDIT_COSTS } from '../plans';
import {
  getSupabaseServerConfig,
  requireAdminSession,
  supabaseRest,
} from './core/supabase-admin';
import { fetchUsdPerInrRate } from './fx';

export interface EngineMarginRow {
  engine: 'image_generation' | 'marketing_campaigns' | 'video_reels';
  label: string;
  unitsCount: number;
  creditsConsumed: number;
  estimatedRevenueInr: number;
  estimatedCogsInr: number;
  grossMarginPercent: number;
  alertLowMargin: boolean;
}

export interface FinOpsMarginReport {
  authorized: boolean;
  fxUsdPerInr: number;
  fxSource: string;
  totalRevenueInr: number;
  totalCogsInr: number;
  blendedMarginPercent: number;
  paidOrdersCount: number;
  engines: EngineMarginRow[];
}

const AVG_INR_PER_CREDIT = 7.75; // Blended across ₹7.66–₹8.00/Cr

export function computeGrossMarginPercent(revenueInr: number, cogsInr: number): number {
  if (revenueInr <= 0) return 0;
  return Number((((revenueInr - cogsInr) / revenueInr) * 100).toFixed(1));
}

export const fetchFinOpsMarginReportServerFn = createServerFn({ method: 'POST' })
  .validator((data: { adminEmail: string; accessToken?: string }) => ({
    adminEmail: String(data?.adminEmail || '').trim().toLowerCase(),
    accessToken: data?.accessToken,
  }))
  .handler(async ({ data }): Promise<FinOpsMarginReport> => {
    const auth = await requireAdminSession(data);
    const fx = await fetchUsdPerInrRate();
    const inrPerUsd = fx.rate > 0 ? 1 / fx.rate : 85;

    if (!auth.ok) {
      return {
        authorized: false,
        fxUsdPerInr: fx.rate,
        fxSource: fx.source,
        totalRevenueInr: 0,
        totalCogsInr: 0,
        blendedMarginPercent: 0,
        paidOrdersCount: 0,
        engines: [],
      };
    }

    const cfg = getSupabaseServerConfig();
    let imageUnits = 0;
    let imageCredits = 0;
    let imageCogsUsd = 0;
    let campaignUnits = 0;
    let videoUnits = 0;
    let videoCogsUsd = 0;
    let paidOrdersCount = 0;

    if (cfg) {
      const [genRes, campRes, vidRes, ordRes] = await Promise.all([
        supabaseRest<Array<{ credits_charged_micros: number | null; provider_cost_usd: number | null }>>(
          'generation_requests?status=eq.succeeded&select=credits_charged_micros,provider_cost_usd&limit=500'
        ),
        supabaseRest<Array<{ credits_charged: number | null }>>(
          'marketing_campaigns?select=credits_charged&limit=500'
        ),
        supabaseRest<Array<{ credits_charged: number | null; provider_cost_usd: number | null }>>(
          'video_render_jobs?status=eq.ready&select=credits_charged,provider_cost_usd&limit=500'
        ),
        supabaseRest<Array<{ id: string }>>('payment_orders?status=eq.paid&select=id&limit=500'),
      ]);

      if (Array.isArray(genRes.data)) {
        imageUnits = genRes.data.length;
        for (const r of genRes.data) {
          imageCredits += Math.round(Number(r.credits_charged_micros || 0) / 1_000_000);
          imageCogsUsd += Number(r.provider_cost_usd || 0.039);
        }
      }
      if (Array.isArray(campRes.data)) {
        campaignUnits = campRes.data.length;
      }
      if (Array.isArray(vidRes.data)) {
        videoUnits = vidRes.data.length;
        for (const r of vidRes.data) {
          videoCogsUsd += Number(r.provider_cost_usd || 0.82);
        }
      }
      if (Array.isArray(ordRes.data)) {
        paidOrdersCount = ordRes.data.length;
      }
    }

    const imageRev = Number((imageCredits * AVG_INR_PER_CREDIT).toFixed(2));
    const imageCogs = Number((imageCogsUsd * inrPerUsd).toFixed(2));
    const imageMargin = computeGrossMarginPercent(imageRev, imageCogs);

    const campCredits = campaignUnits * CREDIT_COSTS.MARKETING_CAMPAIGN;
    const campRev = Number((campCredits * AVG_INR_PER_CREDIT).toFixed(2));
    const campCogs = Number((campaignUnits * 9).toFixed(2)); // ~₹9 blended search + Gemini Flash
    const campMargin = computeGrossMarginPercent(campRev, campCogs);

    const vidCredits = videoUnits * CREDIT_COSTS.VIDEO_REEL_15S;
    const vidRev = Number((vidCredits * AVG_INR_PER_CREDIT).toFixed(2));
    const vidCogs = Number((videoCogsUsd * inrPerUsd).toFixed(2));
    const vidMargin = computeGrossMarginPercent(vidRev, vidCogs);

    const totalRevenueInr = Number((imageRev + campRev + vidRev).toFixed(2));
    const totalCogsInr = Number((imageCogs + campCogs + vidCogs).toFixed(2));

    return {
      authorized: true,
      fxUsdPerInr: fx.rate,
      fxSource: fx.source,
      totalRevenueInr,
      totalCogsInr,
      blendedMarginPercent: computeGrossMarginPercent(totalRevenueInr, totalCogsInr),
      paidOrdersCount,
      engines: [
        {
          engine: 'image_generation',
          label: 'Image Studio (1K/2K/4K)',
          unitsCount: imageUnits,
          creditsConsumed: imageCredits,
          estimatedRevenueInr: imageRev,
          estimatedCogsInr: imageCogs,
          grossMarginPercent: imageMargin,
          alertLowMargin: imageUnits > 0 && imageMargin < 40,
        },
        {
          engine: 'marketing_campaigns',
          label: 'ATELIER Marketing Team (5 Cr)',
          unitsCount: campaignUnits,
          creditsConsumed: campCredits,
          estimatedRevenueInr: campRev,
          estimatedCogsInr: campCogs,
          grossMarginPercent: campMargin,
          alertLowMargin: campaignUnits > 0 && campMargin < 40,
        },
        {
          engine: 'video_reels',
          label: 'Agency Video Reels (18 Cr)',
          unitsCount: videoUnits,
          creditsConsumed: vidCredits,
          estimatedRevenueInr: vidRev,
          estimatedCogsInr: vidCogs,
          grossMarginPercent: vidMargin,
          alertLowMargin: videoUnits > 0 && vidMargin < 35,
        },
      ],
    };
  });
