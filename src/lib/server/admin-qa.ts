import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import {
  calculateCustomTopupCredits,
  CREDIT_COSTS,
  DEFAULT_ADDON_PACKS,
  DEFAULT_PRODUCT_PLANS,
} from '../plans';
import {
  assertSafeUpstreamUrl,
  checkDistributedRateLimit,
  parseValidatedImageDataUrl,
} from './core/security';
import {
  getSupabaseServerConfig,
  requireAdminSession,
  supabaseRest,
  verifySupabaseAccessToken,
} from './core/supabase-admin';
import { fetchUsdPerInrRate } from './fx';
import { conductRegionalMarketResearch } from './market-research';
import { verifyRazorpayHmacSha256 } from './razorpay';

export type QaStatus = 'PASS' | 'FAIL' | 'WARN';
export type QaCaseType = 'POSITIVE' | 'NEGATIVE';
export type QaCategory =
  | 'Security & Anti-Bot'
  | 'Database & Auth'
  | 'Billing & Economics'
  | 'AI & Marketing Studio'
  | 'Provider Readiness';

export interface QaCheckResult {
  id: string;
  category: QaCategory;
  caseType: QaCaseType;
  name: string;
  status: QaStatus;
  durationMs: number;
  detail: string;
}

export interface QaSuiteReport {
  ranAt: string;
  totalDurationMs: number;
  passed: number;
  failed: number;
  warnings: number;
  checks: QaCheckResult[];
}

async function runProbe(
  id: string,
  category: QaCategory,
  caseType: QaCaseType,
  name: string,
  fn: () => Promise<{ status: QaStatus; detail: string }> | { status: QaStatus; detail: string }
): Promise<QaCheckResult> {
  const start = Date.now();
  try {
    const res = await fn();
    return {
      id,
      category,
      caseType,
      name,
      status: res.status,
      durationMs: Date.now() - start,
      detail: res.detail,
    };
  } catch (err) {
    return {
      id,
      category,
      caseType,
      name,
      status: 'FAIL',
      durationMs: Date.now() - start,
      detail: err instanceof Error ? err.message : 'Unexpected QA probe error',
    };
  }
}

export const runAdminQaDiagnosticsServerFn = createServerFn({ method: 'POST' })
  .validator((data: { adminEmail: string; accessToken?: string }) =>
    z
      .object({
        adminEmail: z.string().email(),
        accessToken: z.string().optional(),
      })
      .parse(data)
  )
  .handler(async ({ data }): Promise<QaSuiteReport> => {
    const auth = await requireAdminSession({
      adminEmail: data.adminEmail,
      accessToken: data.accessToken,
    });
    if (!auth.ok) {
      throw new Error(auth.error);
    }

    const suiteStart = Date.now();
    const checks: QaCheckResult[] = [];

    // 1. Database & Auth (Positive + Negative)
    checks.push(
      await runProbe('db-service-role', 'Database & Auth', 'POSITIVE', 'Supabase Service Role Connectivity', async () => {
        const cfg = getSupabaseServerConfig();
        if (!cfg) return { status: 'WARN', detail: 'Supabase server env not configured in local dev mode.' };
        const res = await supabaseRest<Array<{ id: string }>>('subscription_plans?select=id&limit=3');
        if (!res.ok) return { status: 'FAIL', detail: `Supabase query failed: ${res.error}` };
        return { status: 'PASS', detail: `Connected cleanly (${Array.isArray(res.data) ? res.data.length : 0} plan rows reachable).` };
      })
    );

    checks.push(
      await runProbe('auth-invalid-jwt', 'Database & Auth', 'NEGATIVE', 'Reject Forged / Expired JWT Token', async () => {
        const verified = await verifySupabaseAccessToken('forged.jwt.token.value');
        if (verified !== null) {
          return { status: 'FAIL', detail: 'Security breach: forged JWT was accepted!' };
        }
        return { status: 'PASS', detail: 'Forged JWT rejected cleanly (returned null).' };
      })
    );

    // 2. Security & Anti-Bot (Negative + Positive)
    checks.push(
      await runProbe('sec-anon-postgrest', 'Security & Anti-Bot', 'NEGATIVE', 'Block Direct Anon PostgREST Table Read', async () => {
        const url = process.env.VITE_SUPABASE_URL?.trim();
        const anon = process.env.VITE_SUPABASE_ANON_KEY?.trim();
        if (!url || !anon) return { status: 'WARN', detail: 'Supabase public env vars absent in current runtime.' };
        const resp = await fetch(`${url}/rest/v1/credit_accounts?select=*&limit=1`, {
          headers: { apikey: anon, Authorization: `Bearer ${anon}` },
          signal: AbortSignal.timeout(5000),
        });
        if (resp.status === 401 || resp.status === 403) {
          return { status: 'PASS', detail: `Direct anon access blocked with HTTP ${resp.status}.` };
        }
        const body = await resp.json().catch(() => []);
        if (Array.isArray(body) && body.length === 0) {
          return { status: 'PASS', detail: 'Direct anon query returned 0 rows (RLS protected).' };
        }
        return { status: 'FAIL', detail: `Anon query exposed ${Array.isArray(body) ? body.length : '?'} rows!` };
      })
    );

    checks.push(
      await runProbe('sec-magic-bytes', 'Security & Anti-Bot', 'NEGATIVE', 'Block Spoofed HTML-as-PNG Upload Signature', () => {
        const fakePng = `data:image/png;base64,${btoa('<html><script>alert(1)</script></html>')}`;
        try {
          parseValidatedImageDataUrl(fakePng);
          return { status: 'FAIL', detail: 'Spoofed HTML payload bypassed image signature validator!' };
        } catch {
          return { status: 'PASS', detail: 'Spoofed MIME/magic-byte upload blocked.' };
        }
      })
    );

    checks.push(
      await runProbe('sec-ssrf', 'Security & Anti-Bot', 'NEGATIVE', 'Block SSRF Against Loopback & Metadata IPs', () => {
        let blockedLoopback = false;
        let blockedMetadata = false;
        try {
          assertSafeUpstreamUrl('https://127.0.0.1/secret');
        } catch {
          blockedLoopback = true;
        }
        try {
          assertSafeUpstreamUrl('http://169.254.169.254/latest/meta-data');
        } catch {
          blockedMetadata = true;
        }
        if (blockedLoopback && blockedMetadata) {
          return { status: 'PASS', detail: 'Both 127.0.0.1 and 169.254.169.254 SSRF targets blocked.' };
        }
        return { status: 'FAIL', detail: 'SSRF guard failed to block internal IP.' };
      })
    );

    checks.push(
      await runProbe('sec-rate-limit', 'Security & Anti-Bot', 'NEGATIVE', 'Enforce Distributed Rate Limit on Burst Calls', async () => {
        const probeKey = `qa_probe:${Date.now()}:${Math.random().toString(36).slice(2, 7)}`;
        const r1 = await checkDistributedRateLimit(probeKey, 2, 60_000);
        const r2 = await checkDistributedRateLimit(probeKey, 2, 60_000);
        const r3 = await checkDistributedRateLimit(probeKey, 2, 60_000);
        if (r1.allowed && r2.allowed && !r3.allowed && r3.retryAfterSeconds > 0) {
          return { status: 'PASS', detail: `Burst allowed 2/2 and blocked 3rd call (retryAfter=${r3.retryAfterSeconds}s).` };
        }
        return { status: 'FAIL', detail: `Unexpected limiter state: r1=${r1.allowed}, r2=${r2.allowed}, r3=${r3.allowed}` };
      })
    );

    // 3. Billing & Economics (Positive + Negative)
    checks.push(
      await runProbe('bill-plan-floors', 'Billing & Economics', 'POSITIVE', 'Plan Credits, Quotas & ₹7.65/Cr Floor', () => {
        const allValid = [...DEFAULT_PRODUCT_PLANS, ...DEFAULT_ADDON_PACKS].every(
          (p) => p.pricePerCredit >= 7.65
        );
        const starter = DEFAULT_PRODUCT_PLANS.find((p) => p.id === 'starter-studio');
        const pro = DEFAULT_PRODUCT_PLANS.find((p) => p.id === 'atelier-pro');
        if (!allValid || starter?.campaignQuota !== 0 || pro?.campaignQuota !== 25 || CREDIT_COSTS.MARKETING_CAMPAIGN !== 5) {
          return { status: 'FAIL', detail: 'Plan economics or credit cost mismatch detected.' };
        }
        return { status: 'PASS', detail: 'All 3 plans + 2 add-on packs satisfy >= ₹7.65/Cr floor & campaign quotas.' };
      })
    );

    checks.push(
      await runProbe('bill-topup-min', 'Billing & Economics', 'NEGATIVE', 'Reject Custom Top-Up Below ₹100 Minimum', () => {
        const below = calculateCustomTopupCredits(99);
        const valid = calculateCustomTopupCredits(100);
        if (below === 0 && valid === 12) {
          return { status: 'PASS', detail: '₹99 returns 0 Cr (blocked); ₹100 returns 12 Cr.' };
        }
        return { status: 'FAIL', detail: `Top-up math mismatch: ₹99->${below}, ₹100->${valid}` };
      })
    );

    checks.push(
      await runProbe('bill-fx-live', 'Billing & Economics', 'POSITIVE', 'Live INR/USD FX Conversion', async () => {
        const fx = await fetchUsdPerInrRate();
        if (fx.rate > 0 && fx.rate < 0.1) {
          const inrPerUsd = 1 / fx.rate;
          return { status: 'PASS', detail: `1 USD = ₹${inrPerUsd.toFixed(2)} (${fx.source}).` };
        }
        return { status: 'FAIL', detail: 'Invalid FX rate returned.' };
      })
    );

    checks.push(
      await runProbe('bill-razorpay-hmac', 'Billing & Economics', 'NEGATIVE', 'Reject Tampered Razorpay HMAC Signature', async () => {
        const okBad = await verifyRazorpayHmacSha256('order_test_1|pay_test_1', 'tampered_sig', 'secret_123');
        if (okBad) return { status: 'FAIL', detail: 'Tampered HMAC signature was accepted!' };
        return { status: 'PASS', detail: 'Tampered Razorpay signature rejected via Web Crypto HMAC.' };
      })
    );

    // 4. AI & Marketing Studio (Positive)
    checks.push(
      await runProbe('ai-market-trends', 'AI & Marketing Studio', 'POSITIVE', 'Global Market Trends & Ad Spy Pipeline', async () => {
        const brief = await conductRegionalMarketResearch({
          targetRegion: 'Mumbai',
          countryCode: 'IN',
          language: 'English',
          industryNiche: 'Tailored Kurtis',
          objective: 'sales',
        });
        if (
          brief.scrapedAds.length >= 3 &&
          brief.hookWriteups.length >= 4 &&
          (brief.trendSignals?.googleTrends?.length || 0) > 0
        ) {
          return {
            status: 'PASS',
            detail: `${brief.scrapedAds.length} ads, ${brief.hookWriteups.length} hooks (${brief.dataSourceSummary}).`,
          };
        }
        return { status: 'FAIL', detail: 'Market intelligence output incomplete.' };
      })
    );

    // 5. Provider Key Readiness (Read-only diagnostic)
    checks.push(
      await runProbe('prov-readiness', 'Provider Readiness', 'POSITIVE', 'Runtime API & Scraper Keys Status', () => {
        const required = {
          GEMINI_API_KEY: Boolean(process.env.GEMINI_API_KEY?.trim()),
          SUPABASE_SERVICE_ROLE_KEY: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()),
        };
        const optional = {
          RAZORPAY_KEY_ID: Boolean(process.env.RAZORPAY_KEY_ID?.trim()),
          ELEVENLABS_API_KEY: Boolean(process.env.ELEVENLABS_API_KEY?.trim()),
          SHOTSTACK_API_KEY: Boolean(process.env.SHOTSTACK_API_KEY?.trim()),
          SERPAPI_KEY: Boolean(process.env.SERPAPI_KEY?.trim()),
          APIFY_API_TOKEN: Boolean(process.env.APIFY_API_TOKEN?.trim()),
          META_AD_LIBRARY_TOKEN: Boolean(process.env.META_AD_LIBRARY_TOKEN?.trim()),
          TAVILY_API_KEY: Boolean(process.env.TAVILY_API_KEY?.trim()),
        };
        const missingReq = Object.entries(required)
          .filter(([, v]) => !v)
          .map(([k]) => k);
        const activeOpt = Object.entries(optional)
          .filter(([, v]) => v)
          .map(([k]) => k);
        if (missingReq.length > 0) {
          return {
            status: 'WARN',
            detail: `Missing core keys: ${missingReq.join(', ')}. Active optional: ${activeOpt.join(', ') || 'none (safe fallback mode)'}.`,
          };
        }
        return {
          status: 'PASS',
          detail: `Core keys active. Optional live connectors: ${activeOpt.join(', ') || 'none (using Gemini Grounding + fallback)'}.`,
        };
      })
    );

    const passed = checks.filter((c) => c.status === 'PASS').length;
    const failed = checks.filter((c) => c.status === 'FAIL').length;
    const warnings = checks.filter((c) => c.status === 'WARN').length;

    return {
      ranAt: new Date().toISOString(),
      totalDurationMs: Date.now() - suiteStart,
      passed,
      failed,
      warnings,
      checks,
    };
  });
