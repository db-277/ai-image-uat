export interface RegionalResearchInput {
  targetRegion: string;
  countryCode: string;
  language: string;
  industryNiche: string;
  objective: 'sales' | 'awareness' | 'leads' | 'launch';
}

export interface MarketIntelligenceBrief {
  regionSummary: string;
  targetAudienceSnapshot: string;
  trendingFormats: string[];
  viralHooks: string[];
  seasonalOpportunities: string[];
  competitorAngles: string[];
  recommendedChannels: string[];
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
  ].join('::');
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
  webContext: string
): Promise<Omit<MarketIntelligenceBrief, 'cacheHit' | 'researchedAt'> | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const prompt = `You are a senior regional fashion & D2C growth strategist.
Analyze the market for:
- Region: ${input.targetRegion} (${input.countryCode})
- Primary Language: ${input.language}
- Fashion Niche: ${input.industryNiche}
- Campaign Objective: ${input.objective}
${webContext ? `\nLive Web Trend Snippets:\n${webContext}\n` : ''}
Return ONLY valid JSON matching this exact schema:
{
  "regionSummary": "2-3 sentence regional consumer & fashion demand insight",
  "targetAudienceSnapshot": "demographics, price sensitivity, and buying triggers",
  "trendingFormats": ["format 1", "format 2", "format 3"],
  "viralHooks": ["hook 1", "hook 2", "hook 3", "hook 4"],
  "seasonalOpportunities": ["upcoming festival/season 1", "opportunity 2"],
  "competitorAngles": ["what competitors do well / gap to exploit 1", "gap 2"],
  "recommendedChannels": ["Instagram Reels", "Meta Advantage+ Shopping", "Facebook Catalog"]
}`;

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.4,
            responseMimeType: 'application/json',
          },
        }),
        signal: AbortSignal.timeout(12000),
      }
    );
    if (!resp.ok) return null;
    const json = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;
    const parsed = JSON.parse(rawText) as Omit<
      MarketIntelligenceBrief,
      'cacheHit' | 'researchedAt'
    >;
    if (!parsed.regionSummary || !Array.isArray(parsed.viralHooks)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function buildDeterministicBrief(
  input: RegionalResearchInput
): Omit<MarketIntelligenceBrief, 'cacheHit' | 'researchedAt'> {
  return {
    regionSummary: `${input.targetRegion} (${input.countryCode}) shows strong mobile-first discovery for ${input.industryNiche}, with high engagement on authentic studio try-on reels and clear fabric/fit storytelling in ${input.language}.`,
    targetAudienceSnapshot: `22–40 urban & tier-1/tier-2 shoppers in ${input.targetRegion} seeking studio-quality visuals, transparent pricing, and fast social proof before checkout.`,
    trendingFormats: [
      '9:16 15-second Garment-to-Model Transformation Reels',
      '3-Slide Detail Carousel (Full Look → Macro Fabric Texture → Styling Breakdown)',
      'Founder/Stylist Voiceover Fit-Check with On-Screen Captions',
    ],
    viralHooks: [
      `"Stop scrolling if you're looking for ${input.industryNiche} that actually drapes like this..."`,
      `"3 ways to style this piece for ${input.targetRegion} evenings"`,
      `"Close-up fabric check: why studio lighting doesn't lie"`,
      `"Before vs. On-Model: our latest ${input.industryNiche} drop"`,
    ],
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
  };
}

/**
 * Conducts region-targeted market intelligence with 24h caching to bound API COGS.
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

  const query = `${input.industryNiche} fashion trends viral reels consumer demand ${input.targetRegion} ${input.countryCode}`;
  const webContext = await fetchTavilyContext(query);
  const aiBrief = await synthesizeResearchWithGemini(input, webContext);
  const base = aiBrief || buildDeterministicBrief(input);

  const brief: MarketIntelligenceBrief = {
    ...base,
    cacheHit: false,
    researchedAt: new Date(now).toISOString(),
  };

  cache.set(key, {
    expiresAt: now + RESEARCH_CACHE_TTL_MS,
    brief,
  });

  return brief;
}
