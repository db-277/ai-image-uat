import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { getSupabaseServerConfig, verifySupabaseAccessToken } from './core/supabase-admin';

export interface StoredShopifyConnection {
  shopDomain: string;
  adminAccessToken: string;
  shopName: string;
  connectedAt: string;
  isDemo?: boolean;
}

export interface PublicShopifyConnection {
  connected: boolean;
  shopDomain?: string;
  shopName?: string;
  tokenMasked?: string;
  connectedAt?: string;
  isDemo?: boolean;
}

export interface ShopifyProductSummary {
  id: number;
  title: string;
  productType: string;
  status: string;
  handle: string;
  imageUrl: string | null;
  images: Array<{ id: number; src: string; alt: string | null }>;
}

const SHOPIFY_API_VERSION = '2024-10';
const SHOPIFY_DOMAIN_RE = /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/;
const ALLOWED_IMAGE_HOST_RE = /(?:^|\.)(shopify\.com|shopifycdn\.com|myshopify\.com)$/i;

const globalShopifyFallback = globalThis as typeof globalThis & {
  __atelierShopifyConnections?: Map<string, StoredShopifyConnection>;
};

function getFallbackMap(): Map<string, StoredShopifyConnection> {
  if (!globalShopifyFallback.__atelierShopifyConnections) {
    globalShopifyFallback.__atelierShopifyConnections = new Map();
  }
  return globalShopifyFallback.__atelierShopifyConnections;
}

export function normalizeShopifyDomain(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '');
}

export function isValidShopifyDomain(domain: string): boolean {
  return SHOPIFY_DOMAIN_RE.test(domain);
}

function maskToken(token: string): string {
  const trimmed = token.trim();
  if (trimmed.length <= 8) return '••••';
  return `${trimmed.slice(0, 6)}••••${trimmed.slice(-4)}`;
}

export const DEMO_SHOPIFY_DOMAIN = 'atelier-demo-house.myshopify.com';

export const DEMO_SHOPIFY_PRODUCTS: ShopifyProductSummary[] = [
  {
    id: 900101,
    title: 'Olive Structured Bomber Jacket',
    productType: 'Outerwear',
    status: 'active',
    handle: 'olive-structured-bomber-jacket',
    imageUrl: '/creatives/turnthis-olive-bomber.jpg',
    images: [{ id: 1, src: '/creatives/turnthis-olive-bomber.jpg', alt: 'Olive Bomber' }],
  },
  {
    id: 900102,
    title: 'Tailored Wool Menswear Overcoat',
    productType: 'Outerwear',
    status: 'active',
    handle: 'tailored-wool-menswear-overcoat',
    imageUrl: '/creatives/turnthis-menswear-coat.jpg',
    images: [{ id: 2, src: '/creatives/turnthis-menswear-coat.jpg', alt: 'Menswear Overcoat' }],
  },
  {
    id: 900103,
    title: 'Double-Breasted Heritage Trench',
    productType: 'Outerwear',
    status: 'active',
    handle: 'double-breasted-heritage-trench',
    imageUrl: '/creatives/hero-flatlay-trench.jpg',
    images: [{ id: 3, src: '/creatives/hero-flatlay-trench.jpg', alt: 'Heritage Trench' }],
  },
  {
    id: 900104,
    title: 'Atelier Tailored Studio Blazer',
    productType: 'Blazer',
    status: 'active',
    handle: 'atelier-tailored-studio-blazer',
    imageUrl: '/creatives/step1-garment-blazer.jpg',
    images: [{ id: 4, src: '/creatives/step1-garment-blazer.jpg', alt: 'Studio Blazer' }],
  },
];

function toPublicConnection(conn: StoredShopifyConnection | null): PublicShopifyConnection {
  if (!conn) return { connected: false };
  return {
    connected: true,
    shopDomain: conn.shopDomain,
    shopName: conn.shopName,
    tokenMasked: conn.isDemo ? 'DEMO SANDBOX' : maskToken(conn.adminAccessToken),
    connectedAt: conn.connectedAt,
    isDemo: Boolean(conn.isDemo),
  };
}

async function resolveUserKey(accessToken?: string, userId?: string): Promise<string | null> {
  if (accessToken) {
    const verified = await verifySupabaseAccessToken(accessToken);
    if (verified?.id) return verified.id;
  }
  const clean = (userId || '').trim();
  return clean || null;
}

async function readUserShopifyConnection(
  userId: string
): Promise<StoredShopifyConnection | null> {
  const cfg = getSupabaseServerConfig();
  if (cfg?.isServiceRole) {
    try {
      const resp = await fetch(`${cfg.url}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
        headers: {
          apikey: cfg.key,
          Authorization: `Bearer ${cfg.key}`,
        },
      });
      if (resp.ok) {
        const userJson = (await resp.json()) as {
          app_metadata?: { shopify?: StoredShopifyConnection | null };
        };
        const stored = userJson.app_metadata?.shopify;
        if (stored?.shopDomain && stored?.adminAccessToken) {
          return stored;
        }
      }
    } catch {
      // Fall through to in-memory fallback
    }
  }
  return getFallbackMap().get(userId) || null;
}

async function writeUserShopifyConnection(
  userId: string,
  conn: StoredShopifyConnection | null
): Promise<void> {
  if (conn) {
    getFallbackMap().set(userId, conn);
  } else {
    getFallbackMap().delete(userId);
  }

  const cfg = getSupabaseServerConfig();
  if (!cfg?.isServiceRole) return;

  try {
    const existingResp = await fetch(
      `${cfg.url}/auth/v1/admin/users/${encodeURIComponent(userId)}`,
      {
        headers: {
          apikey: cfg.key,
          Authorization: `Bearer ${cfg.key}`,
        },
      }
    );
    const existingJson = existingResp.ok
      ? ((await existingResp.json()) as { app_metadata?: Record<string, unknown> })
      : {};
    const nextMeta = { ...(existingJson.app_metadata || {}) };
    if (conn) {
      nextMeta.shopify = conn;
    } else {
      delete nextMeta.shopify;
    }

    await fetch(`${cfg.url}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
      method: 'PUT',
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ app_metadata: nextMeta }),
    });
  } catch {
    // Keep fallback map state if admin API is unreachable
  }
}

async function shopifyAdminFetch<T>(
  conn: StoredShopifyConnection,
  path: string,
  init?: RequestInit
): Promise<{ ok: boolean; status: number; data?: T; error?: string }> {
  try {
    const resp = await fetch(
      `https://${conn.shopDomain}/admin/api/${SHOPIFY_API_VERSION}/${path}`,
      {
        ...init,
        headers: {
          'X-Shopify-Access-Token': conn.adminAccessToken,
          'Content-Type': 'application/json',
          ...(init?.headers || {}),
        },
      }
    );
    const text = await resp.text();
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = text;
    }
    if (!resp.ok) {
      const errMsg =
        typeof parsed === 'object' && parsed && 'errors' in parsed
          ? JSON.stringify((parsed as { errors: unknown }).errors)
          : `Shopify API error (${resp.status})`;
      return { ok: false, status: resp.status, error: errMsg };
    }
    return { ok: true, status: resp.status, data: parsed as T };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err instanceof Error ? err.message : 'Failed to reach Shopify store',
    };
  }
}

function encodeBytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

const authContextSchema = z.object({
  accessToken: z.string().optional(),
  userId: z.string().optional(),
});

export const getShopifyConnectionServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => authContextSchema.parse(data))
  .handler(async ({ data }): Promise<PublicShopifyConnection> => {
    const uid = await resolveUserKey(data.accessToken, data.userId);
    if (!uid) return { connected: false };
    const stored = await readUserShopifyConnection(uid);
    return toPublicConnection(stored);
  });

export const connectShopifyStoreServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) =>
    authContextSchema
      .extend({
        shopDomain: z.string().min(1),
        adminAccessToken: z.string().min(8),
      })
      .parse(data)
  )
  .handler(async ({ data }) => {
    const uid = await resolveUserKey(data.accessToken, data.userId);
    if (!uid) {
      return { ok: false as const, error: 'Please sign in before connecting Shopify.' };
    }

    const domain = normalizeShopifyDomain(data.shopDomain);
    if (!isValidShopifyDomain(domain)) {
      return {
        ok: false as const,
        error: 'Enter a valid *.myshopify.com store domain (e.g. my-brand.myshopify.com).',
      };
    }

    const token = data.adminAccessToken.trim();
    const candidate: StoredShopifyConnection = {
      shopDomain: domain,
      adminAccessToken: token,
      shopName: domain,
      connectedAt: new Date().toISOString(),
    };

    const verify = await shopifyAdminFetch<{ shop?: { name?: string; myshopify_domain?: string } }>(
      candidate,
      'shop.json'
    );
    if (!verify.ok) {
      return {
        ok: false as const,
        error: verify.error || 'Could not authenticate with Shopify Admin API.',
      };
    }

    candidate.shopName = verify.data?.shop?.name || domain;
    await writeUserShopifyConnection(uid, candidate);

    return {
      ok: true as const,
      connection: toPublicConnection(candidate),
    };
  });

export const disconnectShopifyStoreServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => authContextSchema.parse(data))
  .handler(async ({ data }) => {
    const uid = await resolveUserKey(data.accessToken, data.userId);
    if (!uid) return { ok: false as const };
    await writeUserShopifyConnection(uid, null);
    return { ok: true as const };
  });

export const connectDemoShopifyStoreServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => authContextSchema.parse(data))
  .handler(async ({ data }) => {
    const uid = await resolveUserKey(data.accessToken, data.userId);
    if (!uid) {
      return { ok: false as const, error: 'Please sign in before connecting Demo Shopify.' };
    }
    const demoConn: StoredShopifyConnection = {
      shopDomain: DEMO_SHOPIFY_DOMAIN,
      adminAccessToken: 'shpat_demo_sandbox',
      shopName: 'ATELIER Demo Store (Sandbox)',
      connectedAt: new Date().toISOString(),
      isDemo: true,
    };
    await writeUserShopifyConnection(uid, demoConn);
    return { ok: true as const, connection: toPublicConnection(demoConn) };
  });

export const listShopifyProductsServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) =>
    authContextSchema
      .extend({
        query: z.string().optional(),
      })
      .parse(data)
  )
  .handler(async ({ data }) => {
    const uid = await resolveUserKey(data.accessToken, data.userId);
    if (!uid) {
      return { ok: false as const, error: 'Authentication required.', products: [] as ShopifyProductSummary[] };
    }
    const conn = await readUserShopifyConnection(uid);
    if (!conn) {
      return {
        ok: false as const,
        error: 'No Shopify store connected. Connect your store in Settings.',
        products: [] as ShopifyProductSummary[],
      };
    }

    const q = (data.query || '').trim().toLowerCase();
    if (conn.isDemo || conn.shopDomain === DEMO_SHOPIFY_DOMAIN) {
      const demoProducts = DEMO_SHOPIFY_PRODUCTS.filter((p) =>
        !q ? true : p.title.toLowerCase().includes(q) || p.productType.toLowerCase().includes(q)
      );
      return { ok: true as const, products: demoProducts };
    }

    const res = await shopifyAdminFetch<{
      products?: Array<{
        id: number;
        title?: string;
        product_type?: string;
        status?: string;
        handle?: string;
        image?: { src?: string | null } | null;
        images?: Array<{ id: number; src: string; alt: string | null }>;
      }>;
    }>(conn, 'products.json?limit=50&fields=id,title,product_type,status,handle,image,images');

    if (!res.ok) {
      return {
        ok: false as const,
        error: res.error || 'Failed to load Shopify products.',
        products: [] as ShopifyProductSummary[],
      };
    }

    const products: ShopifyProductSummary[] = (res.data?.products || [])
      .map((p) => ({
        id: p.id,
        title: p.title || `Product #${p.id}`,
        productType: p.product_type || 'Apparel',
        status: p.status || 'active',
        handle: p.handle || '',
        imageUrl: p.image?.src || p.images?.[0]?.src || null,
        images: (p.images || []).map((img) => ({
          id: img.id,
          src: img.src,
          alt: img.alt ?? null,
        })),
      }))
      .filter((p) =>
        !q ? true : p.title.toLowerCase().includes(q) || p.productType.toLowerCase().includes(q)
      );

    return { ok: true as const, products };
  });

export const importShopifyImageServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) =>
    authContextSchema
      .extend({
        imageUrl: z.string().url(),
      })
      .parse(data)
  )
  .handler(async ({ data }) => {
    const uid = await resolveUserKey(data.accessToken, data.userId);
    if (!uid) return { ok: false as const, error: 'Authentication required.' };

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(data.imageUrl);
    } catch {
      return { ok: false as const, error: 'Invalid image URL.' };
    }
    if (parsedUrl.protocol !== 'https:' || !ALLOWED_IMAGE_HOST_RE.test(parsedUrl.hostname)) {
      return { ok: false as const, error: 'Only HTTPS Shopify CDN image URLs are allowed.' };
    }

    try {
      const resp = await fetch(parsedUrl.toString());
      if (!resp.ok) {
        return { ok: false as const, error: `Failed to download image (${resp.status}).` };
      }
      const contentType = resp.headers.get('content-type') || 'image/jpeg';
      const mimeType = contentType.split(';')[0].trim().startsWith('image/')
        ? contentType.split(';')[0].trim()
        : 'image/jpeg';
      const buf = new Uint8Array(await resp.arrayBuffer());
      const dataUrl = `data:${mimeType};base64,${encodeBytesToBase64(buf)}`;
      return { ok: true as const, dataUrl };
    } catch {
      return { ok: false as const, error: 'Could not download Shopify product image.' };
    }
  });

export const pushImageToShopifyProductServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) =>
    authContextSchema
      .extend({
        productId: z.number().int().positive(),
        imageDataOrUrl: z.string().min(1),
        altText: z.string().optional(),
        filename: z.string().optional(),
      })
      .parse(data)
  )
  .handler(async ({ data }) => {
    const uid = await resolveUserKey(data.accessToken, data.userId);
    if (!uid) return { ok: false as const, error: 'Authentication required.' };

    const conn = await readUserShopifyConnection(uid);
    if (!conn) {
      return { ok: false as const, error: 'No Shopify store connected.' };
    }

    if (conn.isDemo || conn.shopDomain === DEMO_SHOPIFY_DOMAIN) {
      return {
        ok: true as const,
        imageId: Date.now(),
        src: data.imageDataOrUrl.startsWith('https://') ? data.imageDataOrUrl : undefined,
        demo: true as const,
      };
    }

    const imagePayload: Record<string, unknown> = {
      alt: (data.altText || 'ATELIER Studio Shoot').slice(0, 255),
    };

    const dataMatch = data.imageDataOrUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (dataMatch) {
      const ext = dataMatch[1].includes('png') ? 'png' : 'jpg';
      imagePayload.attachment = dataMatch[2];
      imagePayload.filename = data.filename || `atelier-shoot-${Date.now()}.${ext}`;
    } else if (data.imageDataOrUrl.startsWith('https://')) {
      imagePayload.src = data.imageDataOrUrl;
    } else {
      return { ok: false as const, error: 'Image must be a data URL or HTTPS URL.' };
    }

    const res = await shopifyAdminFetch<{ image?: { id?: number; src?: string } }>(
      conn,
      `products/${data.productId}/images.json`,
      {
        method: 'POST',
        body: JSON.stringify({ image: imagePayload }),
      }
    );

    if (!res.ok) {
      return {
        ok: false as const,
        error: res.error || 'Failed to upload image to Shopify product.',
      };
    }

    return {
      ok: true as const,
      imageId: res.data?.image?.id,
      src: res.data?.image?.src,
    };
  });
