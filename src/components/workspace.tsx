import { Link, Outlet, useRouterState, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import {
  Boxes,
  CreditCard,
  Film,
  GalleryVerticalEnd,
  LayoutDashboard,
  Megaphone,
  Plus,
  Search,
  Settings2,
  Sparkles,
  X,
  ArrowUpRight,
} from 'lucide-react';
import { AppShell } from './layout/AppShell';
import {
  getStoredCredits,
  restoreStoredAuthUser,
  useAuthStore,
} from '../stores/useAuthStore';
import { useAdminTelemetryStore } from '../stores/useAdminTelemetryStore';
import { authService } from '../lib/auth-service';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { issueLoginSessionIdServerFn } from '../lib/server/auth';
import { fetchUserCreditsServerFn } from '../lib/server/admin-db';
import { tokenStorage } from '../lib/api/client';
import { motion, AnimatePresence } from 'framer-motion';

const coreStudios = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard },
  { to: '/app/create', label: 'Creation Engine', icon: Sparkles },
  { to: '/app/videos', label: 'Video & Reels Studio', icon: Film },
  { to: '/app/campaigns', label: 'Marketing Team', icon: Megaphone },
  { to: '/app/creations', label: 'Catalog Creation History', icon: GalleryVerticalEnd },
];

const libraryAndAccount = [
  { to: '/app/brand-kit', label: 'Brand Kit', icon: Boxes },
  { to: '/app/billing', label: 'Billing', icon: CreditCard },
  { to: '/app/settings', label: 'Settings', icon: Settings2 },
];

const OMNI_SEARCH_INDEX = [
  { title: 'Overview', type: 'Studio', to: '/app', desc: 'Workspace summary & recent catalog looks' },
  { title: 'Creation Engine', type: 'Studio', to: '/app/create', desc: 'Apparel to catalog-ready photoshoot' },
  { title: 'Video & Reels Studio', type: 'Studio', to: '/app/videos', desc: '15s 9:16 reels with voiceover & captions' },
  { title: 'Marketing Team', type: 'Growth', to: '/app/campaigns', desc: 'Regional research, playbooks & check-ins' },
  { title: 'Catalog Creation History', type: 'Archive', to: '/app/creations', desc: 'Browse & export past catalog renders' },
  { title: 'Brand Kit', type: 'Brand', to: '/app/brand-kit', desc: 'Workspace identity & color palette' },
  { title: 'Billing', type: 'Account', to: '/app/billing', desc: 'Credits & usage history' },
  { title: 'Settings', type: 'Account', to: '/app/settings', desc: 'Workspace preferences & defaults' },
];

export function Workspace() {
  const navigate = useNavigate();
  const [authorized, setAuthorized] = useState(false);
  const [checked, setChecked] = useState(false);
  const [omniOpen, setOmniOpen] = useState(false);
  const [omniQuery, setOmniQuery] = useState('');

  const user = useAuthStore((s) => s.user);
  const creditBalance = useAuthStore((s) => s.creditBalance);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    let active = true;
    const verifySession = async () => {
      const demoAllowed =
        import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO_AUTH === 'true';
      const hasDemo =
        demoAllowed &&
        typeof sessionStorage !== 'undefined' &&
        sessionStorage.getItem('atelier-demo-session') === 'active';
      const isStoreAuth = useAuthStore.getState().isAuthenticated && Boolean(useAuthStore.getState().user);

      if (hasDemo || isStoreAuth) {
        if (!active) return;
        setAuthorized(true);
        if (hasDemo && !useAuthStore.getState().user && !isStoreAuth) {
          authService.loginWithDemo('creator');
        }
        setChecked(true);
        return;
      }

      if (isSupabaseConfigured && supabase) {
        try {
          const { data } = await supabase.auth.getSession();
          let session = data.session;
          if (
            session &&
            (!session.expires_at || session.expires_at * 1000 < Date.now() + 60_000)
          ) {
            const { data: refreshed } = await supabase.auth.refreshSession();
            if (refreshed.session) {
              session = refreshed.session;
            }
          }
          if (session?.user) {
            const sbUser = session.user;
            const syncedUser = {
              id: sbUser.id,
              email: sbUser.email ?? '',
              fullName:
                sbUser.user_metadata?.full_name ||
                sbUser.user_metadata?.name ||
                (sbUser.email ? sbUser.email.split('@')[0] : 'Creator'),
              brandName: sbUser.user_metadata?.brand_name || 'ATELIER Studio',
              role: 'USER' as const,
              creditBalance: getStoredCredits(sbUser.id),
              emailVerified: Boolean(sbUser.email_confirmed_at),
              createdAt: sbUser.created_at,
            };
            useAuthStore.getState().setAuth({
              accessToken: session.access_token,
              refreshToken: session.refresh_token,
              tokenType: 'Bearer',
              expiresIn: session.expires_in ?? 3600,
              user: syncedUser,
            });
            useAdminTelemetryStore.getState().upsertUser({
              id: syncedUser.id,
              email: syncedUser.email,
              fullName: syncedUser.fullName,
              brandName: syncedUser.brandName || 'ATELIER Studio',
              status: 'active',
              plan: 'Studio',
              createdAt: syncedUser.createdAt,
            });
            void issueLoginSessionIdServerFn({
              data: {
                userId: syncedUser.id,
                email: syncedUser.email,
                fullName: syncedUser.fullName,
                brandName: syncedUser.brandName || 'ATELIER Studio',
                role: 'USER',
              },
            })
              .then(({ loginSessionId, issuedAt }) => {
                useAuthStore.getState().updateUser({ loginSessionId });
                useAdminTelemetryStore.getState().upsertUser({
                  id: syncedUser.id,
                  email: syncedUser.email,
                  fullName: syncedUser.fullName,
                  brandName: syncedUser.brandName || 'ATELIER Studio',
                  status: 'active',
                  plan: 'Studio',
                  createdAt: syncedUser.createdAt,
                  lastLoginId: loginSessionId,
                  lastLoginAt: issuedAt,
                });
              })
              .catch(() => {});
            if (!active) return;
            setAuthorized(true);
            setChecked(true);
            return;
          }
        } catch {
          // Fall through to login redirect
        }
      }

      const restoredUser = restoreStoredAuthUser();
      const restoredToken = tokenStorage.getAccessToken();
      if (restoredUser && restoredToken) {
        useAuthStore.getState().setAuth({
          accessToken: restoredToken,
          refreshToken: tokenStorage.getRefreshToken() || '',
          tokenType: 'Bearer',
          expiresIn: 3600,
          user: restoredUser,
        });
        if (!active) return;
        setAuthorized(true);
        setChecked(true);
        return;
      }

      if (!active) return;
      setAuthorized(false);
      setChecked(true);
      navigate({
        to: '/login',
        search: { redirect: pathname.startsWith('/app') ? pathname : '/app' },
        replace: true,
      });
    };

    verifySession();
    return () => {
      active = false;
    };
  }, [navigate, pathname]);

  // Sync admin-granted promotional/testing credits from server to user wallet
  useEffect(() => {
    if (!authorized || !user?.id) return;
    let active = true;
    const syncCredits = async () => {
      try {
        const res = await fetchUserCreditsServerFn({
          data: {
            userId: user.id,
            accessToken: tokenStorage.getAccessToken() || undefined,
          },
        });
        if (active && res.hasServerBalance) {
          const current = useAuthStore.getState().creditBalance;
          if (res.credits !== current) {
            useAuthStore.getState().updateCreditBalance(res.credits);
          }
        }
      } catch {
        // Non-fatal
      }
    };
    void syncCredits();
    const timer = setInterval(syncCredits, 10_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [authorized, user?.id]);

  // Keyboard shortcut for Omni-Search (Cmd+K / Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOmniOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setOmniOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSignOut = async () => {
    await authService.logout();
    navigate({ to: '/login' });
  };

  const isActive = (to: string) => (to === '/app' ? pathname === to : pathname.startsWith(to));

  const filteredOmni = OMNI_SEARCH_INDEX.filter(
    (item) =>
      item.title.toLowerCase().includes(omniQuery.toLowerCase()) ||
      item.desc.toLowerCase().includes(omniQuery.toLowerCase()) ||
      item.type.toLowerCase().includes(omniQuery.toLowerCase())
  );

  if (!checked || !authorized) {
    return (
      <div className="auth-redirect-state">
        <span className="brand-word">ATELIER</span>
        <p>Verifying secure workspace session…</p>
      </div>
    );
  }

  const brandDisplayName = user?.brandName || 'ATELIER Studio';
  const userDisplayName = user?.fullName || 'Creator';
  const userInitials = userDisplayName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const showOverviewTopbar = pathname === '/app' || pathname === '/app/';

  return (
    <>
      <AppShell
        workspaceName={brandDisplayName}
        workspaceSubtitle={user?.role === 'ADMIN' ? 'Enterprise' : 'Studio'}
        userDisplayName={userDisplayName}
        userInitials={userInitials}
        navGroups={[
          { label: 'STUDIO', items: coreStudios },
          { label: 'LIBRARY & ACCOUNT', items: libraryAndAccount },
        ]}
        isRouteActive={isActive}
        onSignOut={handleSignOut}
        breadcrumbSection={brandDisplayName}
        breadcrumbCurrent="Overview"
        showTopbar={showOverviewTopbar}
        topbarActions={
          <>
            <button
              onClick={() => setOmniOpen(true)}
              aria-label="Omni-Search"
              className="px-3 py-1.5 rounded-full bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-xs text-zinc-600 hover:text-zinc-900 flex items-center gap-2 transition-colors"
              title="Search workspace (⌘K)"
            >
              <Search size={13} />
              <span className="hidden sm:inline">Search</span>
              <kbd className="text-[10px] font-mono text-zinc-400">⌘K</kbd>
            </button>
            <Link
              to="/app/billing"
              className="px-3 py-1.5 rounded-full bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-xs font-mono text-zinc-800 flex items-center gap-1.5 transition-colors"
            >
              <Sparkles size={12} className="text-amber-600" />
              <span>{creditBalance} Credits</span>
            </Link>
            <Link
              to="/app/create"
              className="px-3.5 py-1.5 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Plus size={13} />
              <span className="hidden sm:inline">New Catalog Shoot</span>
            </Link>
          </>
        }
      >
        <Outlet />
      </AppShell>

      {/* Omni-Search Modal */}
      <AnimatePresence>
        {omniOpen && (
          <div className="fixed inset-0 z-50 flex items-start justify-center pt-24 px-4 bg-black/30 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -10 }}
              className="relative w-full max-w-xl bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden p-4 space-y-3"
            >
              <div className="relative">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  autoFocus
                  placeholder="Search workspace, models, or catalog history..."
                  value={omniQuery}
                  onChange={(e) => setOmniQuery(e.target.value)}
                  className="w-full pl-10 pr-10 py-3 rounded-xl bg-zinc-50 border border-zinc-200 focus:border-zinc-900 text-zinc-900 text-sm font-mono placeholder:text-zinc-400 outline-none"
                />
                <button
                  onClick={() => setOmniOpen(false)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-900"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="max-h-80 overflow-y-auto space-y-1 py-1">
                {filteredOmni.length === 0 ? (
                  <div className="text-center py-8 text-xs font-mono text-zinc-500">
                    No matching workspace items found.
                  </div>
                ) : (
                  filteredOmni.map((item, idx) => (
                    <div
                      key={idx}
                      onClick={() => {
                        navigate({ to: item.to });
                        setOmniOpen(false);
                      }}
                      className="p-3 rounded-xl hover:bg-zinc-50 transition-colors cursor-pointer flex items-center justify-between group"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-semibold text-zinc-900">
                            {item.title}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-zinc-100 border border-zinc-200 text-[9px] font-mono text-zinc-600 uppercase font-bold">
                            {item.type}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-zinc-500 mt-0.5">{item.desc}</div>
                      </div>
                      <ArrowUpRight size={14} className="text-zinc-400 group-hover:text-zinc-900 transition-colors" />
                    </div>
                  ))
                )}
              </div>

              <div className="pt-2 border-t border-zinc-100 flex items-center justify-between text-[11px] font-mono text-zinc-400 px-2">
                <span>Navigation shortcut</span>
                <span>Press ESC to close</span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
