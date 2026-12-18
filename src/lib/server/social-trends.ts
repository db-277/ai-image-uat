import {
  fetchFilteredGoogleTrendsRss,
  fetchDataForSeoTrends,
  fetchSerpApiTrends,
  fetchTavilyResearch,
} from './providers/search-trends';
import {
  fetchApifyInstagramHashtags,
  fetchMetaAdLibrary,
  inspectReferenceUrl,
  type CompetitorAdInsight,
  type SocialHashtagInsight,
} from './providers/social-intel';
import type { EvidenceClaim, ProviderStatus } from './providers/types';

export interface MarketSocialSignalsInput {
  topic: string;
  region: string;
  countryCode: string;
  language: string;
  referenceUrl?: string;
}

export interface MarketEnginePillars {
  marketResearch: string;
  trendIntelligence: string;
  competitorAnalysis: string;
  consumerIntelligence: string;
  marketingStrategy: string;
  businessAnalytics: string;
}

export interface ProviderTraceEntry {
  provider: string;
  status: ProviderStatus;
  latencyMs: number;
  estimatedCostInr: number;
}

export interface MarketSocialSignals {
  region: string;
  countryCode: string;
  googleTrends: string[];
  instagramTrends: string[];
  viralHooks: string[];
  hashtagInsights: SocialHashtagInsight[];
  competitorAds: CompetitorAdInsight[];
  bestPostingWindow: string;
  opportunities: string[];
  pillars: MarketEnginePillars;
  evidenceClaims: EvidenceClaim[];
  providerTrace: ProviderTraceEntry[];
  degradedProviders: string[];
  estimatedCostInr: number;
  referenceSummary?: string;
  sourceSummary: string;
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const g = globalThis as typeof globalThis & {
  __atelierSocialSignalsCache?: Map<string, { expiresAt: number; data: MarketSocialSignals }>;
};

function getCache() {
  if (!g.__atelierSocialSignalsCache) g.__atelierSocialSignalsCache = new Map();
  return g.__atelierSocialSignalsCache;
}

export async function fetchReferenceUrlContext(rawUrl?: string): Promise<string> {
  const res = await inspectReferenceUrl(rawUrl);
  return res.data || '';
}

/**
 * Autonomous Market Engine Intelligence Layer:
 * Calls isolated provider adapters in parallel, records exact provenance & cost,
 * and tags every claim as verified or estimate/hypothesis (never fabricates metrics).
 */
export async function fetchMarketSocialSignals(input: MarketSocialSignalsInput): Promise<MarketSocialSignals> {
  const key = [
    input.countryCode.trim().toUpperCase(),
    input.region.trim().toLowerCase(),
    input.topic.trim().toLowerCase().slice(0, 80),
    (input.referenceUrl || '').trim().toLowerCase(),
  ].join('::');

  const cached = getCache().get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.data;

  const query = `${input.topic} instagram reels viral trends competitors ${input.region} ${input.countryCode}`;
  const [dataForSeo, serpApi, tavily, rssTrends, metaAds, apifyTags, refUrl] = await Promise.all([
    fetchDataForSeoTrends({ topic: input.topic, countryCode: input.countryCode }),
    fetchSerpApiTrends({ topic: input.topic, countryCode: input.countryCode }),
    fetchTavilyResearch(query),
    fetchFilteredGoogleTrendsRss({ topic: input.topic, countryCode: input.countryCode }),
    fetchMetaAdLibrary({ topic: input.topic, countryCode: input.countryCode }),
    fetchApifyInstagramHashtags({ topic: input.topic }),
    inspectReferenceUrl(input.referenceUrl),
  ]);

  const providerResults = [dataForSeo, serpApi, tavily, rssTrends, metaAds, apifyTags, refUrl];
  const providerTrace: ProviderTraceEntry[] = providerResults.map((r) => ({
    provider: r.provider,
    status: r.status,
    latencyMs: r.latencyMs,
    estimatedCostInr: r.estimatedCostInr,
  }));
  const degradedProviders = providerResults
    .filter((r) => r.status !== 'verified' && r.error)
    .map((r) => `${r.provider} (${r.status})`);

  const estimatedCostInr = Number(
    providerResults.reduce((sum, r) => sum + r.estimatedCostInr, 0).toFixed(4)
  );

  const verifiedSearchItems = [
    ...(dataForSeo.data || []),
    ...(serpApi.data || []),
    ...(tavily.data || []),
    ...(rssTrends.data || []),
  ];

  const now = new Date().toISOString();
  const evidenceClaims: EvidenceClaim[] = [];

  if (verifiedSearchItems.length > 0) {
    evidenceClaims.push({
      claim: verifiedSearchItems[0]!.keyword,
      claimType: 'verified',
      source: verifiedSearchItems[0]!.source,
      fetchedAt: now,
    });
  } else {
    evidenceClaims.push({
      claim: `Demand estimate for "${input.topic.slice(0, 36)}" in ${input.region} (live search provider unavailable)`,
      claimType: 'estimate',
      source: 'Category Heuristic (Unverified)',
      fetchedAt: now,
    });
  }

  if (refUrl.status === 'verified' && refUrl.data) {
    evidenceClaims.push({
      claim: refUrl.data,
      claimType: 'verified',
      source: 'Reference URL Inspection',
      fetchedAt: refUrl.fetchedAt,
    });
  }

  if (metaAds.status === 'verified' && metaAds.data && metaAds.data.length > 0) {
    evidenceClaims.push({
      claim: `${metaAds.data[0]!.brandName}: "${metaAds.data[0]!.openingAngle}"`,
      claimType: 'verified',
      source: 'Meta Ad Library',
      fetchedAt: metaAds.fetchedAt,
    });
  }

  const googleTrends =
    verifiedSearchItems.length > 0
      ? verifiedSearchItems.slice(0, 3).map((x) => `${x.keyword} [${x.source}]`)
      : [
          `[Estimate] "${input.topic.slice(0, 34)}" interest in ${input.region}`,
          `[Estimate] Mobile discovery in ${input.countryCode} (${input.language})`,
        ];

  const verifiedSources = providerResults.filter((r) => r.status === 'verified').map((r) => r.provider);
  const topicShort = input.topic.slice(0, 28);

  const data: MarketSocialSignals = {
    region: input.region,
    countryCode: input.countryCode,
    googleTrends,
    instagramTrends: [
      '[Strategy Hypothesis] 9:16 15s Flat-Lay -> Natural Daylight Drape Reveal Reel',
      '[Strategy Hypothesis] 3-Slide Macro Texture + Styling Carousel (4:5)',
      '[Strategy Hypothesis] Interactive Story Poll ("Look A vs Look B") for saves & DM replies',
    ],
    viralHooks: [
      `Stop scrolling — watch how this ${topicShort} moves in real daylight`,
      `3 details in ${input.region} buyers check before ordering`,
      `POV: You found the exact ${topicShort} everyone is saving this week`,
    ],
    hashtagInsights: apifyTags.data || [],
    competitorAds: metaAds.data || [],
    bestPostingWindow: '7:30 PM – 9:15 PM local time (Tue / Thu / Sun) [Estimate]',
    opportunities: [
      metaAds.data && metaAds.data.length > 0
        ? `Active competitor angle spotted via Meta Ad Library: "${metaAds.data[0]!.openingAngle.slice(0, 90)}"`
        : `[Hypothesis] Motion + macro fabric Reels can differentiate from static catalog posts in ${input.region}`,
      apifyTags.data && apifyTags.data.length > 0
        ? `Verified Instagram hashtag mix ready (${apifyTags.data.map((t) => t.tag).slice(0, 3).join(', ')})`
        : `[Estimate] Pair niche ${input.region} buyer tags with broad garment tags once Apify is connected`,
    ],
    pillars: {
      marketResearch: verifiedSearchItems[0]
        ? `[Verified: ${verifiedSearchItems[0].source}] ${verifiedSearchItems[0].keyword}`
        : `[Estimate] Regional demand signal for ${input.region} (${input.countryCode}) — live search keys not configured.`,
      trendIntelligence:
        apifyTags.status === 'verified' && apifyTags.data?.length
          ? `[Verified: Apify] Top tag ${apifyTags.data[0]!.tag} (${apifyTags.data[0]!.postsCount ?? 'active'} posts)`
          : `[Hypothesis] Short-form drape & macro texture Reels recommended for ${input.region}.`,
      competitorAnalysis:
        refUrl.data ||
        (metaAds.data?.[0]
          ? `[Verified: Meta Ad Library] ${metaAds.data[0].brandName}: "${metaAds.data[0].openingAngle}"`
          : `[Estimate] Add a Reference URL or Meta Ad Library token for live competitor ad verification.`),
      consumerIntelligence: `[Hypothesis] ${input.region} shoppers respond to transparent fabric proof and ${input.language} hooks.`,
      marketingStrategy: `[Hypothesis] Lead with a 15s Reveal Reel + 3-Slide Carousel, followed by Story Polls.`,
      businessAnalytics: `[Estimate] Target 1.8%–2.6% CTR in the 7:30 PM – 9:15 PM window; track real outcomes once published.`,
    },
    evidenceClaims,
    providerTrace,
    degradedProviders,
    estimatedCostInr,
    referenceSummary: refUrl.data || undefined,
    sourceSummary: verifiedSources.length > 0 ? `Verified: ${verifiedSources.join(' + ')}` : 'Estimate Only (No Paid Provider Keys Active)',
  };

  getCache().set(key, { expiresAt: Date.now() + CACHE_TTL_MS, data });
  return data;
}
