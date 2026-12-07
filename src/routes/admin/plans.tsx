import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Plus,
  Rocket,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  computePricePerCredit,
  type PlanBillingCycle,
  type PlanStatus,
  type ProductPlan,
} from '../../lib/plans';
import {
  deletePlanAdminServerFn,
  fetchAllPlansAdminServerFn,
  upsertPlanAdminServerFn,
} from '../../lib/server/plans';
import { useAuthStore } from '../../stores/useAuthStore';
import { usePlanStore } from '../../stores/usePlanStore';
import { useAdminTelemetryStore } from '../../stores/useAdminTelemetryStore';
import { adminSupabase } from '../../lib/supabase';
import { SelectField } from '../../components/ui/SelectField';

export const Route = createFileRoute('/admin/plans')({
  component: AdminPlanSetupPage,
});

interface PlanDraftForm {
  id: string;
  name: string;
  tagline: string;
  credits: number;
  priceInr: number;
  billingCycle: PlanBillingCycle;
  badge: string;
  featuresText: string;
  status: PlanStatus;
  showOnWebsite: boolean;
  showInBilling: boolean;
  popular: boolean;
  sortOrder: number;
  isNew: boolean;
}

function emptyDraft(nextSortOrder: number): PlanDraftForm {
  return {
    id: `pack-custom-${Date.now().toString(36).slice(-4)}`,
    name: '',
    tagline: '',
    credits: 100,
    priceInr: 1999,
    billingCycle: 'one_time',
    badge: '',
    featuresText: '100 Creation Credits\nStandard & 2K Resolution\nDirect Garment Draping',
    status: 'draft',
    showOnWebsite: true,
    showInBilling: true,
    popular: false,
    sortOrder: nextSortOrder,
    isNew: true,
  };
}

function planToDraft(plan: ProductPlan): PlanDraftForm {
  return {
    id: plan.id,
    name: plan.name,
    tagline: plan.tagline,
    credits: plan.credits,
    priceInr: plan.priceInr,
    billingCycle: plan.billingCycle,
    badge: plan.badge || '',
    featuresText: plan.features.join('\n'),
    status: plan.status,
    showOnWebsite: plan.showOnWebsite,
    showInBilling: plan.showInBilling,
    popular: plan.popular,
    sortOrder: plan.sortOrder,
    isNew: false,
  };
}

function AdminPlanSetupPage() {
  const user = useAuthStore((s) => s.user);
  const setPublicPlans = usePlanStore((s) => s.setPlans);
  const recordAuditLog = useAdminTelemetryStore((s) => s.recordAuditLog);

  const getAccessToken = async (): Promise<string | undefined> => {
    if (!adminSupabase) return undefined;
    const { data } = await adminSupabase.auth.getSession();
    return data.session?.access_token;
  };

  const [plans, setPlans] = useState<ProductPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<PlanDraftForm | null>(null);

  const adminEmail = user?.email || '';

  const loadPlans = async () => {
    if (!adminEmail) return;
    setLoading(true);
    try {
      const accessToken = await getAccessToken();
      const res = await fetchAllPlansAdminServerFn({ data: { adminEmail, accessToken } });
      if (res.authorized) {
        setPlans(res.plans);
        setPublicPlans(res.plans.filter((p) => p.status === 'published'));
      }
    } catch {
      toast.error('Failed to load product plans.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPlans();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminEmail]);

  const stats = useMemo(() => {
    const published = plans.filter((p) => p.status === 'published');
    const drafts = plans.filter((p) => p.status === 'draft');
    return {
      total: plans.length,
      publishedCount: published.length,
      draftCount: drafts.length,
      websiteCount: published.filter((p) => p.showOnWebsite).length,
      billingCount: published.filter((p) => p.showInBilling).length,
    };
  }, [plans]);

  const savePlan = async (targetStatus?: PlanStatus) => {
    if (!editing) return;
    if (!editing.name.trim()) {
      toast.error('Plan name is required.');
      return;
    }
    if (!editing.id.trim()) {
      toast.error('Plan ID / slug is required.');
      return;
    }
    if (editing.credits <= 0) {
      toast.error('Credits must be greater than 0.');
      return;
    }
    if (editing.priceInr < 0) {
      toast.error('Price cannot be negative.');
      return;
    }

    setSaving(true);
    const finalStatus = targetStatus ?? editing.status;
    try {
      const accessToken = await getAccessToken();
      const res = await upsertPlanAdminServerFn({
        data: {
          adminEmail,
          accessToken,
          plan: {
            id: editing.id,
            name: editing.name,
            tagline: editing.tagline,
            credits: editing.credits,
            priceInr: editing.priceInr,
            billingCycle: editing.billingCycle,
            badge: editing.badge || undefined,
            features: editing.featuresText
              .split('\n')
              .map((line) => line.trim())
              .filter(Boolean),
            status: finalStatus,
            showOnWebsite: editing.showOnWebsite,
            showInBilling: editing.showInBilling,
            popular: editing.popular,
            sortOrder: editing.sortOrder,
          },
        },
      });

      if (!res.ok) {
        toast.error(res.error || 'Could not save plan.');
        return;
      }

      setPlans(res.plans);
      setPublicPlans(res.plans.filter((p) => p.status === 'published'));
      recordAuditLog({
        actorId: adminEmail,
        action: finalStatus === 'published' ? 'plan.launched' : 'plan.saved',
        entityType: 'subscription_plan',
        entityId: res.plan.id,
        reason: `${res.plan.name} (₹${res.plan.priceInr}, ${res.plan.credits} Cr, ${finalStatus})`,
        traceId: `tr_${Date.now().toString(36)}`,
      });
      toast.success(
        finalStatus === 'published'
          ? `"${res.plan.name}" is now LIVE on website & user billing.`
          : `"${res.plan.name}" saved as ${finalStatus}.`
      );
      setEditing(null);
    } catch {
      toast.error('Failed to save plan.');
    } finally {
      setSaving(false);
    }
  };

  const quickToggleLaunch = async (plan: ProductPlan) => {
    const nextStatus: PlanStatus = plan.status === 'published' ? 'draft' : 'published';
    setSaving(true);
    try {
      const accessToken = await getAccessToken();
      const res = await upsertPlanAdminServerFn({
        data: {
          adminEmail,
          accessToken,
          plan: { ...plan, status: nextStatus },
        },
      });
      if (res.ok) {
        setPlans(res.plans);
        setPublicPlans(res.plans.filter((p) => p.status === 'published'));
        toast.success(
          nextStatus === 'published'
            ? `"${plan.name}" launched to web & user billing.`
            : `"${plan.name}" moved back to draft (hidden from users).`
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (plan: ProductPlan) => {
    setSaving(true);
    try {
      const accessToken = await getAccessToken();
      const res = await deletePlanAdminServerFn({
        data: {
          adminEmail,
          accessToken,
          planId: plan.id,
        },
      });
      if (res.ok) {
        setPlans(res.plans);
        setPublicPlans(res.plans.filter((p) => p.status === 'published'));
        toast.success(`Deleted plan "${plan.name}".`);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            PRODUCT / PLAN SETUP &amp; LAUNCH
          </p>
          <h1 className="mt-1 font-serif text-3xl font-normal text-zinc-900">
            Plan Setup &amp; Web Launch
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Create, edit, and launch credit plans. Published plans immediately display on the public website and user billing.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEditing(emptyDraft(plans.length + 1))}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-zinc-900 px-5 text-xs font-semibold text-white hover:bg-zinc-800"
        >
          <Plus size={14} /> Create New Plan
        </button>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
          <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            Total Plans
          </div>
          <div className="mt-1.5 font-serif text-2xl text-zinc-900">{stats.total}</div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
          <div className="font-mono text-[10px] uppercase tracking-wider text-emerald-700">
            Live on Web
          </div>
          <div className="mt-1.5 font-serif text-2xl text-emerald-700">
            {stats.publishedCount}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
          <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            Website (#pricing)
          </div>
          <div className="mt-1.5 font-serif text-2xl text-zinc-900">{stats.websiteCount}</div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
          <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            User Billing (/app)
          </div>
          <div className="mt-1.5 font-serif text-2xl text-zinc-900">{stats.billingCount}</div>
        </div>
      </div>

      {/* Plans Grid */}
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-zinc-200 bg-white py-16 text-sm text-zinc-500">
          <Loader2 size={18} className="mr-2 animate-spin" /> Loading plans...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {plans.map((plan) => {
            const isLive = plan.status === 'published';
            return (
              <div
                key={plan.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-5 transition-all ${
                  isLive ? 'border-zinc-300 shadow-sm' : 'border-dashed border-zinc-300 opacity-85'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                            isLive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {isLive ? <Globe size={10} /> : <EyeOff size={10} />}
                          {plan.status}
                        </span>
                        {plan.badge && (
                          <span className="rounded-full bg-zinc-900 px-2 py-0.5 font-mono text-[9px] font-semibold uppercase text-white">
                            {plan.badge}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 font-serif text-xl text-zinc-900">{plan.name}</h3>
                      <p className="font-mono text-[10px] text-zinc-400">
                        id: {plan.id} · order #{plan.sortOrder}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className="font-serif text-3xl text-zinc-900">
                      ₹{plan.priceInr.toLocaleString('en-IN')}
                    </span>
                    <span className="text-xs text-zinc-500">
                      {plan.billingCycle === 'monthly' ? '/ month' : '/ pack'}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 font-mono text-xs">
                    <span className="font-semibold text-amber-700">{plan.credits} Credits</span>
                    <span className="text-zinc-400">·</span>
                    <span className="text-zinc-500">₹{plan.pricePerCredit}/Cr</span>
                  </div>

                  <p className="mt-2.5 text-xs text-zinc-600">{plan.tagline}</p>

                  <ul className="mt-4 space-y-1.5 border-t border-zinc-100 pt-3">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2 text-xs text-zinc-700">
                        <Check size={13} className="mt-0.5 shrink-0 text-emerald-600" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-4 flex flex-wrap gap-1.5 text-[10px] font-mono">
                    <span
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 ${
                        plan.showOnWebsite
                          ? 'bg-zinc-100 text-zinc-700'
                          : 'bg-zinc-50 text-zinc-400 line-through'
                      }`}
                    >
                      <Eye size={10} /> Website
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 ${
                        plan.showInBilling
                          ? 'bg-zinc-100 text-zinc-700'
                          : 'bg-zinc-50 text-zinc-400 line-through'
                      }`}
                    >
                      <Sparkles size={10} /> User Billing
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex items-center gap-2 border-t border-zinc-100 pt-4">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void quickToggleLaunch(plan)}
                    className={`flex-1 inline-flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-colors ${
                      isLive
                        ? 'border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100'
                        : 'bg-emerald-600 text-white hover:bg-emerald-700'
                    }`}
                  >
                    <Rocket size={13} />
                    {isLive ? 'Move to Draft' : 'Launch on Web'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(planToDraft(plan))}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                    title="Edit plan"
                  >
                    <Edit3 size={14} />
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleDelete(plan)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-200 text-red-600 hover:bg-red-50"
                    title="Delete plan"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Plan Editor Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
                  {editing.isNew ? 'CREATE PLAN' : 'EDIT PLAN'}
                </p>
                <h2 className="font-serif text-2xl text-zinc-900">
                  {editing.name || 'New Credit Plan'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">Plan Name</label>
                <input
                  type="text"
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  placeholder="e.g. Studio Growth"
                  className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Plan ID / Slug
                </label>
                <input
                  type="text"
                  disabled={!editing.isNew}
                  value={editing.id}
                  onChange={(e) => setEditing({ ...editing, id: e.target.value })}
                  placeholder="pack-growth"
                  className="h-10 w-full rounded-xl border border-zinc-200 px-3 font-mono text-xs disabled:bg-zinc-50 disabled:text-zinc-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Price (INR ₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={editing.priceInr}
                  onChange={(e) =>
                    setEditing({ ...editing, priceInr: parseInt(e.target.value || '0', 10) })
                  }
                  className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Included Credits
                </label>
                <input
                  type="number"
                  min={1}
                  value={editing.credits}
                  onChange={(e) =>
                    setEditing({ ...editing, credits: parseInt(e.target.value || '1', 10) })
                  }
                  className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm"
                />
                <p className="mt-1 font-mono text-[10px] text-zinc-500">
                  Unit economics: ₹{computePricePerCredit(editing.priceInr, editing.credits)} / credit
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Billing Cycle
                </label>
                <SelectField
                  value={editing.billingCycle}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      billingCycle: e.target.value as PlanBillingCycle,
                    })
                  }
                >
                  <option value="one_time">One-Time Credit Pack</option>
                  <option value="monthly">Monthly Subscription</option>
                </SelectField>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Badge (optional)
                </label>
                <input
                  type="text"
                  value={editing.badge}
                  onChange={(e) => setEditing({ ...editing, badge: e.target.value })}
                  placeholder="MOST POPULAR / BEST VALUE"
                  className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-zinc-700">Tagline</label>
                <input
                  type="text"
                  value={editing.tagline}
                  onChange={(e) => setEditing({ ...editing, tagline: e.target.value })}
                  placeholder="Short description shown on website & billing cards"
                  className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Features (one per line)
                </label>
                <textarea
                  rows={4}
                  value={editing.featuresText}
                  onChange={(e) => setEditing({ ...editing, featuresText: e.target.value })}
                  className="w-full rounded-xl border border-zinc-200 p-3 text-xs leading-relaxed"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">Sort Order</label>
                <input
                  type="number"
                  value={editing.sortOrder}
                  onChange={(e) =>
                    setEditing({ ...editing, sortOrder: parseInt(e.target.value || '1', 10) })
                  }
                  className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm"
                />
              </div>

              <div className="flex flex-col justify-center gap-2 pt-2">
                <label className="flex items-center gap-2 text-xs text-zinc-700">
                  <input
                    type="checkbox"
                    checked={editing.showOnWebsite}
                    onChange={(e) => setEditing({ ...editing, showOnWebsite: e.target.checked })}
                  />
                  Display on Public Website (#pricing)
                </label>
                <label className="flex items-center gap-2 text-xs text-zinc-700">
                  <input
                    type="checkbox"
                    checked={editing.showInBilling}
                    onChange={(e) => setEditing({ ...editing, showInBilling: e.target.checked })}
                  />
                  Display on User Billing (/app/billing)
                </label>
                <label className="flex items-center gap-2 text-xs text-zinc-700">
                  <input
                    type="checkbox"
                    checked={editing.popular}
                    onChange={(e) => setEditing({ ...editing, popular: e.target.checked })}
                  />
                  Highlight as Popular Card
                </label>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-zinc-100 pt-4">
              <button
                type="button"
                disabled={saving}
                onClick={() => setEditing(null)}
                className="h-10 rounded-xl border border-zinc-200 px-4 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void savePlan('draft')}
                className="h-10 rounded-xl border border-zinc-300 bg-zinc-100 px-4 text-xs font-semibold text-zinc-900 hover:bg-zinc-200"
              >
                Save as Draft
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void savePlan('published')}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-zinc-900 px-5 text-xs font-semibold text-white hover:bg-zinc-800"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Rocket size={14} />}
                Launch on Web
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
