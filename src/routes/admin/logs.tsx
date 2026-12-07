import { createFileRoute } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { Search, Download, Shield, User as UserIcon, Cpu, Layers } from 'lucide-react';
import { toast } from 'sonner';
import { useAdminTelemetryStore } from '../../stores/useAdminTelemetryStore';
import { formatIST } from '../../lib/time';
import { SelectField } from '../../components/ui/SelectField';

export const Route = createFileRoute('/admin/logs')({
  component: AdminLogsPage,
});

type LogActorRole = 'user' | 'admin' | 'provider';
type LogStream = 'auth' | 'generation' | 'provider' | 'ledger' | 'audit';

interface UnifiedLogRow {
  id: string;
  actorRole: LogActorRole;
  actor: string;
  source: LogStream;
  traceId: string;
  summary: string;
  timestamp: string;
}

function classifyAuditActor(actorId: string, action: string, entityType: string): LogActorRole {
  const actorLower = (actorId || '').toLowerCase();
  if (
    actorLower === 'admin' ||
    actorLower === 'admin@atelier.com' ||
    action.startsWith('admin.') ||
    action.startsWith('plan.') ||
    action.startsWith('logs.') ||
    action.startsWith('ledger.') ||
    action.startsWith('model.') ||
    action.startsWith('gemini.') ||
    action.startsWith('moderation.') ||
    action.startsWith('user.suspended') ||
    action.startsWith('user.pii') ||
    action.startsWith('user.impersonation') ||
    entityType === 'subscription_plan'
  ) {
    return 'admin';
  }
  return 'user';
}

function AdminLogsPage() {
  const generations = useAdminTelemetryStore((s) => s.generations);
  const ledgerEntries = useAdminTelemetryStore((s) => s.ledgerEntries);
  const auditLogs = useAdminTelemetryStore((s) => s.auditLogs);
  const recordAuditLog = useAdminTelemetryStore((s) => s.recordAuditLog);

  const [traceFilter, setTraceFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | LogActorRole>('all');
  const [streamFilter, setStreamFilter] = useState<'all' | LogStream>('all');
  const [actorFilter, setActorFilter] = useState<string>('all');

  const allRows = useMemo<UnifiedLogRow[]>(() => {
    const rows: UnifiedLogRow[] = [];

    for (const g of generations) {
      rows.push({
        id: `gen:${g.id}`,
        actorRole: 'user',
        actor: g.userEmail || g.userId || 'creator',
        source: 'generation',
        traceId: g.traceId,
        summary: `Generated ${g.modelName} (${g.resolution}, ${Math.round(g.creditsChargedMicros / 1_000_000)} Cr) -> ${g.status} in ${g.latencyMs}ms`,
        timestamp: g.createdAt,
      });
      for (const att of g.attempts) {
        rows.push({
          id: `att:${att.id}`,
          actorRole: 'provider',
          actor: att.providerSlug,
          source: 'provider',
          traceId: g.traceId,
          summary: `${att.providerSlug}/${att.modelId} HTTP ${att.httpStatus} (${att.providerRequestId}) · user=${g.userEmail}`,
          timestamp: att.createdAt,
        });
      }
    }

    for (const l of ledgerEntries) {
      const isAdminAdj = l.type === 'ADJUSTMENT_ADMIN';
      rows.push({
        id: `led:${l.id}`,
        actorRole: isAdminAdj ? 'admin' : 'user',
        actor: isAdminAdj ? 'admin@atelier.com' : l.userEmail || l.accountId,
        source: 'ledger',
        traceId: l.traceId,
        summary: `${l.type}: ${l.reason} (${l.referenceId}) · user=${l.userEmail}`,
        timestamp: l.createdAt,
      });
    }

    for (const a of auditLogs) {
      const role = classifyAuditActor(a.actorId, a.action, a.entityType);
      const isAuth =
        a.entityType === 'user_session' ||
        a.entityType === 'login_session' ||
        a.action.startsWith('user.login') ||
        a.action.startsWith('user.signup') ||
        a.action.startsWith('user.logout');
      rows.push({
        id: `aud:${a.id}`,
        actorRole: role,
        actor: a.actorId,
        source: isAuth ? 'auth' : 'audit',
        traceId: a.traceId,
        summary: `${a.action} on ${a.entityType}:${a.entityId}${a.reason ? ` — ${a.reason}` : ''}`,
        timestamp: a.createdAt,
      });
    }

    return rows.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [generations, ledgerEntries, auditLogs]);

  const counts = useMemo(() => {
    return {
      all: allRows.length,
      user: allRows.filter((r) => r.actorRole === 'user').length,
      admin: allRows.filter((r) => r.actorRole === 'admin').length,
      provider: allRows.filter((r) => r.actorRole === 'provider').length,
    };
  }, [allRows]);

  const uniqueActors = useMemo(() => {
    const set = new Set<string>();
    for (const r of allRows) {
      if (r.actor) set.add(r.actor);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allRows]);

  const filtered = useMemo(() => {
    const q = traceFilter.trim().toLowerCase();
    return allRows.filter((r) => {
      if (roleFilter !== 'all' && r.actorRole !== roleFilter) return false;
      if (streamFilter !== 'all' && r.source !== streamFilter) return false;
      if (actorFilter !== 'all' && r.actor !== actorFilter) return false;
      if (
        q &&
        !r.traceId.toLowerCase().includes(q) &&
        !r.summary.toLowerCase().includes(q) &&
        !r.actor.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [allRows, roleFilter, streamFilter, actorFilter, traceFilter]);

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(filtered, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `atelier-e2e-logs-${roleFilter}-${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    recordAuditLog({
      actorId: 'admin',
      action: 'logs.exported',
      entityType: 'export',
      entityId: 'unified-logs',
      reason: `Exported ${filtered.length} log entries (scope=${roleFilter})`,
      traceId: `tr_${Date.now().toString(36)}`,
    });
    toast.success(`Exported ${filtered.length} end-to-end log entries.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            LOGS &amp; OBSERVABILITY HUB
          </p>
          <h1 className="mt-1 font-serif text-3xl font-normal text-zinc-900">
            End-to-End Trace &amp; Activity Explorer
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Unified end-to-end logs for users, admins, and AI providers — cross-linked by{' '}
          <code className="font-mono text-zinc-700">trace_id</code> in IST.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportJson}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-zinc-900 px-4 text-xs font-semibold text-white hover:bg-zinc-800"
        >
          <Download className="h-3.5 w-3.5" /> Export JSON ({filtered.length})
        </button>
      </div>

      {/* Role Filter Tabs: All / Users / Admin / Provider */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: 'All Events', count: counts.all, icon: Layers },
            { id: 'user', label: 'Users', count: counts.user, icon: UserIcon },
            { id: 'admin', label: 'Admin', count: counts.admin, icon: Shield },
            { id: 'provider', label: 'Provider / AI', count: counts.provider, icon: Cpu },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = roleFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRoleFilter(tab.id)}
              className={`inline-flex h-9 items-center gap-2 rounded-full px-4 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-zinc-900 text-white'
                  : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                  active ? 'bg-white/20 text-white' : 'bg-zinc-100 text-zinc-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search + Stream + Actor Filters */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
        <div className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 md:col-span-6">
          <Search className="h-4 w-4 text-zinc-400" />
          <input
            type="text"
            value={traceFilter}
            onChange={(e) => setTraceFilter(e.target.value)}
            placeholder="Search by trace_id, user email, action, or message..."
            className="w-full bg-transparent text-sm text-zinc-900 outline-none"
          />
        </div>

        <SelectField
          wrapperClassName="md:col-span-3"
          value={streamFilter}
          onChange={(e) => setStreamFilter(e.target.value as 'all' | LogStream)}
          className="bg-white"
        >
          <option value="all">All Streams</option>
          <option value="auth">User Auth (Login / Signup)</option>
          <option value="generation">User Generations</option>
          <option value="provider">Gemini / Provider API</option>
          <option value="ledger">Credit Ledger &amp; Billing</option>
          <option value="audit">Admin Audit</option>
        </SelectField>

        <SelectField
          wrapperClassName="md:col-span-3"
          value={actorFilter}
          onChange={(e) => setActorFilter(e.target.value)}
          className="bg-white"
        >
          <option value="all">All Users &amp; Actors</option>
          {uniqueActors.map((actor) => (
            <option key={actor} value={actor}>
              {actor}
            </option>
          ))}
        </SelectField>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-zinc-200 bg-zinc-50 font-mono text-[10px] uppercase text-zinc-500">
            <tr>
              <th className="px-4 py-3">Timestamp (IST)</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Actor / User</th>
              <th className="px-4 py-3">Stream</th>
              <th className="px-4 py-3">Trace ID</th>
              <th className="px-4 py-3">Event</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-zinc-500">
                  No log events match the selected filters.
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={row.id}>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-zinc-500">
                    {formatIST(row.timestamp)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                        row.actorRole === 'user'
                          ? 'bg-sky-50 text-sky-700 border border-sky-200'
                          : row.actorRole === 'admin'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {row.actorRole}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-zinc-700">{row.actor}</td>
                  <td className="px-4 py-3">
                    <span className="rounded bg-zinc-100 px-2 py-0.5 font-mono text-[10px] uppercase text-zinc-700">
                      {row.source}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-zinc-600">
                    <button
                      type="button"
                      onClick={() => setTraceFilter(row.traceId)}
                      className="underline decoration-dotted hover:text-zinc-950"
                    >
                      {row.traceId}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-zinc-800">{row.summary}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
