import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { Gift, Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { useAdminTelemetryStore } from '../../stores/useAdminTelemetryStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { tokenStorage } from '../../lib/api/client';
import { MICRO_CREDITS_PER_CREDIT } from '../../lib/admin/ledger';
import { grantUserCreditsServerFn } from '../../lib/server/admin-db';
import { formatIST } from '../../lib/time';
import { SelectField } from '../../components/ui/SelectField';

export const Route = createFileRoute('/admin/ledger')({
  component: AdminLedgerPage,
});

type GrantPurpose = 'PROMO' | 'TESTING' | 'ADJUSTMENT_ADMIN';

function AdminLedgerPage() {
  const users = useAdminTelemetryStore((s) => s.users);
  const ledgerEntries = useAdminTelemetryStore((s) => s.ledgerEntries);
  const recordLedgerEntry = useAdminTelemetryStore((s) => s.recordLedgerEntry);
  const recordAuditLog = useAdminTelemetryStore((s) => s.recordAuditLog);
  const adminUser = useAuthStore((s) => s.user);
  const creditBalance = useAuthStore((s) => s.creditBalance);
  const updateCreditBalance = useAuthStore((s) => s.updateCreditBalance);

  const selectableUsers = users.filter(
    (u) => u.email.toLowerCase() !== 'admin@atelier.com'
  );

  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [purpose, setPurpose] = useState<GrantPurpose>('PROMO');
  const [creditsInput, setCreditsInput] = useState('50');
  const [reason, setReason] = useState('Promotional welcome credits');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!selectedUserId && selectableUsers.length > 0) {
      setSelectedUserId(selectableUsers[0].id);
    }
  }, [selectedUserId, selectableUsers]);

  const handlePurposeChange = (next: GrantPurpose) => {
    setPurpose(next);
    if (next === 'PROMO') {
      setReason('Promotional welcome credits');
    } else if (next === 'TESTING') {
      setReason('Testing & QA studio credits');
    } else {
      setReason('');
    }
  };

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetUser =
      selectableUsers.find((u) => u.id === selectedUserId) ||
      users.find((u) => u.id === selectedUserId);
    const deltaCredits = parseInt(creditsInput.trim() || '0', 10);

    if (!targetUser) {
      toast.error('Please select a user account first.');
      return;
    }
    if (!Number.isFinite(deltaCredits) || deltaCredits === 0) {
      toast.error('Enter a non-zero credit amount.');
      return;
    }
    if (reason.trim().length < 3) {
      toast.error('Please enter a reason (min 3 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const accessToken = tokenStorage.getAccessToken() || undefined;
      const res = await grantUserCreditsServerFn({
        data: {
          adminEmail: adminUser?.email || 'admin@atelier.com',
          accessToken,
          targetUserId: targetUser.id,
          targetUserEmail: targetUser.email,
          amountCredits: deltaCredits,
          purpose,
          reason: reason.trim(),
          currentClientCredits:
            targetUser.id === adminUser?.id ? creditBalance : undefined,
        },
      });

      if (!res.ok) {
        toast.error(res.error || 'Could not grant credits.');
        return;
      }

      if (targetUser.id === adminUser?.id) {
        updateCreditBalance(res.newBalanceCredits);
      }

      recordLedgerEntry(res.ledgerEntry);
      recordAuditLog({
        actorId: adminUser?.email || 'admin@atelier.com',
        action: 'ledger.credits.granted',
        entityType: 'credit_account',
        entityId: targetUser.id,
        reason: `${deltaCredits >= 0 ? '+' : ''}${deltaCredits} Cr to ${targetUser.email} (${purpose}): ${reason.trim()}`,
        traceId: res.ledgerEntry.traceId,
      });

      toast.success(
        `Granted ${deltaCredits >= 0 ? '+' : ''}${deltaCredits} Cr to ${targetUser.email} (New balance: ${res.newBalanceCredits} Cr).`
      );
    } catch {
      toast.error('Failed to grant credits.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
          CREDIT LEDGER &amp; PROMOTIONAL GRANTS
        </p>
        <h1 className="mt-1 font-serif text-3xl font-normal text-zinc-900">
          Credit Ledger &amp; User Grants
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Issue promotional or testing credits to any user and monitor the append-only micro-credit ledger (
          <code className="font-mono text-zinc-700">1 Cr = 1,000,000 micros</code>).
        </p>
      </div>

      {/* Grant Promotional / Testing Credits Form */}
      <form
        onSubmit={handleGrant}
        className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5"
      >
        <div className="flex items-center gap-2">
          <Gift className="h-4 w-4 text-amber-600" />
          <h2 className="text-sm font-semibold text-zinc-900">
            Grant Promotional / Testing Credits
          </h2>
        </div>

        <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label className="mb-1.5 block text-[11px] font-medium text-zinc-600">
              Select User
            </label>
            <SelectField
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
            >
              {selectableUsers.length === 0 ? (
                <option value="">No registered users yet</option>
              ) : (
                selectableUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.email} ({u.fullName})
                  </option>
                ))
              )}
            </SelectField>
          </div>

          <div className="md:col-span-3">
            <label className="mb-1.5 block text-[11px] font-medium text-zinc-600">
              Grant Purpose
            </label>
            <SelectField
              value={purpose}
              onChange={(e) => handlePurposeChange(e.target.value as GrantPurpose)}
            >
              <option value="PROMO">Promotional Credits</option>
              <option value="TESTING">Testing / QA Credits</option>
              <option value="ADJUSTMENT_ADMIN">Manual Adjustment</option>
            </SelectField>
          </div>

          <div className="md:col-span-2">
            <label className="mb-1.5 block text-[11px] font-medium text-zinc-600">
              Credits
            </label>
            <input
              type="number"
              value={creditsInput}
              onChange={(e) => setCreditsInput(e.target.value)}
              placeholder="50"
              className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-[13px] text-zinc-900 outline-none transition-colors hover:border-zinc-300 focus:border-zinc-900 focus:bg-white"
            />
          </div>

          <div className="md:col-span-3">
            <label className="mb-1.5 block text-[11px] font-medium text-zinc-600">
              Reason / Note
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Launch promo or QA testing"
              className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-[13px] text-zinc-900 outline-none transition-colors hover:border-zinc-300 focus:border-zinc-900 focus:bg-white"
            />
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={submitting || selectableUsers.length === 0}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-zinc-900 px-5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            Grant Credits to User
          </button>
        </div>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-zinc-200 bg-zinc-50 font-mono text-[10px] uppercase text-zinc-500">
            <tr>
              <th className="px-4 py-3">Timestamp (IST)</th>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Amount (Cr)</th>
              <th className="px-4 py-3">Balance After</th>
              <th className="px-4 py-3">Reason</th>
              <th className="px-4 py-3">Trace</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {ledgerEntries.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-sm text-zinc-500">
                  No ledger entries recorded yet.
                </td>
              </tr>
            ) : (
              ledgerEntries.map((entry) => (
                <tr key={entry.id}>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-zinc-500">
                    {formatIST(entry.createdAt, { includeSeconds: false })}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-zinc-800">
                    {entry.userEmail}
                  </td>
                  <td className="px-4 py-3 font-mono">{entry.type}</td>
                  <td className="px-4 py-3 font-mono font-semibold text-zinc-900">
                    {entry.amountMicros >= 0 ? '+' : ''}
                    {entry.amountMicros / MICRO_CREDITS_PER_CREDIT} Cr
                  </td>
                  <td className="px-4 py-3 font-mono">
                    {entry.balanceAfterMicros / MICRO_CREDITS_PER_CREDIT} Cr
                  </td>
                  <td className="px-4 py-3 text-zinc-700">{entry.reason}</td>
                  <td className="px-4 py-3 font-mono text-[10px] text-zinc-500">{entry.traceId}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
