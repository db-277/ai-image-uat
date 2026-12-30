import { describe, expect, it } from 'vitest';
import { handleMobileApiRequest, mobileGenerateSchema } from '../server/mobile-api';

describe('ATELIER Mobile API (/api/v1/*)', () => {
  it('ignores non-/api/v1/ routes and returns null', async () => {
    const res = await handleMobileApiRequest(new Request('https://example.com/health'));
    expect(res).toBeNull();
  });

  it('rejects unauthenticated requests to all protected routes with 401', async () => {
    const cases: Array<[string, string]> = [
      ['GET', 'https://example.com/api/v1/credits'],
      ['GET', 'https://example.com/api/v1/generations'],
      ['GET', 'https://example.com/api/v1/generations/AT-1000'],
      ['POST', 'https://example.com/api/v1/uploads/sign'],
      ['POST', 'https://example.com/api/v1/generate'],
      ['DELETE', 'https://example.com/api/v1/account'],
    ];

    for (const [method, url] of cases) {
      const res = await handleMobileApiRequest(new Request(url, { method }));
      expect(res).not.toBeNull();
      expect(res?.status).toBe(401);
      const body = (await res?.json()) as { ok?: boolean; code?: string; traceId?: string };
      expect(body.ok).toBe(false);
      expect(body.code).toBe('UNAUTHORIZED');
      expect(typeof body.traceId).toBe('string');
    }
  });

  it('rejects malformed Bearer tokens with 401', async () => {
    const res = await handleMobileApiRequest(
      new Request('https://example.com/api/v1/credits', {
        headers: { Authorization: 'Bearer short' },
      })
    );
    expect(res?.status).toBe(401);
  });

  it('validates generation request payloads via mobileGenerateSchema', () => {
    expect(mobileGenerateSchema.safeParse({ prompt: '' }).success).toBe(false);
    expect(
      mobileGenerateSchema.safeParse({ prompt: 'Silk saree shoot', resolution: '8K' }).success
    ).toBe(false);
    expect(
      mobileGenerateSchema.safeParse({ prompt: 'Silk saree shoot', idempotencyKey: 'short' })
        .success
    ).toBe(false);

    const valid = mobileGenerateSchema.safeParse({
      prompt: 'Editorial ivory silk blouse on travertine studio backdrop',
      resolution: '1K',
      idempotencyKey: 'idem-valid-1234',
    });
    expect(valid.success).toBe(true);
  });
});
