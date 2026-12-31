import { z } from 'zod';

/**
 * Single authoritative API contract for ATELIER Mobile `/api/v1/generate`.
 * Used by backend validation, fingerprinting, queue consumer, and contract tests.
 * Enums align with `src/lib/ai-models.ts`, `src/lib/server/prompt-intelligence.ts`,
 * and `src/components/studio/ModelCastingDrawer.tsx`.
 */

export const MOBILE_RESOLUTIONS = ['1K', '2K', '4K'] as const;
export const MOBILE_ASPECT_RATIOS = ['3:4', '4:5', '1:1', '2:3', '9:16', '16:9', '3:2'] as const;
export const MOBILE_GENDERS = ['Women', 'Men', 'Kids — Boys', 'Kids — Girls'] as const;
export const MOBILE_REFERENCE_MATCH_MODES = [
  'background',
  'pose',
  'lighting',
  'background_and_pose',
] as const;

export const AUTHORITATIVE_CASTING_MODELS = [
  { id: 'priya-sharma', name: 'Priya Sharma' },
  { id: 'ananya-roy', name: 'Ananya Roy' },
  { id: 'kiara-sen', name: 'Kiara Sen' },
  { id: 'chloe-dubois', name: 'Chloé Dubois' },
  { id: 'sofia-rossi', name: 'Sofia Rossi' },
  { id: 'maya-johnson', name: 'Maya Johnson' },
  { id: 'aarav-patel', name: 'Aarav Patel' },
  { id: 'kabir-malhotra', name: 'Kabir Malhotra' },
  { id: 'julian-vance', name: 'Julian Vance' },
  { id: 'kenji-sato', name: 'Kenji Sato' },
  { id: 'marcus-sterling', name: 'Marcus Sterling' },
  { id: 'zoe-kids', name: 'Zoe Martin' },
  { id: 'diya-kids', name: 'Diya Verma' },
  { id: 'leo-kids', name: 'Léo Dubois' },
  { id: 'arjun-kids', name: 'Arjun Singhania' },
] as const;

export const CASTING_MODEL_ID_SET = new Set<string>(
  AUTHORITATIVE_CASTING_MODELS.map((m) => m.id)
);

export const CASTING_MODEL_NAME_MAP = new Map<string, string>(
  AUTHORITATIVE_CASTING_MODELS.map((m) => [m.id, m.name])
);

export const AUTHORITATIVE_BACKDROPS = [
  { id: 'studio-ivory', label: 'Warm Ivory Seamless Studio' },
  { id: 'travertine-editorial', label: 'Minimalist Travertine Daylight Studio' },
  { id: 'concrete-gallery', label: 'Architectural Concrete Gallery' },
  { id: 'courtyard-daylight', label: 'Soft Heritage Courtyard Daylight' },
  { id: 'charcoal-editorial', label: 'Dark Charcoal Editorial Studio' },
] as const;

export const BACKDROP_ID_SET = new Set<string>(AUTHORITATIVE_BACKDROPS.map((b) => b.id));
export const BACKDROP_LABEL_MAP = new Map<string, string>(
  AUTHORITATIVE_BACKDROPS.map((b) => [b.id, b.label])
);

export const MOBILE_API_ERROR_CODES = [
  'UNAUTHORIZED',
  'FORBIDDEN',
  'INVALID_REQUEST',
  'IDEMPOTENCY_KEY_REQUIRED',
  'IDEMPOTENCY_CONFLICT',
  'INSUFFICIENT_CREDITS',
  'RATE_LIMITED',
  'DISPATCH_FAILED',
  'QUEUE_NOT_BOUND',
  'IMAGE_NOT_FOUND',
  'UNSUPPORTED_IMAGE_TYPE',
  'IMAGE_TOO_LARGE',
  'INVALID_IMAGE_BYTES',
  'CATALOG_ITEM_UNAVAILABLE',
] as const;

export const mobileGenerateSchema = z
  .object({
    prompt: z.string().trim().max(4000).optional(),
    resolution: z.enum(MOBILE_RESOLUTIONS).default('1K'),
    idempotencyKey: z.string().trim().min(8).max(128).optional(),
    modelId: z.string().trim().min(1).max(80).optional(),
    autoPromptMode: z.boolean().default(false),
    garmentDescription: z.string().trim().max(1000).optional(),
    oneLineComment: z.string().trim().max(300).optional(),
    aspectRatio: z.enum(MOBILE_ASPECT_RATIOS).default('3:4'),
    garmentImagePath: z.string().trim().min(1).max(260).optional(),
    referenceImagePath: z.string().trim().min(1).max(260).optional(),
    referenceMatchMode: z.enum(MOBILE_REFERENCE_MATCH_MODES).optional(),
    castingModelId: z.string().trim().min(1).max(80).optional(),
    backdrop: z.string().trim().min(1).max(80).optional(),
    category: z.string().trim().min(1).max(80).default('Apparel'),
    gender: z.enum(MOBILE_GENDERS).default('Women'),
  })
  .superRefine((data, ctx) => {
    if (data.autoPromptMode) {
      if (!data.garmentDescription || data.garmentDescription.trim().length < 5) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['garmentDescription'],
          message: 'Garment description (at least 5 characters) is required in Auto-Prompt mode.',
        });
      }
    } else if (!data.prompt || data.prompt.trim().length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['prompt'],
        message: 'Prompt (at least 3 characters) is required in Manual mode.',
      });
    }

    if (data.referenceMatchMode && !data.referenceImagePath) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['referenceImagePath'],
        message: 'referenceImagePath is required when referenceMatchMode is set.',
      });
    }
  });

export type MobileGenerateRequest = z.infer<typeof mobileGenerateSchema>;

export function validateCatalogSelections(input: {
  castingModelId?: string;
  backdrop?: string;
}): { ok: true } | { ok: false; field: 'castingModelId' | 'backdrop'; message: string } {
  if (input.castingModelId && !CASTING_MODEL_ID_SET.has(input.castingModelId)) {
    return {
      ok: false,
      field: 'castingModelId',
      message: `Casting model "${input.castingModelId}" is not available in the catalog.`,
    };
  }
  if (input.backdrop && !BACKDROP_ID_SET.has(input.backdrop)) {
    return {
      ok: false,
      field: 'backdrop',
      message: `Backdrop "${input.backdrop}" is not available in the catalog.`,
    };
  }
  return { ok: true };
}
