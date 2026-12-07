import { afterEach, describe, expect, it } from 'vitest';
import {
  getAllowedAdminEmails,
  isAllowedAdminEmail,
  requireAdminSession,
  supabaseRest,
} from '../server/core/supabase-admin';

describe('Server Core Auth & Supabase Helpers', () => {
  const originalAdminOwner = process.env.ADMIN_OWNER_EMAIL;
  const originalViteAdmin = process.env.VITE_ADMIN_EMAIL;
  const originalSbUrl = process.env.VITE_SUPABASE_URL;
  const originalSbAnon = process.env.VITE_SUPABASE_ANON_KEY;
  const originalSbService = process.env.SUPABASE_SERVICE_ROLE_KEY;

  afterEach(() => {
    process.env.ADMIN_OWNER_EMAIL = originalAdminOwner;
    process.env.VITE_ADMIN_EMAIL = originalViteAdmin;
    process.env.VITE_SUPABASE_URL = originalSbUrl;
    process.env.VITE_SUPABASE_ANON_KEY = originalSbAnon;
    process.env.SUPABASE_SERVICE_ROLE_KEY = originalSbService;
  });

  it('parses allowlisted admin emails case-insensitively', () => {
    process.env.ADMIN_OWNER_EMAIL = 'Admin@Atelier.com, owner2@atelier.com ';
    expect(getAllowedAdminEmails()).toEqual(['admin@atelier.com', 'owner2@atelier.com']);
    expect(isAllowedAdminEmail('ADMIN@ATELIER.COM')).toBe(true);
    expect(isAllowedAdminEmail('user@example.com')).toBe(false);
    expect(isAllowedAdminEmail('')).toBe(false);
  });

  it('rejects non-allowlisted emails in requireAdminSession', async () => {
    process.env.ADMIN_OWNER_EMAIL = 'admin@atelier.com';
    const res = await requireAdminSession({ adminEmail: 'attacker@example.com' });
    expect(res.ok).toBe(false);
  });

  it('requires a valid bearer token when Supabase is configured', async () => {
    process.env.ADMIN_OWNER_EMAIL = 'admin@atelier.com';
    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co';
    process.env.VITE_SUPABASE_ANON_KEY = 'anon-key';
    const res = await requireAdminSession({ adminEmail: 'admin@atelier.com' });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain('Invalid or expired');
    }
  });

  it('returns SUPABASE_NOT_CONFIGURED cleanly when env vars are absent', async () => {
    delete process.env.VITE_SUPABASE_URL;
    delete process.env.SUPABASE_URL;
    delete process.env.VITE_SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    const res = await supabaseRest('subscription_plans?select=*');
    expect(res.ok).toBe(false);
    expect(res.error).toBe('SUPABASE_NOT_CONFIGURED');
  });

  it('denies cross-account admin escalation when verified JWT email differs from allowlist', async () => {
    process.env.ADMIN_OWNER_EMAIL = 'admin@atelier.com';
    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co';
    process.env.VITE_SUPABASE_ANON_KEY = 'anon-key';

    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ id: 'usr-2', email: 'other-user@example.com' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    try {
      const res = await requireAdminSession({
        adminEmail: 'admin@atelier.com',
        accessToken: 'forged-or-other-user-jwt',
      });
      expect(res.ok).toBe(false);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
