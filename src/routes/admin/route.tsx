import { createFileRoute, Outlet, useRouterState } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import {
  Activity,
  Cpu,
  CreditCard,
  LayoutDashboard,
  Package,
  Sparkles,
  Users,
  UserCog,
  ScrollText,
  ShieldAlert,
  FlaskConical,
  Lock,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '../../components/layout/AppShell';
import { TurnstileWidget } from '../../components/ui/TurnstileWidget';
import { getTurnstileSiteKey } from '../../lib/turnstile-config';
import { useAdminTelemetryStore } from '../../stores/useAdminTelemetryStore';
import { getStoredCredits, useAuthStore } from '../../stores/useAuthStore';
import { tokenStorage } from '../../lib/api/client';
import { adminSupabase, isSupabaseConfigured } from '../../lib/supabase';
import { issueLoginSessionIdServerFn } from '../../lib/server/auth';
import {
  fetchAdminDashboardDataServerFn,
  verifyAdminOwnerServerFn,
} from '../../lib/server/admin-db';

export const Route = createFileRoute('/admin')({
  component: AdminLayout,
});

function AdminLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const user = useAuthStore((s) => s.user);
  const geminiKillSwitch = useAdminTelemetryStore((s) => s.geminiKillSwitch);
  const impersonatingUserId = useAdminTelemetryStore((s) => s.impersonatingUserId);
  const stopImpersonation = useAdminTelemetryStore((s) => s.stopImpersonation);
  const recordAuditLog = useAdminTelemetryStore((s) => s.recordAuditLog);

  const [checking, setChecking] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [denyReason, setDenyReason] = useState<'UNAUTHENTICATED' | 'NOT_CONFIGURED' | 'NOT_OWNER'>('UNAUTHENTICATED');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const turnstileEnabled = Boolean(getTurnstileSiteKey());
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  const checkOwnerAuthorization = async (
    candidateEmail: string,
    accessToken?: string
  ): Promise<boolean> => {
    try {
      const check = await verifyAdminOwnerServerFn({
        data: { email: candidateEmail, accessToken },
      });
      if (!check.configured) {
        setDenyReason('NOT_CONFIGURED');
        return false;
      }
      if (!check.authorized) {
        setDenyReason('NOT_OWNER');
        return false;
      }
      return true;
    } catch {
      setDenyReason('NOT_CONFIGURED');
      return false;
    }
  };

  useEffect(() => {
    let active = true;
    const applyAdminSession = async (session: import('@supabase/supabase-js').Session | null) => {
      let activeSession = session;
      if (
        activeSession &&
        adminSupabase &&
        (!activeSession.expires_at || activeSession.expires_at * 1000 < Date.now() + 60_000)
      ) {
        const { data: refreshed } = await adminSupabase.auth.refreshSession();
        if (refreshed.session) {
          activeSession = refreshed.session;
        }
      }

      if (!activeSession?.user?.email) {
        if (active) {
          setAuthorized(false);
          setDenyReason('UNAUTHENTICATED');
          setChecking(false);
        }
        return;
      }

      let sbUser = activeSession.user;
      let ownerOk = await checkOwnerAuthorization(sbUser.email!, activeSession.access_token);
      if (!ownerOk && adminSupabase) {
        const { data: refreshed } = await adminSupabase.auth.refreshSession();
        if (refreshed.session?.user?.email) {
          activeSession = refreshed.session;
          sbUser = refreshed.session.user;
          ownerOk = await checkOwnerAuthorization(sbUser.email!, activeSession.access_token);
        }
      }
      if (!ownerOk) {
        if (active) {
          setAuthorized(false);
          setChecking(false);
        }
        return;
      }

      useAuthStore.getState().setAuth({
        accessToken: activeSession.access_token,
        refreshToken: activeSession.refresh_token,
        tokenType: 'Bearer',
        expiresIn: activeSession.expires_in ?? 3600,
        user: {
          id: sbUser.id,
          email: sbUser.email ?? '',
          fullName:
            sbUser.user_metadata?.full_name ||
            sbUser.user_metadata?.name ||
            (sbUser.email ? sbUser.email.split('@')[0] : 'Admin'),
          brandName: sbUser.user_metadata?.brand_name || 'ATELIER Admin',
          role: 'ADMIN',
          creditBalance: getStoredCredits(sbUser.id),
          emailVerified: Boolean(sbUser.email_confirmed_at),
          createdAt: sbUser.created_at,
          loginSessionId: useAuthStore.getState().user?.loginSessionId,
        },
      });

      if (!useAuthStore.getState().user?.loginSessionId) {
        void issueLoginSessionIdServerFn({
          data: {
            userId: sbUser.id,
            email: sbUser.email ?? '',
            fullName:
              (sbUser.user_metadata?.full_name as string) ||
              (sbUser.user_metadata?.name as string) ||
              'ATELIER Owner',
            brandName: (sbUser.user_metadata?.brand_name as string) || 'ATELIER Admin',
            role: 'ADMIN',
            accessToken: activeSession.access_token,
          },
        })
          .then(({ loginSessionId }) => {
            useAuthStore.getState().updateUser({ loginSessionId });
          })
          .catch(() => {});
      }

      if (active) {
        setAuthorized(true);
        setChecking(false);
      }
    };

    const verifyAdminSession = async () => {
      // Strictly require a real Supabase session (never demo mode)
      if (!isSupabaseConfigured || !adminSupabase) {
        if (active) {
          setAuthorized(false);
          setDenyReason('NOT_CONFIGURED');
          setChecking(false);
        }
        return;
      }

      try {
        const { data } = await adminSupabase.auth.getSession();
        await applyAdminSession(data.session);
      } catch {
        if (active) {
          setAuthorized(false);
          setDenyReason('UNAUTHENTICATED');
          setChecking(false);
        }
      }
    };

    void verifyAdminSession();

    const sub = adminSupabase?.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        if (active) {
          setAuthorized(false);
          setDenyReason('UNAUTHENTICATED');
        }
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        void applyAdminSession(session);
      }
    });

    return () => {
      active = false;
      sub?.data.subscription.unsubscribe();
    };
  }, []);

  const syncServerTelemetry = async () => {
    try {
      let adminEmail = useAuthStore.getState().user?.email || '';
      let accessToken = tokenStorage.getAccessToken() || undefined;
      if (adminSupabase) {
        const { data } = await adminSupabase.auth.getSession();
        if (data.session?.access_token) {
          accessToken = data.session.access_token;
          adminEmail = data.session.user?.email || adminEmail;
        }
      }
      if (!accessToken) return;
      const snapshot = await fetchAdminDashboardDataServerFn({
        data: {
          adminEmail,
          accessToken,
        },
      });
      useAdminTelemetryStore.getState().hydrateFromServer(snapshot);
    } catch {
      // Non-fatal
    }
  };

  useEffect(() => {
    if (!authorized) return;
    syncServerTelemetry();
    const interval = setInterval(syncServerTelemetry, 5000);
    return () => clearInterval(interval);
  }, [authorized]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast.error('Enter owner email and password.');
      return;
    }
    if (!adminSupabase) {
      toast.error('Supabase Auth is not configured.');
      return;
    }
    if (turnstileEnabled && !turnstileToken) {
      toast.error('Please complete the human verification challenge.');
      return;
    }
    setIsSubmitting(true);
    try {
      const { data, error } = await adminSupabase.auth.signInWithPassword({
        email: email.trim(),
        password,
        ...(turnstileEnabled && turnstileToken
          ? { options: { captchaToken: turnstileToken } }
          : {}),
      });
      if (error || !data.user || !data.session) {
        setTurnstileResetKey((k) => k + 1);
        toast.error(error?.message || 'Invalid credentials.');
        return;
      }

      const ownerOk = await checkOwnerAuthorization(
        data.user.email || '',
        data.session.access_token
      );
      if (!ownerOk) {
        await adminSupabase.auth.signOut();
        setAuthorized(false);
        toast.error('Access denied: this account is not authorized as ATELIER owner.');
        return;
      }

      const issued = await issueLoginSessionIdServerFn({
        data: {
          userId: data.user.id,
          email: data.user.email ?? '',
          fullName:
            (data.user.user_metadata?.full_name as string) ||
            (data.user.user_metadata?.name as string) ||
            'ATELIER Owner',
          brandName: (data.user.user_metadata?.brand_name as string) || 'ATELIER Admin',
          role: 'ADMIN',
          accessToken: data.session.access_token,
        },
      }).catch(() => ({ loginSessionId: `ADM-${Date.now().toString(36).toUpperCase()}`, issuedAt: new Date().toISOString() }));

      useAuthStore.getState().setAuth({
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        tokenType: 'Bearer',
        expiresIn: data.session.expires_in ?? 3600,
        user: {
          id: data.user.id,
          email: data.user.email ?? '',
          fullName:
            (data.user.user_metadata?.full_name as string) ||
            (data.user.user_metadata?.name as string) ||
            (data.user.email ? data.user.email.split('@')[0] : 'Admin'),
          brandName: (data.user.user_metadata?.brand_name as string) || 'ATELIER Admin',
          role: 'ADMIN',
          creditBalance: getStoredCredits(data.user.id),
          emailVerified: Boolean(data.user.email_confirmed_at),
          createdAt: data.user.created_at,
          loginSessionId: issued.loginSessionId,
        },
      });

      setAuthorized(true);
      recordAuditLog({
        actorId: data.user.email || 'admin',
        action: 'admin.login',
        entityType: 'login_session',
        entityId: issued.loginSessionId,
        reason: `Admin signed in with backend ID ${issued.loginSessionId}`,
        traceId: `tr_${Date.now().toString(36)}`,
      });
      toast.success('Signed in to Admin Control Plane.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleAdminLogin = async () => {
    if (!adminSupabase) {
      toast.error('Google Sign-In is not configured.');
      return;
    }
    const { data, error } = await adminSupabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/admin`,
      },
    });
    if (error || !data.url) {
      toast.error(error?.message || 'Google Sign-In is not configured.');
      return;
    }
    window.location.href = data.url;
  };

  const handleAdminLogout = async () => {
    const actorEmail = user?.email || 'admin';
    recordAuditLog({
      actorId: actorEmail,
      action: 'admin.logout',
      entityType: 'admin_session',
      entityId: user?.id || 'admin',
      reason: 'Owner signed out of Control Plane',
      traceId: `tr_${Date.now().toString(36)}`,
    });
    await adminSupabase?.auth.signOut();
    useAuthStore.getState().logout();
    setAuthorized(false);
    setDenyReason('UNAUTHENTICATED');
    toast.success('Signed out of Admin Portal.');
  };

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] text-zinc-700">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] px-4">
        <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-white">
            <Lock className="h-4 w-4" />
          </div>
          <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            ATELIER OWNER ONLY
          </p>
          <h1 className="mt-1 font-serif text-2xl font-normal text-zinc-900">
            Admin Control Plane
          </h1>
          <p className="mt-1 text-xs text-zinc-500">
            {denyReason === 'NOT_CONFIGURED'
              ? 'Admin access is locked. Set ADMIN_OWNER_EMAIL in atelier-platform/.env to grant owner access.'
              : denyReason === 'NOT_OWNER'
                ? `Signed in as ${user?.email || 'non-owner'}, which does not have ATELIER owner authorization.`
                : 'Restricted to the ATELIER owner. Sign in with your authorized owner account.'}
          </p>

          {denyReason === 'NOT_OWNER' ? (
            <button
              type="button"
              onClick={handleAdminLogout}
              className="mt-6 h-10 w-full rounded-full bg-zinc-900 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Sign Out &amp; Switch Account
            </button>
          ) : (
            <form onSubmit={handleAdminLogin} className="mt-6 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Owner Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@atelier.fashion"
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus:bg-white"
                />
              </div>
              <TurnstileWidget
                onTokenChange={setTurnstileToken}
                resetKey={turnstileResetKey}
                theme="light"
              />
              <button
                type="submit"
                disabled={isSubmitting || (turnstileEnabled && !turnstileToken)}
                className="h-10 w-full rounded-full bg-zinc-900 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
              >
                {isSubmitting ? 'Verifying…' : 'Sign In as Owner'}
              </button>

              <button
                type="button"
                onClick={handleGoogleAdminLogin}
                className="h-10 w-full rounded-full border border-zinc-200 bg-white text-xs font-medium text-zinc-800 hover:bg-zinc-50"
              >
                Continue with Google
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const adminNavGroups = [
    {
      label: 'OPERATIONS',
      items: [
        { to: '/admin', label: 'Ops Dashboard', icon: LayoutDashboard },
        { to: '/admin/generations', label: 'Generation Explorer', icon: Sparkles },
        { to: '/admin/providers', label: 'Gemini & Models', icon: Cpu },
        { to: '/admin/logs', label: 'Logs & Trace Hub', icon: ScrollText },
      ],
    },
    {
      label: 'FINANCE & GOVERNANCE',
      items: [
        { to: '/admin/plans', label: 'Plan Setup', icon: Package },
        { to: '/admin/ledger', label: 'Credit Ledger & Razorpay', icon: CreditCard },
        { to: '/admin/users', label: 'Users', icon: Users },
        { to: '/admin/moderation', label: 'Moderation & Abuse', icon: ShieldAlert },
        { to: '/admin/qa', label: 'E2E QA Suite', icon: FlaskConical },
        { to: '/admin/profile', label: 'Profile & Password', icon: UserCog },
      ],
    },
  ];

  const activeNavLabel =
    adminNavGroups
      .flatMap((g) => g.items)
      .find((n) =>
        n.to === '/admin' ? pathname === '/admin' || pathname === '/admin/' : pathname.startsWith(n.to)
      )?.label || 'Ops Dashboard';

  const userDisplayName = user?.fullName || user?.email || 'Owner';
  const userInitials = userDisplayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <AppShell
      workspaceName="ATELIER Admin"
      workspaceSubtitle="Owner Control Plane"
      userDisplayName={userDisplayName}
      userInitials={userInitials}
      navGroups={adminNavGroups}
      isRouteActive={(to) =>
        to === '/admin' ? pathname === '/admin' || pathname === '/admin/' : pathname.startsWith(to)
      }
      onSignOut={handleAdminLogout}
      breadcrumbSection="Owner Control Plane"
      breadcrumbCurrent={activeNavLabel}
      banner={
        (geminiKillSwitch || impersonatingUserId) && (
          <div className="flex flex-wrap items-center gap-3 border-b border-zinc-200 bg-amber-50 px-6 py-2 text-xs text-zinc-800">
            {geminiKillSwitch && (
              <span className="rounded-full bg-rose-100 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-rose-700">
                GEMINI KILL-SWITCH ACTIVE
              </span>
            )}
            {impersonatingUserId && (
              <span className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
                VIEWING AS {impersonatingUserId} (READ-ONLY)
                <button
                  type="button"
                  onClick={() => stopImpersonation(user?.email || 'admin')}
                  className="underline hover:text-zinc-950"
                >
                  Exit
                </button>
              </span>
            )}
          </div>
        )
      }
      topbarActions={
        <>
          <button
            type="button"
            onClick={() => {
              syncServerTelemetry();
              toast.success('Synced live server telemetry.');
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-200 hover:text-zinc-900"
          >
            <RefreshCw size={12} /> Sync Live
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-mono text-[10px] font-semibold text-emerald-700">
            <Activity size={12} /> OWNER VERIFIED · PRODUCTION
          </span>
        </>
      }
    >
      <div className="mx-auto max-w-5xl pb-12">
        <Outlet />
      </div>
    </AppShell>
  );
}
