import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Unplug,
  User as UserIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '../../stores/useAuthStore';
import { authService } from '../../lib/auth-service';
import { tokenStorage } from '../../lib/api/client';
import { deleteAccountServerFn } from '../../lib/server/auth';
import {
  connectDemoShopifyStoreServerFn,
  connectShopifyStoreServerFn,
  disconnectShopifyStoreServerFn,
  getShopifyConnectionServerFn,
  type PublicShopifyConnection,
} from '../../lib/server/shopify';
import { formatIST } from '../../lib/time';
import { SelectField } from '../../components/ui/SelectField';

export const Route = createFileRoute('/app/settings')({ component: Settings });

function ToggleRow({
  title,
  description,
  enabled,
  onToggle,
}: {
  title: string;
  description: string;
  enabled: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3.5">
      <div>
        <div className="text-[13px] font-medium text-zinc-900">{title}</div>
        <div className="text-[12px] text-zinc-500">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        onClick={onToggle}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
          enabled ? 'bg-zinc-900' : 'bg-zinc-300'
        }`}
      >
        <span
          className={`block h-4.5 w-4.5 rounded-full bg-white transition-transform ${
            enabled ? 'translate-x-5.5' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

const SETTINGS_KEY = 'atelier-settings-v1';

function Settings() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const creditBalance = useAuthStore((s) => s.creditBalance);

  const stored =
    typeof localStorage !== 'undefined'
      ? (() => {
          try {
            return JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null') as {
              projectUpdates?: boolean;
              studioDigest?: boolean;
              autoArchive?: boolean;
              routingMode?: string;
              defaultResolution?: string;
            } | null;
          } catch {
            return null;
          }
        })()
      : null;

  // Profile form state
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [brandName, setBrandName] = useState(user?.brandName || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Shopify Store Connector state
  const [shopifyConn, setShopifyConn] = useState<PublicShopifyConnection>({ connected: false });
  const [shopDomainInput, setShopDomainInput] = useState('');
  const [shopTokenInput, setShopTokenInput] = useState('');
  const [showShopToken, setShowShopToken] = useState(false);
  const [shopifyBusy, setShopifyBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const loadShopify = async () => {
      try {
        const res = await getShopifyConnectionServerFn({
          data: {
            accessToken: tokenStorage.getAccessToken() || undefined,
            userId: user?.id,
          },
        });
        if (active) {
          setShopifyConn(res);
          if (res.shopDomain) setShopDomainInput(res.shopDomain);
        }
      } catch {
        // ignore load failure
      }
    };
    void loadShopify();
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setBrandName(user.brandName || '');
    }
  }, [user]);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);

  // Preferences state
  const [projectUpdates, setProjectUpdates] = useState(stored?.projectUpdates ?? true);
  const [studioDigest, setStudioDigest] = useState(stored?.studioDigest ?? false);
  const [autoArchive, setAutoArchive] = useState(stored?.autoArchive ?? true);
  const [routingMode, setRoutingMode] = useState(stored?.routingMode || 'Automatic');
  const [defaultResolution, setDefaultResolution] = useState(
    stored?.defaultResolution || '4K Ultra'
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await authService.updateProfile({ fullName, brandName });
      if (!res.success) {
        toast.error(res.error || 'Could not update profile.');
        return;
      }
      toast.success('Profile details updated.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('New password and confirmation do not match.');
      return;
    }

    setUpdatingPassword(true);
    try {
      const res = await authService.changePassword({
        currentPassword: currentPassword || undefined,
        newPassword,
      });
      if (!res.success) {
        toast.error(res.error || 'Could not update password.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password updated successfully.');
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleSavePreferences = () => {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({
          projectUpdates,
          studioDigest,
          autoArchive,
          routingMode,
          defaultResolution,
        })
      );
    }
    toast.success('Workspace preferences saved.');
  };

  const handleLogout = async () => {
    await authService.logout();
    void navigate({ to: '/login' });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            ACCOUNT &amp; WORKSPACE SETTINGS
          </p>
          <h1 className="mt-1 font-serif text-3xl font-normal tracking-tight text-zinc-900">
            Profile, Security &amp; Preferences
          </h1>
          <p className="mt-1.5 text-[14px] text-zinc-500">
            Manage your creator profile details, password, notifications, and render defaults.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSavePreferences}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-zinc-900 px-5 text-[13px] font-semibold text-white transition-colors hover:bg-zinc-800"
        >
          <Check className="h-4 w-4" />
          Save preferences
        </button>
      </div>

      {/* Profile Details + Change Password */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleSaveProfile}
          className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6"
        >
          <div className="flex items-center gap-2">
            <UserIcon className="h-4 w-4 text-zinc-500" />
            <div>
              <h2 className="text-[15px] font-semibold text-zinc-900">Profile Details</h2>
              <p className="text-[12px] text-zinc-500">
                Your creator identity and active studio workspace.
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <div>
              <label className="mb-1 block text-[12px] font-medium text-zinc-700">
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[12px] font-medium text-zinc-700">
                Brand / Studio Name
              </label>
              <input
                type="text"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="ATELIER Studio"
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5">
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500">
                  EMAIL
                </div>
                <div className="mt-0.5 truncate text-xs font-medium text-zinc-900">
                  {user?.email || 'creator@atelier.studio'}
                </div>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5">
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500">
                  CREDITS AVAILABLE
                </div>
                <div className="mt-0.5 text-xs font-semibold text-zinc-900">
                  {creditBalance} Cr
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5">
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500">
                  ACCOUNT ID
                </div>
                <div className="mt-0.5 truncate font-mono text-[11px] text-zinc-600">
                  {user?.id || '—'}
                </div>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5">
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500">
                  LOGIN SESSION ID
                </div>
                <div className="mt-0.5 truncate font-mono text-[11px] font-semibold text-zinc-900">
                  {user?.loginSessionId || '—'}
                </div>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5">
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500">
                  MEMBER SINCE (IST)
                </div>
                <div className="mt-0.5 text-[11px] text-zinc-700">
                  {formatIST(user?.createdAt, { includeSeconds: false })}
                </div>
              </div>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-zinc-900 px-5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
            >
              {savingProfile ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              Update Profile
            </button>
          </div>
        </form>

        <form
          onSubmit={handleChangePassword}
          className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-zinc-500" />
              <div>
                <h2 className="text-[15px] font-semibold text-zinc-900">Change Password</h2>
                <p className="text-[12px] text-zinc-500">
                  Update your login password (minimum 8 characters).
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowPasswords((v) => !v)}
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              title={showPasswords ? 'Hide passwords' : 'Show passwords'}
            >
              {showPasswords ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          <div className="space-y-3 pt-1">
            <div>
              <label className="mb-1 block text-[12px] font-medium text-zinc-700">
                Current Password <span className="text-zinc-400">(leave blank if Google login)</span>
              </label>
              <input
                type={showPasswords ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[12px] font-medium text-zinc-700">
                New Password
              </label>
              <input
                type={showPasswords ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[12px] font-medium text-zinc-700">
                Confirm New Password
              </label>
              <input
                type={showPasswords ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus:bg-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="submit"
              disabled={updatingPassword}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-zinc-900 px-5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
            >
              {updatingPassword ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5" />
              )}
              Update Password
            </button>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-zinc-200 px-4 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </form>
      </div>

      {/* Two-Column Settings */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6">
          <div>
            <h2 className="text-[15px] font-semibold text-zinc-900">Notifications</h2>
            <p className="mt-0.5 text-[12px] text-zinc-500">
              Control render alerts and weekly summaries.
            </p>
          </div>

          <div className="space-y-3">
            <ToggleRow
              title="Render & campaign alerts"
              description="Notify when 4K campaign batches finish rendering."
              enabled={projectUpdates}
              onToggle={() => setProjectUpdates((v) => !v)}
            />
            <ToggleRow
              title="Weekly studio digest"
              description="Summary of credits used and newly archived looks."
              enabled={studioDigest}
              onToggle={() => setStudioDigest((v) => !v)}
            />
            <ToggleRow
              title="Auto-archive final looks"
              description="Automatically save approved renders to Catalog History."
              enabled={autoArchive}
              onToggle={() => setAutoArchive((v) => !v)}
            />
          </div>
        </section>

        <section className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-6">
          <div>
            <h2 className="text-[15px] font-semibold text-zinc-900">Creative Defaults</h2>
            <p className="mt-0.5 text-[12px] text-zinc-500">
              Default quality and engine selection for new generations.
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-zinc-700">
              Default render resolution
            </label>
            <SelectField
              value={defaultResolution}
              onChange={(e) => setDefaultResolution(e.target.value)}
            >
              <option value="4K Ultra">4K Ultra (Editorial & Print)</option>
              <option value="2K Studio">2K Studio (E-Commerce)</option>
              <option value="1K Preview">1K Preview (Fast Draft)</option>
            </SelectField>
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-zinc-700">
              Engine routing mode
            </label>
            <SelectField
              value={routingMode}
              onChange={(e) => setRoutingMode(e.target.value)}
            >
              <option value="Automatic">Automatic (Best fit per garment)</option>
              <option value="Manual">Manual engine selection</option>
            </SelectField>
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-zinc-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-white">
              <ShoppingBag className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="text-[15px] font-semibold text-zinc-900">Shopify Store Connector</h2>
              <p className="text-[12px] text-zinc-500">
                Import product flat-lays into Creation Engine and push generated shoots back to Shopify.
              </p>
            </div>
          </div>
          {shopifyConn.connected && (
            <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-700">
              <Check className="h-3.5 w-3.5" />
              Connected · {shopifyConn.shopName || shopifyConn.shopDomain}
            </span>
          )}
        </div>

        {shopifyConn.connected ? (
          <div className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 sm:flex-row sm:items-center">
            <div className="space-y-0.5 text-[12px]">
              <div className="font-medium text-zinc-900">{shopifyConn.shopDomain}</div>
              <div className="font-mono text-[11px] text-zinc-500">
                Admin Token: {shopifyConn.tokenMasked || 'shpat_••••'}
              </div>
            </div>
            <button
              type="button"
              disabled={shopifyBusy}
              onClick={async () => {
                setShopifyBusy(true);
                try {
                  await disconnectShopifyStoreServerFn({
                    data: {
                      accessToken: tokenStorage.getAccessToken() || undefined,
                      userId: user?.id,
                    },
                  });
                  setShopifyConn({ connected: false });
                  setShopTokenInput('');
                  toast.success('Shopify store disconnected.');
                } finally {
                  setShopifyBusy(false);
                }
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-4 text-xs font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-60"
            >
              <Unplug className="h-3.5 w-3.5" /> Disconnect
            </button>
          </div>
        ) : (
          <form
            className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!shopDomainInput.trim() || !shopTokenInput.trim()) {
                toast.error('Enter both your *.myshopify.com domain and Admin API token.');
                return;
              }
              setShopifyBusy(true);
              try {
                const res = await connectShopifyStoreServerFn({
                  data: {
                    accessToken: tokenStorage.getAccessToken() || undefined,
                    userId: user?.id,
                    shopDomain: shopDomainInput.trim(),
                    adminAccessToken: shopTokenInput.trim(),
                  },
                });
                if (!res.ok) {
                  toast.error(res.error || 'Could not connect Shopify store.');
                  return;
                }
                setShopifyConn(res.connection);
                setShopTokenInput('');
                toast.success(`Connected to ${res.connection.shopName || res.connection.shopDomain}!`);
              } catch {
                toast.error('Failed to verify Shopify credentials.');
              } finally {
                setShopifyBusy(false);
              }
            }}
          >
            <div>
              <label className="mb-1 block text-[11px] font-medium text-zinc-700">
                Store Domain
              </label>
              <input
                type="text"
                value={shopDomainInput}
                onChange={(e) => setShopDomainInput(e.target.value)}
                placeholder="your-brand.myshopify.com"
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-[13px] text-zinc-900 outline-none focus:border-zinc-900 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-zinc-700">
                Admin API Access Token
              </label>
              <div className="relative">
                <input
                  type={showShopToken ? 'text' : 'password'}
                  value={shopTokenInput}
                  onChange={(e) => setShopTokenInput(e.target.value)}
                  placeholder="shpat_..."
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 pr-9 pl-3 text-[13px] text-zinc-900 outline-none focus:border-zinc-900 focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowShopToken((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
                >
                  {showShopToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="flex flex-col justify-between gap-2 sm:col-span-2 sm:flex-row sm:items-center">
              <p className="text-[11px] text-zinc-500">
                In Shopify Admin: <strong>Settings → Apps → Develop apps</strong> → enable{' '}
                <code>read_products</code> &amp; <code>write_products</code>.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={shopifyBusy}
                  onClick={async () => {
                    setShopifyBusy(true);
                    try {
                      const res = await connectDemoShopifyStoreServerFn({
                        data: {
                          accessToken: tokenStorage.getAccessToken() || undefined,
                          userId: user?.id,
                        },
                      });
                      if (!res.ok) {
                        toast.error(res.error || 'Could not connect Demo Shopify store.');
                        return;
                      }
                      setShopifyConn(res.connection);
                      toast.success('Connected to ATELIER Demo Shopify Store (Sandbox)!');
                    } finally {
                      setShopifyBusy(false);
                    }
                  }}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-4 text-xs font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-60"
                >
                  Connect Demo Store
                </button>
                <button
                  type="submit"
                  disabled={shopifyBusy}
                  className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-zinc-900 px-5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
                >
                  {shopifyBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShoppingBag className="h-3.5 w-3.5" />}
                  Verify &amp; Connect
                </button>
              </div>
            </div>
          </form>
        )}
      </section>

      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50/40 p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-[15px] font-semibold text-rose-950">Delete Account &amp; Data</h2>
          <p className="mt-0.5 text-[12px] text-rose-800/80">
            Permanently removes your profile, stored garment/render files, and Supabase Auth account.
          </p>
        </div>
        <button
          type="button"
          disabled={deletingAccount}
          onClick={async () => {
            if (
              typeof window !== 'undefined' &&
              !window.confirm('Permanently delete your ATELIER account and all stored assets? This cannot be undone.')
            ) {
              return;
            }
            const accessToken = tokenStorage.getAccessToken();
            if (!accessToken) {
              toast.error('Please sign in again before deleting your account.');
              return;
            }
            setDeletingAccount(true);
            try {
              const res = await deleteAccountServerFn({ data: { accessToken } });
              if (!res.ok) {
                toast.error(
                  'error' in res && res.error
                    ? res.error
                    : 'Could not complete full account deletion.'
                );
                return;
              }
              await authService.logout();
              toast.success('Account deleted.');
              void navigate({ to: '/' });
            } catch {
              toast.error('Failed to delete account.');
            } finally {
              setDeletingAccount(false);
            }
          }}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-rose-300 bg-white px-5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
        >
          {deletingAccount ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Trash2 className="h-3.5 w-3.5" />
          )}
          Delete Account
        </button>
      </section>
    </div>
  );
}
