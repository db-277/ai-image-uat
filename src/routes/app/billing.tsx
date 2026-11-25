import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Flame,
  HelpCircle,
  History,
  Layers,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Shield,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '../../stores/useAuthStore';
import { billingApi } from '../../lib/api/endpoints';

export const Route = createFileRoute('/app/billing')({ component: Billing });

export interface CreditPlan {
  id: string;
  name: string;
  credits: number;
  priceInr: number;
  pricePerCredit: number;
  badge?: string;
  features: string[];
}

export const CREDIT_PLANS: CreditPlan[] = [
  {
    id: 'pack-starter',
    name: 'Starter Capsule',
    credits: 50,
    priceInr: 999,
    pricePerCredit: 19.98,
    features: ['50 Creation Credits', 'Standard Resolution (1K/2K)', 'Direct Banarasi & Kurti Draping', 'Standard Generation Queue'],
  },
  {
    id: 'pack-growth',
    name: 'Studio Growth',
    credits: 250,
    priceInr: 3999,
    pricePerCredit: 15.99,
    badge: 'MOST POPULAR',
    features: [
      '250 Creation Credits',
      'Ultra 4K Master Synthesis',
      'Full Casting Roster Access',
      'Priority GPU Ingestion Queue',
      'Batch ZIP Archive Export',
    ],
  },
  {
    id: 'pack-enterprise',
    name: 'Atelier Enterprise',
    credits: 1000,
    priceInr: 12999,
    pricePerCredit: 12.99,
    badge: 'BEST VALUE',
    features: [
      '1,000 Creation Credits',
      'Unlimited 4K Neural Upscaling',
      'Custom AI Persona Training',
      'Commercial IP Indemnity',
      'Dedicated Studio Support',
    ],
  },
];

export interface TransactionRecord {
  id: string;
  date: string;
  type: 'PURCHASE' | 'USAGE' | 'REFUND';
  description: string;
  amountCredits: number;
  balanceAfter: number;
  amountInr?: number;
}

const INITIAL_TRANSACTIONS: TransactionRecord[] = [
  {
    id: 'TXN-9041',
    date: '2026-11-25 11:32',
    type: 'PURCHASE',
    description: 'Studio Growth Pack (Razorpay Order #order_O9z3kl)',
    amountCredits: +250,
    balanceAfter: 250,
    amountInr: 3999,
  },
  {
    id: 'TXN-9040',
    date: '2026-11-25 12:15',
    type: 'USAGE',
    description: '4K Photoshoot: Crimson Banarasi Silk Drape',
    amountCredits: -4,
    balanceAfter: 246,
  },
  {
    id: 'TXN-9039',
    date: '2026-11-25 12:45',
    type: 'USAGE',
    description: '4K Photoshoot: Structured Charcoal Blazer',
    amountCredits: -4,
    balanceAfter: 242,
  },
  {
    id: 'TXN-9038',
    date: '2026-11-25 13:10',
    type: 'USAGE',
    description: '2K Photoshoot: Pastel Floral Organza Saree',
    amountCredits: -2,
    balanceAfter: 240,
  },
];

export function Billing() {
  const creditBalance = useAuthStore((s) => s.creditBalance);
  const updateCreditBalance = useAuthStore((s) => s.updateCreditBalance);

  const [transactions, setTransactions] = useState<TransactionRecord[]>(INITIAL_TRANSACTIONS);
  const [activeCheckoutPlan, setActiveCheckoutPlan] = useState<CreditPlan | null>(null);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  const handleStartCheckout = (plan: CreditPlan) => {
    setActiveCheckoutPlan(plan);
    setPaymentSuccess(false);
  };

  const handleConfirmRazorpayPayment = async () => {
    if (!activeCheckoutPlan) return;
    setIsProcessingPayment(true);

    try {
      // 1. In production, calls billingApi.createOrder then opens Razorpay modal
      // In preview, simulate Razorpay processing
      await new Promise((resolve) => setTimeout(resolve, 2000));

      const newBalance = creditBalance + activeCheckoutPlan.credits;
      updateCreditBalance(newBalance);

      const newTxn: TransactionRecord = {
        id: `TXN-${Math.floor(1000 + Math.random() * 9000)}`,
        date: new Date().toISOString().replace('T', ' ').slice(0, 16),
        type: 'PURCHASE',
        description: `${activeCheckoutPlan.name} (Razorpay Verified)`,
        amountCredits: +activeCheckoutPlan.credits,
        balanceAfter: newBalance,
        amountInr: activeCheckoutPlan.priceInr,
      };

      setTransactions([newTxn, ...transactions]);
      setPaymentSuccess(true);
      toast.success(`Payment verified! ${activeCheckoutPlan.credits} credits added to your wallet.`);
    } catch {
      toast.error('Payment processing encountered an error.');
    } finally {
      setIsProcessingPayment(false);
    }
  };

  return (
    <div className="page-stack">
      {/* Studio Heading */}
      <div className="studio-heading">
        <div>
          <div className="eyebrow">MANAGE / CREDITS & BILLING</div>
          <h1>
            Keep the work <em>moving.</em>
          </h1>
          <p>Transparent credit-based fashion generation. Every credit maps directly to production GPU compute.</p>
        </div>
      </div>

      {/* 4-Card KPI Strip */}
      <div className="metric-grid">
        <div className="metric-card">
          <span>AVAILABLE WALLET CREDITS</span>
          <strong>{creditBalance}</strong>
          <small>
            <Sparkles size={13} color="#b58742" /> ~{Math.floor(creditBalance / 2)} 2K Studio Looks remaining
          </small>
        </div>

        <div className="metric-card">
          <span>ACTIVE PLAN TIER</span>
          <strong style={{ fontSize: '20px' }}>Studio Growth</strong>
          <small>
            <ShieldCheck size={13} color="#1b4d3e" /> Enterprise Commercial Clearance
          </small>
        </div>

        <div className="metric-card">
          <span>TOTAL CREDITS USED</span>
          <strong>10 Cr</strong>
          <small>
            <History size={13} /> 3 photoshoot batches
          </small>
        </div>

        <div className="metric-card">
          <span>COST PER 4K LOOK</span>
          <strong>₹64</strong>
          <small style={{ color: '#1b4d3e', fontWeight: 600 }}>
            97.7% savings vs ₹2,800 traditional photoshoot
          </small>
        </div>
      </div>

      {/* Credit Purchase Packs Grid */}
      <section style={{ background: '#fff', padding: '28px', borderRadius: '12px', border: '1px solid #ebe6df', margin: '10px 0' }}>
        <div style={{ marginBottom: '24px' }}>
          <span className="eyebrow" style={{ color: '#b58742' }}>PRODUCTION RECHARGE</span>
          <h2 style={{ fontSize: '22px', margin: '4px 0 0' }}>Instant Creation Credit Packs</h2>
          <p style={{ margin: '6px 0 0', fontSize: '13px', color: '#666' }}>
            Credits never expire. Instant activation via Razorpay (UPI, Credit Cards, NetBanking, International Cards).
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
          {CREDIT_PLANS.map((plan) => {
            const isPopular = Boolean(plan.badge);
            return (
              <div
                key={plan.id}
                style={{
                  borderRadius: '12px',
                  border: isPopular ? '2px solid #1b4d3e' : '1px solid #e0dad0',
                  background: isPopular ? '#f9fcfb' : '#fff',
                  padding: '24px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  position: 'relative',
                  boxShadow: isPopular ? '0 8px 24px rgba(27,77,62,0.08)' : 'none',
                }}
              >
                {plan.badge && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '-12px',
                      right: '20px',
                      background: '#1b4d3e',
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
                    <span style={{ fontSize: '32px', fontWeight: 700 }}>₹{plan.priceInr.toLocaleString('en-IN')}</span>
                    <small style={{ color: '#888', fontSize: '12px' }}>+ GST</small>
                  </div>
                  <span style={{ fontSize: '12px', color: '#b58742', fontWeight: 600, display: 'block', marginBottom: '18px' }}>
                    {plan.credits} Credits (₹{plan.pricePerCredit.toFixed(2)}/credit)
                  </span>

                  <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 24px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {plan.features.map((feat) => (
                      <li key={feat} style={{ fontSize: '12px', color: '#555', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Check size={14} color="#1b4d3e" /> {feat}
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  className={`button button-full ${isPopular ? 'button-dark' : 'button-outline'}`}
                  onClick={() => handleStartCheckout(plan)}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                >
                  Purchase {plan.credits} Credits <ArrowUpRight size={14} />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Transaction Ledger Table */}
      <section style={{ background: '#fff', padding: '28px', borderRadius: '12px', border: '1px solid #ebe6df' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
          <div>
            <span className="eyebrow">AUDITABLE ACCOUNTING</span>
            <h2 style={{ fontSize: '20px', margin: '4px 0 0' }}>Credit Transaction Ledger</h2>
          </div>
          <span style={{ fontSize: '12px', color: '#888' }}>Showing latest operations</span>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #eee', color: '#888', fontSize: '11px', textTransform: 'uppercase' }}>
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
              {transactions.map((txn) => {
                const isPositive = txn.amountCredits > 0;
                return (
                  <tr key={txn.id} style={{ borderBottom: '1px solid #f6f4f0' }}>
                    <td style={{ padding: '12px', fontFamily: 'monospace', fontSize: '12px' }}>{txn.id}</td>
                    <td style={{ padding: '12px', color: '#666' }}>{txn.date}</td>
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
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Razorpay Checkout Modal */}
      {activeCheckoutPlan && (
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
          onClick={() => setActiveCheckoutPlan(null)}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: '14px',
              maxWidth: '460px',
              width: '100%',
              overflow: 'hidden',
              boxShadow: '0 24px 60px rgba(0,0,0,0.25)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div style={{ background: '#0c2340', color: '#fff', padding: '20px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '32px', height: '32px', borderRadius: '6px', background: '#3395ff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>
                  ₹
                </div>
                <div>
                  <strong style={{ fontSize: '15px', display: 'block' }}>Razorpay Checkout</strong>
                  <small style={{ color: '#88a8d1' }}>Secured by 256-bit TLS encryption</small>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveCheckoutPlan(null)}
                style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '24px' }}>
              {paymentSuccess ? (
                <div style={{ textAlign: 'center', padding: '16px 0' }}>
                  <CheckCircle2 size={44} color="#1b4d3e" style={{ margin: '0 auto 12px' }} />
                  <h3 style={{ fontSize: '18px', margin: '0 0 6px' }}>Recharge Successful!</h3>
                  <p style={{ fontSize: '13px', color: '#666', margin: '0 0 20px' }}>
                    {activeCheckoutPlan.credits} Creation Credits have been added to your studio wallet.
                  </p>
                  <button
                    type="button"
                    className="button button-dark button-full"
                    onClick={() => setActiveCheckoutPlan(null)}
                  >
                    Return to Workspace
                  </button>
                </div>
              ) : (
                <>
                  <div style={{ background: '#f8f6f0', padding: '14px', borderRadius: '8px', marginBottom: '20px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span style={{ fontSize: '13px', color: '#555' }}>Item</span>
                      <strong style={{ fontSize: '13px' }}>{activeCheckoutPlan.name}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span style={{ fontSize: '13px', color: '#555' }}>Credits</span>
                      <strong style={{ fontSize: '13px', color: '#b58742' }}>+{activeCheckoutPlan.credits} Credits</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #ebd8bf', paddingTop: '8px', marginTop: '8px' }}>
                      <span style={{ fontSize: '14px', fontWeight: 600 }}>Total Payable</span>
                      <strong style={{ fontSize: '16px', color: '#0c2340' }}>₹{activeCheckoutPlan.priceInr.toLocaleString('en-IN')}</strong>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
                    <div style={{ padding: '10px 12px', border: '1px solid #d4cebe', borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <Lock size={15} color="#1b4d3e" />
                      <span style={{ fontSize: '12px', color: '#444' }}>Instant UPI / Cards / NetBanking / Corporate Cards</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="button button-dark button-full"
                    disabled={isProcessingPayment}
                    onClick={handleConfirmRazorpayPayment}
                    style={{ height: '46px', fontSize: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                  >
                    {isProcessingPayment ? (
                      <>
                        <Loader2 size={16} className="animate-spin" /> Authorizing Payment...
                      </>
                    ) : (
                      <>
                        Pay ₹{activeCheckoutPlan.priceInr.toLocaleString('en-IN')} via Razorpay <ArrowUpRight size={15} />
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
