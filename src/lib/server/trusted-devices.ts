import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import {
  getSupabaseServerConfig,
  supabaseRest,
  verifySupabaseAccessToken,
} from './core/supabase-admin';

const TRUST_DURATION_MS = 60 * 24 * 60 * 60 * 1000; // 60 days

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

function generateDeviceToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

const trustSchema = z.object({
  accessToken: z.string().min(10),
  deviceLabel: z.string().trim().min(1).max(120).optional(),
});

export const trustCurrentDeviceServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => trustSchema.parse(data))
  .handler(async ({ data }) => {
    const cfg = getSupabaseServerConfig();
    if (!cfg) return { ok: false as const, error: 'Database not configured.' };

    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) return { ok: false as const, error: 'Unauthorized.' };

    const deviceToken = generateDeviceToken();
    const tokenHash = await sha256Hex(deviceToken);
    const expiresAt = new Date(Date.now() + TRUST_DURATION_MS).toISOString();
    const deviceLabel = (data.deviceLabel || 'Web Browser').slice(0, 120);

    const res = await supabaseRest<Array<{ id: string; expires_at: string }>>('trusted_devices', {
      method: 'POST',
      body: JSON.stringify({
        user_id: verified.id,
        token_hash: tokenHash,
        device_label: deviceLabel,
        expires_at: expiresAt,
      }),
    });

    if (!res.ok) {
      return { ok: false as const, error: 'Failed to save trusted device.' };
    }

    const row = Array.isArray(res.data) ? res.data[0] : undefined;
    return {
      ok: true as const,
      deviceToken,
      deviceId: row?.id,
      expiresAt: row?.expires_at || expiresAt,
    };
  });

const checkSchema = z.object({
  accessToken: z.string().min(10),
  deviceToken: z.string().min(16).max(256).optional(),
});

export const checkTrustedDeviceServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => checkSchema.parse(data))
  .handler(async ({ data }) => {
    const cfg = getSupabaseServerConfig();
    if (!cfg || !data.deviceToken) return { trusted: false as const };

    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) return { trusted: false as const };

    const tokenHash = await sha256Hex(data.deviceToken);
    const nowIso = new Date().toISOString();
    const res = await supabaseRest<
      Array<{ id: string; expires_at: string; device_label: string }>
    >(
      `trusted_devices?user_id=eq.${encodeURIComponent(verified.id)}` +
        `&token_hash=eq.${encodeURIComponent(tokenHash)}` +
        `&revoked_at=is.null` +
        `&expires_at=gt.${encodeURIComponent(nowIso)}` +
        `&select=id,expires_at,device_label&limit=1`
    );

    const row = res.ok && Array.isArray(res.data) ? res.data[0] : undefined;
    if (!row) return { trusted: false as const };

    // Best-effort update of last_used_at
    await supabaseRest(`trusted_devices?id=eq.${encodeURIComponent(row.id)}&user_id=eq.${encodeURIComponent(verified.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ last_used_at: nowIso }),
    }).catch(() => undefined);

    return {
      trusted: true as const,
      deviceId: row.id,
      expiresAt: row.expires_at,
      deviceLabel: row.device_label,
    };
  });

const listSchema = z.object({
  accessToken: z.string().min(10),
  currentDeviceToken: z.string().optional(),
});

export interface TrustedDeviceSummary {
  id: string;
  deviceLabel: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export const listTrustedDevicesServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => listSchema.parse(data))
  .handler(async ({ data }): Promise<{ ok: boolean; devices: TrustedDeviceSummary[] }> => {
    const cfg = getSupabaseServerConfig();
    if (!cfg) return { ok: false, devices: [] };

    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) return { ok: false, devices: [] };

    const currentHash = data.currentDeviceToken
      ? await sha256Hex(data.currentDeviceToken)
      : null;
    const nowIso = new Date().toISOString();

    const res = await supabaseRest<
      Array<{
        id: string;
        token_hash: string;
        device_label: string;
        created_at: string;
        last_used_at: string;
        expires_at: string;
      }>
    >(
      `trusted_devices?user_id=eq.${encodeURIComponent(verified.id)}` +
        `&revoked_at=is.null` +
        `&expires_at=gt.${encodeURIComponent(nowIso)}` +
        `&select=id,token_hash,device_label,created_at,last_used_at,expires_at` +
        `&order=last_used_at.desc&limit=50`
    );

    if (!res.ok || !Array.isArray(res.data)) {
      return { ok: false, devices: [] };
    }

    return {
      ok: true,
      devices: res.data.map((r) => ({
        id: r.id,
        deviceLabel: r.device_label,
        createdAt: r.created_at,
        lastUsedAt: r.last_used_at,
        expiresAt: r.expires_at,
        isCurrent: Boolean(currentHash && r.token_hash === currentHash),
      })),
    };
  });

const revokeSchema = z.object({
  accessToken: z.string().min(10),
  deviceId: z.string().uuid().optional(),
  revokeAll: z.boolean().optional(),
});

export const revokeTrustedDeviceServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => revokeSchema.parse(data))
  .handler(async ({ data }) => {
    const cfg = getSupabaseServerConfig();
    if (!cfg) return { ok: false as const, error: 'Database not configured.' };

    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) return { ok: false as const, error: 'Unauthorized.' };

    const nowIso = new Date().toISOString();
    const filter = data.revokeAll
      ? `trusted_devices?user_id=eq.${encodeURIComponent(verified.id)}&revoked_at=is.null`
      : data.deviceId
        ? `trusted_devices?id=eq.${encodeURIComponent(data.deviceId)}&user_id=eq.${encodeURIComponent(verified.id)}`
        : null;

    if (!filter) {
      return { ok: false as const, error: 'Missing deviceId or revokeAll flag.' };
    }

    const res = await supabaseRest(filter, {
      method: 'PATCH',
      body: JSON.stringify({ revoked_at: nowIso }),
    });

    return res.ok ? { ok: true as const } : { ok: false as const, error: 'Failed to revoke device.' };
  });
