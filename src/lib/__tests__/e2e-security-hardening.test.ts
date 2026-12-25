import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { verifyTurnstileToken } from '../server/core/turnstile';

describe('End-to-End Security Hardening (D-04, D-07, F-18, Bot Protection)', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('[Turnstile] fails closed when TURNSTILE_SECRET_KEY is configured and token is missing or invalid', async () => {
    delete process.env.TURNSTILE_SECRET_KEY;
    const unconfigured = await verifyTurnstileToken(undefined);
    expect(unconfigured.ok).toBe(true);
    expect(unconfigured.reason).toBe('TURNSTILE_NOT_CONFIGURED');

    process.env.TURNSTILE_SECRET_KEY = 'secret-test-key';
    const missing = await verifyTurnstileToken('');
    expect(missing.ok).toBe(false);

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ success: false }), { status: 200 })
    );
    const failed = await verifyTurnstileToken('bad-token', '1.2.3.4');
    expect(failed.ok).toBe(false);

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true }), { status: 200 })
    );
    const passed = await verifyTurnstileToken('valid-token', '1.2.3.4');
    expect(passed.ok).toBe(true);
  });

  it('[F-18] enforces Content-Security-Policy (not Report-Only) with object-src none and frame-ancestors none', () => {
    const headersPath = resolve(process.cwd(), 'public/_headers');
    const content = readFileSync(headersPath, 'utf8');
    expect(content).toContain('Content-Security-Policy:');
    expect(content).not.toContain('Content-Security-Policy-Report-Only:');
    expect(content).toContain("object-src 'none'");
    expect(content).toContain("frame-ancestors 'none'");
    expect(content).toContain('https://challenges.cloudflare.com');
  });

  it('[D-04 / N-4] migration revokes UPDATE/DELETE on audit_logs & credit_ledger_entries and adds SHA-256 chain trigger', () => {
    const sqlPath = resolve(
      process.cwd(),
      'supabase/migrations/202612250001_e2e_security_hardening.sql'
    );
    const sql = readFileSync(sqlPath, 'utf8');
    expect(sql).toContain('REVOKE UPDATE, DELETE ON public.audit_logs FROM anon, authenticated;');
    expect(sql).toContain('REVOKE UPDATE, DELETE ON public.credit_ledger_entries FROM anon, authenticated;');
    expect(sql).toContain('chain_audit_log_hash');
    expect(sql).toContain("'sha256'");
    expect(sql).toContain('purge_expired_rate_limit_buckets');
  });
});
