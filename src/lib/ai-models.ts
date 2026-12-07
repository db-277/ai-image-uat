export type AiQualityTier = 'Best Quality' | 'Balanced' | 'Fast';
export type AiResolution = '1K' | '2K' | '4K';

export interface AiEngineOption {
  id: string;
  modelId: string;
  name: string;
  provider: 'Google' | 'OpenAI' | 'Fal';
  tier: AiQualityTier;
  credits: number;
  estimatedUsdPerImage: Record<AiResolution, number>;
  eta: string;
  badge?: string;
  description: string;
}

export const AI_ENGINE_OPTIONS: AiEngineOption[] = [
  {
    id: 'gemini-nano-banana-2.1',
    modelId: 'gemini-nano-banana-2.1',
    name: 'Gemini Nano Banana 2.1',
    provider: 'Google',
    tier: 'Best Quality',
    credits: 4,
    estimatedUsdPerImage: { '1K': 0.067, '2K': 0.101, '4K': 0.15 },
    eta: '~12s',
    badge: 'LIVE',
    description:
      'Dedicated Google Gemini Nano Banana 2.1 image synthesis engine for photorealistic catalog shoots and model casting.',
  },
];

export function formatEstimatedImageCost(
  engine: AiEngineOption,
  resolution: AiResolution = '2K'
): string {
  const usd = engine.estimatedUsdPerImage[resolution] ?? engine.estimatedUsdPerImage['2K'];
  return `~$${usd.toFixed(3)}/img`;
}

export const ASPECT_RATIO_OPTIONS = [
  { value: '3:4', label: '3:4 — Catalog Portrait (PDP)' },
  { value: '4:5', label: '4:5 — Editorial / Instagram' },
  { value: '1:1', label: '1:1 — Square Grid' },
  { value: '2:3', label: '2:3 — Classic Lookbook' },
  { value: '9:16', label: '9:16 — Vertical Story / Reels' },
  { value: '16:9', label: '16:9 — Widescreen Banner' },
  { value: '3:2', label: '3:2 — Landscape Campaign' },
] as const;

export const RESOLUTION_CREDIT_COST: Record<AiResolution, number> = {
  '1K': 1,
  '2K': 2,
  '4K': 4,
};

export function getResolutionCreditCost(resolution: AiResolution): number {
  return RESOLUTION_CREDIT_COST[resolution] ?? 2;
}

export const RESOLUTION_OPTIONS = [
  { value: '1K', label: '1K — Fast Draft' },
  { value: '2K', label: '2K — Standard Catalog' },
  { value: '4K', label: '4K — Ultra Editorial' },
] as const;

export const GENDER_OPTIONS = [
  { value: 'Women', label: 'Women' },
  { value: 'Men', label: 'Men' },
  { value: 'Kids — Boys', label: 'Kids — Boys' },
  { value: 'Kids — Girls', label: 'Kids — Girls' },
] as const;

export type GenderOption = (typeof GENDER_OPTIONS)[number]['value'];
