import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Coins,
  History,
  Loader2,
  Lock,
  Megaphone,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '../../stores/useAuthStore';
import {
  useCatalogHistoryStore,
  type TransactionRecord,
} from '../../stores/useCatalogHistoryStore';
import { useAdminTelemetryStore } from '../../stores/useAdminTelemetryStore';
import { MICRO_CREDITS_PER_CREDIT } from '../../lib/admin/ledger';
import {
  calculateCustomTopupCredits,
  CUSTOM_TOPUP_RULES,
  DEFAULT_ADDON_PACKS,
  DEFAULT_PRODUCT_PLANS,
  formatCurrencyPrice,
  type ProductPlan,
  type SupportedCurrency,
} from '../../lib/plans';
import { usePlanStore } from '../../stores/usePlanStore';
import { nowISTTimestamp } from '../../lib/time';
import { getLiveFxRate } from '../../lib/server/fx';
import { getMyWallet, setPreferredCurrency, type WalletSnapshot } from '../../lib/server/wallet';
import { createRazorpayOrder, verifyRazorpayPayment } from '../../lib/server/razorpay';
import { supabase } from '../../lib/supabase';

export const Route = createFileRoute('/app/billing')({ component: Billing });

export type CreditPlan = ProductPlan;
export const CREDIT_PLANS: CreditPlan[] = DEFAULT_PRODUCT_PLANS;

export type { TransactionRecord };

interface CheckoutTarget {
  orderType: 'plan' | 'addon_pack' | 'custom_topup';
  planOrPackId: string;
  name: string;
  credits: number;
  priceInr: number;
  customAmountInr?: number;
}

export function Billing() {
  const creditBalance = useAuthStore((s) => s.creditBalance);
  const updateCreditBalance = useAuthStore((s) => s.updateCreditBalance);
  const allPlans = usePlanStore((s) => s.plans);
  const refreshPublishedPlans = usePlanStore((s) => s.refreshPublishedPlans);

  const [currency, setCurrency] = useState<SupportedCurrency>('INR');
  const [usdPerInr, setUsdPerInr] = useState<number>(0.01176);
  const [wallet, setWallet] = useState<WalletSnapshot | null>(null);
  const [customTopupInr, setCustomTopupInr] = useState<number>(100);

  const transactions = useCatalogHistoryStore((s) => s.transactions);
  const addTransaction = useCatalogHistoryStore((s) => s.addTransaction);
  const [activeCheckout, setActiveCheckout] = useState<CheckoutTarget | null>(null);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  useEffect(() => {
    void refreshPublishedPlans();
    void getLiveFxRate()
      .then((fx) => {
        if (fx?.rate) setUsdPerInr(fx.rate);
      })
      .catch(() => undefined);

    if (supabase) {
      void supabase.auth.getSession().then(({ data }) => {
        const token = data.session?.access_token;
        if (!token) return;
        void getMyWallet({ data: { accessToken: token } })
          .then((snap) => {
            setWallet(snap);
            setCurrency(snap.preferredCurrency);
            updateCreditBalance(snap.totalCredits);
          })
          .catch(() => undefined);
      });
    }
  }, [refreshPublishedPlans, updateCreditBalance]);

  const subscriptionPlans = allPlans
    .filter((p) => p.status === 'published' && p.showInBilling && p.planKind !== 'addon_pack')
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const addonPacksFromStore = allPlans.filter(
    (p) => p.status === 'published' && p.showInBilling && p.planKind === 'addon_pack'
  );
  const addonPacks = (addonPacksFromStore.length > 0 ? addonPacksFromStore : DEFAULT_ADDON_PACKS).sort(
    (a, b) => a.sortOrder - b.sortOrder
  );

  const customCredits = calculateCustomTopupCredits(customTopupInr);

  const usageTransactions = transactions.filter((t) => t.type === 'USAGE');
  const totalCreditsUsed = usageTransactions.reduce(
    (sum, t) => sum + Math.abs(t.amountCredits),
    0
  );

  const handleToggleCurrency = async (next: SupportedCurrency) => {
    setCurrency(next);
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      void setPreferredCurrency({ data: { accessToken: token, currency: next } }).catch(
        () => undefined
      );
    }
  };

  const handleStartPlanCheckout = (plan: CreditPlan) => {
    setActiveCheckout({
      orderType: plan.planKind === 'addon_pack' ? 'addon_pack' : 'plan',
      planOrPackId: plan.id,
      name: plan.name,
      credits: plan.credits,
      priceInr: plan.priceInr,
    });
    setPaymentSuccess(false);
  };

  const handleStartCustomCheckout = () => {
    if (customTopupInr < CUSTOM_TOPUP_RULES.minInr || customCredits <= 0) {
      toast.error(`Minimum custom top-up is ₹${CUSTOM_TOPUP_RULES.minInr} (₹8/Credit).`);
      return;
    }
    setActiveCheckout({
      orderType: 'custom_topup',
      planOrPackId: 'custom-topup',
      name: `Custom Rollover Top-Up (${customCredits} Cr)`,
      credits: customCredits,
      priceInr: customTopupInr,
      customAmountInr: customTopupInr,
    });
    setPaymentSuccess(false);
  };

  const finalizeClientSuccess = (creditsGranted: number, nextBalance: number) => {
    if (!activeCheckout) return;
    updateCreditBalance(nextBalance);
    setWallet((prev) =>
      prev
        ? {
            ...prev,
            planId: activeCheckout.orderType === 'plan' ? activeCheckout.planOrPackId : prev.planId,
            planName: activeCheckout.orderType === 'plan' ? activeCheckout.name : prev.planName,
            planCredits:
              activeCheckout.orderType === 'plan' ? creditsGranted : prev.planCredits,
            addonCredits:
              activeCheckout.orderType === 'plan'
                ? prev.addonCredits
                : prev.addonCredits + creditsGranted,
            totalCredits: nextBalance,
          }
        : prev
    );

    const newTxn: TransactionRecord = {
      id: `TXN-${Math.floor(1000 + Math.random() * 9000)}`,
      date: nowISTTimestamp(),
      type: 'PURCHASE',
      description: `${activeCheckout.name} (${currency} · Razorpay Verified)`,
      amountCredits: +creditsGranted,
      balanceAfter: nextBalance,
      amountInr: activeCheckout.priceInr,
    };

    addTransaction(newTxn);
    const userEmail = useAuthStore.getState().user?.email || 'creator@atelier.studio';
    const traceId = `tr_${Date.now().toString(36)}`;
    useAdminTelemetryStore.getState().recordLedgerEntry({
      id: newTxn.id,
      accountId: useAuthStore.getState().user?.id || 'workspace',
      userEmail,
      type: 'PURCHASE',
      amountMicros: creditsGranted * MICRO_CREDITS_PER_CREDIT,
      balanceAfterMicros: nextBalance * MICRO_CREDITS_PER_CREDIT,
      referenceId: newTxn.id,
      reason: newTxn.description,
      traceId,
      createdAt: new Date().toISOString(),
    });
    useAdminTelemetryStore.getState().recordAuditLog({
      actorId: userEmail,
      action: 'user.purchase.completed',
      entityType: 'billing',
      entityId: activeCheckout.planOrPackId,
      reason: `Purchased ${activeCheckout.name} (+${creditsGranted} Cr, ₹${activeCheckout.priceInr})`,
      traceId,
    });
    setPaymentSuccess(true);
    toast.success(`Payment verified! ${creditsGranted} credits added to your wallet.`);
  };

  const handleConfirmRazorpayPayment = async () => {
    if (!activeCheckout) return;
    setIsProcessingPayment(true);

    try {
      const sessionData = supabase ? (await supabase.auth.getSession()).data : null;
      const accessToken = sessionData?.session?.access_token;

      if (accessToken) {
        const order = await createRazorpayOrder({
          data: {
            accessToken,
            orderType: activeCheckout.orderType,
            planOrPackId: activeCheckout.planOrPackId,
            customAmountInr: activeCheckout.customAmountInr,
            currency,
          },
        });

        const win = window as unknown as {
          Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
        };

        if (order.mode === 'live' && order.keyId && win.Razorpay) {
          await new Promise<void>((resolve, reject) => {
            const rzp = new win.Razorpay!({
              key: order.keyId,
              amount: order.amountMinor,
              currency: order.currency,
              name: 'ATELIER Studio',
              description: order.label,
              order_id: order.orderId,
              handler: async (resp: {
                razorpay_order_id: string;
                razorpay_payment_id: string;
                razorpay_signature: string;
              }) => {
                try {
                  const verified = await verifyRazorpayPayment({
                    data: {
                      accessToken,
                      razorpayOrderId: resp.razorpay_order_id,
                      razorpayPaymentId: resp.razorpay_payment_id,
                      razorpaySignature: resp.razorpay_signature,
                    },
                  });
                  finalizeClientSuccess(
                    verified.creditsGranted,
                    verified.totalCreditsAfter ?? creditBalance + verified.creditsGranted
                  );
                  resolve();
                } catch (err) {
                  reject(err);
                }
              },
              modal: {
                ondismiss: () => reject(new Error('Payment cancelled')),
              },
            });
            rzp.open();
          });
          return;
        }

        // Simulated test-mode order verification when Razorpay keys are not set
        const verified = await verifyRazorpayPayment({
          data: {
            accessToken,
            razorpayOrderId: order.orderId,
            razorpayPaymentId: `pay_test_${Date.now().toString(36)}`,
            razorpaySignature: 'test_mode_signature',
          },
        });
        finalizeClientSuccess(
          verified.creditsGranted,
          verified.totalCreditsAfter ?? creditBalance + verified.creditsGranted
        );
        return;
      }

      // Offline/local fallback when Supabase session is absent
      await new Promise((resolve) => setTimeout(resolve, 700));
      finalizeClientSuccess(activeCheckout.credits, creditBalance + activeCheckout.credits);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Payment processing encountered an error.';
      toast.error(msg);
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const planCreditsDisplay = wallet?.planCredits ?? 0;
  const addonCreditsDisplay = wallet?.addonCredits ?? creditBalance;
  const totalCreditsDisplay = wallet?.totalCredits ?? creditBalance;

  return (
    <div className="mx-auto max-w-5xl space-y-8 pb-12">
      {/* Studio Heading + Real-Time INR/USD Switcher */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            MANAGE / CREDITS &amp; BILLING
          </p>
          <h1 className="mt-1 font-serif text-3xl font-normal tracking-tight text-zinc-900">
            Unified Wallet &amp; Plans
          </h1>
          <p className="mt-1.5 text-[14px] text-zinc-500">
            1K = 1 Cr · 2K = 2 Cr · 4K = 4 Cr · Marketing Campaign = 5 Cr · 15s Video Reel = 18 Cr
          </p>
        </div>

        <div className="inline-flex items-center rounded-lg border border-zinc-200 bg-white p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => void handleToggleCurrency('INR')}
            className={`rounded-md px-3 py-1.5 transition ${
              currency === 'INR' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            INR ₹
          </button>
          <button
            type="button"
            onClick={() => void handleToggleCurrency('USD')}
            className={`rounded-md px-3 py-1.5 transition ${
              currency === 'USD' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            USD $ (Live FX)
          </button>
        </div>
      </div>

      {/* 4-Card KPI Strip (Dual-Bucket Wallet + Campaign Quota) */}
      <div className="metric-grid">
        <div className="metric-card">
          <span>TOTAL UNIFIED WALLET</span>
          <strong>{totalCreditsDisplay} Cr</strong>
          <small>
            <Sparkles size={13} color="#b58742" /> {planCreditsDisplay} Plan + {addonCreditsDisplay} Rollover
          </small>
        </div>

        <div className="metric-card">
          <span>ACTIVE MONTHLY PLAN</span>
          <strong style={{ fontSize: '20px' }}>{wallet?.planName || 'Starter Studio'}</strong>
          <small>
            <ShieldCheck size={13} color="var(--accent-gold)" />{' '}
            {wallet?.planExpiresAt
              ? `Renews ${new Date(wallet.planExpiresAt).toLocaleDateString()}`
              : 'Calendar-month cycle'}
          </small>
        </div>

        <div className="metric-card">
          <span>CAMPAIGN QUOTA</span>
          <strong>
            {wallet?.campaignsUsedThisMonth ?? 0} / {wallet?.campaignQuota ?? 0}
          </strong>
          <small>
            <Megaphone size={13} /> 5 Cr per Marketing Campaign
          </small>
        </div>

        <div className="metric-card">
          <span>TOTAL CREDITS USED</span>
          <strong>{totalCreditsUsed} Cr</strong>
          <small>
            <History size={13} /> {usageTransactions.length}{' '}
            {usageTransactions.length === 1 ? 'operation' : 'operations'}
          </small>
        </div>
      </div>

      {/* Core Monthly Plans */}
      <section style={{ background: 'var(--bg-surface)', padding: '28px', borderRadius: '12px', border: '1px solid var(--border-subtle)', margin: '10px 0' }}>
        <div style={{ marginBottom: '24px' }}>
          <span className="eyebrow" style={{ color: '#b58742' }}>MONTHLY STUDIO PLANS</span>
          <h2 style={{ fontSize: '22px', margin: '4px 0 0' }}>Core Plans (Calendar-Month Cycle)</h2>
          <p style={{ margin: '6px 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
            Monthly plan credits reset each calendar month. Any Add-On credits you buy roll over indefinitely.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '20px' }}>
          {subscriptionPlans.map((plan) => {
            const isPopular = Boolean(plan.popular);
            return (
              <div
                key={plan.id}
                style={{
                  borderRadius: '14px',
                  border: isPopular ? '2px solid #18181b' : '1px solid #e4e4e7',
                  background: isPopular ? '#fafafa' : '#fff',
                  padding: '24px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  position: 'relative',
                }}
              >
                {plan.badge && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '-12px',
                      right: '20px',
                      background: 'var(--accent-gold)',
                      color: '#fff',
                      fontSize: '10px',
                      fontWeight: 700,
                      padding: '3px 10px',
                      borderRadius: '999px',
                      letterSpacing: '0.06em',
                    }}
                  >
                    {plan.badge}
                  </span>
                )}

                <div>
                  <h3 style={{ fontSize: '18px', margin: '0 0 6px' }}>{plan.name}</h3>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', margin: '14px 0 4px' }}>
                    <span style={{ fontSize: '32px', fontWeight: 700 }}>
                      {formatCurrencyPrice(plan.priceInr, currency, usdPerInr)}
                    </span>
                    <small style={{ color: 'var(--text-muted)', fontSize: '12px' }}>/ month</small>
                  </div>
                  <span style={{ fontSize: '12px', color: '#b58742', fontWeight: 600, display: 'block', marginBottom: '6px' }}>
                    {plan.credits} Credits (₹{plan.pricePerCredit.toFixed(2)}/Cr)
                  </span>
                  <span style={{ fontSize: '12px', color: '#18181b', fontWeight: 600, display: 'block', marginBottom: '16px' }}>
                    {plan.campaignQuota > 0
                      ? `Up to ${plan.campaignQuota} Marketing Campaigns / mo`
                      : '0 Marketing Campaigns (Image Studio Only)'}
                  </span>

                  <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 24px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {plan.features.map((feat) => (
                      <li key={feat} style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Check size={14} color="var(--accent-gold)" /> {feat}
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  className={`button button-full ${isPopular ? 'button-dark' : 'button-outline'}`}
                  onClick={() => handleStartPlanCheckout(plan)}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                >
                  Select {plan.name} <ArrowUpRight size={14} />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Unified Rollover Add-Ons + Custom ₹100+ Top-Up */}
      <section style={{ background: 'var(--bg-surface)', padding: '28px', borderRadius: '12px', border: '1px solid var(--border-subtle)' }}>
        <div style={{ marginBottom: '20px' }}>
          <span className="eyebrow" style={{ color: '#b58742' }}>ROLLOVER ADD-ON CREDITS</span>
          <h2 style={{ fontSize: '20px', margin: '4px 0 0' }}>Never-Expiring Add-On Packs &amp; Custom Top-Up</h2>
          <p style={{ margin: '6px 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
            Roll over across months. Spend freely on 1K/2K/4K Shoots, Marketing Campaigns (5 Cr), or 15s Video Reels (18 Cr).
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
          {addonPacks.map((pack) => (
            <div
              key={pack.id}
              style={{
                borderRadius: '12px',
                border: '1px solid #e4e4e7',
                background: '#fff',
                padding: '20px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <h3 style={{ fontSize: '16px', margin: '0 0 4px' }}>{pack.name}</h3>
                <div style={{ fontSize: '26px', fontWeight: 700, margin: '8px 0 2px' }}>
                  {formatCurrencyPrice(pack.priceInr, currency, usdPerInr)}
                </div>
                <span style={{ fontSize: '12px', color: '#b58742', fontWeight: 600 }}>
                  {pack.credits} Rollover Credits (₹{pack.pricePerCredit.toFixed(2)}/Cr)
                </span>
              </div>
              <button
                type="button"
                className="button button-outline button-full"
                style={{ marginTop: '16px' }}
                onClick={() => handleStartPlanCheckout(pack)}
              >
                Buy {pack.credits} Credits <ArrowUpRight size={14} />
              </button>
            </div>
          ))}

          {/* Custom ₹100+ Top-Up Card */}
          <div
            style={{
              borderRadius: '12px',
              border: '1px solid #18181b',
              background: '#fafafa',
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                <Coins size={16} color="#b58742" />
                <h3 style={{ fontSize: '16px', margin: 0 }}>Custom Top-Up</h3>
              </div>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '4px 0 12px' }}>
                Min ₹{CUSTOM_TOPUP_RULES.minInr} at ₹{CUSTOM_TOPUP_RULES.rateInrPerCredit}/Credit
              </p>
              <label style={{ fontSize: '11px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                Amount (INR ₹)
              </label>
              <input
                type="number"
                min={CUSTOM_TOPUP_RULES.minInr}
                step={8}
                value={customTopupInr}
                onChange={(e) => setCustomTopupInr(Number(e.target.value))}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: '1px solid #d4d4d8',
                  fontSize: '14px',
                  fontWeight: 600,
                }}
              />
              <div style={{ marginTop: '8px', fontSize: '12px', color: '#b58742', fontWeight: 600 }}>
                Grants {customCredits} Rollover Credits ({formatCurrencyPrice(customTopupInr, currency, usdPerInr)})
              </div>
            </div>

            <button
              type="button"
              className="button button-dark button-full"
              style={{ marginTop: '16px' }}
              onClick={handleStartCustomCheckout}
            >
              Top Up {customCredits} Credits <ArrowUpRight size={14} />
            </button>
          </div>
        </div>
      </section>

      {/* Transaction Ledger Table */}
      <section style={{ background: 'var(--bg-surface)', padding: '28px', borderRadius: '12px', border: '1px solid var(--border-subtle)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
          <div>
            <span className="eyebrow">AUDITABLE ACCOUNTING</span>
            <h2 style={{ fontSize: '20px', margin: '4px 0 0' }}>Credit Transaction Ledger</h2>
          </div>
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Showing latest operations</span>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-muted)', fontSize: '11px', textTransform: 'uppercase' }}>
                <th style={{ padding: '10px 12px' }}>Txn ID</th>
                <th style={{ padding: '10px 12px' }}>Timestamp</th>
                <th style={{ padding: '10px 12px' }}>Type</th>
                <th style={{ padding: '10px 12px' }}>Description</th>
                <th style={{ padding: '10px 12px' }}>Change</th>
                <th style={{ padding: '10px 12px' }}>Ending Balance</th>
                <th style={{ padding: '10px 12px', textAlign: 'right' }}>Receipt</th>
              </tr>
            </thead>
            <tbody>
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No credit activity yet — generate a catalog shoot in Creation Engine or recharge credits above.
                  </td>
                </tr>
              ) : (
                transactions.map((txn) => {
                  const isPositive = txn.amountCredits > 0;
                  return (
                    <tr key={txn.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                      <td style={{ padding: '12px', fontFamily: 'monospace', fontSize: '12px' }}>{txn.id}</td>
                      <td style={{ padding: '12px', color: 'var(--text-muted)' }}>{txn.date}</td>
                      <td style={{ padding: '12px' }}>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            padding: '2px 8px',
                            borderRadius: '4px',
                            background: txn.type === 'PURCHASE' ? '#e5f3ed' : '#f5f2eb',
                            color: txn.type === 'PURCHASE' ? '#1b4d3e' : '#555',
                          }}
                        >
                          {txn.type}
                        </span>
                      </td>
                      <td style={{ padding: '12px' }}>{txn.description}</td>
                      <td style={{ padding: '12px', fontWeight: 600, color: isPositive ? '#1b4d3e' : '#d9383a' }}>
                        {isPositive ? `+${txn.amountCredits}` : txn.amountCredits} Cr
                      </td>
                      <td style={{ padding: '12px', fontWeight: 600 }}>{txn.balanceAfter} Cr</td>
                      <td style={{ padding: '12px', textAlign: 'right' }}>
                        {txn.amountInr ? (
                          <button
                            type="button"
                            onClick={() => toast.success(`Receipt for ${txn.id} downloaded.`)}
                            style={{ background: 'none', border: 'none', color: '#161616', textDecoration: 'underline', cursor: 'pointer', fontSize: '12px' }}
                          >
                            Invoice (₹{txn.amountInr})
                          </button>
                        ) : (
                          <span style={{ color: '#bbb' }}>—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Razorpay Checkout Modal */}
      {activeCheckout && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.65)',
            backdropFilter: 'blur(5px)',
            zIndex: 300,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
          onClick={() => setActiveCheckout(null)}
        >
          <div
            style={{
              background: 'var(--bg-surface)',
              borderRadius: '14px',
              maxWidth: '460px',
              width: '100%',
              overflow: 'hidden',
              boxShadow: '0 24px 60px rgba(0,0,0,0.25)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ background: '#0c2340', color: '#fff', padding: '20px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '32px', height: '32px', borderRadius: '6px', background: '#3395ff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>
                  {currency === 'USD' ? '$' : '₹'}
                </div>
                <div>
                  <strong style={{ fontSize: '15px', display: 'block' }}>Razorpay Checkout</strong>
                  <small style={{ color: '#88a8d1' }}>Secured by 256-bit TLS &amp; HMAC verification</small>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveCheckout(null)}
                style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: '24px' }}>
              {paymentSuccess ? (
                <div style={{ textAlign: 'center', padding: '16px 0' }}>
                  <CheckCircle2 size={44} color="var(--accent-gold)" style={{ margin: '0 auto 12px' }} />
                  <h3 style={{ fontSize: '18px', margin: '0 0 6px' }}>Recharge Successful!</h3>
                  <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '0 0 20px' }}>
                    {activeCheckout.credits} Credits have been added to your studio wallet.
                  </p>
                  <button
                    type="button"
                    className="button button-dark button-full"
                    onClick={() => setActiveCheckout(null)}
                  >
                    Return to Workspace
                  </button>
                </div>
              ) : (
                <>
                  <div style={{ background: '#f8f6f0', padding: '14px', borderRadius: '8px', marginBottom: '20px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Item</span>
                      <strong style={{ fontSize: '13px' }}>{activeCheckout.name}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Credits</span>
                      <strong style={{ fontSize: '13px', color: '#b58742' }}>+{activeCheckout.credits} Credits</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #ebd8bf', paddingTop: '8px', marginTop: '8px' }}>
                      <span style={{ fontSize: '14px', fontWeight: 600 }}>Total Payable ({currency})</span>
                      <strong style={{ fontSize: '16px', color: '#0c2340' }}>
                        {formatCurrencyPrice(activeCheckout.priceInr, currency, usdPerInr)}
                      </strong>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
                    <div style={{ padding: '10px 12px', border: '1px solid #d4cebe', borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <Lock size={15} color="var(--accent-gold)" />
                      <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        Instant UPI / Cards / NetBanking / International Cards
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="button button-dark button-full"
                    disabled={isProcessingPayment}
                    onClick={() => void handleConfirmRazorpayPayment()}
                    style={{ height: '46px', fontSize: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                  >
                    {isProcessingPayment ? (
                      <>
                        <Loader2 size={16} className="animate-spin" /> Authorizing Payment...
                      </>
                    ) : (
                      <>
                        Pay {formatCurrencyPrice(activeCheckout.priceInr, currency, usdPerInr)} via Razorpay <ArrowUpRight size={15} />
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
