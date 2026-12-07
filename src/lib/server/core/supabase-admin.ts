export interface SupabaseServerConfig {
  url: string;
  key: string;
  anonKey?: string;
  isServiceRole: boolean;
}

export interface VerifiedSupabaseUser {
  id: string;
  email: string;
}

/**
 * Resolves Supabase REST/Auth configuration from server environment variables.
 */
export function getSupabaseServerConfig(): SupabaseServerConfig | null {
  const url = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL)?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const anonKey = (process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY)?.trim();
  if (!url || (!serviceKey && !anonKey)) return null;
  return {
    url: url.replace(/\/$/, ''),
    key: serviceKey || anonKey!,
    anonKey,
    isServiceRole: Boolean(serviceKey),
  };
}

/**
 * Returns the normalized allowlist of owner admin email addresses.
 */
export function getAllowedAdminEmails(): string[] {
  const rawAllowlist = (
    process.env.ADMIN_OWNER_EMAIL ||
    process.env.VITE_ADMIN_EMAIL ||
    ''
  ).trim();
  if (!rawAllowlist) return [];
  return rawAllowlist
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Checks whether an email address is configured in the server owner allowlist.
 */
export function isAllowedAdminEmail(email?: string | null): boolean {
  const normalized = (email || '').trim().toLowerCase();
  if (!normalized) return false;
  return getAllowedAdminEmails().includes(normalized);
}

/**
 * Executes a typed request against the Supabase PostgREST API.
 */
export async function supabaseRest<T = unknown>(
  path: string,
  options: RequestInit & { accessToken?: string } = {}
): Promise<{ ok: boolean; status: number; data?: T; error?: string }> {
  const cfg = getSupabaseServerConfig();
  if (!cfg) {
    return { ok: false, status: 0, error: 'SUPABASE_NOT_CONFIGURED' };
  }

  const { accessToken, headers, ...restOptions } = options;
  const authBearer = cfg.isServiceRole ? cfg.key : accessToken || cfg.key;

  try {
    const resp = await fetch(`${cfg.url}/rest/v1/${path}`, {
      ...restOptions,
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${authBearer}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
        ...(headers || {}),
      },
    });
    const text = await resp.text();
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = text;
    }
    if (!resp.ok) {
      return {
        ok: false,
        status: resp.status,
        error:
          typeof parsed === 'object' && parsed && 'message' in parsed
            ? String((parsed as { message: unknown }).message)
            : `HTTP ${resp.status}`,
      };
    }
    return { ok: true, status: resp.status, data: parsed as T };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err instanceof Error ? err.message : 'Supabase REST request failed',
    };
  }
}

/**
 * Verifies a Supabase JWT access token against `/auth/v1/user`.
 */
export async function verifySupabaseAccessToken(
  accessToken?: string | null
): Promise<VerifiedSupabaseUser | null> {
  const token = (accessToken || '').trim();
  const cfg = getSupabaseServerConfig();
  if (!token || !cfg) return null;

  try {
    const resp = await fetch(`${cfg.url}/auth/v1/user`, {
      headers: {
        apikey: cfg.anonKey || cfg.key,
        Authorization: `Bearer ${token}`,
      },
    });
    if (!resp.ok) return null;
    const user = (await resp.json()) as { id?: string; email?: string };
    if (!user.id || !user.email) return null;
    return { id: user.id, email: user.email.trim().toLowerCase() };
  } catch {
    return null;
  }
}

/**
 * Validates that a request originates from an authenticated owner admin.
 * When Supabase is configured, a valid Bearer accessToken belonging to an allowlisted owner is required.
 */
export async function requireAdminSession(params: {
  adminEmail?: string;
  accessToken?: string;
}): Promise<
  | { ok: true; email: string; userId?: string }
  | { ok: false; error: string }
> {
  const email = (params.adminEmail || '').trim().toLowerCase();
  if (!isAllowedAdminEmail(email)) {
    return { ok: false, error: 'Unauthorized admin owner' };
  }

  const cfg = getSupabaseServerConfig();
  if (cfg) {
    const verified = await verifySupabaseAccessToken(params.accessToken);
    if (!verified) {
      return { ok: false, error: 'Invalid or expired admin session token' };
    }
    if (verified.email !== email || !isAllowedAdminEmail(verified.email)) {
      return { ok: false, error: 'Admin session token does not match owner allowlist' };
    }
    return { ok: true, email: verified.email, userId: verified.id };
  }

  return { ok: true, email };
}
