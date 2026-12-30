import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { appendServerAuditLog, upsertServerUser } from './telemetry-store';
import {
  getSupabaseServerConfig,
  isAllowedAdminEmail,
  supabaseRest,
  verifySupabaseAccessToken,
} from './core/supabase-admin';
import { checkDistributedRateLimit } from './core/security';
import type { AuthResponse, User } from '../api/types';

interface StoredAccount {
  user: User;
  passwordSalt: string;
  passwordHash: string;
  pendingOtp?: string;
  otpExpiresAt?: number;
}

const globalStore = globalThis as typeof globalThis & {
  __atelierAuthUsers?: Map<string, StoredAccount>;
};

async function getUserStore(): Promise<Map<string, StoredAccount>> {
  if (!globalStore.__atelierAuthUsers) {
    globalStore.__atelierAuthUsers = new Map<string, StoredAccount>();
  }
  return globalStore.__atelierAuthUsers;
}

async function persistUserStore(): Promise<void> {
  // Supabase Auth is the durable identity store in Workers; local Map is used in unit tests.
}

const globalSecretHolder = globalThis as typeof globalThis & {
  __atelierRuntimeSecret?: string;
};

function getTokenSecret(): string {
  const configured =
    process.env.AUTH_TOKEN_SECRET?.trim() || process.env.SUPABASE_JWT_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('AUTH_TOKEN_SECRET is required in production.');
  }
  if (!globalSecretHolder.__atelierRuntimeSecret) {
    globalSecretHolder.__atelierRuntimeSecret = crypto.randomUUID() + crypto.randomUUID();
  }
  return globalSecretHolder.__atelierRuntimeSecret;
}

const isProduction = process.env.NODE_ENV === 'production';

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

async function hashPassword(password: string, saltHex?: string): Promise<{ salt: string; hash: string }> {
  const saltBytes = saltHex ? fromHex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes as BufferSource,
      iterations: 100_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return {
    salt: toHex(saltBytes),
    hash: toHex(new Uint8Array(derived)),
  };
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function signSessionToken(userId: string, email: string): Promise<string> {
  const payload = btoa(JSON.stringify({ sub: userId, email, iat: Date.now() }));
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(getTokenSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return `${payload}.${toHex(new Uint8Array(sig))}`;
}

function generateOtp(): string {
  const arr = crypto.getRandomValues(new Uint32Array(1));
  return String(100000 + (arr[0] % 900000));
}

const registerInputSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  fullName: z.string().min(2),
  brandName: z.string().optional(),
});

export const registerServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => registerInputSchema.parse(data))
  .handler(async ({ data }) => {
    const email = data.email.trim().toLowerCase();
    const rate = await checkDistributedRateLimit(`auth:register:${email}`, 8, 60_000);
    if (!rate.allowed) {
      return {
        success: false as const,
        error: `Too many attempts. Please wait ${rate.retryAfterSeconds}s before trying again.`,
      };
    }
    const store = await getUserStore();
    const existing = store.get(email);

    if (existing && existing.user.emailVerified) {
      return {
        success: false as const,
        error: 'An account with this email already exists. Please sign in.',
      };
    }

    const { salt, hash } = await hashPassword(data.password);
    const otp = generateOtp();
    const user: User = {
      id: existing?.user.id ?? `usr_${crypto.randomUUID()}`,
      email,
      fullName: data.fullName.trim(),
      brandName: data.brandName?.trim() || undefined,
      role: 'USER',
      creditBalance: 100,
      emailVerified: false,
      createdAt: existing?.user.createdAt ?? new Date().toISOString(),
    };

    store.set(email, {
      user,
      passwordSalt: salt,
      passwordHash: hash,
      pendingOtp: otp,
      otpExpiresAt: Date.now() + 10 * 60 * 1000,
    });
    await persistUserStore();

    return {
      success: true as const,
      requiresOtp: true,
      ...(isProduction ? {} : { devOtp: otp }),
      message: 'A 6-digit verification code has been generated.',
    };
  });

const verifyOtpInputSchema = z.object({
  email: z.string().email(),
  otp: z.string().length(6),
});

export const verifyOtpServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => verifyOtpInputSchema.parse(data))
  .handler(async ({ data }) => {
    const email = data.email.trim().toLowerCase();
    const rate = await checkDistributedRateLimit(`auth:verify_otp:${email}`, 8, 60_000);
    if (!rate.allowed) {
      return {
        success: false as const,
        error: `Too many attempts. Please wait ${rate.retryAfterSeconds}s before trying again.`,
      };
    }
    const store = await getUserStore();
    const record = store.get(email);

    if (!record || !record.pendingOtp) {
      return { success: false as const, error: 'No pending verification found for this email.' };
    }
    if (record.otpExpiresAt && Date.now() > record.otpExpiresAt) {
      return { success: false as const, error: 'Verification code has expired. Please resend.' };
    }
    if (!timingSafeEqual(record.pendingOtp, data.otp.trim())) {
      return { success: false as const, error: 'Invalid 6-digit verification code.' };
    }

    record.user = { ...record.user, emailVerified: true };
    record.pendingOtp = undefined;
    record.otpExpiresAt = undefined;
    store.set(email, record);
    await persistUserStore();

    const accessToken = await signSessionToken(record.user.id, record.user.email);
    const auth: AuthResponse = {
      accessToken,
      refreshToken: `ref_${crypto.randomUUID()}`,
      tokenType: 'Bearer',
      expiresIn: 86400,
      user: record.user,
    };

    return { success: true as const, auth };
  });

const resendOtpInputSchema = z.object({
  email: z.string().email(),
});

export const resendOtpServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => resendOtpInputSchema.parse(data))
  .handler(async ({ data }) => {
    const email = data.email.trim().toLowerCase();
    const rate = await checkDistributedRateLimit(`auth:resend_otp:${email}`, 8, 60_000);
    if (!rate.allowed) {
      return {
        success: false as const,
        error: `Too many attempts. Please wait ${rate.retryAfterSeconds}s before trying again.`,
      };
    }
    const store = await getUserStore();
    const record = store.get(email);

    if (!record) {
      return { success: false as const, error: 'No pending registration found for this email.' };
    }

    const otp = generateOtp();
    record.pendingOtp = otp;
    record.otpExpiresAt = Date.now() + 10 * 60 * 1000;
    store.set(email, record);
    await persistUserStore();

    return {
      success: true as const,
      ...(isProduction ? {} : { devOtp: otp }),
    };
  });

const loginInputSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const loginServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => loginInputSchema.parse(data))
  .handler(async ({ data }) => {
    const email = data.email.trim().toLowerCase();
    const rate = await checkDistributedRateLimit(`auth:login:${email}`, 8, 60_000);
    if (!rate.allowed) {
      return {
        success: false as const,
        error: `Too many attempts. Please wait ${rate.retryAfterSeconds}s before trying again.`,
      };
    }
    const store = await getUserStore();
    const record = store.get(email);

    if (!record) {
      return { success: false as const, error: 'Invalid email or password.' };
    }

    const { hash } = await hashPassword(data.password, record.passwordSalt);
    if (!timingSafeEqual(hash, record.passwordHash)) {
      return { success: false as const, error: 'Invalid email or password.' };
    }

    if (!record.user.emailVerified) {
      return {
        success: false as const,
        error: 'Please verify your email address before signing in.',
      };
    }

    const accessToken = await signSessionToken(record.user.id, record.user.email);
    const auth: AuthResponse = {
      accessToken,
      refreshToken: `ref_${crypto.randomUUID()}`,
      tokenType: 'Bearer',
      expiresIn: 86400,
      user: record.user,
    };

    return { success: true as const, auth };
  });

const forgotPasswordInputSchema = z.object({
  email: z.string().email(),
});

export const forgotPasswordServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => forgotPasswordInputSchema.parse(data))
  .handler(async ({ data }) => {
    const email = data.email.trim().toLowerCase();
    const cfg = getSupabaseServerConfig();
    if (cfg) {
      await fetch(`${cfg.url}/auth/v1/recover`, {
        method: 'POST',
        headers: {
          apikey: cfg.anonKey || cfg.key,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      }).catch(() => undefined);
    }
    return {
      success: true as const,
      message: 'If an account exists for that email, recovery instructions have been prepared.',
    };
  });

const issueLoginSessionSchema = z.object({
  userId: z.string().optional(),
  email: z.string().email().optional(),
  fullName: z.string().optional().default('Creator'),
  brandName: z.string().optional().default('ATELIER Studio'),
  role: z.enum(['USER', 'ADMIN']).default('USER'),
  accessToken: z.string().min(1, 'Verified session token is required.'),
});

/**
 * Generates a unique backend Login Session ID (USR-... or ADM-...) on every new login
 * strictly from a verified Supabase access token and persists it to server telemetry.
 */
export const issueLoginSessionIdServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => issueLoginSessionSchema.parse(data))
  .handler(async ({ data }) => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) {
      throw new Error('Unauthorized: invalid or expired session token.');
    }
    const resolvedUserId = verified.id;
    const resolvedEmail = verified.email;

    let isActiveAdmin = false;
    if (data.role === 'ADMIN') {
      const dbAdmin = await supabaseRest<Array<{ id: string; role?: string; status?: string }>>(
        `admin_users?email=eq.${encodeURIComponent(resolvedEmail)}&status=eq.active&select=id,role,status&limit=1`
      );
      const row = dbAdmin.ok && Array.isArray(dbAdmin.data) ? dbAdmin.data[0] : undefined;
      isActiveAdmin = Boolean(row && (!row.role || row.role === 'owner' || row.role === 'admin'));
    }

    const effectiveRole = data.role === 'ADMIN' && isActiveAdmin ? 'ADMIN' : 'USER';
    const prefix = effectiveRole === 'ADMIN' ? 'ADM' : 'USR';
    const rawId = crypto.randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase();
    const loginSessionId = `${prefix}-${rawId}`;
    const issuedAt = new Date().toISOString();

    await upsertServerUser({
      id: resolvedUserId,
      email: resolvedEmail,
      fullName: data.fullName.trim() || (effectiveRole === 'ADMIN' ? 'ATELIER Owner' : 'Creator'),
      brandName: data.brandName.trim() || (effectiveRole === 'ADMIN' ? 'ATELIER Admin' : 'ATELIER Studio'),
      status: 'active',
      plan: effectiveRole === 'ADMIN' ? 'Owner' : 'Studio',
      createdAt: issuedAt,
      lastLoginId: loginSessionId,
      lastLoginAt: issuedAt,
    });

    const traceId = `tr_${Date.now().toString(36)}`;
    const auditAction = effectiveRole === 'ADMIN' ? 'admin.login' : 'user.login';
    const auditReason = `Issued backend ${effectiveRole} login ID ${loginSessionId} for ${resolvedEmail}`;

    await appendServerAuditLog({
      id: `aud_${Date.now().toString(36)}_${rawId.slice(0, 4)}`,
      actorId: resolvedEmail,
      action: auditAction,
      entityType: 'login_session',
      entityId: loginSessionId,
      reason: auditReason,
      traceId,
      prevHash: 'server',
      hash: `h_${loginSessionId}`,
      createdAt: issuedAt,
    });

    const sbCfg = getSupabaseServerConfig();
    if (sbCfg) {
      await supabaseRest('audit_logs', {
        method: 'POST',
        body: JSON.stringify({
          actor_id: resolvedEmail,
          action: auditAction,
          entity_type: 'login_session',
          entity_id: loginSessionId,
          reason: auditReason,
          trace_id: traceId,
          prev_hash: 'server',
          hash: `h_${loginSessionId}`,
          created_at: issuedAt,
        }),
      }).catch(() => undefined);
    }

    return { loginSessionId, issuedAt };
  });

const deleteAccountSchema = z.object({
  accessToken: z.string().min(1),
});

/**
 * Deletes the authenticated user's profile, stored studio objects, local auth cache,
 * and Supabase Auth account (excluding locked owner admins).
 */
export const deleteAccountServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => deleteAccountSchema.parse(data))
  .handler(async ({ data }) => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) {
      return { ok: false as const, error: 'Invalid or expired session token.' };
    }
    if (isAllowedAdminEmail(verified.email)) {
      return { ok: false as const, error: 'Owner admin account cannot be self-deleted.' };
    }

    const cfg = getSupabaseServerConfig();
    const partialFailures: string[] = [];

    if (cfg?.isServiceRole) {
      // D-07: Paginate through ALL stored objects in each user bucket folder.
      for (const bucket of ['garments', 'renders', 'personas']) {
        try {
          let offset = 0;
          const PAGE_SIZE = 100;
          for (let page = 0; page < 50; page++) {
            const listResp = await fetch(`${cfg.url}/storage/v1/object/list/${bucket}`, {
              method: 'POST',
              signal: AbortSignal.timeout(10_000),
              headers: {
                apikey: cfg.key,
                Authorization: `Bearer ${cfg.key}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ prefix: `${verified.id}/`, limit: PAGE_SIZE, offset }),
            });
            if (!listResp.ok) {
              partialFailures.push(`storage:${bucket}:list`);
              break;
            }
            const items = (await listResp.json()) as Array<{ name?: string }>;
            if (!Array.isArray(items) || items.length === 0) break;

            const prefixes = items
              .map((i) => (i.name ? `${verified.id}/${i.name}` : ''))
              .filter(Boolean);
            if (prefixes.length > 0) {
              const delResp = await fetch(`${cfg.url}/storage/v1/object/${bucket}`, {
                method: 'DELETE',
                signal: AbortSignal.timeout(10_000),
                headers: {
                  apikey: cfg.key,
                  Authorization: `Bearer ${cfg.key}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({ prefixes }),
              });
              if (!delResp.ok) partialFailures.push(`storage:${bucket}:delete`);
            }
            if (items.length < PAGE_SIZE) break;
            offset += PAGE_SIZE;
          }
        } catch {
          partialFailures.push(`storage:${bucket}`);
        }
      }

      // D-07: Explicitly delete user-owned records across tables before removing auth user.
      for (const [label, path] of [
        ['social_integrations', `social_integrations?user_id=eq.${encodeURIComponent(verified.id)}`],
        ['generation_jobs', `generation_jobs?user_id=eq.${encodeURIComponent(verified.id)}`],
        ['generation_requests', `generation_requests?user_id=eq.${encodeURIComponent(verified.id)}`],
        ['profiles', `profiles?id=eq.${encodeURIComponent(verified.id)}`],
      ] as const) {
        const res = await supabaseRest(path, { method: 'DELETE' });
        if (!res.ok) partialFailures.push(label);
      }

      const authDel = await fetch(
        `${cfg.url}/auth/v1/admin/users/${encodeURIComponent(verified.id)}`,
        {
          method: 'DELETE',
          signal: AbortSignal.timeout(10_000),
          headers: {
            apikey: cfg.key,
            Authorization: `Bearer ${cfg.key}`,
          },
        }
      ).catch(() => null);
      if (!authDel?.ok) partialFailures.push('auth_user');
    }

    const store = await getUserStore();
    if (store.delete(verified.email)) {
      await persistUserStore();
    }

    // D-04 / D-07: Record deletion by user ID (not email) for privacy minimization.
    await appendServerAuditLog({
      id: `aud_${Date.now().toString(36)}`,
      actorId: verified.id,
      action: 'user.account.deleted',
      entityType: 'user',
      entityId: verified.id,
      reason:
        partialFailures.length > 0
          ? `Account deletion completed with partial failures: ${partialFailures.join(', ')}`
          : 'User account, records, and all studio storage objects deleted.',
      traceId: `tr_${Date.now().toString(36)}`,
      prevHash: 'server',
      hash: `h_del_${verified.id.slice(0, 8)}`,
      createdAt: new Date().toISOString(),
    });

    return {
      ok: partialFailures.length === 0,
      partialFailures,
    };
  });
