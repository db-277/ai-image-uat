/**
 * Unified AI Model Gateway (Enterprise Stage A).
 * Centralizes provider routing, shoot-mode prompt contracts, circuit-breaker health,
 * and per-mode cost metadata so feature modules never couple directly to vendor SDKs.
 */

export type StudioShootMode =
  | 'on_model'
  | 'product_studio'
  | 'white_cutout'
  | 'ghost_mannequin';

export interface ProductStagingPreset {
  id: string;
  label: string;
  promptDirective: string;
}

export const PRODUCT_STAGING_PRESETS: ProductStagingPreset[] = [
  {
    id: 'marble-podium',
    label: 'Minimalist Marble Podium',
    promptDirective:
      'Placed on a clean honed white-and-grey Carrara marble cylindrical podium, soft directional studio daylight, subtle specular reflection, luxury commercial depth.',
  },
  {
    id: 'travertine-plinth',
    label: 'Warm Travertine Plinth',
    promptDirective:
      'Staged on a monolithic warm beige travertine stone plinth with crisp architectural sunlight shadow lines, editorial warm minimal aesthetic.',
  },
  {
    id: 'daylight-linen',
    label: 'Soft Daylight Linen',
    promptDirective:
      'Arranged naturally on softly draped unbleached ivory linen fabric, gentle north-facing window daylight, organic tactile high-craft styling.',
  },
  {
    id: 'water-reflection',
    label: 'Mirror / Water Reflection',
    promptDirective:
      'Centered on a sleek shallow rippled water mirror surface with crisp soft reflections and delicate caustic light highlights, luxury beauty & fragrance editorial look.',
  },
  {
    id: 'vanity-tabletop',
    label: 'Luxury Vanity Tabletop',
    promptDirective:
      'Positioned on a sleek brushed brass and warm stone vanity tabletop with tasteful minimalist lifestyle props kept out of focus in the background.',
  },
  {
    id: 'shadow-wall',
    label: 'Editorial Shadow Wall',
    promptDirective:
      'Presented against a clean chalk-white plaster backdrop with crisp diagonal botanical window shadow play, balanced commercial contrast.',
  },
];

export interface ShootModeDescriptor {
  id: StudioShootMode;
  label: string;
  shortDesc: string;
  requiresModel: boolean;
  estimatedCostUsdMicros: number;
  timeoutMs: number;
}

export const SHOOT_MODE_DESCRIPTORS: Record<StudioShootMode, ShootModeDescriptor> = {
  on_model: {
    id: 'on_model',
    label: 'On-Model',
    shortDesc: 'Apparel & accessories worn by an AI fashion model.',
    requiresModel: true,
    estimatedCostUsdMicros: 39_000,
    timeoutMs: 45_000,
  },
  product_studio: {
    id: 'product_studio',
    label: 'Product Studio',
    shortDesc: 'Any fashion/lifestyle product staged in commercial scenes (no model).',
    requiresModel: false,
    estimatedCostUsdMicros: 35_000,
    timeoutMs: 40_000,
  },
  white_cutout: {
    id: 'white_cutout',
    label: 'White Cutout',
    shortDesc: 'Marketplace pure-white #FFFFFF background with realistic contact shadow.',
    requiresModel: false,
    estimatedCostUsdMicros: 25_000,
    timeoutMs: 35_000,
  },
  ghost_mannequin: {
    id: 'ghost_mannequin',
    label: 'Ghost Mannequin',
    shortDesc: 'Invisible mannequin / crisp studio flat-lay with reconstructed neckline.',
    requiresModel: false,
    estimatedCostUsdMicros: 32_000,
    timeoutMs: 40_000,
  },
};

export function resolveStagingPresetPrompt(presetId?: string): string {
  const found = PRODUCT_STAGING_PRESETS.find((p) => p.id === presetId);
  return found ? found.promptDirective : PRODUCT_STAGING_PRESETS[0].promptDirective;
}

/**
 * Wraps any compiled or studio prompt with strict mode-specific enterprise product-lock
 * and channel-compliance rules so non-model modes never hallucinate humans or redesign SKUs.
 */
export function applyShootModeContract(params: {
  shootMode: StudioShootMode;
  basePrompt: string;
  productName: string;
  category: string;
  aspectRatio: string;
  productStagingStyle?: string;
}): string {
  const mode = params.shootMode;

  if (mode === 'on_model') {
    return params.basePrompt;
  }

  const productLock = `PRODUCT LOCK (IMMUTABLE): Preserve the exact uploaded ${params.category} ("${params.productName}") — color, texture, stitching, material finish, print, logo, hardware, and silhouette with zero redesign or substitution.`;

  if (mode === 'white_cutout') {
    return [
      'Commercial marketplace e-commerce packshot photography.',
      productLock,
      'BACKGROUND: Pure uniform solid white #FFFFFF (#FFFFFF, RGB 255,255,255) studio background suitable for Amazon, Myntra, Flipkart, and Shopify PDP compliance.',
      'LIGHTING & SHADOW: Even softbox catalog lighting with crisp edge separation and one subtle, natural soft contact shadow directly beneath the product for realistic grounding. ZERO props, ZERO text, ZERO watermarks, ZERO people or hands.',
      `COMPOSITION: Centered with balanced clean white margin on all four sides, full product visible, ${params.aspectRatio} aspect ratio, tack-sharp focus across the entire product.`,
    ].join('\n\n');
  }

  if (mode === 'ghost_mannequin') {
    return [
      'High-end apparel catalog ghost mannequin (invisible mannequin) photography.',
      productLock,
      'RECONSTRUCTION: Completely remove any physical mannequin, hanger, clips, pins, or human body. Naturally reconstruct the hollow 3D interior shape, inner back neckline/collar, sleeve openings, and realistic inner drape shadows so the garment looks neatly fitted on an invisible form.',
      'BACKGROUND & LIGHTING: Clean pure light-studio white/off-white (#FAFAFA to #FFFFFF) seamless backdrop, even shadowless catalog lighting showing true fabric weave and symmetry. ZERO people, ZERO visible mannequin parts, ZERO text or watermarks.',
      `FRAMING: Centered front catalog view with clean margin, ${params.aspectRatio} aspect ratio, crisp symmetrical tailoring.`,
    ].join('\n\n');
  }

  // product_studio (no model)
  const stagingPrompt = resolveStagingPresetPrompt(params.productStagingStyle);
  return [
    'Ultra-sharp commercial fashion & lifestyle product photography (NO human model).',
    productLock,
    `STAGING & ENVIRONMENT: ${stagingPrompt}`,
    params.basePrompt ? `CREATIVE DIRECTION: ${params.basePrompt}` : '',
    'STRICT CONSTRAINTS: Keep the uploaded product as the unmistakable hero subject in sharp focus. NO people, NO faces, NO hands unless explicitly described, NO competing branded objects, NO text overlays, NO watermarks.',
    `OUTPUT: Balanced editorial lighting, physically accurate reflections and contact shadows, ${params.aspectRatio} aspect ratio.`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

// --- Lightweight Per-Provider Circuit Breaker (in-isolate resilience) ---

interface CircuitState {
  failures: number;
  openedAtMs: number | null;
}

const FAILURE_THRESHOLD = 4;
const COOLDOWN_MS = 30_000;
const circuitMap = new Map<string, CircuitState>();

export function isProviderCircuitOpen(providerId: string, nowMs = Date.now()): boolean {
  const state = circuitMap.get(providerId);
  if (!state || state.openedAtMs === null) return false;
  if (nowMs - state.openedAtMs >= COOLDOWN_MS) {
    // Allow half-open trial after cooldown
    circuitMap.set(providerId, { failures: FAILURE_THRESHOLD - 1, openedAtMs: null });
    return false;
  }
  return true;
}

export function recordProviderSuccess(providerId: string): void {
  circuitMap.set(providerId, { failures: 0, openedAtMs: null });
}

export function recordProviderFailure(providerId: string, nowMs = Date.now()): void {
  const prev = circuitMap.get(providerId) || { failures: 0, openedAtMs: null };
  const nextFailures = prev.failures + 1;
  circuitMap.set(providerId, {
    failures: nextFailures,
    openedAtMs: nextFailures >= FAILURE_THRESHOLD ? nowMs : prev.openedAtMs,
  });
}

export function resetModelGatewayCircuitsForTests(): void {
  circuitMap.clear();
}

/**
 * Generates a strict colorway-variant prompt that changes ONLY the product/garment color
 * while keeping model, face, pose, camera framing, background, lighting, shadows, and fabric identical.
 */
export function applyColorwayContract(params: {
  targetColor: string;
  productName: string;
  category: string;
  aspectRatio: string;
}): string {
  const color = params.targetColor.trim();
  if (!color) {
    throw new Error('Target color is required for a colorway variant.');
  }
  return [
    `Commercial fashion & lifestyle COLORWAY VARIANT edit.`,
    `COLOR CHANGE ONLY: Recolor the primary ${params.category} ("${params.productName}") to ${color}. Render realistic dye saturation, highlights, and deep shadows in the new ${color} shade consistent with the original fabric material and weave.`,
    `IMMUTABLE LOCK (DO NOT CHANGE): Keep the EXACT same human model (if present), face, hair, skin tone, expression, body pose, hands, camera angle, framing, background environment, props, lighting direction, and cast shadows pixel-for-pixel consistent with the provided source photo.`,
    `DETAIL PRESERVATION: Preserve exact stitching, buttons, zippers, embroidery placement, logos, labels, pleats, seams, and silhouette. Do NOT alter secondary accessories unless they are part of the same garment fabric.`,
    `OUTPUT: ${params.aspectRatio} aspect ratio, tack-sharp catalog quality, zero text overlays, zero watermarks.`,
  ].join('\n\n');
}
