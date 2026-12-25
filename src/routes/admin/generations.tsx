import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import { Search, RotateCcw, Image as ImageIcon, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  useAdminTelemetryStore,
  type AdminGenerationRecord,
} from '../../stores/useAdminTelemetryStore';
import { MICRO_CREDITS_PER_CREDIT } from '../../lib/admin/ledger';

export const Route = createFileRoute('/admin/generations')({
  component: AdminGenerationsPage,
});

function AdminGenerationsPage() {
  const generations = useAdminTelemetryStore((s) => s.generations);
  const refundGeneration = useAdminTelemetryStore((s) => s.refundGeneration);

  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<AdminGenerationRecord | null>(null);

  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return generations;
    return generations.filter(
      (g) =>
        g.id.toLowerCase().includes(q) ||
        g.traceId.toLowerCase().includes(q) ||
        g.modelName.toLowerCase().includes(q) ||
        g.userEmail.toLowerCase().includes(q) ||
        (g.productName || '').toLowerCase().includes(q) ||
        (g.category || '').toLowerCase().includes(q) ||
        (g.userGuidance || '').toLowerCase().includes(q) ||
        g.promptRedacted.toLowerCase().includes(q)
    );
  }, [generations, query]);

  const handleRefund = (gen: AdminGenerationRecord) => {
    refundGeneration(gen.id, 'admin', 'Admin portal generation refund');
    toast.success(`Refunded ${gen.id} and recorded audit + ledger entry.`);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
          GENERATION EXPLORER
        </p>
        <h1 className="mt-1 font-serif text-3xl font-normal text-zinc-900">
          Full Generation Overview
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Click any generation to inspect the uploaded garment, user selections, custom prompt guidance, full prompt sent, and generated output.
        </p>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5">
        <Search className="h-4 w-4 text-zinc-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search generation ID, product, user email, category, or prompt..."
          className="w-full bg-transparent text-sm text-zinc-900 outline-none"
        />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-zinc-200 bg-zinc-50 font-mono text-[10px] uppercase text-zinc-500">
            <tr>
              <th className="px-4 py-3">ID / User</th>
              <th className="px-4 py-3">Product &amp; Model</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Latency</th>
              <th className="px-4 py-3">Provider Cost</th>
              <th className="px-4 py-3">Charged</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-sm text-zinc-500">
                  No generations recorded yet. Run a shoot in Creation Engine to inspect its full overview here.
                </td>
              </tr>
            ) : (
              filtered.map((gen) => (
                <tr
                  key={gen.id}
                  onClick={() => setSelected(gen)}
                  className={`cursor-pointer hover:bg-zinc-50 ${
                    selected?.id === gen.id ? 'bg-zinc-50' : ''
                  }`}
                >
                  <td className="px-4 py-3">
                    <div className="font-mono font-semibold text-zinc-900">{gen.id}</div>
                    <div className="text-[11px] text-zinc-500">{gen.userEmail}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-zinc-900">
                      {gen.productName || gen.modelName}
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      {gen.resolution} · {gen.aspectRatio}
                      {gen.category ? ` · ${gen.category}` : ''}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-zinc-800">
                      {gen.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono">{gen.latencyMs} ms</td>
                  <td className="px-4 py-3 font-mono">
                    ${(gen.providerCostUsdMicros / 1_000_000).toFixed(4)}
                  </td>
                  <td className="px-4 py-3 font-mono">
                    {gen.creditsChargedMicros / MICRO_CREDITS_PER_CREDIT} Cr
                  </td>
                  <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      disabled={gen.status === 'refunded'}
                      onClick={() => handleRefund(gen)}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-medium text-zinc-800 hover:bg-zinc-100 disabled:opacity-40"
                    >
                      <RotateCcw className="h-3 w-3" /> Refund
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setSelected(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white shadow-2xl"
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-zinc-200 bg-white/95 px-6 py-4 backdrop-blur-sm">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  {selected.id} · {selected.userEmail} · {selected.createdAt}
                </p>
                <h2 className="mt-0.5 text-lg font-semibold text-zinc-900">
                  {selected.productName || `Generation ${selected.id}`}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close overview"
                onClick={() => setSelected(null)}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                <X className="h-3.5 w-3.5" />
                Close
              </button>
            </div>
            <div className="space-y-5 p-6">

          {/* Uploaded Input vs Generated Output (+ Reference Photo if provided) */}
          <div
            className={`grid grid-cols-1 gap-4 ${
              selected.referenceImage ? 'md:grid-cols-3' : 'md:grid-cols-2'
            }`}
          >
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
              <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Uploaded Image (User Input)
              </p>
              {selected.sourceImage ? (
                <div className="space-y-2">
                  <img
                    src={selected.sourceImage}
                    alt="Uploaded garment"
                    className="max-h-80 w-full rounded-lg border border-zinc-200 bg-white object-contain"
                  />
                  {selected.extraSourceImages && selected.extraSourceImages.length > 0 && (
                    <div className="grid grid-cols-3 gap-2">
                      {selected.extraSourceImages.map((img, i) => (
                        <img
                          key={i}
                          src={img}
                          alt={`Extra garment ${i + 1}`}
                          className="h-20 w-full rounded-lg border border-zinc-200 bg-white object-cover"
                        />
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex h-48 flex-col items-center justify-center rounded-lg border border-dashed border-zinc-300 bg-white text-xs text-zinc-400">
                  <ImageIcon className="mb-1.5 h-5 w-5" />
                  No uploaded image captured
                </div>
              )}
            </div>

            {selected.referenceImage && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3">
                <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-amber-800">
                  Reference Photo ({selected.referenceMatchMode || 'style match'})
                </p>
                <img
                  src={selected.referenceImage}
                  alt="Style reference photo"
                  className="max-h-80 w-full rounded-lg border border-amber-200 bg-white object-contain"
                />
              </div>
            )}

            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
              <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Generated Image (Output)
              </p>
              {selected.renderImage ? (
                <img
                  src={selected.renderImage}
                  alt="Generated photoshoot"
                  className="max-h-80 w-full rounded-lg border border-zinc-200 bg-white object-contain"
                />
              ) : (
                <div className="flex h-48 flex-col items-center justify-center rounded-lg border border-dashed border-zinc-300 bg-white text-xs text-zinc-400">
                  <ImageIcon className="mb-1.5 h-5 w-5" />
                  {selected.status === 'failed' ? 'Generation failed — no output image' : 'No output image stored'}
                </div>
              )}
            </div>
          </div>

          {/* User Selections & Parameters */}
          <div>
            <h3 className="mb-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              Selections &amp; Configuration
            </h3>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {[
                ['Prompt Mode', selected.autoPromptMode ? 'Auto-Prompt (AI)' : 'Manual Studio'],
                ['Category', selected.category || '—'],
                ['Gender', selected.gender || '—'],
                [
                  'Casting Model',
                  selected.castingModelName
                    ? `${selected.castingModelName}${selected.castingModelTag ? ` (${selected.castingModelTag})` : ''}`
                    : '—',
                ],
                ['Studio Backdrop', selected.backdrop || '—'],
                ['AI Engine', selected.modelName],
                ['Resolution', selected.resolution],
                ['Aspect Ratio', selected.aspectRatio],
                [
                  'Credits / Latency',
                  `${selected.creditsChargedMicros / MICRO_CREDITS_PER_CREDIT} Cr · ${selected.latencyMs} ms`,
                ],
              ].map(([label, val]) => (
                <div key={label} className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2">
                  <div className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                    {label}
                  </div>
                  <div className="mt-0.5 truncate text-xs font-medium text-zinc-900" title={val}>
                    {val}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* User Input Proof & Simplified Prompt Sent to Gemini API */}
          <div className="space-y-3">
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 space-y-2.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                User Input Proof
              </p>
              {selected.garmentDescription?.trim() && (
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                    Compulsory Garment Description
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-800">
                    {selected.garmentDescription}
                  </p>
                </div>
              )}
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                  {selected.autoPromptMode
                    ? 'One-Line Comment / User Direction'
                    : 'Custom Prompt / User Guidance'}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-zinc-800">
                  {(selected.oneLineComment || selected.userGuidance)?.trim()
                    ? selected.oneLineComment || selected.userGuidance
                    : 'None provided'}
                </p>
              </div>
              {(selected.primaryGarmentLabel?.trim() ||
                (selected.extraGarmentLabels && selected.extraGarmentLabels.length > 0)) && (
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                    Garment Labels
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-800">
                    {[
                      selected.primaryGarmentLabel ? `Primary: ${selected.primaryGarmentLabel}` : '',
                      selected.extraGarmentLabels && selected.extraGarmentLabels.length > 0
                        ? `Extra: ${selected.extraGarmentLabels.join(', ')}`
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              )}
              {selected.referenceMatchMode && (
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                    Reference Match Mode
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-amber-800">
                    {selected.referenceMatchMode}
                  </p>
                </div>
              )}
            </div>

            {(selected.promptSource ||
              (selected.learnedSignals && selected.learnedSignals.length > 0)) && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5">
                <p className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-emerald-800">
                  Prompt Intelligence Summary
                  {selected.promptSource ? ` · Source: ${selected.promptSource}` : ''}
                </p>
                {selected.learnedSignals && selected.learnedSignals.length > 0 ? (
                  <ul className="list-inside list-disc space-y-0.5 text-xs text-emerald-950">
                    {selected.learnedSignals.map((sig, i) => (
                      <li key={i}>{sig}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-emerald-900">Compiled without extra learned signals.</p>
                )}
              </div>
            )}

            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
              <p className="mb-1 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Simplified / Full Prompt Sent to Gemini API
              </p>
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-zinc-800">
                {selected.promptRedacted}
              </p>
            </div>
          </div>

          {/* Collapsible Technical Trace */}
          <details className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
            <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-wider text-zinc-600">
              Technical Trace &amp; Provider Attempts ({selected.attempts.length}) · Trace {selected.traceId}
            </summary>
            <div className="mt-3 space-y-3">
              {selected.attempts[0]?.usageMetadata && (
                <div className="flex flex-wrap gap-3 rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-[11px] text-zinc-700">
                  <span>Prompt Tokens: {selected.attempts[0].usageMetadata.promptTokenCount ?? 0}</span>
                  <span>Output Tokens: {selected.attempts[0].usageMetadata.candidatesTokenCount ?? 0}</span>
                  <span>Total Tokens: {selected.attempts[0].usageMetadata.totalTokenCount ?? 0}</span>
                </div>
              )}
              <pre className="overflow-x-auto rounded-xl bg-zinc-950 p-4 text-[11px] text-zinc-200">
                {JSON.stringify(selected.attempts, null, 2)}
              </pre>
            </div>
          </details>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
