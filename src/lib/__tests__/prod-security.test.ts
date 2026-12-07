import { beforeEach, describe, expect, it } from 'vitest';
import {
  assertSafeUpstreamUrl,
  checkRateLimit,
  parseValidatedImageDataUrl,
  resetSecurityLimitersForTests,
  validateProviderImageOutput,
  withConcurrencyLimit,
} from '../server/core/security';

describe('Production Security Controls', () => {
  beforeEach(() => {
    resetSecurityLimitersForTests();
  });

  it('blocks SSRF targets and non-allowlisted upstream hosts', () => {
    expect(
      assertSafeUpstreamUrl('https://generativelanguage.googleapis.com/v1beta/models/test').hostname
    ).toBe('generativelanguage.googleapis.com');

    expect(() => assertSafeUpstreamUrl('http://generativelanguage.googleapis.com/v1')).toThrow();
    expect(() => assertSafeUpstreamUrl('https://127.0.0.1/admin')).toThrow();
    expect(() => assertSafeUpstreamUrl('https://169.254.169.254/latest/meta-data')).toThrow();
    expect(() => assertSafeUpstreamUrl('https://evil.example.com/hook')).toThrow();
  });

  it('validates uploaded image MIME types and magic-byte signatures', () => {
    // Valid PNG 12+ bytes header: 89 50 4E 47 0D 0A 1A 0A 00 00 00 0D
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]);
    const pngBase64 = btoa(String.fromCharCode(...pngBytes));
    const parsed = parseValidatedImageDataUrl(`data:image/png;base64,${pngBase64}`);
    expect(parsed?.mimeType).toBe('image/png');

    // Disallowed MIME (SVG)
    expect(() =>
      parseValidatedImageDataUrl(`data:image/svg+xml;base64,${btoa('<svg></svg>')}`)
    ).toThrow(/Unsupported image MIME type/);

    // Spoofed signature (text bytes declared as image/png)
    expect(() =>
      parseValidatedImageDataUrl(`data:image/png;base64,${btoa('NOT_A_PNG_HEADER_1234')}`)
    ).toThrow(/does not match/);
  });

  it('validates provider image outputs', () => {
    expect(validateProviderImageOutput('image/png', 'AAAA')).toBe('data:image/png;base64,AAAA');
    expect(validateProviderImageOutput('text/html', 'AAAA')).toBeNull();
    expect(validateProviderImageOutput('image/png', undefined)).toBeNull();
  });

  it('enforces sliding-window rate limits and concurrency caps', async () => {
    expect(checkRateLimit('u1', 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit('u1', 2, 60_000).allowed).toBe(true);
    const third = checkRateLimit('u1', 2, 60_000);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThanOrEqual(1);

    let release!: () => void;
    const held = withConcurrencyLimit(
      'c1',
      1,
      () => new Promise<string>((resolve) => { release = () => resolve('done'); })
    );
    await expect(withConcurrencyLimit('c1', 1, async () => 'blocked')).rejects.toThrow(
      /Too many concurrent requests/
    );
    release();
    await expect(held).resolves.toBe('done');
  });
});
