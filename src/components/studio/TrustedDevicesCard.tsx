import { useCallback, useEffect, useState } from 'react';
import { Laptop, Loader2, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { tokenStorage } from '../../lib/api/client';
import {
  listTrustedDevicesServerFn,
  revokeTrustedDeviceServerFn,
  type TrustedDeviceSummary,
} from '../../lib/server/trusted-devices';
import {
  clearStoredTrustedDeviceToken,
  getBrowserDeviceLabel,
  getStoredTrustedDeviceToken,
  setStoredTrustedDeviceToken,
} from '../../lib/trusted-device';
import { trustCurrentDeviceServerFn } from '../../lib/server/trusted-devices';

function daysRemaining(expiresAt: string): number {
  const diff = new Date(expiresAt).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (24 * 60 * 60 * 1000)));
}

export function TrustedDevicesCard() {
  const [loading, setLoading] = useState(true);
  const [devices, setDevices] = useState<TrustedDeviceSummary[]>([]);
  const [busy, setBusy] = useState(false);

  const loadDevices = useCallback(async () => {
    const accessToken = tokenStorage.getAccessToken();
    if (!accessToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await listTrustedDevicesServerFn({
        data: {
          accessToken,
          currentDeviceToken: getStoredTrustedDeviceToken(),
        },
      });
      setDevices(res.ok ? res.devices : []);
    } catch {
      setDevices([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDevices();
  }, [loadDevices]);

  const currentDevice = devices.find((d) => d.isCurrent);

  const handleTrustThisDevice = async () => {
    const accessToken = tokenStorage.getAccessToken();
    if (!accessToken) {
      toast.error('Please sign in again to trust this device.');
      return;
    }
    setBusy(true);
    try {
      const res = await trustCurrentDeviceServerFn({
        data: { accessToken, deviceLabel: getBrowserDeviceLabel() },
      });
      if (res.ok && res.deviceToken) {
        setStoredTrustedDeviceToken(res.deviceToken);
        toast.success('This device is now trusted for 60 days.');
        await loadDevices();
      } else {
        toast.error(res.error || 'Could not trust this device.');
      }
    } catch {
      toast.error('Could not trust this device.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async (device: TrustedDeviceSummary) => {
    const accessToken = tokenStorage.getAccessToken();
    if (!accessToken) return;
    setBusy(true);
    try {
      const res = await revokeTrustedDeviceServerFn({
        data: { accessToken, deviceId: device.id },
      });
      if (res.ok) {
        if (device.isCurrent) clearStoredTrustedDeviceToken();
        toast.success(`Revoked trust for ${device.deviceLabel}.`);
        await loadDevices();
      } else {
        toast.error(res.error || 'Could not revoke device.');
      }
    } catch {
      toast.error('Could not revoke device.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeAll = async () => {
    const accessToken = tokenStorage.getAccessToken();
    if (!accessToken) return;
    if (
      typeof window !== 'undefined' &&
      !window.confirm('Revoke all trusted devices? You will need an email OTP on your next login everywhere.')
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await revokeTrustedDeviceServerFn({
        data: { accessToken, revokeAll: true },
      });
      if (res.ok) {
        clearStoredTrustedDeviceToken();
        toast.success('All trusted devices revoked.');
        await loadDevices();
      } else {
        toast.error(res.error || 'Could not revoke trusted devices.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
              currentDevice
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-zinc-200 bg-zinc-50 text-zinc-600'
            }`}
          >
            <ShieldCheck className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-semibold text-zinc-900">
                Email OTP &amp; Trusted Devices
              </h2>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider ${
                  currentDevice
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {loading
                  ? 'Checking'
                  : currentDevice
                    ? `Trusted · ${daysRemaining(currentDevice.expiresAt)}d left`
                    : 'Untrusted'}
              </span>
            </div>
            <p className="mt-0.5 text-[12px] text-zinc-500">
              Trusted devices stay signed in without an email OTP for 60 days. Untrusted devices require a 6-digit email OTP on every login.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!loading && !currentDevice && (
            <button
              type="button"
              disabled={busy}
              onClick={handleTrustThisDevice}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
              Trust this device (60d)
            </button>
          )}
          {!loading && devices.length > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={handleRevokeAll}
              className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
            >
              Revoke All
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-xs text-zinc-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Loading trusted devices...
        </div>
      ) : devices.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-xs text-zinc-600">
          No trusted devices yet. You will be asked for a 6-digit email OTP on every login until you trust a device.
        </div>
      ) : (
        <div className="space-y-2">
          {devices.map((d) => (
            <div
              key={d.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3"
            >
              <div className="flex items-center gap-3">
                <Laptop className="h-4 w-4 shrink-0 text-zinc-500" />
                <div>
                  <div className="flex items-center gap-2 text-[13px] font-medium text-zinc-900">
                    {d.deviceLabel}
                    {d.isCurrent && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-800">
                        This device
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    Expires in {daysRemaining(d.expiresAt)} days · Last used{' '}
                    {new Date(d.lastUsedAt).toLocaleDateString()}
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleRevoke(d)}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Revoke
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
