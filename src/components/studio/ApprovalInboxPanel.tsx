import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Info,
  Loader2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  decideApprovalItem,
  type ContentApprovalItem,
} from '../../lib/server/marketing/approvals';
import { supabase } from '../../lib/supabase';

interface ApprovalInboxPanelProps {
  items: ContentApprovalItem[];
  onUpdated: (item: ContentApprovalItem) => void;
  onGoToLaunch?: () => void;
}

export function ApprovalInboxPanel({
  items,
  onUpdated,
  onGoToLaunch,
}: ApprovalInboxPanelProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftCaption, setDraftCaption] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const approvedCount = items.filter((i) => i.status === 'approved').length;
  const pendingCount = items.filter((i) => i.status === 'pending').length;
  const rejectedCount = items.filter((i) => i.status === 'rejected').length;
  const progressPct = items.length > 0 ? Math.round((approvedCount / items.length) * 100) : 0;

  const handleDecision = async (
    item: ContentApprovalItem,
    decision: 'approved' | 'rejected'
  ) => {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;

    setBusyId(item.id);
    try {
      const updated = await decideApprovalItem({
        data: {
          accessToken: token,
          approvalId: item.id,
          decision,
          editedCaption: editingId === item.id ? draftCaption : undefined,
        },
      });
      onUpdated(updated);
      setEditingId(null);
      toast.success(
        decision === 'approved'
          ? 'Draft approved & locked for publishing.'
          : 'Draft rejected.'
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Approval update failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-1.5 text-base font-semibold text-zinc-900">
            <ShieldCheck size={16} /> Approval Inbox &amp; Compliance Gate
          </h3>
          <p className="mt-0.5 text-xs text-zinc-500">
            Review every draft, verify safety flags &amp; AI-generated model disclosure, edit if needed, and approve before publishing.
          </p>
        </div>
        {items.length > 0 && onGoToLaunch && approvedCount > 0 && (
          <button
            type="button"
            onClick={onGoToLaunch}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
          >
            Open Meta Ads &amp; Launch Plan <ArrowRight size={13} />
          </button>
        )}
      </div>

      {items.length > 0 && (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-3 font-mono text-[11px]">
              <span className="font-semibold text-emerald-700">{approvedCount} Approved</span>
              <span className="text-amber-700">{pendingCount} Pending</span>
              <span className="text-zinc-500">{rejectedCount} Rejected</span>
            </div>
            <span className="font-mono text-[11px] text-zinc-600">{progressPct}% Ready</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-200 p-8 text-center text-xs text-zinc-400">
          No drafts in the Approval Inbox yet. Click <strong>Send to Approval Inbox</strong> on any deliverable in Stage 2.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const isEditing = editingId === item.id;
            const isBusy = busyId === item.id;
            return (
              <div key={item.id} className="rounded-xl border border-zinc-200 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-zinc-900 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                      {item.formatLabel}
                    </span>
                    <strong className="text-sm text-zinc-900">{item.title}</strong>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      item.status === 'approved'
                        ? 'bg-emerald-50 text-emerald-700'
                        : item.status === 'rejected'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>

                {/* Safety Flags */}
                {item.safetyFlags.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    {item.safetyFlags.map((flag, idx) => (
                      <div
                        key={`${item.id}-flag-${idx}`}
                        className={`flex items-start gap-2 rounded-lg px-3 py-2 text-[11px] ${
                          flag.severity === 'error'
                            ? 'bg-rose-50 text-rose-800'
                            : flag.severity === 'warning'
                              ? 'bg-amber-50 text-amber-900'
                              : 'bg-zinc-50 text-zinc-600'
                        }`}
                      >
                        {flag.severity === 'error' ? (
                          <XCircle size={13} className="mt-0.5 shrink-0" />
                        ) : flag.severity === 'warning' ? (
                          <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                        ) : (
                          <Info size={13} className="mt-0.5 shrink-0" />
                        )}
                        <span>{flag.message}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-3">
                  {isEditing ? (
                    <textarea
                      rows={4}
                      value={draftCaption}
                      onChange={(e) => setDraftCaption(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 p-2.5 text-xs"
                    />
                  ) : (
                    <p className="whitespace-pre-line rounded-lg bg-zinc-50 p-3 text-zinc-800">
                      {item.caption}
                    </p>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-zinc-500">
                    {item.aiDisclosureLabel || 'No AI disclosure attached'}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {item.status === 'approved' && !isEditing ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const finalText = `${item.caption}\n\n${item.hashtags.join(' ')}\n\n${item.cta}${item.aiDisclosureLabel ? `\n\n[${item.aiDisclosureLabel}]` : ''}`;
                            void navigator.clipboard?.writeText(finalText);
                            setCopiedId(item.id);
                            toast.success('Approved publish copy + hashtags copied.');
                            window.setTimeout(() => setCopiedId(null), 1500);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                          {copiedId === item.id ? <Check size={12} /> : <Copy size={12} />}
                          Copy Approved Copy
                        </button>
                        {onGoToLaunch && (
                          <button
                            type="button"
                            onClick={onGoToLaunch}
                            className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-zinc-800"
                          >
                            Launch in Meta Ads <ArrowRight size={12} />
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        {!isEditing ? (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(item.id);
                              setDraftCaption(item.caption);
                            }}
                            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50"
                          >
                            Edit Caption
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-[11px] text-zinc-600"
                          >
                            Cancel Edit
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDecision(item, 'rejected')}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          <XCircle size={12} /> Reject
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDecision(item, 'approved')}
                          className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                        >
                          {isBusy ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
                          Approve
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
