import { createServerFn } from '@tanstack/react-start';
import {
  DEFAULT_ADDON_PACKS,
  DEFAULT_PRODUCT_PLANS,
  normalizePlan,
  type PlanKind,
  type ProductPlan,
} from '../plans';
import {
  appendServerAuditLog,
  deleteServerPlan,
  readServerPlans,
  upsertServerPlan,
} from './telemetry-store';
import {
  getSupabaseServerConfig,
  requireAdminSession,
  supabaseRest,
} from './core/supabase-admin';

interface SupabasePlanRow {
  id: string;
  name: string;
  tagline: string;
  credits: number;
  price_inr: number;
  billing_cycle: 'one_time' | 'monthly';
  badge: string | null;
  features: string[] | null;
  status: 'draft' | 'published' | 'archived';
  show_on_website: boolean;
  show_in_billing: boolean;
  popular: boolean;
  sort_order: number;
  plan_kind?: PlanKind | null;
  campaign_quota?: number | null;
  marketing_access?: boolean | null;
  updated_at: string;
}

function mapRowToPlan(row: SupabasePlanRow): ProductPlan {
  return normalizePlan({
    id: row.id,
    name: row.name,
    tagline: row.tagline,
    credits: row.credits,
    priceInr: row.price_inr,
    billingCycle: row.billing_cycle,
    planKind: row.plan_kind === 'addon_pack' ? 'addon_pack' : 'subscription',
    campaignQuota: Number(row.campaign_quota) || 0,
    marketingAccess: Boolean(row.marketing_access),
    badge: row.badge || undefined,
    features: Array.isArray(row.features) ? row.features : [],
    status: row.status,
    showOnWebsite: row.show_on_website,
    showInBilling: row.show_in_billing,
    popular: row.popular,
    sortOrder: row.sort_order,
    updatedAt: row.updated_at,
  });
}

async function fetchPlansFromSupabase(onlyPublished: boolean): Promise<ProductPlan[] | null> {
  const filter = onlyPublished ? '&status=eq.published' : '';
  const res = await supabaseRest<SupabasePlanRow[]>(
    `subscription_plans?select=*${filter}&order=sort_order.asc`
  );
  if (!res.ok || !Array.isArray(res.data) || res.data.length === 0) return null;
  return res.data.map(mapRowToPlan);
}

async function upsertPlanToSupabase(
  plan: ProductPlan,
  accessToken?: string
): Promise<{ ok: boolean; error?: string }> {
  const cfg = getSupabaseServerConfig();
  if (!cfg) return { ok: true };
  const res = await supabaseRest('subscription_plans', {
    method: 'POST',
    accessToken,
    headers: {
      Prefer: 'resolution=merge-duplicates,return=representation',
    },
    body: JSON.stringify({
      id: plan.id,
      name: plan.name,
      tagline: plan.tagline,
      credits: plan.credits,
      price_inr: plan.priceInr,
      billing_cycle: plan.billingCycle,
      badge: plan.badge || null,
      features: plan.features,
      status: plan.status,
      show_on_website: plan.showOnWebsite,
      show_in_billing: plan.showInBilling,
      popular: plan.popular,
      sort_order: plan.sortOrder,
      plan_kind: plan.planKind,
      campaign_quota: plan.campaignQuota,
      marketing_access: plan.marketingAccess,
      updated_at: plan.updatedAt,
    }),
  });
  return { ok: res.ok, error: res.error };
}

async function deletePlanFromSupabase(
  planId: string,
  accessToken?: string
): Promise<{ ok: boolean; error?: string }> {
  const cfg = getSupabaseServerConfig();
  if (!cfg) return { ok: true };
  const res = await supabaseRest(
    `subscription_plans?id=eq.${encodeURIComponent(planId)}`,
    {
      method: 'DELETE',
      accessToken,
    }
  );
  return { ok: res.ok, error: res.error };
}

export const fetchPublishedPlansServerFn = createServerFn({ method: 'GET' }).handler(async () => {
  const sbPlans = await fetchPlansFromSupabase(true);
  if (sbPlans && sbPlans.length > 0) {
    return { plans: sbPlans, source: 'supabase' as const };
  }
  const localPlans = await readServerPlans();
  const published = localPlans.filter((p) => p.status === 'published');
  return {
    plans: published.length > 0 ? published : [...DEFAULT_PRODUCT_PLANS, ...DEFAULT_ADDON_PACKS],
    source: 'telemetry' as const,
  };
});

export const fetchAllPlansAdminServerFn = createServerFn({ method: 'POST' })
  .validator((data: { adminEmail: string; accessToken?: string }) => ({
    adminEmail: String(data?.adminEmail || '').trim().toLowerCase(),
    accessToken: data?.accessToken,
  }))
  .handler(async ({ data }) => {
    const auth = await requireAdminSession(data);
    if (!auth.ok) {
      return { authorized: false as const, plans: [] as ProductPlan[] };
    }
    const sbPlans = await fetchPlansFromSupabase(false);
    const localPlans = await readServerPlans();
    const plans = sbPlans && sbPlans.length > 0 ? sbPlans : localPlans;
    return { authorized: true as const, plans };
  });

export const upsertPlanAdminServerFn = createServerFn({ method: 'POST' })
  .validator(
    (data: {
      adminEmail: string;
      accessToken?: string;
      plan: Partial<ProductPlan> & { id: string; name: string };
    }) => data
  )
  .handler(async ({ data }) => {
    const auth = await requireAdminSession(data);
    if (!auth.ok) {
      return { ok: false as const, error: auth.error };
    }
    const normalized = normalizePlan({
      ...data.plan,
      updatedAt: new Date().toISOString(),
    });
    const sbWrite = await upsertPlanToSupabase(normalized, data.accessToken);
    if (!sbWrite.ok) {
      return { ok: false as const, error: sbWrite.error || 'Failed to save plan to database' };
    }
    const plans = await upsertServerPlan(normalized);
    const ts = new Date().toISOString();
    await appendServerAuditLog({
      id: `aud_${Date.now().toString(36)}`,
      actorId: auth.email,
      action: normalized.status === 'published' ? 'plan.launched' : 'plan.saved',
      entityType: 'subscription_plan',
      entityId: normalized.id,
      reason: `Updated plan "${normalized.name}" (₹${normalized.priceInr}, ${normalized.credits} Cr, status=${normalized.status})`,
      traceId: `tr_${Date.now().toString(36)}`,
      prevHash: 'server',
      hash: `h_${normalized.id}_${Date.now().toString(36)}`,
      createdAt: ts,
    });
    return { ok: true as const, plan: normalized, plans };
  });

export const deletePlanAdminServerFn = createServerFn({ method: 'POST' })
  .validator(
    (data: { adminEmail: string; accessToken?: string; planId: string }) => data
  )
  .handler(async ({ data }) => {
    const auth = await requireAdminSession(data);
    if (!auth.ok) {
      return { ok: false as const, error: auth.error };
    }
    const sbDelete = await deletePlanFromSupabase(data.planId, data.accessToken);
    if (!sbDelete.ok) {
      return { ok: false as const, error: sbDelete.error || 'Failed to delete plan from database' };
    }
    const plans = await deleteServerPlan(data.planId);
    const ts = new Date().toISOString();
    await appendServerAuditLog({
      id: `aud_${Date.now().toString(36)}`,
      actorId: auth.email,
      action: 'plan.deleted',
      entityType: 'subscription_plan',
      entityId: data.planId,
      reason: `Deleted plan "${data.planId}"`,
      traceId: `tr_${Date.now().toString(36)}`,
      prevHash: 'server',
      hash: `h_${data.planId}_${Date.now().toString(36)}`,
      createdAt: ts,
    });
    return { ok: true as const, plans };
  });
