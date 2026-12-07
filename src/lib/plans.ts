export type PlanBillingCycle = 'one_time' | 'monthly';
export type PlanStatus = 'draft' | 'published' | 'archived';

export interface ProductPlan {
  id: string;
  name: string;
  tagline: string;
  credits: number;
  priceInr: number;
  pricePerCredit: number;
  billingCycle: PlanBillingCycle;
  badge?: string;
  features: string[];
  status: PlanStatus;
  showOnWebsite: boolean;
  showInBilling: boolean;
  popular: boolean;
  sortOrder: number;
  updatedAt: string;
}

export const DEFAULT_PRODUCT_PLANS: ProductPlan[] = [
  {
    id: 'pack-starter',
    name: 'Starter Capsule',
    tagline: 'For boutique labels launching seasonal catalog drops.',
    credits: 50,
    priceInr: 999,
    pricePerCredit: 19.98,
    billingCycle: 'one_time',
    features: [
      '50 Creation Credits',
      'Standard Resolution (1K/2K)',
      'Direct Banarasi & Kurti Draping',
      'Standard Generation Queue',
    ],
    status: 'published',
    showOnWebsite: true,
    showInBilling: true,
    popular: false,
    sortOrder: 1,
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'pack-growth',
    name: 'Studio Growth',
    tagline: 'For scaling fashion brands & e-commerce teams.',
    credits: 250,
    priceInr: 3999,
    pricePerCredit: 15.99,
    billingCycle: 'one_time',
    badge: 'MOST POPULAR',
    features: [
      '250 Creation Credits',
      'Ultra 4K Master Synthesis',
      'Full Casting Roster Access',
      'Priority GPU Ingestion Queue',
      'Batch ZIP Archive Export',
    ],
    status: 'published',
    showOnWebsite: true,
    showInBilling: true,
    popular: true,
    sortOrder: 2,
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'pack-enterprise',
    name: 'Atelier Enterprise',
    tagline: 'For high-volume houses & multi-brand studios.',
    credits: 1000,
    priceInr: 12999,
    pricePerCredit: 12.99,
    billingCycle: 'one_time',
    badge: 'BEST VALUE',
    features: [
      '1,000 Creation Credits',
      'Unlimited 4K Neural Upscaling',
      'Custom AI Persona Training',
      'Commercial IP Indemnity',
      'Dedicated Studio Support',
    ],
    status: 'published',
    showOnWebsite: true,
    showInBilling: true,
    popular: false,
    sortOrder: 3,
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
];

export function computePricePerCredit(priceInr: number, credits: number): number {
  if (!credits || credits <= 0) return 0;
  return Number((priceInr / credits).toFixed(2));
}

export function normalizePlan(input: Partial<ProductPlan> & { id: string; name: string }): ProductPlan {
  const credits = Math.max(1, Math.round(Number(input.credits) || 1));
  const priceInr = Math.max(0, Math.round(Number(input.priceInr) || 0));
  const badge = input.badge?.trim() ? input.badge.trim() : undefined;
  return {
    id: input.id.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-'),
    name: input.name.trim(),
    tagline: (input.tagline || '').trim() || 'Production-grade AI fashion studio credits.',
    credits,
    priceInr,
    pricePerCredit: computePricePerCredit(priceInr, credits),
    billingCycle: input.billingCycle === 'monthly' ? 'monthly' : 'one_time',
    badge,
    features: Array.isArray(input.features)
      ? input.features.map((f) => f.trim()).filter(Boolean)
      : [],
    status:
      input.status === 'draft' || input.status === 'archived'
        ? input.status
        : 'published',
    showOnWebsite: input.showOnWebsite !== false,
    showInBilling: input.showInBilling !== false,
    popular: Boolean(input.popular) || badge?.toUpperCase() === 'MOST POPULAR',
    sortOrder: Number.isFinite(Number(input.sortOrder)) ? Number(input.sortOrder) : 10,
    updatedAt: input.updatedAt || new Date().toISOString(),
  };
}
