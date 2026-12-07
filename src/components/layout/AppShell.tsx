import { Link } from '@tanstack/react-router';
import { ChevronDown, LogOut, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Brand } from '../brand';

export interface ShellNavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

export interface ShellNavGroup {
  label: string;
  items: ShellNavItem[];
}

interface AppShellProps {
  workspaceName: string;
  workspaceSubtitle: string;
  userDisplayName: string;
  userInitials: string;
  navGroups: ShellNavGroup[];
  isRouteActive: (to: string) => boolean;
  onSignOut: () => void;
  breadcrumbSection?: string;
  breadcrumbCurrent?: string;
  showTopbar?: boolean;
  topbarActions?: ReactNode;
  banner?: ReactNode;
  children: ReactNode;
}

export function AppShell({
  workspaceName,
  workspaceSubtitle,
  userDisplayName,
  userInitials,
  navGroups,
  isRouteActive,
  onSignOut,
  breadcrumbSection,
  breadcrumbCurrent,
  showTopbar = true,
  topbarActions,
  banner,
  children,
}: AppShellProps) {
  return (
    <div className="workspace-shell">
      <aside className="sidebar">
        <div className="sidebar-top">
          <Brand />
        </div>

        <div className="workspace-switcher">
          <div className="workspace-avatar">{workspaceName.charAt(0)}</div>
          <div style={{ overflow: 'hidden' }}>
            <strong
              style={{
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                display: 'block',
              }}
            >
              {workspaceName}
            </strong>
            <small>{workspaceSubtitle}</small>
          </div>
          <ChevronDown size={14} style={{ marginLeft: 'auto', flexShrink: 0 }} />
        </div>

        <div className="sidebar-scroll">
          {navGroups.map((group, idx) => (
            <div key={group.label}>
              <div className={`side-label ${idx > 0 ? 'side-label-spaced' : ''}`}>
                {group.label}
              </div>
              <div className="side-nav">
                {group.items.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`side-link ${isRouteActive(item.to) ? 'side-link-active' : ''}`}
                  >
                    <item.icon size={16} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="sidebar-bottom">
          <button
            type="button"
            className="profile-row"
            onClick={onSignOut}
            title="Sign out"
          >
            <div className="profile-avatar">{userInitials}</div>
            <div style={{ overflow: 'hidden' }}>
              <strong
                style={{
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  display: 'block',
                }}
              >
                {userDisplayName}
              </strong>
              <small>Sign out</small>
            </div>
            <LogOut size={15} style={{ marginLeft: 'auto', flexShrink: 0 }} />
          </button>
        </div>
      </aside>

      <main className="workspace-main">
        {banner}
        {showTopbar && (
          <header className="workspace-topbar">
            <div className="breadcrumbs">
              <span>{breadcrumbSection || workspaceName}</span>
              <span>/</span>
              <strong className="capitalize">{breadcrumbCurrent || 'Overview'}</strong>
            </div>
            {topbarActions && <div className="topbar-actions">{topbarActions}</div>}
          </header>
        )}

        <div className="workspace-content">{children}</div>
      </main>
    </div>
  );
}
