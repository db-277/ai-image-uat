import { createFileRoute } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { Ban, CheckCircle2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { useAdminTelemetryStore } from '../../stores/useAdminTelemetryStore';
import { formatIST } from '../../lib/time';

export const Route = createFileRoute('/admin/users')({
  component: AdminUsersPage,
});

function AdminUsersPage() {
  const users = useAdminTelemetryStore((s) => s.users);
  const updateUserStatus = useAdminTelemetryStore((s) => s.updateUserStatus);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.brandName.toLowerCase().includes(q)
    );
  }, [users, query]);

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
          USER MANAGEMENT
        </p>
        <h1 className="mt-1 font-serif text-3xl font-normal text-zinc-900">
          Users
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Registered creators and studio accounts. All user activity and status changes are recorded in Logs &amp; Trace Hub.
        </p>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5">
        <Search className="h-4 w-4 text-zinc-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, email, or brand..."
          className="w-full bg-transparent text-sm text-zinc-900 outline-none"
        />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-zinc-200 bg-zinc-50 font-mono text-[10px] uppercase text-zinc-500">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Brand</th>
              <th className="px-4 py-3">Plan</th>
              <th className="px-4 py-3">Last Login ID</th>
              <th className="px-4 py-3">Joined (IST)</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-sm text-zinc-500">
                  No users found.
                </td>
              </tr>
            ) : (
              filtered.map((u) => {
                const isSuspended = u.status === 'suspended';
                return (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-zinc-900">{u.fullName}</span>
                        {u.authProvider && (
                          <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[9px] uppercase text-zinc-600">
                            {u.authProvider}
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-zinc-500">{u.email}</div>
                    </td>
                    <td className="px-4 py-3 text-zinc-700">{u.brandName}</td>
                    <td className="px-4 py-3 text-zinc-700">{u.plan}</td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-zinc-700">
                      <div>{u.lastLoginId || '—'}</div>
                      {u.lastLoginAt && (
                        <div className="text-[10px] text-zinc-400">
                          {formatIST(u.lastLoginAt, { includeSeconds: false })}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-zinc-500">
                      {formatIST(u.createdAt, { includeSeconds: false })}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase ${
                          isSuspended
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {u.email.toLowerCase() === 'admin@atelier.com' ? (
                        <span className="inline-flex items-center rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 font-mono text-[10px] uppercase text-zinc-500">
                          Owner (Locked)
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            const next = isSuspended ? 'active' : 'suspended';
                            updateUserStatus(u.id, next, 'admin', 'Admin status toggle');
                            toast.success(`${u.email} marked ${next}.`);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50"
                        >
                          {isSuspended ? (
                            <>
                              <CheckCircle2 className="h-3 w-3 text-emerald-600" /> Activate
                            </>
                          ) : (
                            <>
                              <Ban className="h-3 w-3 text-rose-600" /> Suspend
                            </>
                          )}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
