import { sanitizeUntrustedText, type ProviderResult } from './types';

export interface SearchTrendItem {
  keyword: string;
  source: string;
  volumeHint?: string;
}

/**
 * DataForSEO Google Trends / Keywords adapter (pay-as-you-go).
 */
export async function fetchDataForSeoTrends(params: {
  topic: string;
  countryCode: string;
}): Promise<ProviderResult<SearchTrendItem[]>> {
  const start = Date.now();
  const login = process.env.DATAFORSEO_LOGIN?.trim();
  const password = process.env.DATAFORSEO_PASSWORD?.trim();
  const now = new Date().toISOString();

  if (!login || !password) {
    return {
      provider: 'dataforseo',
      status: 'unavailable',
      data: null,
      fetchedAt: now,
      latencyMs: Date.now() - start,
      estimatedCostInr: 0,
      error: 'DATAFORSEO credentials not configured',
    };
  }

  try {
    const auth = btoa(`${login}:${password}`);
    const resp = await fetch('https://api.dataforseo.com/v3/keywords_data/google_trends/explore/live', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        {
          keywords: [params.topic.slice(0, 60)],
          location_name: params.countryCode === 'UK' ? 'United Kingdom' : params.countryCode === 'US' ? 'United States' : 'India',
          type: 'web',
        },
      ]),
      signal: AbortSignal.timeout(7000),
    });

    if (!resp.ok) {
      return {
        provider: 'dataforseo',
        status: 'degraded',
        data: null,
        fetchedAt: now,
        latencyMs: Date.now() - start,
        estimatedCostInr: 0,
        error: `HTTP ${resp.status}`,
      };
    }

    const json = (await resp.json()) as {
      tasks?: Array<{ result?: Array<{ keywords?: string[] }> }>;
    };
    const kws = json.tasks?.[0]?.result?.[0]?.keywords || [];
    const items: SearchTrendItem[] = kws
      .filter(Boolean)
      .slice(0, 5)
      .map((kw) => ({ keyword: sanitizeUntrustedText(kw, 80), source: 'DataForSEO' }));

    return {
      provider: 'dataforseo',
      status: items.length > 0 ? 'verified' : 'degraded',
      data: items,
      fetchedAt: now,
      latencyMs: Date.now() - start,
      estimatedCostInr: 0.2,
    };
  } catch (err) {
    return {
      provider: 'dataforseo',
      status: 'degraded',
      data: null,
      fetchedAt: now,
      latencyMs: Date.now() - start,
      estimatedCostInr: 0,
      error: err instanceof Error ? err.message : 'Timeout',
    };
  }
}

/**
 * SerpApi Google Trends adapter (optional alternative to DataForSEO).
 */
export async function fetchSerpApiTrends(params: {
  topic: string;
  countryCode: string;
}): Promise<ProviderResult<SearchTrendItem[]>> {
  const start = Date.now();
  const key = process.env.SERPAPI_API_KEY?.trim();
  const now = new Date().toISOString();

  if (!key) {
    return {
      provider: 'serpapi',
      status: 'unavailable',
      data: null,
      fetchedAt: now,
      latencyMs: Date.now() - start,
      estimatedCostInr: 0,
      error: 'SERPAPI_API_KEY not configured',
    };
  }

  try {
    const geo = params.countryCode.trim().toUpperCase().slice(0, 2) || 'IN';
    const url = `https://serpapi.com/search.json?engine=google_trends&q=${encodeURIComponent(params.topic.slice(0, 60))}&geo=${encodeURIComponent(geo)}&data_type=RELATED_QUERIES&api_key=${encodeURIComponent(key)}`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(6500) });
    if (!resp.ok) {
      return {
        provider: 'serpapi',
        status: 'degraded',
        data: null,
        fetchedAt: now,
        latencyMs: Date.now() - start,
        estimatedCostInr: 0,
        error: `HTTP ${resp.status}`,
      };
    }
    const json = (await resp.json()) as {
      related_queries?: { rising?: Array<{ query?: string; value?: string }> };
    };
    const items: SearchTrendItem[] = (json.related_queries?.rising || [])
      .slice(0, 5)
      .map((r) => ({
        keyword: sanitizeUntrustedText(r.query || '', 80),
        source: 'SerpApi Google Trends',
        volumeHint: r.value,
      }))
      .filter((x) => x.keyword.length > 0);

    return {
      provider: 'serpapi',
      status: items.length > 0 ? 'verified' : 'degraded',
      data: items,
      fetchedAt: now,
      latencyMs: Date.now() - start,
      estimatedCostInr: 1.2,
    };
  } catch (err) {
    return {
      provider: 'serpapi',
      status: 'degraded',
      data: null,
      fetchedAt: now,
      latencyMs: Date.now() - start,
      estimatedCostInr: 0,
      error: err instanceof Error ? err.message : 'Timeout',
    };
  }
}

/**
 * Tavily live web research adapter.
 */
export async function fetchTavilyResearch(query: string): Promise<ProviderResult<SearchTrendItem[]>> {
  const start = Date.now();
  const key = process.env.TAVILY_API_KEY?.trim();
  const now = new Date().toISOString();

  if (!key) {
    return {
      provider: 'tavily',
      status: 'unavailable',
      data: null,
      fetchedAt: now,
      latencyMs: Date.now() - start,
      estimatedCostInr: 0,
      error: 'TAVILY_API_KEY not configured',
    };
  }

  try {
    const resp = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: key, query: query.slice(0, 140), search_depth: 'basic', max_results: 4 }),
      signal: AbortSignal.timeout(5500),
    });
    if (!resp.ok) {
      return {
        provider: 'tavily',
        status: 'degraded',
        data: null,
        fetchedAt: now,
        latencyMs: Date.now() - start,
        estimatedCostInr: 0,
        error: `HTTP ${resp.status}`,
      };
    }
    const data = (await resp.json()) as { results?: Array<{ title?: string }> };
    const items = (data.results || [])
      .map((r) => ({ keyword: sanitizeUntrustedText(r.title || '', 110), source: 'Tavily Web Search' }))
      .filter((x) => x.keyword.length > 0);
    return {
      provider: 'tavily',
      status: items.length > 0 ? 'verified' : 'degraded',
      data: items,
      fetchedAt: now,
      latencyMs: Date.now() - start,
      estimatedCostInr: 0.65,
    };
  } catch (err) {
    return {
      provider: 'tavily',
      status: 'degraded',
      data: null,
      fetchedAt: now,
      latencyMs: Date.now() - start,
      estimatedCostInr: 0,
      error: err instanceof Error ? err.message : 'Timeout',
    };
  }
}

/**
 * Free Google Trends RSS fallback, strictly filtered to fashion/product keywords.
 */
export async function fetchFilteredGoogleTrendsRss(params: {
  topic: string;
  countryCode: string;
}): Promise<ProviderResult<SearchTrendItem[]>> {
  const start = Date.now();
  const now = new Date().toISOString();
  try {
    const geo = params.countryCode.trim().toUpperCase().slice(0, 2) || 'IN';
    const resp = await fetch(`https://trends.google.com/trending/rss?geo=${encodeURIComponent(geo)}`, {
      signal: AbortSignal.timeout(4500),
    });
    if (!resp.ok) {
      return {
        provider: 'google_trends_rss',
        status: 'degraded',
        data: null,
        fetchedAt: now,
        latencyMs: Date.now() - start,
        estimatedCostInr: 0,
        error: `HTTP ${resp.status}`,
      };
    }
    const xml = await resp.text();
    const topicWords = params.topic
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 4);
    const items = [...xml.matchAll(/<title><!\[CDATA\[(.*?)\]\]><\/title>|<title>([^<]+)<\/title>/gi)]
      .map((m) => sanitizeUntrustedText(m[1] || m[2] || '', 80))
      .filter((t) => {
        if (!t || /daily search trends/i.test(t)) return false;
        const lower = t.toLowerCase();
        return (
          topicWords.some((w) => lower.includes(w)) ||
          /(fashion|saree|dress|kurti|silk|linen|ethnic|wedding|bridal|apparel|style|outfit|clothing)/i.test(t)
        );
      })
      .slice(0, 4)
      .map((keyword) => ({ keyword, source: 'Google Trends RSS' }));

    return {
      provider: 'google_trends_rss',
      status: items.length > 0 ? 'verified' : 'unavailable',
      data: items.length > 0 ? items : null,
      fetchedAt: now,
      latencyMs: Date.now() - start,
      estimatedCostInr: 0,
      error: items.length === 0 ? 'No apparel-relevant daily RSS matches' : undefined,
    };
  } catch (err) {
    return {
      provider: 'google_trends_rss',
      status: 'degraded',
      data: null,
      fetchedAt: now,
      latencyMs: Date.now() - start,
      estimatedCostInr: 0,
      error: err instanceof Error ? err.message : 'Timeout',
    };
  }
}
