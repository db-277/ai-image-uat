import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import {
  getSupabaseServerConfig,
  supabaseRest,
  verifySupabaseAccessToken,
} from './core/supabase-admin';

export interface SocialIntegrationSummary {
  connected: boolean;
  platform: 'meta';
  pageId: string | null;
  pageName: string | null;
  igBusinessId: string | null;
  igUsername: string | null;
  adAccountId: string | null;
  tokenExpiresAt: string | null;
  status: 'connected' | 'expired' | 'revoked' | 'disconnected';
}

interface StoredSocialRow {
  id: string;
  user_id: string;
  platform: 'meta';
  meta_user_id: string | null;
  ad_account_id: string | null;
  page_id: string | null;
  page_name: string | null;
  ig_business_id: string | null;
  ig_username: string | null;
  encrypted_access_token: string;
  token_expires_at: string | null;
  scopes: string[];
  status: 'connected' | 'expired' | 'revoked';
}

const globalDevSocial = globalThis as typeof globalThis & {
  __atelierDevSocial?: Map<string, StoredSocialRow>;
};

function getDevSocialStore() {
  if (!globalDevSocial.__atelierDevSocial) {
    globalDevSocial.__atelierDevSocial = new Map();
  }
  return globalDevSocial.__atelierDevSocial;
}

function getMasterSecretMaterial(): string {
  const configured =
    process.env.TOKEN_ENCRYPTION_KEY?.trim() ||
    process.env.AUTH_TOKEN_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('TOKEN_ENCRYPTION_KEY is required in production.');
  }
  return 'atelier-dev-local-token-key-32b!';
}

/**
 * D-02: Derives a purpose-separated 256-bit key using HKDF-SHA256 so encryption
 * and OAuth state signing never share raw key material.
 */
async function derivePurposeKey(purpose: 'token-encryption' | 'oauth-state'): Promise<CryptoKey> {
  const secretBytes = new TextEncoder().encode(getMasterSecretMaterial());
  const baseKey = await crypto.subtle.importKey(
    'raw',
    secretBytes as unknown as BufferSource,
    { name: 'HKDF' },
    false,
    ['deriveKey']
  );
  const salt = new TextEncoder().encode('atelier-platform-hkdf-salt-v1');
  const info = new TextEncoder().encode(`atelier:meta:${purpose}:v1`);

  if (purpose === 'token-encryption') {
    return crypto.subtle.deriveKey(
      { name: 'HKDF', hash: 'SHA-256', salt, info },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt, info },
    baseKey,
    { name: 'HMAC', hash: 'SHA-256', length: 256 },
    false,
    ['sign']
  );
}

/**
 * Encrypts OAuth access tokens at rest using AES-256-GCM (Web Crypto) with HKDF key derivation.
 */
export async function encryptSocialToken(plaintext: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await derivePurposeKey('token-encryption');
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(plaintext)
  );
  const ivB64 = btoa(String.fromCharCode(...iv));
  const ctB64 = btoa(String.fromCharCode(...new Uint8Array(ciphertext)));
  return `v2:${ivB64}:${ctB64}`;
}

/**
 * Decrypts AES-256-GCM encrypted OAuth tokens (supports v2 HKDF and legacy v1 format).
 */
export async function decryptSocialToken(payload: string): Promise<string> {
  const parts = payload.split(':');
  if (parts.length !== 3 || (parts[0] !== 'v2' && parts[0] !== 'v1')) {
    throw new Error('Invalid encrypted token format.');
  }
  const iv = Uint8Array.from(atob(parts[1]), (c) => c.charCodeAt(0));
  const ct = Uint8Array.from(atob(parts[2]), (c) => c.charCodeAt(0));
  let key: CryptoKey;
  if (parts[0] === 'v2') {
    key = await derivePurposeKey('token-encryption');
  } else {
    const raw = new TextEncoder().encode(getMasterSecretMaterial());
    const key32 = new Uint8Array(32);
    for (let i = 0; i < 32; i++) key32[i] = raw[i % raw.length];
    key = await crypto.subtle.importKey(
      'raw',
      key32 as unknown as BufferSource,
      { name: 'AES-GCM' },
      false,
      ['decrypt']
    );
  }
  const plainBuffer = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
  return new TextDecoder().decode(plainBuffer);
}

async function signOAuthState(userId: string): Promise<string> {
  const payload = `${userId}:${Date.now()}`;
  const key = await derivePurposeKey('oauth-state');
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  const sigHex = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return btoa(`${payload}:${sigHex}`);
}

export async function verifyOAuthState(state: string, expectedUserId: string): Promise<boolean> {
  try {
    const decoded = atob(state);
    const parts = decoded.split(':');
    if (parts.length !== 3) return false;
    const [uid, tsStr, sigHex] = parts;
    if (uid !== expectedUserId) return false;
    const ageMs = Date.now() - Number(tsStr);
    if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs > 15 * 60 * 1000) return false;

    const payload = `${uid}:${tsStr}`;
    const key = await derivePurposeKey('oauth-state');
    const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
    const expectedHex = Array.from(new Uint8Array(sig))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    if (expectedHex.length !== sigHex.length) return false;
    let diff = 0;
    for (let i = 0; i < expectedHex.length; i++) {
      diff |= expectedHex.charCodeAt(i) ^ sigHex.charCodeAt(i);
    }
    return diff === 0;
  } catch {
    return false;
  }
}

export async function getStoredMetaTokenForUser(
  userId: string
): Promise<{ row: StoredSocialRow; accessToken: string } | null> {
  const cfg = getSupabaseServerConfig();
  let row: StoredSocialRow | undefined;

  if (!cfg) {
    row = getDevSocialStore().get(userId);
  } else {
    const res = await supabaseRest<StoredSocialRow[]>(
      `social_integrations?user_id=eq.${encodeURIComponent(userId)}&platform=eq.meta&status=eq.connected&limit=1`
    );
    row = Array.isArray(res.data) ? res.data[0] : undefined;
  }

  if (!row || row.status !== 'connected') return null;
  const accessToken = await decryptSocialToken(row.encrypted_access_token);
  return { row, accessToken };
}

export const getMetaConnectUrl = createServerFn({ method: 'POST' })
  .validator((data: { accessToken: string; redirectUri: string }) =>
    z.object({ accessToken: z.string().min(1), redirectUri: z.string().url() }).parse(data)
  )
  .handler(async ({ data }) => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const state = await signOAuthState(verified.id);
    const appId = process.env.META_APP_ID?.trim();
    const scopes = [
      'pages_show_list',
      'pages_manage_posts',
      'instagram_basic',
      'instagram_content_publish',
      'ads_management',
      'ads_read',
    ].join(',');

    if (!appId) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('Meta OAuth integration is not configured in production.');
      }
      return {
        mode: 'simulated' as const,
        state,
        url: `${data.redirectUri}?code=meta_sim_code&state=${encodeURIComponent(state)}`,
      };
    }

    const url = `https://www.facebook.com/v21.0/dialog/oauth?client_id=${encodeURIComponent(
      appId
    )}&redirect_uri=${encodeURIComponent(data.redirectUri)}&state=${encodeURIComponent(
      state
    )}&scope=${encodeURIComponent(scopes)}`;

    return { mode: 'live' as const, state, url };
  });

export const completeMetaOAuthCallback = createServerFn({ method: 'POST' })
  .validator(
    (data: { accessToken: string; code: string; state: string; redirectUri: string }) =>
      z
        .object({
          accessToken: z.string().min(1),
          code: z.string().min(1),
          state: z.string().min(1),
          redirectUri: z.string().url(),
        })
        .parse(data)
  )
  .handler(async ({ data }) => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const validState = await verifyOAuthState(data.state, verified.id);
    if (!validState) {
      throw new Error('Invalid or expired OAuth state parameter.');
    }

    const appId = process.env.META_APP_ID?.trim();
    const appSecret = process.env.META_APP_SECRET?.trim();

    let rawToken = `meta_sim_token_${crypto.randomUUID()}`;
    let pageId = 'page_atelier_demo';
    let pageName = 'ATELIER Official Page';
    let igBusinessId = 'ig_atelier_demo';
    let igUsername = '@atelier.studio';
    const adAccountId = 'act_atelier_demo';

    if (process.env.NODE_ENV === 'production' && (!appId || !appSecret || data.code === 'meta_sim_code')) {
      throw new Error('Meta OAuth simulation is disabled in production.');
    }

    if (appId && appSecret && data.code !== 'meta_sim_code') {
      const tokenResp = await fetch(
        `https://graph.facebook.com/v21.0/oauth/access_token?client_id=${encodeURIComponent(
          appId
        )}&redirect_uri=${encodeURIComponent(data.redirectUri)}&client_secret=${encodeURIComponent(
          appSecret
        )}&code=${encodeURIComponent(data.code)}`
      );
      if (!tokenResp.ok) {
        throw new Error('Failed to exchange Meta authorization code.');
      }
      const tokenJson = (await tokenResp.json()) as { access_token?: string };
      if (!tokenJson.access_token) {
        throw new Error('Meta OAuth did not return an access token.');
      }
      rawToken = tokenJson.access_token;

      // Discover connected Facebook Page & IG Business account
      const pagesResp = await fetch(
        `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,instagram_business_account{id,username}&access_token=${encodeURIComponent(
          rawToken
        )}`
      );
      if (pagesResp.ok) {
        const pagesJson = (await pagesResp.json()) as {
          data?: Array<{
            id: string;
            name: string;
            instagram_business_account?: { id: string; username?: string };
          }>;
        };
        const first = pagesJson.data?.[0];
        if (first) {
          pageId = first.id;
          pageName = first.name;
          if (first.instagram_business_account) {
            igBusinessId = first.instagram_business_account.id;
            igUsername = first.instagram_business_account.username
              ? `@${first.instagram_business_account.username}`
              : igUsername;
          }
        }
      }
    }

    const encrypted = await encryptSocialToken(rawToken);
    const expiresAt = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString();

    const row: StoredSocialRow = {
      id: crypto.randomUUID(),
      user_id: verified.id,
      platform: 'meta',
      meta_user_id: verified.id,
      ad_account_id: adAccountId,
      page_id: pageId,
      page_name: pageName,
      ig_business_id: igBusinessId,
      ig_username: igUsername,
      encrypted_access_token: encrypted,
      token_expires_at: expiresAt,
      scopes: ['pages_manage_posts', 'instagram_content_publish', 'ads_management'],
      status: 'connected',
    };

    const cfg = getSupabaseServerConfig();
    if (cfg) {
      await supabaseRest('social_integrations?on_conflict=user_id,platform', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify(row),
      });
    } else {
      getDevSocialStore().set(verified.id, row);
    }

    const summary: SocialIntegrationSummary = {
      connected: true,
      platform: 'meta',
      pageId,
      pageName,
      igBusinessId,
      igUsername,
      adAccountId,
      tokenExpiresAt: expiresAt,
      status: 'connected',
    };
    return summary;
  });

export const getMySocialConnection = createServerFn({ method: 'POST' })
  .validator((data: { accessToken: string }) =>
    z.object({ accessToken: z.string().min(1) }).parse(data)
  )
  .handler(async ({ data }): Promise<SocialIntegrationSummary> => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const cfg = getSupabaseServerConfig();
    let row: StoredSocialRow | undefined;

    if (!cfg) {
      row = getDevSocialStore().get(verified.id);
    } else {
      const res = await supabaseRest<StoredSocialRow[]>(
        `social_integrations?user_id=eq.${encodeURIComponent(verified.id)}&platform=eq.meta&limit=1`
      );
      row = Array.isArray(res.data) ? res.data[0] : undefined;
    }

    if (!row || row.status !== 'connected') {
      return {
        connected: false,
        platform: 'meta',
        pageId: null,
        pageName: null,
        igBusinessId: null,
        igUsername: null,
        adAccountId: null,
        tokenExpiresAt: null,
        status: 'disconnected',
      };
    }

    return {
      connected: true,
      platform: 'meta',
      pageId: row.page_id,
      pageName: row.page_name,
      igBusinessId: row.ig_business_id,
      igUsername: row.ig_username,
      adAccountId: row.ad_account_id,
      tokenExpiresAt: row.token_expires_at,
      status: row.status,
    };
  });

export const disconnectMetaIntegration = createServerFn({ method: 'POST' })
  .validator((data: { accessToken: string }) =>
    z.object({ accessToken: z.string().min(1) }).parse(data)
  )
  .handler(async ({ data }) => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const cfg = getSupabaseServerConfig();
    if (!cfg) {
      getDevSocialStore().delete(verified.id);
    } else {
      await supabaseRest(
        `social_integrations?user_id=eq.${encodeURIComponent(verified.id)}&platform=eq.meta`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status: 'revoked', updated_at: new Date().toISOString() }),
        }
      );
    }
    return { ok: true };
  });
