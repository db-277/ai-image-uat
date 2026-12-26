import { useCallback, useEffect, useState } from 'react';
import { Copy, Check, Loader2, ShieldCheck, ShieldOff, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';

interface VerifiedTotpFactor {
  id: string;
  friendly_name?: string;
  created_at?: string;
}

interface PendingEnrollment {
  factorId: string;
  qrCode: string;
  secret: string;
}

export function TwoFactorCard() {
  const [loading, setLoading] = useState(true);
  const [factors, setFactors] = useState<VerifiedTotpFactor[]>([]);
  const [pending, setPending] = useState<PendingEnrollment | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);

  const loadFactors = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) {
        setFactors([]);
      } else {
        setFactors((data?.totp || []).filter((f) => f.status === 'verified'));
      }
    } catch {
      setFactors([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFactors();
  }, [loadFactors]);

  const handleStartEnroll = async () => {
    if (!supabase) return;
    setBusy(true);
    try {
      // Remove any stale unverified TOTP factors before starting fresh enrollment
      const existing = await supabase.auth.mfa.listFactors();
      const stale = (existing.data?.totp || []).filter((f) => f.status !== 'verified');
      for (const f of stale) {
        await supabase.auth.mfa.unenroll({ factorId: f.id }).catch(() => undefined);
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'ATELIER Authenticator',
      });
      if (error || !data) {
        toast.error(error?.message || 'Could not start 2FA setup. Please sign in again.');
        return;
      }
      setPending({
        factorId: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
      });
      setCode('');
    } catch {
      toast.error('Unable to start 2FA setup.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !pending) return;
    const clean = code.replace(/\D/g, '');
    if (clean.length !== 6) {
      toast.error('Enter the 6-digit code from your authenticator app.');
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: pending.factorId,
        code: clean,
      });
      if (error) {
        toast.error(error.message || 'Invalid verification code. Please try again.');
        return;
      }
      toast.success('Two-factor authentication is now enabled!');
      setPending(null);
      setCode('');
      await loadFactors();
    } catch {
      toast.error('Could not verify code. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelEnroll = async () => {
    if (!supabase || !pending) return;
    setBusy(true);
    try {
      await supabase.auth.mfa.unenroll({ factorId: pending.factorId }).catch(() => undefined);
      setPending(null);
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  const handleDisableFactor = async (factorId: string) => {
    if (!supabase) return;
    if (
      typeof window !== 'undefined' &&
      !window.confirm('Disable two-factor authentication on your account? Your account will be less secure.')
    ) {
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.mfa.unenroll({ factorId });
      if (error) {
        toast.error(error.message || 'Could not disable 2FA.');
        return;
      }
      toast.success('Two-factor authentication disabled.');
      await loadFactors();
    } catch {
      toast.error('Unable to disable 2FA.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopySecret = async () => {
    if (!pending?.secret) return;
    try {
      await navigator.clipboard.writeText(pending.secret);
      setCopiedSecret(true);
      setTimeout(() => setCopiedSecret(false), 2000);
    } catch {
      toast.error('Could not copy secret key.');
    }
  };

  const isEnabled = factors.length > 0;

  return (
    <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
              isEnabled
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-zinc-200 bg-zinc-50 text-zinc-600'
            }`}
          >
            {isEnabled ? <ShieldCheck className="h-4.5 w-4.5" /> : <Smartphone className="h-4.5 w-4.5" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-semibold text-zinc-900">
                Two-Factor Authentication (2FA)
              </h2>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider ${
                  isEnabled
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-zinc-100 text-zinc-600'
                }`}
              >
                {loading ? 'Checking' : isEnabled ? 'Enabled' : 'Off'}
              </span>
            </div>
            <p className="mt-0.5 text-[12px] text-zinc-500">
              Protect your account with a 6-digit code from Google Authenticator, Authy, or 1Password when signing in.
            </p>
          </div>
        </div>

        {!loading && isSupabaseConfigured && !isEnabled && !pending && (
          <button
            type="button"
            disabled={busy}
            onClick={handleStartEnroll}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
            Enable 2FA
          </button>
        )}
      </div>

      {!isSupabaseConfigured ? (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-xs text-zinc-600">
          Authenticator 2FA requires an active Supabase Auth connection.
        </div>
      ) : loading ? (
        <div className="flex items-center gap-2 text-xs text-zinc-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Checking 2FA status...
        </div>
      ) : pending ? (
        <form
          onSubmit={handleVerifyEnroll}
          className="space-y-4 rounded-xl border border-zinc-200 bg-zinc-50 p-4"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="shrink-0 rounded-xl border border-zinc-200 bg-white p-2">
              <img
                src={pending.qrCode}
                alt="Scan QR code with your authenticator app"
                className="h-36 w-36"
              />
            </div>
            <div className="space-y-2.5">
              <p className="text-[13px] font-medium text-zinc-900">
                1. Scan this QR code in your authenticator app
              </p>
              <p className="text-[12px] text-zinc-500">
                Can&apos;t scan? Enter this setup key manually:
              </p>
              <div className="flex items-center gap-2">
                <code className="break-all rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-mono text-[11px] text-zinc-800">
                  {pending.secret}
                </code>
                <button
                  type="button"
                  onClick={handleCopySecret}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100"
                >
                  {copiedSecret ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedSecret ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          </div>

          <div className="border-t border-zinc-200 pt-4">
            <label className="mb-1.5 block text-[12px] font-medium text-zinc-700">
              2. Enter the 6-digit code from your app to activate
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-36 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-center font-mono text-sm tracking-[0.25em] text-zinc-900 focus:border-zinc-900 focus:outline-none"
                required
              />
              <button
                type="submit"
                disabled={busy || code.length !== 6}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Verify &amp; Activate
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleCancelEnroll}
                className="rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      ) : isEnabled ? (
        <div className="space-y-2">
          {factors.map((f) => (
            <div
              key={f.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/50 px-4 py-3"
            >
              <div>
                <div className="text-[13px] font-medium text-emerald-950">
                  {f.friendly_name || 'Authenticator App'}
                </div>
                <div className="text-[11px] text-emerald-800/80">
                  Verified TOTP factor
                  {f.created_at ? ` · Added ${new Date(f.created_at).toLocaleDateString()}` : ''}
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDisableFactor(f.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              >
                <ShieldOff className="h-3.5 w-3.5" />
                Disable 2FA
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
