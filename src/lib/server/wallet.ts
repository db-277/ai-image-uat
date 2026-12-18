import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import {
  DEFAULT_ADDON_PACKS,
  DEFAULT_PRODUCT_PLANS,
  type SupportedCurrency,
} from '../plans';
import {
  getSupabaseServerConfig,
  supabaseRest,
  verifySupabaseAccessToken,
} from './core/supabase-admin';

const MICROS_PER_CREDIT = 1_000_000;

export interface WalletSnapshot {
  userId: string;
  planId: string;
  planName: string;
  planCredits: number;
  addonCredits: number;
  totalCredits: number;
  planStartedAt: string | null;
  planExpiresAt: string | null;
  preferredCurrency: SupportedCurrency;
  marketingAccess: boolean;
  campaignQuota: number;
  campaignsUsedThisMonth: number;
}

interface CreditAccountRow {
  user_id: string;
  plan_id: string | null;
  plan_credits_micros: number | null;
  addon_credits_micros: number | null;
  available_micros: number | null;
  plan_started_at: string | null;
  plan_expires_at: string | null;
  preferred_currency: SupportedCurrency | null;
}

interface RpcWalletResult {
  ok: boolean;
  error?: string;
  deduplicated?: boolean;
  plan_credits_micros?: number;
  addon_credits_micros?: number;
  balance_after_micros?: number;
}

const globalDevWallets = globalThis as typeof globalThis & {
  __atelierDevWallets?: Map<string, WalletSnapshot>;
  __atelierDevLedgerKeys?: Set<string>;
};

function getDevWalletMap(): Map<string, WalletSnapshot> {
  if (!globalDevWallets.__atelierDevWallets) {
    globalDevWallets.__atelierDevWallets = new Map();
  }
  if (!globalDevWallets.__atelierDevLedgerKeys) {
    globalDevWallets.__atelierDevLedgerKeys = new Set();
  }
  return globalDevWallets.__atelierDevWallets;
}

export function resolvePlanMetadata(planId?: string | null) {
  const normalized = (planId || 'starter-studio').trim().toLowerCase();
  const plan =
    DEFAULT_PRODUCT_PLANS.find((p) => p.id === normalized) ||
    DEFAULT_ADDON_PACKS.find((p) => p.id === normalized) ||
    DEFAULT_PRODUCT_PLANS[0];
  return plan;
}

function defaultWallet(userId: string): WalletSnapshot {
  const starter = DEFAULT_PRODUCT_PLANS[0];
  return {
    userId,
    planId: starter.id,
    planName: starter.name,
    planCredits: 0,
    addonCredits: 10, // Free trial welcome credits when uninitialized in local mode
    totalCredits: 10,
    planStartedAt: null,
    planExpiresAt: null,
    preferredCurrency: 'INR',
    marketingAccess: starter.marketingAccess,
    campaignQuota: starter.campaignQuota,
    campaignsUsedThisMonth: 0,
  };
}

/**
 * Fetches a user's unified dual-bucket wallet snapshot.
 */
export async function getWalletSnapshotForUser(userId: string): Promise<WalletSnapshot> {
  const cfg = getSupabaseServerConfig();
  if (!cfg) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Billing ledger unavailable in production without Supabase configuration.');
    }
    const map = getDevWalletMap();
    const existing = map.get(userId);
    if (existing) return existing;
    const created = defaultWallet(userId);
    map.set(userId, created);
    return created;
  }

  const acctRes = await supabaseRest<CreditAccountRow[]>(
    `credit_accounts?user_id=eq.${encodeURIComponent(userId)}&currency=eq.CREDITS&select=user_id,plan_id,plan_credits_micros,addon_credits_micros,available_micros,plan_started_at,plan_expires_at,preferred_currency&limit=1`
  );
  if (!acctRes.ok) {
    throw new Error(acctRes.error || 'Unable to query billing ledger.');
  }

  const row = Array.isArray(acctRes.data) ? acctRes.data[0] : undefined;
  if (!row) {
    return defaultWallet(userId);
  }

  const nowMs = Date.now();
  const isPlanExpired = row.plan_expires_at ? Date.parse(row.plan_expires_at) < nowMs : false;
  const planCredits = isPlanExpired
    ? 0
    : Math.max(0, Math.round(Number(row.plan_credits_micros || 0) / MICROS_PER_CREDIT));
  const addonCredits = Math.max(
    0,
    Math.round(Number(row.addon_credits_micros || 0) / MICROS_PER_CREDIT)
  );
  const plan = resolvePlanMetadata(row.plan_id);
  const campaignsUsedThisMonth = 0;

  return {
    userId,
    planId: plan.id,
    planName: plan.name,
    planCredits,
    addonCredits,
    totalCredits: planCredits + addonCredits,
    planStartedAt: row.plan_started_at,
    planExpiresAt: row.plan_expires_at,
    preferredCurrency: row.preferred_currency === 'USD' ? 'USD' : 'INR',
    marketingAccess: plan.marketingAccess && !isPlanExpired,
    campaignQuota: isPlanExpired ? 0 : plan.campaignQuota,
    campaignsUsedThisMonth,
  };
}

/**
 * Atomically consumes credits from plan_credits first, then rollover addon_credits.
 */
export async function consumeWalletCreditsServer(params: {
  userId: string;
  credits: number;
  actionType: 'image_gen' | 'campaign_create' | 'video_reel';
  referenceId: string;
  idempotencyKey: string;
  reason: string;
}): Promise<{ ok: boolean; error?: string; totalCreditsAfter?: number }> {
  const credits = Math.max(1, Math.round(params.credits));
  const cfg = getSupabaseServerConfig();

  if (!cfg) {
    if (process.env.NODE_ENV === 'production') {
      return { ok: false, error: 'Billing ledger unavailable in production without Supabase configuration.' };
    }
    const map = getDevWalletMap();
    const keys = globalDevWallets.__atelierDevLedgerKeys!;
    const wallet = map.get(params.userId) || defaultWallet(params.userId);
    if (keys.has(params.idempotencyKey)) {
      return { ok: true, totalCreditsAfter: wallet.totalCredits };
    }
    if (wallet.totalCredits < credits) {
      return { ok: false, error: 'Insufficient credits' };
    }
    const planDeduct = Math.min(wallet.planCredits, credits);
    const addonDeduct = credits - planDeduct;
    wallet.planCredits -= planDeduct;
    wallet.addonCredits -= addonDeduct;
    wallet.totalCredits = wallet.planCredits + wallet.addonCredits;
    map.set(params.userId, wallet);
    keys.add(params.idempotencyKey);
    return { ok: true, totalCreditsAfter: wallet.totalCredits };
  }

  const rpcRes = await supabaseRest<RpcWalletResult>('rpc/consume_wallet_credits', {
    method: 'POST',
    body: JSON.stringify({
      p_user_id: params.userId,
      p_cost_micros: credits * MICROS_PER_CREDIT,
      p_action_type: params.actionType,
      p_reference_id: params.referenceId,
      p_idempotency_key: params.idempotencyKey,
      p_reason: params.reason,
    }),
  });

  if (!rpcRes.ok || !rpcRes.data?.ok) {
    return { ok: false, error: rpcRes.data?.error || rpcRes.error || 'Credit debit failed' };
  }
  return {
    ok: true,
    totalCreditsAfter: Math.round(Number(rpcRes.data.balance_after_micros || 0) / MICROS_PER_CREDIT),
  };
}

/**
 * Atomically grants plan or rollover addon credits via Postgres RPC.
 */
export async function grantWalletCreditsServer(params: {
  userId: string;
  bucket: 'plan' | 'addon';
  credits: number;
  actionType: 'plan_grant' | 'addon_purchase' | 'refund';
  referenceId: string;
  idempotencyKey: string;
  planId?: string;
  planExpiresAt?: string | null;
  reason: string;
}): Promise<{ ok: boolean; error?: string; totalCreditsAfter?: number }> {
  const credits = Math.max(1, Math.round(params.credits));
  const cfg = getSupabaseServerConfig();

  if (!cfg) {
    if (process.env.NODE_ENV === 'production') {
      return { ok: false, error: 'Billing ledger unavailable in production without Supabase configuration.' };
    }
    const map = getDevWalletMap();
    const keys = globalDevWallets.__atelierDevLedgerKeys!;
    const wallet = map.get(params.userId) || defaultWallet(params.userId);
    if (keys.has(params.idempotencyKey)) {
      return { ok: true, totalCreditsAfter: wallet.totalCredits };
    }
    if (params.bucket === 'plan') {
      const plan = resolvePlanMetadata(params.planId);
      wallet.planId = plan.id;
      wallet.planName = plan.name;
      wallet.marketingAccess = plan.marketingAccess;
      wallet.campaignQuota = plan.campaignQuota;
      wallet.planCredits = credits;
      wallet.planStartedAt = new Date().toISOString();
      wallet.planExpiresAt =
        params.planExpiresAt || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    } else {
      wallet.addonCredits += credits;
    }
    wallet.totalCredits = wallet.planCredits + wallet.addonCredits;
    map.set(params.userId, wallet);
    keys.add(params.idempotencyKey);
    return { ok: true, totalCreditsAfter: wallet.totalCredits };
  }

  const rpcRes = await supabaseRest<RpcWalletResult>('rpc/grant_wallet_credits', {
    method: 'POST',
    body: JSON.stringify({
      p_user_id: params.userId,
      p_bucket: params.bucket,
      p_credits_micros: credits * MICROS_PER_CREDIT,
      p_action_type: params.actionType,
      p_reference_id: params.referenceId,
      p_idempotency_key: params.idempotencyKey,
      p_plan_id: params.planId || null,
      p_plan_expires_at: params.planExpiresAt || null,
      p_reason: params.reason,
    }),
  });

  if (!rpcRes.ok || !rpcRes.data?.ok) {
    return { ok: false, error: rpcRes.data?.error || rpcRes.error || 'Credit grant failed' };
  }
  return {
    ok: true,
    totalCreditsAfter: Math.round(Number(rpcRes.data.balance_after_micros || 0) / MICROS_PER_CREDIT),
  };
}

export const getMyWallet = createServerFn({ method: 'POST' })
  .validator((data: { accessToken: string }) =>
    z.object({ accessToken: z.string().min(1) }).parse(data)
  )
  .handler(async ({ data }) => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) {
      throw new Error('Unauthorized: invalid or expired session.');
    }
    return getWalletSnapshotForUser(verified.id);
  });

export const setPreferredCurrency = createServerFn({ method: 'POST' })
  .validator((data: { accessToken: string; currency: SupportedCurrency }) =>
    z
      .object({
        accessToken: z.string().min(1),
        currency: z.enum(['INR', 'USD']),
      })
      .parse(data)
  )
  .handler(async ({ data }) => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) {
      throw new Error('Unauthorized: invalid or expired session.');
    }
    const cfg = getSupabaseServerConfig();
    if (cfg) {
      await supabaseRest(
        `credit_accounts?user_id=eq.${encodeURIComponent(verified.id)}&currency=eq.CREDITS`,
        {
          method: 'PATCH',
          body: JSON.stringify({ preferred_currency: data.currency, updated_at: new Date().toISOString() }),
        }
      );
    } else {
      const wallet = await getWalletSnapshotForUser(verified.id);
      wallet.preferredCurrency = data.currency;
      getDevWalletMap().set(verified.id, wallet);
    }
    return { ok: true, currency: data.currency };
  });
