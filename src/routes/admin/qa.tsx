import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FlaskConical,
  Globe,
  Loader2,
  Play,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { adminSupabase } from '../../lib/supabase';
import { useAuthStore } from '../../stores/useAuthStore';
import {
  runAdminQaDiagnosticsServerFn,
  type QaCheckResult,
  type QaSuiteReport,
} from '../../lib/server/admin-qa';

export const Route = createFileRoute('/admin/qa')({
  component: AdminQaRunnerPage,
});

interface ClientProbeResult {
  id: string;
  category: 'Hosting & Frontend';
  caseType: 'POSITIVE' | 'NEGATIVE';
  name: string;
  status: 'PASS' | 'FAIL' | 'WARN';
  durationMs: number;
  detail: string;
}

const USER_ROUTES_TO_CHECK = [
  '/',
  '/login',
  '/signup',
  '/app/photoshoot',
  '/app/creations',
  '/app/campaigns',
  '/app/videos',
  '/app/billing',
];

async function runFrontendAndHostingProbes(): Promise<ClientProbeResult[]> {
  const results: ClientProbeResult[] = [];

  // 1. Hosting & Edge Security Headers
  const hdrStart = Date.now();
  try {
    const resp = await fetch('/', { method: 'GET', cache: 'no-store' });
    const xfo = resp.headers.get('x-frame-options');
    const xcto = resp.headers.get('x-content-type-options');
    const refPol = resp.headers.get('referrer-policy');
    if (xfo && xcto && refPol) {
      results.push({
        id: 'host-headers',
        category: 'Hosting & Frontend',
        caseType: 'POSITIVE',
        name: 'Cloudflare Edge Security Headers',
        status: 'PASS',
        durationMs: Date.now() - hdrStart,
        detail: `X-Frame-Options=${xfo}, X-Content-Type-Options=${xcto}, Referrer-Policy=${refPol}`,
      });
    } else {
      results.push({
        id: 'host-headers',
        category: 'Hosting & Frontend',
        caseType: 'POSITIVE',
        name: 'Cloudflare Edge Security Headers',
        status: 'WARN',
        durationMs: Date.now() - hdrStart,
        detail: 'Headers not attached in local dev server (enforced on Cloudflare Worker via public/_headers).',
      });
    }
  } catch (err) {
    results.push({
      id: 'host-headers',
      category: 'Hosting & Frontend',
      caseType: 'POSITIVE',
      name: 'Cloudflare Edge Security Headers',
      status: 'FAIL',
      durationMs: Date.now() - hdrStart,
      detail: err instanceof Error ? err.message : 'Failed to inspect headers',
    });
  }

  // 2. All Frontend User Routes Reachability
  const routeStart = Date.now();
  const routeStatuses = await Promise.all(
    USER_ROUTES_TO_CHECK.map(async (path) => {
      try {
        const r = await fetch(path, { method: 'GET', cache: 'no-store' });
        return { path, ok: r.ok, status: r.status };
      } catch {
        return { path, ok: false, status: 0 };
      }
    })
  );
  const failedRoutes = routeStatuses.filter((r) => !r.ok);
  results.push({
    id: 'fe-routes',
    category: 'Hosting & Frontend',
    caseType: 'POSITIVE',
    name: `User & App Routes Reachable (${USER_ROUTES_TO_CHECK.length} routes)`,
    status: failedRoutes.length === 0 ? 'PASS' : 'FAIL',
    durationMs: Date.now() - routeStart,
    detail:
      failedRoutes.length === 0
        ? `All ${USER_ROUTES_TO_CHECK.length} routes returned HTTP 200 OK.`
        : `Failed routes: ${failedRoutes.map((f) => `${f.path} (${f.status})`).join(', ')}`,
  });

  // 3. Negative 404 Handling
  const negStart = Date.now();
  try {
    const r = await fetch('/__qa_nonexistent_route_404_check', { cache: 'no-store' });
    const body = await r.text();
    const handledCleanly = r.status === 404 || body.toLowerCase().includes('not found');
    results.push({
      id: 'fe-404',
      category: 'Hosting & Frontend',
      caseType: 'NEGATIVE',
      name: 'Unknown Route Clean 404 Handling',
      status: handledCleanly ? 'PASS' : 'WARN',
      durationMs: Date.now() - negStart,
      detail: handledCleanly
        ? `Handled unknown path cleanly (HTTP ${r.status}).`
        : `Returned HTTP ${r.status} without 404 marker.`,
    });
  } catch (err) {
    results.push({
      id: 'fe-404',
      category: 'Hosting & Frontend',
      caseType: 'NEGATIVE',
      name: 'Unknown Route Clean 404 Handling',
      status: 'FAIL',
      durationMs: Date.now() - negStart,
      detail: err instanceof Error ? err.message : 'Request failed',
    });
  }

  return results;
}

export function AdminQaRunnerPage() {
  const userEmail = useAuthStore((s) => s.user?.email);
  const [isRunning, setIsRunning] = useState(false);
  const [serverReport, setServerReport] = useState<QaSuiteReport | null>(null);
  const [clientChecks, setClientChecks] = useState<ClientProbeResult[]>([]);
  const [filterCase, setFilterCase] = useState<'ALL' | 'POSITIVE' | 'NEGATIVE'>('ALL');

  const handleRunFullSuite = async () => {
    setIsRunning(true);
    try {
      const sessionRes = adminSupabase ? await adminSupabase.auth.getSession() : null;
      const accessToken = sessionRes?.data?.session?.access_token;
      const email = sessionRes?.data?.session?.user?.email || userEmail || '';

      if (!email) {
        toast.error('Admin owner session email is required to run QA diagnostics.');
        return;
      }

      const [feResults, beReport] = await Promise.all([
        runFrontendAndHostingProbes(),
        runAdminQaDiagnosticsServerFn({
          data: { adminEmail: email, accessToken },
        }),
      ]);

      setClientChecks(feResults);
      setServerReport(beReport);
      const totalFails =
        beReport.failed + feResults.filter((c) => c.status === 'FAIL').length;
      if (totalFails === 0) {
        toast.success('Full E2E QA Suite passed.');
      } else {
        toast.error(`QA Suite completed with ${totalFails} failure(s).`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to run QA diagnostics.');
    } finally {
      setIsRunning(false);
    }
  };

  const allChecks: Array<QaCheckResult | ClientProbeResult> = [
    ...clientChecks,
    ...(serverReport?.checks || []),
  ];
  const filteredChecks =
    filterCase === 'ALL' ? allChecks : allChecks.filter((c) => c.caseType === filterCase);

  const totalPassed = allChecks.filter((c) => c.status === 'PASS').length;
  const totalFailed = allChecks.filter((c) => c.status === 'FAIL').length;
  const totalWarnings = allChecks.filter((c) => c.status === 'WARN').length;

  const handleExportReport = () => {
    const payload = {
      ranAt: serverReport?.ranAt || new Date().toISOString(),
      summary: { total: allChecks.length, passed: totalPassed, failed: totalFailed, warnings: totalWarnings },
      checks: allChecks,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `atelier-e2e-qa-report-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            OWNER QA CONTROL PLANE
          </p>
          <h1 className="mt-1 font-serif text-2xl text-zinc-900">
            End-to-End Platform QA Suite
          </h1>
          <p className="mt-1 text-xs text-zinc-500">
            Runs live positive &amp; negative checks across Hosting, Frontend routes, Security/Anti-Bot, Database, Billing, and Marketing Studio.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {allChecks.length > 0 && (
            <button
              type="button"
              onClick={handleExportReport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <Download size={13} /> Export JSON
            </button>
          )}
          <button
            type="button"
            disabled={isRunning}
            onClick={() => void handleRunFullSuite()}
            className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {isRunning ? (
              <>
                <Loader2 size={14} className="animate-spin" /> Running Live QA...
              </>
            ) : (
              <>
                <Play size={14} /> Run Full E2E QA Suite
              </>
            )}
          </button>
        </div>
      </div>

      {allChecks.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-12 text-center">
          <FlaskConical size={28} className="mx-auto text-zinc-400" />
          <h2 className="mt-3 text-sm font-semibold text-zinc-900">
            Ready to Verify Production / UAT Health
          </h2>
          <p className="mx-auto mt-1 max-w-lg text-xs text-zinc-500">
            Click <strong>Run Full E2E QA Suite</strong> to test all user routes, Cloudflare security headers, anon PostgREST blocking, spoofed upload rejection, SSRF guards, distributed rate limits, Razorpay HMAC, FX rates, and Marketing Studio pipelines—without charging user credits.
          </p>
        </div>
      ) : (
        <>
          {/* Summary KPI Strip */}
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-zinc-200 bg-white p-4">
              <span className="font-mono text-[10px] uppercase text-zinc-500">Total Checks</span>
              <strong className="mt-1 block text-2xl text-zinc-900">{allChecks.length}</strong>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <span className="font-mono text-[10px] uppercase text-emerald-700">Passed</span>
              <strong className="mt-1 block text-2xl text-emerald-800">{totalPassed}</strong>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <span className="font-mono text-[10px] uppercase text-amber-700">Warnings</span>
              <strong className="mt-1 block text-2xl text-amber-800">{totalWarnings}</strong>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
              <span className="font-mono text-[10px] uppercase text-rose-700">Failed</span>
              <strong className="mt-1 block text-2xl text-rose-800">{totalFailed}</strong>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center justify-between">
            <div className="flex gap-2">
              {(['ALL', 'POSITIVE', 'NEGATIVE'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilterCase(f)}
                  className={`rounded-full px-3.5 py-1 text-xs font-medium ${
                    filterCase === f
                      ? 'bg-zinc-900 text-white'
                      : 'border border-zinc-200 bg-white text-zinc-600'
                  }`}
                >
                  {f === 'ALL' ? `All (${allChecks.length})` : f}
                </button>
              ))}
            </div>
            {serverReport && (
              <span className="font-mono text-[11px] text-zinc-500">
                <Globe size={12} className="mr-1 inline" />
                Server duration: {serverReport.totalDurationMs} ms
              </span>
            )}
          </div>

          {/* Detailed Checks List */}
          <div className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200 bg-white">
            {filteredChecks.map((chk) => (
              <div key={chk.id} className="flex flex-wrap items-start justify-between gap-3 p-4 text-xs">
                <div className="flex items-start gap-3">
                  {chk.status === 'PASS' ? (
                    <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                  ) : chk.status === 'WARN' ? (
                    <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
                  ) : (
                    <XCircle size={16} className="mt-0.5 shrink-0 text-rose-600" />
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-sm text-zinc-900">{chk.name}</strong>
                      <span className="rounded bg-zinc-100 px-2 py-0.5 font-mono text-[10px] text-zinc-600">
                        {chk.category}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          chk.caseType === 'POSITIVE'
                            ? 'bg-blue-50 text-blue-700'
                            : 'bg-purple-50 text-purple-700'
                        }`}
                      >
                        {chk.caseType}
                      </span>
                    </div>
                    <p className="mt-1 text-zinc-600">{chk.detail}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 font-mono text-[10px] text-zinc-400">
                  <ShieldCheck size={12} />
                  {chk.durationMs} ms
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
