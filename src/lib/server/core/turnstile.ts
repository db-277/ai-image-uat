/**
 * Cloudflare Turnstile server-side bot verification helper.
 * Fails closed whenever TURNSTILE_SECRET_KEY is configured.
 */

export interface TurnstileVerifyResult {
  ok: boolean;
  reason?: string;
}

export async function verifyTurnstileToken(
  token?: string | null,
  remoteIp?: string | null
): Promise<TurnstileVerifyResult> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) {
    return { ok: true, reason: 'TURNSTILE_NOT_CONFIGURED' };
  }

  const trimmed = (token || '').trim();
  if (!trimmed) {
    return { ok: false, reason: 'Bot verification challenge is required.' };
  }

  try {
    const body = new URLSearchParams();
    body.set('secret', secret);
    body.set('response', trimmed);
    if (remoteIp?.trim()) {
      body.set('remoteip', remoteIp.trim());
    }

    const resp = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal: AbortSignal.timeout(6000),
      body: body.toString(),
    });

    if (!resp.ok) {
      return { ok: false, reason: 'Bot verification service unavailable.' };
    }

    const json = (await resp.json()) as { success?: boolean };
    if (!json.success) {
      return { ok: false, reason: 'Bot verification failed. Please retry.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: 'Bot verification timed out.' };
  }
}
