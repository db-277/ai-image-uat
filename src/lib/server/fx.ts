import { createServerFn } from '@tanstack/react-start';
import { getSupabaseServerConfig, supabaseRest } from './core/supabase-admin';

export interface FxRateSnapshot {
  base: 'INR';
  quote: 'USD';
  rate: number;
  source: string;
  fetchedAt: string;
  expiresAt: string;
}

const FALLBACK_USD_PER_INR = 0.01176; // ~₹85.03 / $1 fallback when offline
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

const globalFxHolder = globalThis as typeof globalThis & {
  __atelierFxCache?: FxRateSnapshot;
};

interface FxCacheRow {
  id: string;
  base_currency: string;
  quote_currency: string;
  rate: number;
  source: string;
  fetched_at: string;
  expires_at: string;
}

/**
 * Fetches live INR->USD exchange rate with 6-hour DB + in-memory caching.
 */
export async function fetchUsdPerInrRate(): Promise<FxRateSnapshot> {
  const now = Date.now();
  const mem = globalFxHolder.__atelierFxCache;
  if (mem && Date.parse(mem.expiresAt) > now) {
    return mem;
  }

  // 1. Check Supabase cache
  const cfg = getSupabaseServerConfig();
  if (cfg) {
    const dbRes = await supabaseRest<FxCacheRow[]>(
      'fx_rates_cache?id=eq.INR_USD&select=*&limit=1'
    );
    const row = Array.isArray(dbRes.data) ? dbRes.data[0] : undefined;
    if (row && Date.parse(row.expires_at) > now && Number(row.rate) > 0) {
      const snap: FxRateSnapshot = {
        base: 'INR',
        quote: 'USD',
        rate: Number(row.rate),
        source: row.source,
        fetchedAt: row.fetched_at,
        expiresAt: row.expires_at,
      };
      globalFxHolder.__atelierFxCache = snap;
      return snap;
    }
  }

  // 2. Fetch live rate from public FX API (no API key required)
  let liveRate: number | null = null;
  let source = 'fallback';

  try {
    const resp = await fetch('https://open.er-api.com/v6/latest/INR', {
      signal: AbortSignal.timeout(4500),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { rates?: Record<string, number> };
      const usd = Number(data?.rates?.USD);
      if (Number.isFinite(usd) && usd > 0.005 && usd < 0.05) {
        liveRate = Number(usd.toFixed(6));
        source = 'open.er-api.com';
      }
    }
  } catch {
    // Fall through to secondary provider or deterministic fallback
  }

  if (liveRate === null) {
    try {
      const resp = await fetch('https://api.frankfurter.app/latest?from=INR&to=USD', {
        signal: AbortSignal.timeout(4500),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { rates?: Record<string, number> };
        const usd = Number(data?.rates?.USD);
        if (Number.isFinite(usd) && usd > 0.005 && usd < 0.05) {
          liveRate = Number(usd.toFixed(6));
          source = 'frankfurter.app';
        }
      }
    } catch {
      // Deterministic fallback below
    }
  }

  const fetchedAt = new Date(now).toISOString();
  const expiresAt = new Date(now + CACHE_TTL_MS).toISOString();
  const snapshot: FxRateSnapshot = {
    base: 'INR',
    quote: 'USD',
    rate: liveRate ?? FALLBACK_USD_PER_INR,
    source,
    fetchedAt,
    expiresAt,
  };

  globalFxHolder.__atelierFxCache = snapshot;

  if (cfg && liveRate !== null) {
    await supabaseRest('fx_rates_cache', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify({
        id: 'INR_USD',
        base_currency: 'INR',
        quote_currency: 'USD',
        rate: snapshot.rate,
        source: snapshot.source,
        fetched_at: snapshot.fetchedAt,
        expires_at: snapshot.expiresAt,
      }),
    }).catch(() => undefined);
  }

  return snapshot;
}

export const getLiveFxRate = createServerFn({ method: 'GET' }).handler(async () => {
  return fetchUsdPerInrRate();
});
