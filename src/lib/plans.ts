export type PlanBillingCycle = 'one_time' | 'monthly';
export type PlanStatus = 'draft' | 'published' | 'archived';
export type PlanKind = 'subscription' | 'addon_pack';
export type SupportedCurrency = 'INR' | 'USD';

export interface ProductPlan {
  id: string;
  name: string;
  tagline: string;
  credits: number;
  priceInr: number;
  pricePerCredit: number;
  billingCycle: PlanBillingCycle;
  planKind: PlanKind;
  campaignQuota: number;
  marketingAccess: boolean;
  badge?: string;
  features: string[];
  status: PlanStatus;
  showOnWebsite: boolean;
  showInBilling: boolean;
  popular: boolean;
  sortOrder: number;
  updatedAt: string;
}

export const CREDIT_COSTS = {
  IMAGE_1K: 1,
  IMAGE_2K: 2,
  IMAGE_4K: 4,
  MARKETING_CAMPAIGN: 5,
  VIDEO_REEL_15S: 18,
} as const;

export const CUSTOM_TOPUP_RULES = {
  minInr: 100,
  rateInrPerCredit: 8,
} as const;

export const DEFAULT_PRODUCT_PLANS: ProductPlan[] = [
  {
    id: 'starter-studio',
    name: 'Starter Studio',
    tagline: 'Basic image generation studio for boutique labels.',
    credits: 50,
    priceInr: 399,
    pricePerCredit: 7.98,
    billingCycle: 'monthly',
    planKind: 'subscription',
    campaignQuota: 0,
    marketingAccess: false,
    badge: 'BASIC',
    features: [
      '50 Credits / month (₹7.98/Cr)',
      '0 Marketing Campaigns (Image Studio Only)',
      '1K = 1 Cr · 2K = 2 Cr · 4K = 4 Cr',
      'Multi-Apparel Wardrobe (up to 4 pieces)',
      'Buy Rollover Add-On Credits Anytime',
    ],
    status: 'published',
    showOnWebsite: true,
    showInBilling: true,
    popular: false,
    sortOrder: 1,
    updatedAt: '2026-12-10T00:00:00.000Z',
  },
  {
    id: 'studio-growth',
    name: 'Studio Growth',
    tagline: 'Image studio + ATELIER Marketing Team with regional strategy.',
    credits: 130,
    priceInr: 999,
    pricePerCredit: 7.68,
    billingCycle: 'monthly',
    planKind: 'subscription',
    campaignQuota: 10,
    marketingAccess: true,
    badge: 'MOST POPULAR',
    features: [
      '130 Credits / month (₹7.68/Cr)',
      'Up to 10 Marketing Campaigns / mo (5 Cr each)',
      'ATELIER Marketing Team (Regional Research + Playbooks)',
      'Organic Instagram & Facebook Publishing + Meta Ads Drafts',
      'Buy Rollover Add-On Credits Anytime',
    ],
    status: 'published',
    showOnWebsite: true,
    showInBilling: true,
    popular: true,
    sortOrder: 2,
    updatedAt: '2026-12-10T00:00:00.000Z',
  },
  {
    id: 'atelier-pro',
    name: 'Atelier Pro',
    tagline: 'Full-scale creative & marketing powerhouse for high-growth brands.',
    credits: 235,
    priceInr: 1799,
    pricePerCredit: 7.66,
    billingCycle: 'monthly',
    planKind: 'subscription',
    campaignQuota: 25,
    marketingAccess: true,
    badge: 'MAX PLAN',
    features: [
      '235 Credits / month (₹7.66/Cr)',
      'Up to 25 Marketing Campaigns / mo (5 Cr each)',
      'Multi-Region Market Intelligence & Priority Queue',
      'Agency Video Reels (18 Cr / 15s Reel w/ Voiceover)',
      'Full Meta Ads & Weekly AI Growth Check-ins',
    ],
    status: 'published',
    showOnWebsite: true,
    showInBilling: true,
    popular: false,
    sortOrder: 3,
    updatedAt: '2026-12-10T00:00:00.000Z',
  },
];

export const DEFAULT_ADDON_PACKS: ProductPlan[] = [
  {
    id: 'addon-25',
    name: '25 Credits Pack',
    tagline: 'Rollover add-on credits for shoots, campaigns, and video reels.',
    credits: 25,
    priceInr: 199,
    pricePerCredit: 7.96,
    billingCycle: 'one_time',
    planKind: 'addon_pack',
    campaignQuota: 0,
    marketingAccess: false,
    badge: 'ADD-ON',
    features: [
      '25 Credits (₹7.96/Cr)',
      'Never Expires — Rolls Over Across Months',
      'Valid for Images, Campaigns & 15s Video Reels',
    ],
    status: 'published',
    showOnWebsite: false,
    showInBilling: true,
    popular: false,
    sortOrder: 10,
    updatedAt: '2026-12-10T00:00:00.000Z',
  },
  {
    id: 'addon-90',
    name: '90 Credits Pack',
    tagline: 'High-value rollover add-on pack for agencies & active drops.',
    credits: 90,
    priceInr: 699,
    pricePerCredit: 7.77,
    billingCycle: 'one_time',
    planKind: 'addon_pack',
    campaignQuota: 0,
    marketingAccess: false,
    badge: 'BEST VALUE ADD-ON',
    features: [
      '90 Credits (₹7.77/Cr)',
      'Never Expires — Rolls Over Across Months',
      'Valid for Images, Campaigns & 15s Video Reels',
    ],
    status: 'published',
    showOnWebsite: false,
    showInBilling: true,
    popular: true,
    sortOrder: 11,
    updatedAt: '2026-12-10T00:00:00.000Z',
  },
];

export function computePricePerCredit(priceInr: number, credits: number): number {
  if (!credits || credits <= 0) return 0;
  return Number((priceInr / credits).toFixed(2));
}

export function calculateCustomTopupCredits(amountInr: number): number {
  const safeAmount = Math.floor(Number(amountInr) || 0);
  if (safeAmount < CUSTOM_TOPUP_RULES.minInr) return 0;
  return Math.floor(safeAmount / CUSTOM_TOPUP_RULES.rateInrPerCredit);
}

export function formatCurrencyPrice(
  priceInr: number,
  currency: SupportedCurrency,
  usdPerInr: number
): string {
  if (currency === 'USD') {
    const usd = Math.max(0.5, Number((priceInr * usdPerInr).toFixed(2)));
    return `$${usd.toFixed(2)}`;
  }
  return `₹${Math.round(priceInr).toLocaleString('en-IN')}`;
}

export function normalizePlan(input: Partial<ProductPlan> & { id: string; name: string }): ProductPlan {
  const credits = Math.max(1, Math.round(Number(input.credits) || 1));
  const priceInr = Math.max(0, Math.round(Number(input.priceInr) || 0));
  const badge = input.badge?.trim() ? input.badge.trim() : undefined;
  const planKind: PlanKind = input.planKind === 'addon_pack' ? 'addon_pack' : 'subscription';
  const campaignQuota = Math.max(0, Math.round(Number(input.campaignQuota) || 0));
  return {
    id: input.id.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-'),
    name: input.name.trim(),
    tagline: (input.tagline || '').trim() || 'Production-grade AI fashion studio credits.',
    credits,
    priceInr,
    pricePerCredit: computePricePerCredit(priceInr, credits),
    billingCycle: input.billingCycle === 'monthly' ? 'monthly' : 'one_time',
    planKind,
    campaignQuota,
    marketingAccess: Boolean(input.marketingAccess) || campaignQuota > 0,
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
