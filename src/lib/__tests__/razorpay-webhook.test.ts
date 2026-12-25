import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { processRazorpayWebhookPayload } from '../server/razorpay';

async function signPayload(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

describe('Razorpay Webhook Verification & Security', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('fails closed (503) when RAZORPAY_WEBHOOK_SECRET is missing', async () => {
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
    const res = await processRazorpayWebhookPayload({
      rawBody: '{}',
      signature: 'deadbeef',
    });
    expect(res.ok).toBe(false);
    expect(res.status).toBe(503);
  });

  it('rejects tampered or invalid HMAC signature (401)', async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = 'whsec_test_12345';
    const res = await processRazorpayWebhookPayload({
      rawBody: JSON.stringify({ event: 'payment.captured' }),
      signature: 'invalid_signature_hex',
    });
    expect(res.ok).toBe(false);
    expect(res.status).toBe(401);
  });

  it('accepts valid HMAC signature for ignored event and rejects malformed JSON', async () => {
    const secret = 'whsec_test_12345';
    process.env.RAZORPAY_WEBHOOK_SECRET = secret;

    const ignoredBody = JSON.stringify({ event: 'order.paid' });
    const ignoredSig = await signPayload(ignoredBody, secret);
    const ignoredRes = await processRazorpayWebhookPayload({
      rawBody: ignoredBody,
      signature: ignoredSig,
    });
    expect(ignoredRes.ok).toBe(true);
    expect(ignoredRes.status).toBe(200);
    expect(ignoredRes.deduplicated).toBe(true);

    const badJson = '{not-json';
    const badSig = await signPayload(badJson, secret);
    const badRes = await processRazorpayWebhookPayload({
      rawBody: badJson,
      signature: badSig,
    });
    expect(badRes.ok).toBe(false);
    expect(badRes.status).toBe(400);
  });
});
