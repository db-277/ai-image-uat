export interface RegionalResearchInput {
  targetRegion: string;
  countryCode: string;
  language: string;
  industryNiche: string;
  objective: 'sales' | 'awareness' | 'leads' | 'launch';
  competitors?: string;
  referenceUrl?: string;
}

export interface ScrapedAdItem {
  id: string;
  brandName: string;
  platform: string;
  daysRunning: number;
  format: string;
  openingAngle: string;
  cta: string;
  whyItWorks: string;
  source: 'meta_ad_library' | 'google_grounded' | 'benchmark';
}

export interface HookWriteupItem {
  id: string;
  pattern: string;
  visualHook: string;
  spokenHook: string;
  onScreenText: string;
  psychologyTrigger: string;
  sourceAdRef: string;
}

export interface TrendSignals {
  googleTrends: string[];
  instagramTrends: string[];
  metaAdTrends: string[];
}

export interface MarketIntelligenceBrief {
  regionSummary: string;
  targetAudienceSnapshot: string;
  trendingFormats: string[];
  viralHooks: string[];
  seasonalOpportunities: string[];
  competitorAngles: string[];
  recommendedChannels: string[];
  scrapedAds: ScrapedAdItem[];
  hookWriteups: HookWriteupItem[];
  trendSignals?: TrendSignals;
  referenceSummary?: string;
  dataSourceSummary: string;
  cacheHit: boolean;
  researchedAt: string;
}

const RESEARCH_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const globalResearchCache = globalThis as typeof globalThis & {
  __atelierResearchCache?: Map<string, { expiresAt: number; brief: MarketIntelligenceBrief }>;
};

function getResearchCache() {
  if (!globalResearchCache.__atelierResearchCache) {
    globalResearchCache.__atelierResearchCache = new Map();
  }
  return globalResearchCache.__atelierResearchCache;
}

function buildCacheKey(input: RegionalResearchInput): string {
  return [
    input.countryCode.trim().toUpperCase(),
    input.targetRegion.trim().toLowerCase(),
    input.industryNiche.trim().toLowerCase(),
    input.language.trim().toLowerCase(),
    (input.competitors || '').trim().toLowerCase(),
    (input.referenceUrl || '').trim().toLowerCase(),
  ].join('::');
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  if (/^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(lower)) {
    return true;
  }
  return false;
}

/**
 * Safely fetches & summarizes a user-supplied public reference URL (brand site, lookbook, or social page)
 * for grounded creative direction. Rejects private/local hosts and never throws on unreachable links.
 */
export async function fetchReferenceUrlContext(rawUrl?: string): Promise<string> {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return '';
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
  if (isPrivateOrLocalHostname(parsed.hostname)) return '';

  try {
    const resp = await fetch(parsed.toString(), {
      method: 'GET',
      headers: {
        'User-Agent': 'ATELIER-ReferenceInspector/1.0 (+https://atelier.studio)',
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9',
      },
      signal: AbortSignal.timeout(5000),
    });
    if (!resp.ok) return `Reference URL (${parsed.hostname}) returned HTTP ${resp.status}.`;
    const html = (await resp.text()).slice(0, 45000);

    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const ogTitleMatch = html.match(
      /<meta[^>]+(?:property|name)=["']og:title["'][^>]+content=["']([^"']+)["']/i
    );
    const descMatch = html.match(
      /<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([^"']+)["']/i
    );
    const title = (ogTitleMatch?.[1] || titleMatch?.[1] || '').replace(/\s+/g, ' ').trim();
    const desc = (descMatch?.[1] || '').replace(/\s+/g, ' ').trim();

    const bodyText = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 280);

    const parts = [
      `Reference (${parsed.hostname})`,
      title ? `Title: ${title.slice(0, 120)}` : '',
      desc ? `Summary: ${desc.slice(0, 200)}` : '',
      !desc && bodyText ? `Excerpt: ${bodyText}` : '',
    ].filter(Boolean);

    return parts.join(' · ');
  } catch {
    return `Reference link provided (${parsed.hostname}); live page fetch timed out or blocked automated preview.`;
  }
}

/**
 * Official FREE Meta Ad Library API (ads_archive) — active competitor ads by country & keyword.
 */
async function fetchMetaAdLibraryAds(input: RegionalResearchInput): Promise<ScrapedAdItem[]> {
  const token = process.env.META_AD_LIBRARY_TOKEN?.trim();
  if (!token) return [];

  try {
    const country = input.countryCode.trim().toUpperCase().slice(0, 2) || 'IN';
    const terms = `${input.industryNiche} ${input.competitors ? input.competitors.split(',')[0] : ''}`.trim();
    const url =
      `https://graph.facebook.com/v21.0/ads_archive` +
      `?ad_active_status=ACTIVE` +
      `&ad_reached_countries=${encodeURIComponent(JSON.stringify([country]))}` +
      `&search_terms=${encodeURIComponent(terms)}` +
      `&fields=id,page_name,ad_creative_bodies,ad_creative_link_titles,ad_delivery_start_time,publisher_platforms` +
      `&limit=6` +
      `&access_token=${encodeURIComponent(token)}`;

    const resp = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!resp.ok) return [];
    const json = (await resp.json()) as {
      data?: Array<{
        id: string;
        page_name?: string;
        ad_creative_bodies?: string[];
        ad_creative_link_titles?: string[];
        ad_delivery_start_time?: string;
        publisher_platforms?: string[];
      }>;
    };

    const now = Date.now();
    return (json.data || []).map((ad) => {
      const startMs = ad.ad_delivery_start_time ? Date.parse(ad.ad_delivery_start_time) : now;
      const daysRunning = Math.max(1, Math.round((now - startMs) / 86_400_000));
      const body = (ad.ad_creative_bodies?.[0] || '').slice(0, 180);
      const title = (ad.ad_creative_link_titles?.[0] || 'Shop Now').slice(0, 60);
      return {
        id: `meta_${ad.id}`,
        brandName: ad.page_name || 'Active Advertiser',
        platform: (ad.publisher_platforms || ['instagram', 'facebook']).join(' / '),
        daysRunning,
        format: 'Active Paid Ad (Meta Library)',
        openingAngle: body || title,
        cta: title,
        whyItWorks:
          daysRunning >= 21
            ? `Running ${daysRunning}+ days consecutively — strong signal of profitable ROAS.`
            : `Currently active in ${country} auction (${daysRunning}d live).`,
        source: 'meta_ad_library' as const,
      };
    });
  } catch {
    return [];
  }
}

async function fetchSerpApiGoogleTrends(input: RegionalResearchInput): Promise<string[]> {
  const apiKey = process.env.SERPAPI_KEY?.trim();
  if (!apiKey) return [];
  try {
    const geo = input.countryCode.trim().toUpperCase().slice(0, 2) || 'IN';
    const url =
      `https://serpapi.com/search.json?engine=google_trends` +
      `&q=${encodeURIComponent(input.industryNiche)}` +
      `&geo=${encodeURIComponent(geo)}` +
      `&data_type=RELATED_QUERIES` +
      `&api_key=${encodeURIComponent(apiKey)}`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      related_queries?: {
        rising?: Array<{ query?: string; value?: string | number }>;
        top?: Array<{ query?: string; value?: string | number }>;
      };
    };
    const rising = (data.related_queries?.rising || [])
      .slice(0, 4)
      .map((q) => `${q.query || ''} (${q.value || 'Rising'})`);
    const top = (data.related_queries?.top || [])
      .slice(0, 3)
      .map((q) => `${q.query || ''} (Top ${q.value || ''})`);
    return [...rising, ...top].filter(Boolean);
  } catch {
    return [];
  }
}

async function fetchGoogleTrendsRss(input: RegionalResearchInput): Promise<string[]> {
  try {
    const geo = input.countryCode.trim().toUpperCase().slice(0, 2) || 'IN';
    const resp = await fetch(`https://trends.google.com/trending/rss?geo=${encodeURIComponent(geo)}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!resp.ok) return [];
    const xml = await resp.text();
    const matches = Array.from(xml.matchAll(/<title>([^<]+)<\/title>/g))
      .slice(1, 6)
      .map((m) => m[1]?.trim())
      .filter((t): t is string => Boolean(t));
    return matches;
  } catch {
    return [];
  }
}

async function fetchApifyMetaAdLibrary(input: RegionalResearchInput): Promise<ScrapedAdItem[]> {
  const token = process.env.APIFY_API_TOKEN?.trim();
  if (!token) return [];
  try {
    const country = input.countryCode.trim().toUpperCase().slice(0, 2) || 'IN';
    const searchUrl = `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=${country}&q=${encodeURIComponent(input.industryNiche)}`;
    const resp = await fetch(
      `https://api.apify.com/v2/acts/curious_coder~facebook-ads-library-scraper/run-sync-get-dataset-items?token=${encodeURIComponent(token)}&timeout=15`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urls: [{ url: searchUrl }], count: 5 }),
        signal: AbortSignal.timeout(16000),
      }
    );
    if (!resp.ok) return [];
    const items = (await resp.json()) as Array<{
      adArchiveID?: string;
      pageName?: string;
      snapshot?: { body?: { text?: string }; cta_text?: string };
      publisherPlatform?: string[];
      startDate?: number;
    }>;
    const now = Date.now();
    return (items || []).slice(0, 5).map((item, idx) => {
      const startMs = item.startDate ? item.startDate * 1000 : now - 14 * 86_400_000;
      const daysRunning = Math.max(1, Math.round((now - startMs) / 86_400_000));
      return {
        id: `apify_${item.adArchiveID || idx}`,
        brandName: item.pageName || 'Active Global Brand',
        platform: (item.publisherPlatform || ['Instagram', 'Facebook']).join(' / '),
        daysRunning,
        format: 'Live Meta Ad (Global Scraper)',
        openingAngle: (item.snapshot?.body?.text || input.industryNiche).slice(0, 180),
        cta: item.snapshot?.cta_text || 'Shop Now',
        whyItWorks: `Active ${daysRunning}d in ${country} auction — live scraped creative.`,
        source: 'meta_ad_library' as const,
      };
    });
  } catch {
    return [];
  }
}

async function fetchTavilyContext(query: string): Promise<string> {
  const apiKey = process.env.TAVILY_API_KEY?.trim();
  if (!apiKey) return '';
  try {
    const resp = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: apiKey,
        query,
        search_depth: 'basic',
        max_results: 5,
      }),
      signal: AbortSignal.timeout(7000),
    });
    if (!resp.ok) return '';
    const data = (await resp.json()) as {
      results?: Array<{ title?: string; content?: string }>;
    };
    return (data.results || [])
      .map((r) => `- ${r.title || ''}: ${(r.content || '').slice(0, 220)}`)
      .join('\n');
  } catch {
    return '';
  }
}

async function synthesizeResearchWithGemini(
  input: RegionalResearchInput,
  webContext: string,
  metaAds: ScrapedAdItem[],
  googleTrendQueries: string[],
  referenceSummary: string
): Promise<Omit<MarketIntelligenceBrief, 'cacheHit' | 'researchedAt' | 'dataSourceSummary'> | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const metaContext = metaAds.length
    ? `\nLive Meta Ad Library Active Ads:\n${metaAds
        .map((a) => `- ${a.brandName} (${a.daysRunning}d active on ${a.platform}): "${a.openingAngle}"`)
        .join('\n')}`
    : '';

  const trendsContext = googleTrendQueries.length
    ? `\nLive Google Trends Signals (${input.countryCode}):\n${googleTrendQueries.map((q) => `- ${q}`).join('\n')}`
    : '';

  const prompt = `You are the Head of Ad Spy & Creative Strategy at an enterprise fashion agency.
Analyze viral ads, winning paid creative patterns, and hook structures for:
- Region: ${input.targetRegion} (${input.countryCode})
- Language: ${input.language}
- Fashion Niche: ${input.industryNiche}
- Objective: ${input.objective}
- Competitors / Benchmark: ${input.competitors || 'Top regional D2C apparel brands'}
${referenceSummary ? `- Inspected Reference Link: ${referenceSummary}\n` : ''}${webContext ? `\nLive Web Trend Snippets:\n${webContext}\n` : ''}${metaContext}${trendsContext}

Return ONLY valid JSON matching this exact schema (no markdown fences):
{
  "regionSummary": "2-3 sentence regional demand & ad-auction insight",
  "targetAudienceSnapshot": "buying triggers, AOV sensitivity, and creative preferences",
  "trendingFormats": ["format 1", "format 2", "format 3"],
  "viralHooks": ["hook 1", "hook 2", "hook 3", "hook 4"],
  "seasonalOpportunities": ["seasonal window 1", "seasonal window 2"],
  "competitorAngles": ["positioning gap 1", "positioning gap 2"],
  "recommendedChannels": ["Instagram Reels", "Meta Advantage+ Shopping", "Facebook Catalog"],
  "trendSignals": {
    "googleTrends": ["rising search query or demand signal 1", "signal 2"],
    "instagramTrends": ["trending Reels/Carousel/Story interactive format 1", "trend 2"],
    "metaAdTrends": ["winning paid ad angle/objective trend 1", "trend 2"]
  },
  "scrapedAds": [
    {
      "id": "ad-1",
      "brandName": "Representative Brand / Pattern",
      "platform": "Instagram Reels",
      "daysRunning": 34,
      "format": "9:16 Transformation Reel",
      "openingAngle": "Exact 0-3s ad angle observed in this category",
      "cta": "Shop the Drop",
      "whyItWorks": "Why it stops the scroll and converts",
      "source": "google_grounded"
    }
  ],
  "hookWriteups": [
    {
      "id": "hook-1",
      "pattern": "Visual Contrast / Pattern Interrupt",
      "visualHook": "Exact first frame shot direction",
      "spokenHook": "Exact 0-3s voiceover line",
      "onScreenText": "Bold 4-7 word caption overlay",
      "psychologyTrigger": "Curiosity Gap / Social Proof / Loss Aversion",
      "sourceAdRef": "ad-1"
    }
  ]
}
Include at least 3 scrapedAds and 4 hookWriteups tailored to ${input.targetRegion}.`;

  try {
    // Use Gemini 2.5 Flash with Google Search grounding (free tier with GEMINI_API_KEY)
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          tools: [{ google_search: {} }],
          generationConfig: {
            temperature: 0.4,
          },
        }),
        signal: AbortSignal.timeout(16000),
      }
    );
    if (!resp.ok) return null;
    const json = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const startIdx = cleaned.indexOf('{');
    const endIdx = cleaned.lastIndexOf('}');
    if (startIdx === -1 || endIdx === -1) return null;
    const parsed = JSON.parse(cleaned.slice(startIdx, endIdx + 1)) as Omit<
      MarketIntelligenceBrief,
      'cacheHit' | 'researchedAt' | 'dataSourceSummary'
    >;
    if (!parsed.regionSummary || !Array.isArray(parsed.viralHooks)) return null;
    return {
      ...parsed,
      scrapedAds: metaAds.length > 0 ? [...metaAds, ...(parsed.scrapedAds || [])] : parsed.scrapedAds || [],
      hookWriteups: Array.isArray(parsed.hookWriteups) ? parsed.hookWriteups : [],
    };
  } catch {
    return null;
  }
}

function buildDeterministicBrief(
  input: RegionalResearchInput,
  metaAds: ScrapedAdItem[]
): Omit<MarketIntelligenceBrief, 'cacheHit' | 'researchedAt' | 'dataSourceSummary'> {
  const defaultAds: ScrapedAdItem[] = [
    {
      id: 'ad-bench-1',
      brandName: `${input.competitors?.split(',')[0]?.trim() || 'Leading Regional D2C'}`,
      platform: 'Instagram Reels',
      daysRunning: 42,
      format: '9:16 Flat-Lay → On-Model Reveal',
      openingAngle: `Direct garment-to-body jump cut in natural ${input.targetRegion} daylight`,
      cta: 'Shop the Look',
      whyItWorks: 'Eliminates fit uncertainty inside the first 2 seconds; high save-to-view ratio.',
      source: 'benchmark',
    },
    {
      id: 'ad-bench-2',
      brandName: 'Top Tier Apparel Advertiser',
      platform: 'Meta Feed & Reels',
      daysRunning: 28,
      format: 'Macro Fabric Proof + Voiceover',
      openingAngle: 'Close-up weave & drape test answering "is this worth the price?"',
      cta: 'View Fabric Details',
      whyItWorks: 'Justifies premium AOV visually before stating the price.',
      source: 'benchmark',
    },
    {
      id: 'ad-bench-3',
      brandName: 'High-ROAS Boutique Label',
      platform: 'Instagram Stories & Reels',
      daysRunning: 19,
      format: '3-Way Styling Breakdown',
      openingAngle: `One hero ${input.industryNiche} piece styled for office, dinner & festive evenings`,
      cta: 'Tap Link in Bio',
      whyItWorks: 'Raises perceived cost-per-wear value and drives profile clicks.',
      source: 'benchmark',
    },
  ];

  const hookWriteups: HookWriteupItem[] = [
    {
      id: 'hw-1',
      pattern: 'Visual Contrast / Pattern Interrupt',
      visualHook: 'Hand tosses flat-lay garment onto warm studio surface; instant snap-cut to model wearing it.',
      spokenHook: `"Everyone buys ${input.industryNiche} online — almost nobody checks how it actually drapes."`,
      onScreenText: 'FLAT-LAY vs. REAL DRAPE',
      psychologyTrigger: 'Curiosity Gap + Fit Proof',
      sourceAdRef: 'ad-bench-1',
    },
    {
      id: 'hw-2',
      pattern: 'Price-Value Anchor',
      visualHook: 'Macro 2-second pan across stitching, weave, and gold/trim detailing.',
      spokenHook: `"Before you spend ₹3,000+ in ${input.targetRegion}, zoom in on this fabric."`,
      onScreenText: 'ZOOM IN ON THIS WEAVE',
      psychologyTrigger: 'Loss Aversion / Quality Proof',
      sourceAdRef: 'ad-bench-2',
    },
    {
      id: 'hw-3',
      pattern: 'Occasion Specificity',
      visualHook: 'Split-screen showing 3 rapid styling swaps in under 3 seconds.',
      spokenHook: `"One piece, three plans in ${input.targetRegion} this week."`,
      onScreenText: '1 PIECE · 3 LOOKS',
      psychologyTrigger: 'Utility / High Perceived Value',
      sourceAdRef: 'ad-bench-3',
    },
    {
      id: 'hw-4',
      pattern: 'Scarcity / Drop Callout',
      visualHook: 'Editorial full-length walk-in toward camera with clean serif badge.',
      spokenHook: `"We only produced one studio batch of this color — and it's moving fast."`,
      onScreenText: 'LIMITED STUDIO DROP',
      psychologyTrigger: 'Urgency & Social Proof',
      sourceAdRef: 'ad-bench-1',
    },
  ];

  return {
    regionSummary: `${input.targetRegion} (${input.countryCode}) shows strong mobile-first discovery for ${input.industryNiche}, with high engagement on authentic studio try-on reels and clear fabric/fit storytelling in ${input.language}.`,
    targetAudienceSnapshot: `22–40 urban & tier-1/tier-2 shoppers in ${input.targetRegion} seeking studio-quality visuals, transparent pricing, and fast social proof before checkout.`,
    trendingFormats: [
      '9:16 15-second Garment-to-Model Transformation Reels',
      '3-Slide Detail Carousel (Full Look → Macro Fabric Texture → Styling Breakdown)',
      'Founder/Stylist Voiceover Fit-Check with On-Screen Captions',
    ],
    viralHooks: hookWriteups.map((h) => h.spokenHook),
    seasonalOpportunities: [
      `Upcoming festive & weekend social shopping spikes in ${input.targetRegion}`,
      'Payday-week conversion push (1st–7th of month) with limited-drop urgency',
    ],
    competitorAngles: [
      'Competitors rely heavily on static white-background photos; editorial lifestyle backdrops lift CTR.',
      'Localized captions and voiceovers outperform generic English-only copy in regional feeds.',
    ],
    recommendedChannels: [
      'Instagram Reels (Organic + Boosted)',
      'Facebook Page & Marketplace Catalog',
      'Meta Ads (Advantage+ / Regional Lookalike)',
    ],
    scrapedAds: metaAds.length > 0 ? [...metaAds, ...defaultAds] : defaultAds,
    hookWriteups,
    trendSignals: {
      googleTrends: [
        `Rising search intent for "${input.industryNiche}" in ${input.targetRegion}`,
        `High mobile shopping & occasion-wear queries in ${input.countryCode}`,
      ],
      instagramTrends: [
        '9:16 flat-lay → on-model drape transition Reels',
        'Interactive Story Polls ("Look A vs. Look B") + 5-slide styling Carousels',
      ],
      metaAdTrends: [
        'Before/After Studio visual proof paired with local-language captions',
        'Meta Advantage+ Shopping with 3 swappable 0–3s hook variants',
      ],
    },
  };
}

/**
 * Global Hybrid Trends & Ad Spy Engine (24h cached).
 * Connects SerpApi Google Trends, Apify Global Meta Ad Library, Official Meta Ad Library,
 * Google Trends RSS, Tavily, and Gemini 2.5 Flash Google Search grounding.
 */
export async function conductRegionalMarketResearch(
  input: RegionalResearchInput
): Promise<MarketIntelligenceBrief> {
  const cache = getResearchCache();
  const key = buildCacheKey(input);
  const now = Date.now();
  const cached = cache.get(key);
  if (cached && cached.expiresAt > now) {
    return { ...cached.brief, cacheHit: true };
  }

  const query = `${input.industryNiche} instagram reels trends meta ads google trends ${input.targetRegion} ${input.countryCode}`;
  const resolvedRefUrl =
    input.referenceUrl ||
    (input.competitors && /^https?:\/\//i.test(input.competitors.trim())
      ? input.competitors.trim()
      : undefined);

  const [officialMetaAds, apifyMetaAds, serpTrends, rssTrends, webContext, referenceSummary] =
    await Promise.all([
      fetchMetaAdLibraryAds(input),
      fetchApifyMetaAdLibrary(input),
      fetchSerpApiGoogleTrends(input),
      fetchGoogleTrendsRss(input),
      fetchTavilyContext(query),
      fetchReferenceUrlContext(resolvedRefUrl),
    ]);

  const metaAds = [...apifyMetaAds, ...officialMetaAds];
  const googleTrendQueries = serpTrends.length > 0 ? serpTrends : rssTrends;

  const aiBrief = await synthesizeResearchWithGemini(
    input,
    webContext,
    metaAds,
    googleTrendQueries,
    referenceSummary
  );
  const base = aiBrief || buildDeterministicBrief(input, metaAds);
  if (serpTrends.length > 0 && base.trendSignals) {
    base.trendSignals.googleTrends = serpTrends;
  }

  const sources: string[] = [];
  if (referenceSummary) sources.push('Reference Link Inspection');
  if (apifyMetaAds.length > 0) sources.push(`Apify Global Meta Ads (${apifyMetaAds.length})`);
  if (officialMetaAds.length > 0) sources.push(`Meta Ad Library (${officialMetaAds.length})`);
  if (serpTrends.length > 0) sources.push('SerpApi Google Trends');
  else if (rssTrends.length > 0) sources.push('Google Trends RSS');
  if (webContext) sources.push('Tavily Web Search');
  if (aiBrief) sources.push('Gemini 2.5 Flash Google Grounding');
  if (sources.length === 0) sources.push('Category Benchmark Library');

  const brief: MarketIntelligenceBrief = {
    ...base,
    referenceSummary: referenceSummary || undefined,
    dataSourceSummary: sources.join(' + '),
    cacheHit: false,
    researchedAt: new Date(now).toISOString(),
  };

  cache.set(key, {
    expiresAt: now + RESEARCH_CACHE_TTL_MS,
    brief,
  });

  return brief;
}
