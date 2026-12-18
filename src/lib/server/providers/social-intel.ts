import { sanitizeUntrustedText, type ProviderResult } from './types';

export interface SocialHashtagInsight {
  tag: string;
  postsCount?: number;
  tier: 'broad' | 'niche' | 'local';
}

export interface CompetitorAdInsight {
  brandName: string;
  openingAngle: string;
  daysRunning?: number;
  source: string;
}

function isPrivateHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h === 'localhost' || h === '127.0.0.1' || h === '::1' || h.endsWith('.local') || h.endsWith('.internal')) {
    return true;
  }
  return /^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h);
}

/**
 * SSRF-safe public reference URL inspector.
 */
export async function inspectReferenceUrl(rawUrl?: string): Promise<ProviderResult<string>> {
  const start = Date.now();
  const now = new Date().toISOString();
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return {
      provider: 'reference_url',
      status: 'unavailable',
      data: null,
      fetchedAt: now,
      latencyMs: 0,
      estimatedCostInr: 0,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      provider: 'reference_url',
      status: 'degraded',
      data: null,
      fetchedAt: now,
      latencyMs: Date.now() - start,
      estimatedCostInr: 0,
      error: 'Invalid URL',
    };
  }

  if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || isPrivateHost(parsed.hostname)) {
    return {
      provider: 'reference_url',
      status: 'degraded',
      data: null,
      fetchedAt: now,
      latencyMs: Date.now() - start,
      estimatedCostInr: 0,
      error: 'Blocked private or non-HTTP URL',
    };
  }

  try {
    const resp = await fetch(parsed.toString(), {
      headers: {
        'User-Agent': 'ATELIER-MarketEngine/1.0 (+https://atelier.studio)',
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9',
      },
      signal: AbortSignal.timeout(5000),
    });
    if (!resp.ok) {
      return {
        provider: 'reference_url',
        status: 'degraded',
        data: null,
        fetchedAt: now,
        latencyMs: Date.now() - start,
        estimatedCostInr: 0,
        error: `HTTP ${resp.status}`,
      };
    }

    const html = (await resp.text()).slice(0, 40000);
    const title = sanitizeUntrustedText(
      html.match(/<meta[^>]+(?:property|name)=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
        html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ||
        '',
      120
    );
    const desc = sanitizeUntrustedText(
      html.match(/<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
        '',
      220
    );

    const summary = [`Reference (${parsed.hostname})`, title ? `Title: ${title}` : '', desc ? `Summary: ${desc}` : '']
      .filter(Boolean)
      .join(' · ');

    return {
      provider: 'reference_url',
      status: summary ? 'verified' : 'degraded',
      data: summary || null,
      fetchedAt: now,
      latencyMs: Date.now() - start,
      estimatedCostInr: 0,
    };
  } catch (err) {
    return {
      provider: 'reference_url',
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
 * Official Meta Ad Library API adapter (free, requires META_AD_LIBRARY_TOKEN).
 */
export async function fetchMetaAdLibrary(params: {
  topic: string;
  countryCode: string;
}): Promise<ProviderResult<CompetitorAdInsight[]>> {
  const start = Date.now();
  const now = new Date().toISOString();
  const token = process.env.META_AD_LIBRARY_TOKEN?.trim();
  if (!token) {
    return {
      provider: 'meta_ad_library',
      status: 'unavailable',
      data: null,
      fetchedAt: now,
      latencyMs: 0,
      estimatedCostInr: 0,
      error: 'META_AD_LIBRARY_TOKEN not configured',
    };
  }

  try {
    const geo = params.countryCode.trim().toUpperCase().slice(0, 2) || 'IN';
    const url =
      `https://graph.facebook.com/v21.0/ads_archive?ad_active_status=ACTIVE` +
      `&ad_reached_countries=${encodeURIComponent(JSON.stringify([geo]))}` +
      `&search_terms=${encodeURIComponent(params.topic.slice(0, 60))}` +
      `&fields=page_name,ad_creative_bodies,ad_delivery_start_time&limit=5&access_token=${encodeURIComponent(token)}`;

    const resp = await fetch(url, { signal: AbortSignal.timeout(6500) });
    if (!resp.ok) {
      return {
        provider: 'meta_ad_library',
        status: 'degraded',
        data: null,
        fetchedAt: now,
        latencyMs: Date.now() - start,
        estimatedCostInr: 0,
        error: `HTTP ${resp.status}`,
      };
    }

    const json = (await resp.json()) as {
      data?: Array<{ page_name?: string; ad_creative_bodies?: string[]; ad_delivery_start_time?: string }>;
    };
    const ads: CompetitorAdInsight[] = (json.data || []).slice(0, 4).map((ad) => {
      const startMs = ad.ad_delivery_start_time ? Date.parse(ad.ad_delivery_start_time) : NaN;
      const daysRunning = Number.isFinite(startMs) ? Math.max(1, Math.round((Date.now() - startMs) / 86_400_000)) : undefined;
      return {
        brandName: sanitizeUntrustedText(ad.page_name || 'Active Advertiser', 60),
        openingAngle: sanitizeUntrustedText(ad.ad_creative_bodies?.[0] || 'Active creative running', 160),
        daysRunning,
        source: 'Meta Ad Library',
      };
    });

    return {
      provider: 'meta_ad_library',
      status: ads.length > 0 ? 'verified' : 'degraded',
      data: ads,
      fetchedAt: now,
      latencyMs: Date.now() - start,
      estimatedCostInr: 0,
    };
  } catch (err) {
    return {
      provider: 'meta_ad_library',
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
 * Apify Instagram Hashtag & Reels scraper adapter (requires APIFY_API_TOKEN).
 */
export async function fetchApifyInstagramHashtags(params: {
  topic: string;
}): Promise<ProviderResult<SocialHashtagInsight[]>> {
  const start = Date.now();
  const now = new Date().toISOString();
  const token = process.env.APIFY_API_TOKEN?.trim();
  if (!token) {
    return {
      provider: 'apify_instagram',
      status: 'unavailable',
      data: null,
      fetchedAt: now,
      latencyMs: 0,
      estimatedCostInr: 0,
      error: 'APIFY_API_TOKEN not configured',
    };
  }

  try {
    const keyword = params.topic.replace(/[^a-zA-Z0-9]/g, '').slice(0, 24) || 'fashion';
    const resp = await fetch(
      `https://api.apify.com/v2/acts/apify~instagram-hashtag-stats-scraper/run-sync-get-dataset-items?token=${encodeURIComponent(token)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hashtags: [keyword], maxItems: 6 }),
        signal: AbortSignal.timeout(9500),
      }
    );
    if (!resp.ok) {
      return {
        provider: 'apify_instagram',
        status: 'degraded',
        data: null,
        fetchedAt: now,
        latencyMs: Date.now() - start,
        estimatedCostInr: 0,
        error: `HTTP ${resp.status}`,
      };
    }

    const rows = (await resp.json()) as Array<{ name?: string; postsCount?: number }>;
    const insights: SocialHashtagInsight[] = (Array.isArray(rows) ? rows : [])
      .filter((r) => r.name)
      .slice(0, 6)
      .map((r) => {
        const count = Number(r.postsCount) || 0;
        const tier: SocialHashtagInsight['tier'] = count > 500_000 ? 'broad' : count > 40_000 ? 'niche' : 'local';
        return {
          tag: `#${sanitizeUntrustedText(r.name || '', 40).replace(/^#/, '')}`,
          postsCount: count || undefined,
          tier,
        };
      });

    return {
      provider: 'apify_instagram',
      status: insights.length > 0 ? 'verified' : 'degraded',
      data: insights,
      fetchedAt: now,
      latencyMs: Date.now() - start,
      estimatedCostInr: 1.5,
    };
  } catch (err) {
    return {
      provider: 'apify_instagram',
      status: 'degraded',
      data: null,
      fetchedAt: now,
      latencyMs: Date.now() - start,
      estimatedCostInr: 0,
      error: err instanceof Error ? err.message : 'Timeout',
    };
  }
}
