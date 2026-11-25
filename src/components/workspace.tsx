import { Link, Outlet, useRouterState, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import {
  Aperture,
  ArrowDownUp,
  ArrowLeft,
  Bell,
  BookImage,
  Boxes,
  ChevronDown,
  CircleHelp,
  CreditCard,
  FolderOpen,
  GalleryVerticalEnd,
  ImagePlus,
  Layers3,
  LayoutDashboard,
  LogOut,
  Search,
  Settings2,
  Sparkles,
  Users,
  X,
  ArrowUpRight,
  Command,
} from 'lucide-react';
import { Brand } from './brand';
import { useAuthStore } from '../stores/useAuthStore';
import { authService } from '../lib/auth-service';
import { tokenStorage } from '../lib/api/client';
import { motion, AnimatePresence } from 'framer-motion';

const coreStudios = [
  { to: '/app', label: 'Studio Overview', icon: LayoutDashboard },
  { to: '/app/photoshoot', label: 'Visual Universe', icon: Aperture, badge: '4K LIVE' },
  { to: '/app/catalog', label: 'Collection DNA', icon: BookImage, badge: 'CONSISTENCY' },
  { to: '/app/campaigns', label: 'Campaign Composer', icon: Layers3, badge: 'BRIEFS' },
  { to: '/app/editor', label: 'Precision Retouch', icon: ImagePlus },
];

const creativeAssets = [
  { to: '/app/creations', label: 'Creative Archive', icon: GalleryVerticalEnd, badge: 'EXPORT' },
  { to: '/app/models', label: 'Model & Casting', icon: Users, badge: 'GLOBAL' },
  { to: '/app/projects', label: 'Project Vault', icon: FolderOpen },
];

const studioManagement = [
  { to: '/app/brand-kit', label: 'Brand Kit & Palette', icon: Boxes },
  { to: '/app/billing', label: 'Credits & Billing', icon: CreditCard },
  { to: '/app/settings', label: 'Engine Settings', icon: Settings2 },
];

const OMNI_SEARCH_INDEX = [
  { title: 'Visual Universe Studio', type: 'Studio', to: '/app/photoshoot', desc: 'Direct 4K on-model drapery' },
  { title: 'Collection DNA Studio', type: 'Studio', to: '/app/catalog', desc: 'Manage SKUs, colorways & consistency rules' },
  { title: 'Campaign Composer', type: 'Studio', to: '/app/campaigns', desc: 'Multi-channel deliverables & storyboards' },
  { title: 'Creative Archive', type: 'Archive', to: '/app/creations', desc: 'Search 4K rendered assets & batch ZIP' },
  { title: 'Model & Casting Library', type: 'Casting', to: '/app/models', desc: 'Global personas (Women, Men, Kids)' },
  { title: 'Royal Crimson Banarasi Zari Saree (SS26-014)', type: 'SKU', to: '/app/catalog', desc: 'Ethnic Bridal Handloom Silk' },
  { title: 'Italian Wool Houndstooth Overcoat (SS26-021)', type: 'SKU', to: '/app/catalog', desc: 'Milanese Sartorial Bespoke' },
  { title: 'Mira K. — Mumbai Heritage Avatar', type: 'Model', to: '/app/models', desc: 'Indian Royal Couture Specialist' },
  { title: 'Julian V. — Milanese Loft Avatar', type: 'Model', to: '/app/models', desc: 'Bespoke Tailoring Specialist' },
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
    const hasDemo = typeof sessionStorage !== 'undefined' && sessionStorage.getItem('atelier-demo-session') === 'active';
    const hasToken = Boolean(tokenStorage.getAccessToken());
    const isStoreAuth = useAuthStore.getState().isAuthenticated;

    if (hasDemo || hasToken || isStoreAuth) {
      setAuthorized(true);
      if (!user && !isStoreAuth) {
        authService.loginWithDemo('creator');
      }
    } else {
      setAuthorized(false);
      navigate({
        to: '/login',
        search: { redirect: pathname },
        replace: true,
      });
    }
    setChecked(true);
  }, [navigate, pathname, user]);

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

  const brandDisplayName = user?.brandName || 'Studio Serein';
  const userDisplayName = user?.fullName || 'Amelia Reed';
  const userInitials = userDisplayName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="workspace-shell">
      <aside className="sidebar">
        <div className="sidebar-top">
          <Brand />
          <button className="icon-button sidebar-collapse" aria-label="Collapse sidebar">
            <ArrowDownUp size={15} />
          </button>
        </div>

        <div className="workspace-switcher">
          <div className="workspace-avatar">{brandDisplayName.charAt(0)}</div>
          <div style={{ overflow: 'hidden' }}>
            <strong style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'block' }}>
              {brandDisplayName}
            </strong>
            <small>{user?.role === 'ADMIN' ? 'Enterprise Studio' : 'Fashion workspace'}</small>
          </div>
          <ChevronDown size={14} style={{ marginLeft: 'auto', flexShrink: 0 }} />
        </div>

        {/* Omni Search Button */}
        <div className="px-4 py-2">
          <button
            onClick={() => setOmniOpen(true)}
            className="w-full px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-mono text-zinc-400 hover:text-white flex items-center justify-between transition-all"
          >
            <div className="flex items-center gap-2">
              <Search size={13} className="text-[#d4af37]" />
              <span>Omni-Search...</span>
            </div>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-zinc-400 font-mono">⌘K</span>
          </button>
        </div>

        <div className="sidebar-scroll">
          <div className="side-label">PRODUCTION STUDIOS</div>
          <div className="side-nav">
            {coreStudios.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`side-link ${isActive(item.to) ? 'side-link-active' : ''}`}
              >
                <item.icon size={17} />
                <span>{item.label}</span>
                {item.badge && <span className="side-new">{item.badge}</span>}
              </Link>
            ))}
          </div>

          <div className="side-label side-label-spaced">CREATIVE ASSETS</div>
          <div className="side-nav">
            {creativeAssets.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`side-link ${isActive(item.to) ? 'side-link-active' : ''}`}
              >
                <item.icon size={17} />
                <span>{item.label}</span>
                {item.badge && <span className="side-beta">{item.badge}</span>}
              </Link>
            ))}
          </div>

          <div className="side-label side-label-spaced">MANAGEMENT</div>
          <div className="side-nav">
            {studioManagement.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`side-link ${isActive(item.to) ? 'side-link-active' : ''}`}
              >
                <item.icon size={17} />
                <span>{item.label}</span>
              </Link>
            ))}
          </div>
        </div>

        <div className="sidebar-bottom">
          <div className="credit-card">
            <div className="credit-top">
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Sparkles size={11} color="#d4af37" /> CREATION CREDITS
              </span>
              <span className="credit-dot" />
            </div>
            <div className="credit-number">
              {creditBalance} <small>/ 500</small>
            </div>
            <div className="credit-track">
              <span style={{ width: `${Math.min(100, (creditBalance / 500) * 100)}%` }} />
            </div>
            <Link to="/app/billing">
              Manage credits <ArrowLeft size={12} />
            </Link>
          </div>

          <button
            className="profile-row"
            onClick={handleSignOut}
            title="Sign out of creative workspace"
          >
            <div className="profile-avatar">{userInitials}</div>
            <div style={{ overflow: 'hidden' }}>
              <strong style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'block' }}>
                {userDisplayName}
              </strong>
              <small>Sign out · {user?.email || 'Active session'}</small>
            </div>
            <LogOut size={16} style={{ marginLeft: 'auto', flexShrink: 0 }} />
          </button>
        </div>
      </aside>

      <main className="workspace-main">
        <header className="workspace-topbar">
          <div className="breadcrumbs">
            <span>{brandDisplayName}</span>
            <span>/</span>
            <strong>
              {pathname.split('/').filter(Boolean).slice(1).join(' / ') || 'Overview'}
            </strong>
          </div>
          <div className="topbar-actions">
            <span className="environment-pill">
              <span /> 4K AI Engine Active · P3 Profile
            </span>
            <button
              onClick={() => setOmniOpen(true)}
              className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-zinc-400 hover:text-white transition-colors"
              title="Search workspace (⌘K)"
            >
              <Search size={16} />
            </button>
            <button className="icon-button" aria-label="Notifications">
              <Bell size={17} />
              <i />
            </button>
            <button className="help-link">
              <CircleHelp size={16} /> Help centre
            </button>
          </div>
        </header>

        <div className="workspace-content">
          <Outlet />
        </div>
      </main>

      {/* Omni-Search Modal */}
      <AnimatePresence>
        {omniOpen && (
          <div className="fixed inset-0 z-50 flex items-start justify-center pt-24 px-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -10 }}
              className="relative w-full max-w-xl bg-[#0e0e13] border border-white/[0.12] rounded-2xl shadow-2xl overflow-hidden p-4 space-y-3"
            >
              <div className="relative">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  autoFocus
                  placeholder="Search studios, SKUs, model personas, or archives..."
                  value={omniQuery}
                  onChange={(e) => setOmniQuery(e.target.value)}
                  className="w-full pl-10 pr-10 py-3 rounded-xl bg-white/[0.04] border border-white/[0.1] focus:border-[#d4af37] text-white text-sm font-mono placeholder:text-zinc-500 outline-none"
                />
                <button
                  onClick={() => setOmniOpen(false)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-white"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="max-h-80 overflow-y-auto space-y-1 py-1">
                {filteredOmni.length === 0 ? (
                  <div className="text-center py-8 text-xs font-mono text-zinc-500">
                    No matching studios, SKUs, or models found.
                  </div>
                ) : (
                  filteredOmni.map((item, idx) => (
                    <div
                      key={idx}
                      onClick={() => {
                        navigate({ to: item.to });
                        setOmniOpen(false);
                      }}
                      className="p-3 rounded-xl hover:bg-white/[0.05] transition-colors cursor-pointer flex items-center justify-between group"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-semibold text-white group-hover:text-[#d4af37] transition-colors">
                            {item.title}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white/[0.04] border border-white/[0.08] text-[9px] font-mono text-[#d4af37] uppercase font-bold">
                            {item.type}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-zinc-400 mt-0.5">{item.desc}</div>
                      </div>
                      <ArrowUpRight size={14} className="text-zinc-500 group-hover:text-white transition-colors" />
                    </div>
                  ))
                )}
              </div>

              <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-[11px] font-mono text-zinc-500 px-2">
                <span>Navigation shortcut</span>
                <span>Press ESC to close</span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
