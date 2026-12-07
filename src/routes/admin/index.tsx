import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowUpRight } from 'lucide-react';
import { useAdminTelemetryStore } from '../../stores/useAdminTelemetryStore';
import { MICRO_CREDITS_PER_CREDIT } from '../../lib/admin/ledger';
import { AI_ENGINE_OPTIONS } from '../../lib/ai-models';

export const Route = createFileRoute('/admin/')({
  component: AdminOpsDashboard,
});

function AdminOpsDashboard() {
  const generations = useAdminTelemetryStore((s) => s.generations);
  const ledgerEntries = useAdminTelemetryStore((s) => s.ledgerEntries);
  const auditLogs = useAdminTelemetryStore((s) => s.auditLogs);
  const geminiKillSwitch = useAdminTelemetryStore((s) => s.geminiKillSwitch);

  const succeeded = generations.filter((g) => g.status === 'succeeded').length;
  const successRate =
    generations.length > 0 ? `${Math.round((succeeded / generations.length) * 100)}%` : '—';

  const sortedLatencies = generations.map((g) => g.latencyMs).sort((a, b) => a - b);
  const p95Latency =
    sortedLatencies.length > 0
      ? `${sortedLatencies[Math.min(sortedLatencies.length - 1, Math.floor(sortedLatencies.length * 0.95))]} ms`
      : '—';

  const totalProviderUsdMicros = generations.reduce((s, g) => s + g.providerCostUsdMicros, 0);
  const totalCreditsConsumed =
    generations.reduce((s, g) => s + g.creditsChargedMicros, 0) / MICRO_CREDITS_PER_CREDIT;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            OPS &amp; BUSINESS TELEMETRY
          </p>
          <h1 className="mt-1 font-serif text-3xl font-normal text-zinc-900">
            Admin Control Plane
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Single source of truth for Google Gemini generations, micro-credit ledger, Razorpay billing, and audit logs.
          </p>
        </div>
        <Link
          to="/admin/generations"
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-zinc-900 px-4 text-xs font-semibold text-white hover:bg-zinc-800"
        >
          Inspect Generations <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            GENERATIONS / SUCCESS
          </div>
          <div className="mt-1.5 text-2xl font-semibold text-zinc-900">
            {generations.length} · {successRate}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            P95 LATENCY
          </div>
          <div className="mt-1.5 text-2xl font-semibold text-zinc-900">{p95Latency}</div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            CREDITS CONSUMED
          </div>
          <div className="mt-1.5 text-2xl font-semibold text-zinc-900">
            {totalCreditsConsumed} Cr
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            GEMINI PROVIDER COST
          </div>
          <div className="mt-1.5 text-2xl font-semibold text-zinc-900">
            ${(totalProviderUsdMicros / 1_000_000).toFixed(4)}
          </div>
        </div>
      </div>

      {/* Provider Health & Ledger Summary */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-900">Upstream Provider Status</h2>
            <Link to="/admin/providers" className="text-xs text-zinc-600 hover:text-zinc-900">
              Manage →
            </Link>
          </div>
          <div className="mt-4 flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 p-4">
            <div>
              <div className="text-sm font-medium text-zinc-900">Google Gemini</div>
              <div className="text-xs text-zinc-500">
                {AI_ENGINE_OPTIONS.length} live image{' '}
                {AI_ENGINE_OPTIONS.length === 1 ? 'model' : 'models'} · GEMINI_API_KEY
              </div>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                geminiKillSwitch
                  ? 'bg-rose-100 text-rose-700'
                  : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {geminiKillSwitch ? 'DISABLED' : 'HEALTHY'}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-900">Governance &amp; Ledger Activity</h2>
            <Link to="/admin/logs" className="text-xs text-zinc-600 hover:text-zinc-900">
              Logs &amp; Traces →
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
              <div className="font-mono text-[10px] text-zinc-500">LEDGER ENTRIES</div>
              <div className="mt-1 text-lg font-semibold text-zinc-900">{ledgerEntries.length}</div>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
              <div className="font-mono text-[10px] text-zinc-500">AUDIT EVENTS</div>
              <div className="mt-1 text-lg font-semibold text-zinc-900">{auditLogs.length}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
