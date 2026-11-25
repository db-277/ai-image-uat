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
  Settings2,
  Sparkles,
  Users,
} from 'lucide-react';
import { Brand } from './brand';
import { useAuthStore } from '../stores/useAuthStore';
import { authService } from '../lib/auth-service';
import { tokenStorage } from '../lib/api/client';

const primary = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard },
  { to: '/app/photoshoot', label: 'Photoshoot studio', icon: Aperture },
  { to: '/app/catalog', label: 'Catalog studio', icon: BookImage },
  { to: '/app/campaigns', label: 'Campaigns', icon: Layers3 },
  { to: '/app/editor', label: 'Image editor', icon: ImagePlus },
];

const library = [
  { to: '/app/creations', label: 'Creative archive', icon: GalleryVerticalEnd },
  { to: '/app/models', label: 'Model library', icon: Users, flag: 'BETA' },
  { to: '/app/projects', label: 'Projects', icon: FolderOpen },
];

export function Workspace() {
  const navigate = useNavigate();
  const [authorized, setAuthorized] = useState(false);
  const [checked, setChecked] = useState(false);

  const user = useAuthStore((s) => s.user);
  const creditBalance = useAuthStore((s) => s.creditBalance);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    const hasDemo = typeof sessionStorage !== 'undefined' && sessionStorage.getItem('atelier-demo-session') === 'active';
    const hasToken = Boolean(tokenStorage.getAccessToken());
    const isStoreAuth = useAuthStore.getState().isAuthenticated;

    if (hasDemo || hasToken || isStoreAuth) {
      setAuthorized(true);
      // Auto populate demo user into auth store if missing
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

  const handleSignOut = async () => {
    await authService.logout();
    navigate({ to: '/login' });
  };

  const isActive = (to: string) => (to === '/app' ? pathname === to : pathname.startsWith(to));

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

        <div className="sidebar-scroll">
          <div className="side-label">WORKSPACE</div>
          <div className="side-nav">
            {primary.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`side-link ${isActive(item.to) ? 'side-link-active' : ''}`}
              >
                <item.icon size={17} />
                <span>{item.label}</span>
                {item.to === '/app/photoshoot' && <span className="side-new">NEW</span>}
              </Link>
            ))}
          </div>

          <div className="side-label side-label-spaced">YOUR LIBRARY</div>
          <div className="side-nav">
            {library.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`side-link ${isActive(item.to) ? 'side-link-active' : ''}`}
              >
                <item.icon size={17} />
                <span>{item.label}</span>
                {item.flag && <span className="side-beta">{item.flag}</span>}
              </Link>
            ))}
          </div>

          <div className="side-label side-label-spaced">MANAGE</div>
          <div className="side-nav">
            <Link
              to="/app/brand-kit"
              className={`side-link ${isActive('/app/brand-kit') ? 'side-link-active' : ''}`}
            >
              <Boxes size={17} />
              <span>Brand kit</span>
            </Link>
            <Link
              to="/app/billing"
              className={`side-link ${isActive('/app/billing') ? 'side-link-active' : ''}`}
            >
              <CreditCard size={17} />
              <span>Credits & billing</span>
            </Link>
            <Link
              to="/app/settings"
              className={`side-link ${isActive('/app/settings') ? 'side-link-active' : ''}`}
            >
              <Settings2 size={17} />
              <span>Settings</span>
            </Link>
          </div>
        </div>

        <div className="sidebar-bottom">
          <div className="credit-card">
            <div className="credit-top">
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Sparkles size={11} color="#b58742" /> CREATION CREDITS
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
              Manage plan <ArrowLeft size={12} />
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
              <span /> Production edge runtime
            </span>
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
    </div>
  );
}
