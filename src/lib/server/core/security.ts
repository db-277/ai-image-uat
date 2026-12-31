import { getSupabaseServerConfig, supabaseRest } from './supabase-admin';

export const MAX_IMAGE_BYTES = 20 * 1024 * 1024; // 20 MB
export const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const ALLOWED_UPSTREAM_HOSTS = new Set([
  'generativelanguage.googleapis.com',
]);

/**
 * Validates that an outbound server URL targets an approved upstream host over HTTPS
 * and never points at private, loopback, or link-local addresses.
 */
export function assertSafeUpstreamUrl(rawUrl: string): URL {
  const url = new URL(rawUrl);
  if (url.protocol !== 'https:') {
    throw new Error(`Blocked non-HTTPS upstream protocol: ${url.protocol}`);
  }
  const host = url.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    throw new Error(`Blocked private/loopback upstream host: ${host}`);
  }
  if (!ALLOWED_UPSTREAM_HOSTS.has(host)) {
    throw new Error(`Upstream host not in allowlist: ${host}`);
  }
  return url;
}

export function matchesImageSignature(bytes: Uint8Array, mimeType: string): boolean {
  if (bytes.length < 12) return false;
  if (mimeType === 'image/png') {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    );
  }
  if (mimeType === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}

/**
 * Parses and validates a base64 image data URL by MIME allowlist, decoded byte size,
 * and file magic-byte signature.
 */
export function parseValidatedImageDataUrl(
  dataUrl?: string
): { mimeType: string; data: string; byteLength: number } | undefined {
  if (!dataUrl) return undefined;
  const match = dataUrl.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    throw new Error('Invalid image data URL format.');
  }
  const mimeType = match[1].toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    throw new Error(`Unsupported image MIME type: ${mimeType}`);
  }

  const base64 = match[2];
  const estimatedBytes = Math.floor((base64.length * 3) / 4);
  if (estimatedBytes > MAX_IMAGE_BYTES) {
    throw new Error('Uploaded image exceeds the 20 MB maximum limit.');
  }

  const binary = atob(base64.slice(0, 64));
  const headBytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    headBytes[i] = binary.charCodeAt(i);
  }
  if (!matchesImageSignature(headBytes, mimeType)) {
    throw new Error(`Image file signature does not match declared MIME type (${mimeType}).`);
  }

  return { mimeType, data: base64, byteLength: estimatedBytes };
}

/**
 * Validates provider-returned image base64 payloads before returning them to clients.
 */
export function validateProviderImageOutput(
  mimeType: string,
  base64Data?: string
): string | null {
  if (!base64Data) return null;
  const normalizedMime = mimeType.toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TYPES.has(normalizedMime)) {
    return null;
  }
  const estimatedBytes = Math.floor((base64Data.length * 3) / 4);
  if (estimatedBytes <= 0 || estimatedBytes > MAX_IMAGE_BYTES) {
    return null;
  }
  return `data:${normalizedMime};base64,${base64Data}`;
}

const rateBuckets = new Map<string, number[]>();
const activeConcurrency = new Map<string, number>();

/**
 * Sliding-window in-process rate limiter keyed by scope + actor identifier.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const timestamps = (rateBuckets.get(key) || []).filter((t) => t > cutoff);
  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] || now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateBuckets.set(key, timestamps);
    return { allowed: false, retryAfterSeconds };
  }
  timestamps.push(now);
  rateBuckets.set(key, timestamps);
  return { allowed: true, retryAfterSeconds: 0 };
}

/**
 * Global edge-safe rate limiter backed by Supabase Postgres when configured,
 * with fast in-memory pre-check on the current Worker isolate.
 */
export async function checkDistributedRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const local = checkRateLimit(key, maxRequests, windowMs);
  if (!local.allowed) return local;

  const cfg = getSupabaseServerConfig();
  if (!cfg) return local;

  try {
    const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
    const res = await supabaseRest<Array<{ allowed: boolean; retry_after_seconds: number }>>(
      'rpc/check_distributed_rate_limit',
      {
        method: 'POST',
        body: JSON.stringify({
          p_key: key,
          p_max_requests: maxRequests,
          p_window_seconds: windowSeconds,
        }),
      }
    );
    const row = Array.isArray(res.data) ? res.data[0] : undefined;
    if (res.ok && row && typeof row.allowed === 'boolean') {
      return {
        allowed: row.allowed,
        retryAfterSeconds: row.retry_after_seconds || 0,
      };
    }
  } catch {
    // Fail open on transient DB errors; in-memory limiter still protects isolate
  }

  return local;
}

/**
 * Acquires a per-key concurrency slot and releases it when the callback completes.
 */
export async function withConcurrencyLimit<T>(
  key: string,
  maxConcurrent: number,
  fn: () => Promise<T>
): Promise<T> {
  const current = activeConcurrency.get(key) || 0;
  if (current >= maxConcurrent) {
    throw new Error('Too many concurrent requests in flight. Please wait for an active job to finish.');
  }
  activeConcurrency.set(key, current + 1);
  try {
    return await fn();
  } finally {
    const next = (activeConcurrency.get(key) || 1) - 1;
    if (next <= 0) {
      activeConcurrency.delete(key);
    } else {
      activeConcurrency.set(key, next);
    }
  }
}

export function resetSecurityLimitersForTests(): void {
  rateBuckets.clear();
  activeConcurrency.clear();
}
