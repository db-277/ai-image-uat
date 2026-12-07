import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '../../stores/useAuthStore';
import { authService } from '../../lib/auth-service';
import { adminSupabase } from '../../lib/supabase';
import { formatIST } from '../../lib/time';

export const Route = createFileRoute('/admin/profile')({
  component: AdminProfilePage,
});

function AdminProfilePage() {
  const user = useAuthStore((s) => s.user);

  const [fullName, setFullName] = useState(user?.fullName || 'ATELIER Owner');
  const [brandName, setBrandName] = useState(user?.brandName || 'ATELIER Control Plane');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await authService.updateProfile({ fullName, brandName, isAdmin: true });
      if (!res.success) {
        toast.error(res.error || 'Could not update owner profile.');
        return;
      }
      toast.success('Owner profile updated.');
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
        isAdmin: true,
      });
      if (!res.success) {
        toast.error(res.error || 'Could not update password.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Owner password updated in Supabase Auth & audited.');
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleSignOut = async () => {
    await adminSupabase?.auth.signOut();
    useAuthStore.getState().logout();
    window.location.href = '/admin';
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
          OWNER PROFILE &amp; SECURITY
        </p>
        <h1 className="mt-1 font-serif text-3xl font-normal text-zinc-900">
          Admin Profile &amp; Password
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          View owner account details, update control plane display info, and rotate your Supabase Auth password.
        </p>
      </div>

      {/* Owner Status Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
          <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            OWNER EMAIL (LOCKED)
          </div>
          <div className="mt-1.5 truncate text-sm font-semibold text-zinc-900">
            {user?.email || 'admin@atelier.com'}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
          <div className="font-mono text-[10px] uppercase tracking-wider text-emerald-700">
            AUTHORIZATION
          </div>
          <div className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
            <ShieldCheck className="h-4 w-4" /> Single-Owner Verified
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
          <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            ACCOUNT CREATED (IST)
          </div>
          <div className="mt-1.5 text-xs font-mono text-zinc-700">
            {formatIST(user?.createdAt, { includeSeconds: false })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
        {/* Owner Profile Details */}
        <form
          onSubmit={handleSaveProfile}
          className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-6"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <UserCog className="h-4 w-4 text-zinc-500" />
              <div>
                <h2 className="text-[15px] font-semibold text-zinc-900">Owner Profile Details</h2>
                <p className="text-[12px] text-zinc-500">
                  Displayed in the Control Plane header and audit logs.
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Organization / Control Plane Label
                </label>
                <input
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    OWNER USER ID
                  </div>
                  <div
                    title={user?.id || ''}
                    className="mt-0.5 truncate font-mono text-[11px] text-zinc-700"
                  >
                    {user?.id || '—'}
                  </div>
                </div>
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    ADMIN LOGIN ID
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[11px] font-semibold text-zinc-900">
                    {user?.loginSessionId || '—'}
                  </div>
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
              {savingProfile ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              Save Owner Profile
            </button>
          </div>
        </form>

        {/* Change Owner Password */}
        <form
          onSubmit={handleChangePassword}
          className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-6"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-zinc-500" />
              <div>
                <h2 className="text-[15px] font-semibold text-zinc-900">Change Owner Password</h2>
                <p className="text-[12px] text-zinc-500">
                  Rotates your Supabase Auth password (min 8 characters).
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
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Current Password
              </label>
              <input
                type={showPasswords ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current owner password"
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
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
              <label className="mb-1 block text-xs font-medium text-zinc-700">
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
                <Lock className="h-3.5 w-3.5" />
              )}
              Update Owner Password
            </button>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-zinc-200 px-4 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
