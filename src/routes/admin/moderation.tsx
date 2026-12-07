import { createFileRoute } from '@tanstack/react-router';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import { useAdminTelemetryStore } from '../../stores/useAdminTelemetryStore';

export const Route = createFileRoute('/admin/moderation')({
  component: AdminModerationPage,
});

function AdminModerationPage() {
  const queue = useAdminTelemetryStore((s) => s.moderationQueue);
  const reviewModeration = useAdminTelemetryStore((s) => s.reviewModeration);

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
          TRUST &amp; SAFETY
        </p>
        <h1 className="mt-1 font-serif text-3xl font-normal text-zinc-900">
          Moderation &amp; Abuse Queue
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Review flagged prompts/outputs and enforce policy strikes with audited verdicts.
        </p>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-zinc-200 bg-zinc-50 font-mono text-[10px] uppercase text-zinc-500">
            <tr>
              <th className="px-4 py-3">Generation / Trace</th>
              <th className="px-4 py-3">Rule Hit</th>
              <th className="px-4 py-3">Prompt (Redacted)</th>
              <th className="px-4 py-3">Verdict</th>
              <th className="px-4 py-3 text-right">Review</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {queue.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm text-zinc-500">
                  Moderation queue is clear — no flagged prompts or outputs.
                </td>
              </tr>
            ) : (
              queue.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3 font-mono">
                    <div>{item.generationId}</div>
                    <div className="text-[10px] text-zinc-500">{item.traceId}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-rose-700">{item.ruleHit}</td>
                  <td className="px-4 py-3 text-zinc-700">{item.promptRedacted}</td>
                  <td className="px-4 py-3 font-mono uppercase">{item.verdict}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          reviewModeration(
                            item.id,
                            'approved',
                            'admin',
                            'Cleared by Admin review'
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] hover:bg-zinc-50"
                      >
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          reviewModeration(
                            item.id,
                            'blocked',
                            'admin',
                            'Confirmed policy violation'
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] text-rose-700 hover:bg-rose-50"
                      >
                        <ShieldAlert className="h-3 w-3" /> Block
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
