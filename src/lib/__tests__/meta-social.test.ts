import { describe, expect, it } from 'vitest';
import {
  decryptSocialToken,
  encryptSocialToken,
  verifyOAuthState,
} from '../server/meta-oauth';

describe('Meta OAuth & AES-256-GCM Token Vault (Phase 5)', () => {
  it('encrypts and decrypts OAuth access tokens with AES-256-GCM', async () => {
    const raw = 'EAAGm0PX4ZCpsBA_test_long_lived_meta_token_12345';
    const encrypted = await encryptSocialToken(raw);
    expect(encrypted.startsWith('v2:')).toBe(true);
    expect(encrypted).not.toContain(raw);

    const decrypted = await decryptSocialToken(encrypted);
    expect(decrypted).toBe(raw);

    await expect(decryptSocialToken('invalid-format')).rejects.toThrow();
  });

  it('rejects tampered or cross-user OAuth CSRF state tokens', async () => {
    const fakeState = btoa(`user-a:${Date.now()}:deadbeef`);
    expect(await verifyOAuthState(fakeState, 'user-a')).toBe(false);
    expect(await verifyOAuthState('not-base64', 'user-a')).toBe(false);
  });
});
