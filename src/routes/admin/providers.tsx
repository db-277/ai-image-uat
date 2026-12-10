import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AI_ENGINE_OPTIONS, formatEstimatedImageCost } from '../../lib/ai-models';
import { useAdminTelemetryStore } from '../../stores/useAdminTelemetryStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { tokenStorage } from '../../lib/api/client';
import { fetchGlobalAdminStatusServerFn } from '../../lib/server/admin-db';
import {
  fetchFinOpsMarginReportServerFn,
  type FinOpsMarginReport,
} from '../../lib/server/finops';
import {
  reconcileProviderUsage,
  type ReconciliationReport,
} from '../../lib/admin/reconciliation';

export const Route = createFileRoute('/admin/providers')({
  component: AdminProvidersPage,
});

function AdminProvidersPage() {
  const geminiKillSwitch = useAdminTelemetryStore((s) => s.geminiKillSwitch);
  const disabledModelIds = useAdminTelemetryStore((s) => s.disabledModelIds);
  const generations = useAdminTelemetryStore((s) => s.generations);
  const toggleGeminiKillSwitch = useAdminTelemetryStore((s) => s.toggleGeminiKillSwitch);
  const toggleModelKillSwitch = useAdminTelemetryStore((s) => s.toggleModelKillSwitch);

  const [infraStatus, setInfraStatus] = useState<{
    supabaseConfigured: boolean;
    supabaseTablesReady: boolean;
    supabaseError?: string;
    gcpConfigured: boolean;
    gcpMonitoringReady: boolean;
    gcpQuotaSeriesCount: number;
    gcpError?: string;
  } | null>(null);
  const [billingInput, setBillingInput] = useState('');
  const [reconReport, setReconReport] = useState<ReconciliationReport | null>(null);
  const [finOps, setFinOps] = useState<FinOpsMarginReport | null>(null);

  useEffect(() => {
    const auth = useAuthStore.getState();
    const adminPayload = {
      adminEmail: auth.user?.email || '',
      accessToken: tokenStorage.getAccessToken() || undefined,
    };
    fetchGlobalAdminStatusServerFn({ data: adminPayload })
      .then((res) => setInfraStatus(res))
      .catch(() => undefined);
    fetchFinOpsMarginReportServerFn({ data: adminPayload })
      .then((res) => {
        if (res.authorized) setFinOps(res);
      })
      .catch(() => undefined);
  }, []);

  const handleReconcile = () => {
    try {
      const parsed = JSON.parse(billingInput || '[]') as Array<{
        providerRequestId: string;
        modelId: string;
        billedCostUsdMicros: number;
      }>;
      if (!Array.isArray(parsed)) {
        toast.error('Paste a JSON array of { providerRequestId, modelId, billedCostUsdMicros }.');
        return;
      }
      const report = reconcileProviderUsage(generations, parsed);
      setReconReport(report);
      toast.success(
        `Reconciliation complete: ${report.matchedCount} matched, ${report.discrepancies.length} discrepancies.`
      );
    } catch {
      toast.error('Invalid JSON format for provider billing export.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            PROVIDERS &amp; MODELS
          </p>
          <h1 className="mt-1 font-serif text-3xl font-normal text-zinc-900">
            Google Gemini Control Plane
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Manage live Gemini image models, GCP/Supabase sync status, billing reconciliation, and kill-switches.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            toggleGeminiKillSwitch(
              'admin',
              'Admin toggled global Gemini kill-switch'
            );
            toast.success(
              geminiKillSwitch ? 'Google Gemini enabled.' : 'Google Gemini kill-switch enabled.'
            );
          }}
          className={`h-9 rounded-full px-4 text-xs font-semibold text-white ${
            geminiKillSwitch ? 'bg-emerald-700 hover:bg-emerald-800' : 'bg-rose-600 hover:bg-rose-700'
          }`}
        >
          {geminiKillSwitch ? 'Re-enable Google Gemini' : 'Trigger Gemini Kill-Switch'}
        </button>
      </div>

      {/* Central Sync & GCP Monitoring Status */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            CENTRAL SUPABASE PERSISTENCE
          </div>
          <div className="mt-1.5 text-sm font-semibold text-zinc-900">
            {infraStatus?.supabaseTablesReady
              ? 'Connected (Global Postgres Tables Active)'
              : infraStatus?.supabaseConfigured
                ? 'Supabase Configured — Apply SQL Migration'
                : 'Not Configured'}
          </div>
          {infraStatus?.supabaseError && (
            <p className="mt-1 text-xs text-amber-700">
              {infraStatus.supabaseError} — Run `supabase/migrations/202612010001_admin_portal_foundations.sql` in Supabase SQL Editor.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            GCP CLOUD MONITORING &amp; QUOTA SYNC
          </div>
          <div className="mt-1.5 text-sm font-semibold text-zinc-900">
            {infraStatus?.gcpMonitoringReady
              ? `Live (${infraStatus.gcpQuotaSeriesCount} time-series metrics)`
              : infraStatus?.gcpConfigured
                ? `Error: ${infraStatus.gcpError}`
                : 'Optional: Add GCP_PROJECT_ID + GCP_ACCESS_TOKEN in .env'}
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            Token-exact <code className="font-mono text-zinc-700">usageMetadata</code> is captured on every Gemini request regardless of GCP Monitoring.
          </p>
        </div>
      </div>

      {/* FinOps Unit Economics & Margin Telemetry */}
      {finOps && (
        <section className="rounded-2xl border border-zinc-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 pb-4">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
                FINOPS &amp; MARGIN TELEMETRY
              </p>
              <h2 className="mt-1 text-lg font-semibold text-zinc-900">
                Revenue vs. Provider COGS
              </h2>
            </div>
            <div className="flex flex-wrap gap-4 text-xs">
              <div>
                <span className="text-zinc-500">Live FX:</span>{' '}
                <strong>₹{(1 / (finOps.fxUsdPerInr || 0.01176)).toFixed(2)} / $1</strong>{' '}
                <span className="text-zinc-400">({finOps.fxSource})</span>
              </div>
              <div>
                <span className="text-zinc-500">Paid Orders:</span>{' '}
                <strong>{finOps.paidOrdersCount}</strong>
              </div>
              <div>
                <span className="text-zinc-500">Blended Margin:</span>{' '}
                <strong className="text-emerald-700">{finOps.blendedMarginPercent}%</strong>
              </div>
            </div>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {finOps.engines.map((eng) => (
              <div
                key={eng.engine}
                className={`rounded-xl border p-4 text-xs ${
                  eng.alertLowMargin
                    ? 'border-rose-300 bg-rose-50/60'
                    : 'border-zinc-200 bg-zinc-50/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <strong className="text-zinc-900">{eng.label}</strong>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      eng.alertLowMargin
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {eng.grossMarginPercent}% Margin
                  </span>
                </div>
                <div className="mt-3 space-y-1 text-zinc-600">
                  <div className="flex justify-between">
                    <span>Units / Credits:</span>
                    <strong>
                      {eng.unitsCount} ({eng.creditsConsumed} Cr)
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Est. Revenue:</span>
                    <strong>₹{eng.estimatedRevenueInr.toLocaleString('en-IN')}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Est. Provider COGS:</span>
                    <strong>₹{eng.estimatedCogsInr.toLocaleString('en-IN')}</strong>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Live Gemini Models */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {AI_ENGINE_OPTIONS.map((model) => {
          const disabled = geminiKillSwitch || disabledModelIds.includes(model.modelId);
          return (
            <div
              key={model.modelId}
              className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5"
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-sm font-semibold text-zinc-900">{model.name}</div>
                  <div className="font-mono text-[11px] text-zinc-500">{model.modelId}</div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                    disabled ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {disabled ? 'DISABLED' : 'LIVE'}
                </span>
              </div>

              <p className="text-xs text-zinc-600">{model.description}</p>

              <div className="flex flex-wrap gap-2 font-mono text-[10px] text-zinc-600">
                <span className="rounded bg-zinc-100 px-2 py-1">
                  1K: {formatEstimatedImageCost(model, '1K')}
                </span>
                <span className="rounded bg-zinc-100 px-2 py-1">
                  2K: {formatEstimatedImageCost(model, '2K')}
                </span>
                <span className="rounded bg-zinc-100 px-2 py-1">
                  4K: {formatEstimatedImageCost(model, '4K')}
                </span>
                <span className="rounded bg-zinc-100 px-2 py-1">{model.credits} Cr</span>
              </div>

              <button
                type="button"
                onClick={() => {
                  toggleModelKillSwitch(
                    model.modelId,
                    'admin',
                    `Toggled model ${model.modelId}`
                  );
                }}
                className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
              >
                {disabledModelIds.includes(model.modelId) ? 'Enable Model' : 'Disable Model'}
              </button>
            </div>
          );
        })}
      </div>

      {/* Provider Cost Reconciliation */}
      <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900">
            Google Cloud Billing Reconciliation
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            Paste exported provider usage JSON (
            <code className="font-mono text-zinc-700">
              {'[{"providerRequestId":"...","modelId":"...","billedCostUsdMicros":39000}]'}
            </code>
            ) to detect mismatches, duplicates, or missing charges.
          </p>
        </div>
        <textarea
          rows={3}
          value={billingInput}
          onChange={(e) => setBillingInput(e.target.value)}
          placeholder='[{"providerRequestId":"gem_123","modelId":"gemini-2.5-flash-image","billedCostUsdMicros":39000}]'
          className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 font-mono text-xs text-zinc-900 outline-none"
        />
        <button
          type="button"
          onClick={handleReconcile}
          className="h-9 rounded-full bg-zinc-900 px-4 text-xs font-semibold text-white hover:bg-zinc-800"
        >
          Run Reconciliation
        </button>

        {reconReport && (
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs">
            <div className="font-mono font-semibold text-zinc-900">
              Run {reconReport.runId} · Matched: {reconReport.matchedCount} · Discrepancies:{' '}
              {reconReport.discrepancies.length}
            </div>
            {reconReport.discrepancies.length > 0 && (
              <pre className="mt-2 overflow-x-auto rounded-lg bg-zinc-950 p-3 text-[11px] text-zinc-200">
                {JSON.stringify(reconReport.discrepancies, null, 2)}
              </pre>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
