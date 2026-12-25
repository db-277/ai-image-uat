import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import {
  calculateCustomTopupCredits,
  CUSTOM_TOPUP_RULES,
  DEFAULT_ADDON_PACKS,
  DEFAULT_PRODUCT_PLANS,
  type SupportedCurrency,
} from '../plans';
import { fetchUsdPerInrRate } from './fx';
import {
  getSupabaseServerConfig,
  supabaseRest,
  verifySupabaseAccessToken,
} from './core/supabase-admin';
import { grantWalletCreditsServer } from './wallet';

interface PaymentOrderRow {
  id: string;
  user_id: string;
  provider_order_id: string;
  order_type: 'plan' | 'addon_pack' | 'custom_topup';
  plan_or_pack_id: string;
  credits_to_grant: number;
  amount_minor: number;
  currency: SupportedCurrency;
  status: 'created' | 'paid' | 'failed' | 'refunded';
}

const globalDevOrders = globalThis as typeof globalThis & {
  __atelierDevOrders?: Map<string, PaymentOrderRow>;
};

function getDevOrders(): Map<string, PaymentOrderRow> {
  if (!globalDevOrders.__atelierDevOrders) {
    globalDevOrders.__atelierDevOrders = new Map();
  }
  return globalDevOrders.__atelierDevOrders;
}

/**
 * Constant-time HMAC-SHA256 verification using Web Crypto (Cloudflare Workers safe).
 */
export async function verifyRazorpayHmacSha256(
  payload: string,
  expectedHexSignature: string,
  secret: string
): Promise<boolean> {
  if (!payload || !expectedHexSignature || !secret) return false;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  const computedHex = Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  if (computedHex.length !== expectedHexSignature.length) return false;
  let diff = 0;
  for (let i = 0; i < computedHex.length; i++) {
    diff |= computedHex.charCodeAt(i) ^ expectedHexSignature.charCodeAt(i);
  }
  return diff === 0;
}

function resolveOrderPricing(input: {
  orderType: 'plan' | 'addon_pack' | 'custom_topup';
  planOrPackId: string;
  customAmountInr?: number;
}): { creditsToGrant: number; priceInr: number; label: string } {
  if (input.orderType === 'custom_topup') {
    const amountInr = Math.floor(Number(input.customAmountInr) || 0);
    if (amountInr < CUSTOM_TOPUP_RULES.minInr) {
      throw new Error(`Minimum custom top-up is ₹${CUSTOM_TOPUP_RULES.minInr}.`);
    }
    if (amountInr > 100_000) {
      throw new Error('Maximum single custom top-up is ₹1,00,000.');
    }
    const credits = calculateCustomTopupCredits(amountInr);
    if (credits <= 0) {
      throw new Error('Invalid custom top-up amount.');
    }
    return {
      creditsToGrant: credits,
      priceInr: amountInr,
      label: `Custom Top-Up (${credits} Credits)`,
    };
  }

  const catalog = [...DEFAULT_PRODUCT_PLANS, ...DEFAULT_ADDON_PACKS];
  const item = catalog.find((p) => p.id === input.planOrPackId);
  if (!item) {
    throw new Error(`Unknown plan or add-on pack: ${input.planOrPackId}`);
  }
  return {
    creditsToGrant: item.credits,
    priceInr: item.priceInr,
    label: item.name,
  };
}

export const createRazorpayOrder = createServerFn({ method: 'POST' })
  .validator(
    (data: {
      accessToken: string;
      orderType: 'plan' | 'addon_pack' | 'custom_topup';
      planOrPackId: string;
      customAmountInr?: number;
      currency: SupportedCurrency;
    }) =>
      z
        .object({
          accessToken: z.string().min(1),
          orderType: z.enum(['plan', 'addon_pack', 'custom_topup']),
          planOrPackId: z.string().min(1),
          customAmountInr: z.number().optional(),
          currency: z.enum(['INR', 'USD']),
        })
        .parse(data)
  )
  .handler(async ({ data }) => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) {
      throw new Error('Unauthorized: invalid or expired session.');
    }

    const pricing = resolveOrderPricing({
      orderType: data.orderType,
      planOrPackId: data.planOrPackId,
      customAmountInr: data.customAmountInr,
    });

    const fx = await fetchUsdPerInrRate();
    const amountMinor =
      data.currency === 'USD'
        ? Math.max(50, Math.round(pricing.priceInr * fx.rate * 100))
        : Math.round(pricing.priceInr * 100);

    const keyId = process.env.RAZORPAY_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    let providerOrderId = `order_test_${crypto.randomUUID().slice(0, 14)}`;
    let mode: 'live' | 'test_simulated' = 'test_simulated';

    if (keyId && keySecret) {
      const authHeader = btoa(`${keyId}:${keySecret}`);
      const resp = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountMinor,
          currency: data.currency,
          receipt: `at_${verified.id.slice(0, 8)}_${Date.now()}`,
          notes: {
            user_id: verified.id,
            order_type: data.orderType,
            plan_or_pack_id: data.planOrPackId,
            credits: String(pricing.creditsToGrant),
          },
        }),
      });
      if (!resp.ok) {
        const errText = await resp.text().catch(() => 'Razorpay error');
        throw new Error(`Failed to create Razorpay order: ${errText}`);
      }
      const created = (await resp.json()) as { id: string };
      providerOrderId = created.id;
      mode = 'live';
    }

    const orderRecord: PaymentOrderRow = {
      id: crypto.randomUUID(),
      user_id: verified.id,
      provider_order_id: providerOrderId,
      order_type: data.orderType,
      plan_or_pack_id: data.planOrPackId,
      credits_to_grant: pricing.creditsToGrant,
      amount_minor: amountMinor,
      currency: data.currency,
      status: 'created',
    };

    const cfg = getSupabaseServerConfig();
    if (cfg) {
      await supabaseRest('payment_orders', {
        method: 'POST',
        body: JSON.stringify(orderRecord),
      });
    } else {
      getDevOrders().set(providerOrderId, orderRecord);
    }

    return {
      orderId: providerOrderId,
      amountMinor,
      currency: data.currency,
      creditsToGrant: pricing.creditsToGrant,
      label: pricing.label,
      keyId: keyId || null,
      mode,
    };
  });

export const verifyRazorpayPayment = createServerFn({ method: 'POST' })
  .validator(
    (data: {
      accessToken: string;
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
    }) =>
      z
        .object({
          accessToken: z.string().min(1),
          razorpayOrderId: z.string().min(1),
          razorpayPaymentId: z.string().min(1),
          razorpaySignature: z.string().min(1),
        })
        .parse(data)
  )
  .handler(async ({ data }) => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) {
      throw new Error('Unauthorized: invalid or expired session.');
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (keySecret) {
      const validSig = await verifyRazorpayHmacSha256(
        `${data.razorpayOrderId}|${data.razorpayPaymentId}`,
        data.razorpaySignature,
        keySecret
      );
      if (!validSig) {
        throw new Error('Invalid Razorpay payment signature.');
      }
    } else if (process.env.NODE_ENV === 'production') {
      throw new Error('Razorpay verification secret is not configured in production.');
    }

    const cfg = getSupabaseServerConfig();
    let order: PaymentOrderRow | undefined;

    if (cfg) {
      const res = await supabaseRest<PaymentOrderRow[]>(
        `payment_orders?provider_order_id=eq.${encodeURIComponent(data.razorpayOrderId)}&user_id=eq.${encodeURIComponent(verified.id)}&select=*&limit=1`
      );
      order = Array.isArray(res.data) ? res.data[0] : undefined;
      if (!order) throw new Error('Payment order not found.');
      if (order.status === 'paid') {
        return { ok: true, deduplicated: true, creditsGranted: order.credits_to_grant };
      }
      await supabaseRest(
        `payment_orders?id=eq.${encodeURIComponent(order.id)}&status=eq.created`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: 'paid',
            provider_payment_id: data.razorpayPaymentId,
            updated_at: new Date().toISOString(),
          }),
        }
      );
    } else {
      order = getDevOrders().get(data.razorpayOrderId);
      if (!order || order.user_id !== verified.id) {
        throw new Error('Payment order not found.');
      }
      if (order.status === 'paid') {
        return { ok: true, deduplicated: true, creditsGranted: order.credits_to_grant };
      }
      order.status = 'paid';
      getDevOrders().set(data.razorpayOrderId, order);
    }

    const isPlan = order.order_type === 'plan';
    const expiresAt = isPlan
      ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
      : null;

    const grant = await grantWalletCreditsServer({
      userId: verified.id,
      bucket: isPlan ? 'plan' : 'addon',
      credits: order.credits_to_grant,
      actionType: isPlan ? 'plan_grant' : 'addon_purchase',
      referenceId: data.razorpayPaymentId,
      idempotencyKey: `rzp:${data.razorpayOrderId}`,
      planId: isPlan ? order.plan_or_pack_id : undefined,
      planExpiresAt: expiresAt,
      reason: isPlan
        ? `Activated monthly plan ${order.plan_or_pack_id}`
        : `Purchased ${order.credits_to_grant} rollover add-on credits`,
    });

    if (!grant.ok) {
      throw new Error(grant.error || 'Failed to credit wallet after payment.');
    }

    return {
      ok: true,
      deduplicated: false,
      creditsGranted: order.credits_to_grant,
      totalCreditsAfter: grant.totalCreditsAfter,
    };
  });

/**
 * Verifies and processes an incoming Razorpay webhook event (e.g. payment.captured)
 * so credits are granted idempotently even if the user closes the browser before client verify.
 */
export async function processRazorpayWebhookPayload(params: {
  rawBody: string;
  signature: string;
}): Promise<{
  ok: boolean;
  status: number;
  event?: string;
  deduplicated?: boolean;
  error?: string;
}> {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    return {
      ok: false,
      status: 503,
      error: 'RAZORPAY_WEBHOOK_SECRET is not configured.',
    };
  }

  const valid = await verifyRazorpayHmacSha256(
    params.rawBody,
    params.signature,
    webhookSecret
  );
  if (!valid) {
    return { ok: false, status: 401, error: 'Invalid Razorpay webhook signature.' };
  }

  let parsed: {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          status?: string;
        };
      };
    };
  };
  try {
    parsed = JSON.parse(params.rawBody);
  } catch {
    return { ok: false, status: 400, error: 'Malformed webhook JSON payload.' };
  }

  const event = parsed.event || 'unknown';
  if (event !== 'payment.captured') {
    return { ok: true, status: 200, event, deduplicated: true };
  }

  const payment = parsed.payload?.payment?.entity;
  const orderId = payment?.order_id?.trim();
  const paymentId = payment?.id?.trim();
  if (!orderId || !paymentId) {
    return { ok: false, status: 400, error: 'Missing order_id or payment id.' };
  }

  const cfg = getSupabaseServerConfig();
  if (!cfg) {
    return { ok: false, status: 503, error: 'Database is not configured.' };
  }

  const orderRes = await supabaseRest<PaymentOrderRow[]>(
    `payment_orders?provider_order_id=eq.${encodeURIComponent(orderId)}&select=*&limit=1`
  );
  const order = Array.isArray(orderRes.data) ? orderRes.data[0] : undefined;
  if (!order) {
    return { ok: false, status: 404, error: 'Payment order not found.' };
  }
  if (order.status === 'paid') {
    return { ok: true, status: 200, event, deduplicated: true };
  }

  await supabaseRest(
    `payment_orders?id=eq.${encodeURIComponent(order.id)}&status=eq.created`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        status: 'paid',
        provider_payment_id: paymentId,
        updated_at: new Date().toISOString(),
      }),
    }
  );

  const isPlan = order.order_type === 'plan';
  const expiresAt = isPlan
    ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    : null;

  const grant = await grantWalletCreditsServer({
    userId: order.user_id,
    bucket: isPlan ? 'plan' : 'addon',
    credits: order.credits_to_grant,
    actionType: isPlan ? 'plan_grant' : 'addon_purchase',
    referenceId: paymentId,
    idempotencyKey: `rzp:${orderId}`,
    planId: isPlan ? order.plan_or_pack_id : undefined,
    planExpiresAt: expiresAt,
    reason: `Webhook reconciled ${order.credits_to_grant} credits for ${order.plan_or_pack_id}`,
  });

  if (!grant.ok) {
    return { ok: false, status: 500, error: grant.error || 'Failed to credit wallet.' };
  }

  return { ok: true, status: 200, event, deduplicated: false };
}
