import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import {
  buildRedactedAttemptRecord,
  type GeminiUsageMetadata,
  type ProviderAttemptRecord,
} from '../admin/gemini-adapter';
import { createTraceId, redactPayload } from '../admin/trace';
import { getResolutionCreditCost } from '../ai-models';
import {
  buildBackendEnhancedShootPrompt,
  buildSimplifiedModelAvatarPrompt,
  type AnalyzedGarmentPiece,
} from './generation-prompts';
import {
  compileIntelligentPrompt,
  type ReferenceMatchMode,
} from './prompt-intelligence';
import {
  applyColorwayContract,
  applyShootModeContract,
  isProviderCircuitOpen,
  recordProviderFailure,
  recordProviderSuccess,
  SHOOT_MODE_DESCRIPTORS,
} from './model-gateway';
import { persistGenerationToSupabase } from './admin-db';
import {
  getSupabaseServerConfig,
  isAllowedAdminEmail,
  supabaseRest,
  uploadDataUrlToSupabaseStorage,
  verifySupabaseAccessToken,
} from './core/supabase-admin';
import {
  cancelAuthorizedJob,
  createOrGetIdempotentJob,
  getAuthorizedJob,
  transitionJob,
} from './core/job-queue';
import {
  assertSafeUpstreamUrl,
  checkRateLimit,
  parseValidatedImageDataUrl,
  validateProviderImageOutput,
  withConcurrencyLimit,
} from './core/security';
import {
  readServerProviderSettings,
  readServerUserBalance,
  setServerUserBalance,
} from './telemetry-store';

const GEMINI_TIMEOUT_MS = 28_000;
const MAX_RETRYABLE_ATTEMPTS = 2;

function mapSafeProviderError(status: number): string {
  if (status === 429) return 'AI provider is temporarily rate-limited. Please retry in a moment.';
  if (status === 401 || status === 403) return 'AI provider authentication failed.';
  if (status >= 500) return 'AI provider is temporarily unavailable. Please try again.';
  return `AI generation failed (HTTP ${status}).`;
}

const NANO_BANANA_MODEL_ID = 'gemini-nano-banana-2.1';
const NANO_BANANA_LABEL = 'Google Gemini Nano Banana 2.1';
const GEMINI_API_MODEL_ID = (process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image').trim();

function resolveGeminiModel(): { modelId: string; apiModelId: string; label: string } {
  return {
    modelId: NANO_BANANA_MODEL_ID,
    apiModelId: GEMINI_API_MODEL_ID,
    label: NANO_BANANA_LABEL,
  };
}

async function resolveGenerationActor(data: {
  accessToken?: string;
}): Promise<{ userId?: string; userEmail?: string }> {
  if (!data.accessToken) return {};
  const verified = await verifySupabaseAccessToken(data.accessToken);
  if (!verified) return {};
  return { userId: verified.id, userEmail: verified.email };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function checkAndDeductServerCredits(
  userId: string | undefined,
  costCredits: number,
  execute: () => Promise<{ ok: boolean }>,
  jobId?: string,
  idempotencyKey?: string
): Promise<{ allowed: boolean; error?: string }> {
  if (!userId) {
    return { allowed: false, error: 'Unauthorized: please sign in to run generation.' };
  }

  const cfg = getSupabaseServerConfig();
  const isUuidUser = UUID_RE.test(userId);
  let sbBalanceCredits: number | null = null;

  if (cfg?.isServiceRole && isUuidUser) {
    const acct = await supabaseRest<Array<{ available_micros: number }>>(
      `credit_accounts?select=available_micros&user_id=eq.${encodeURIComponent(userId)}&currency=eq.CREDITS&limit=1`
    );
    if (acct.ok && Array.isArray(acct.data) && acct.data[0]) {
      sbBalanceCredits = Math.round(Number(acct.data[0].available_micros || 0) / 1_000_000);
    }
  }

  const bal = sbBalanceCredits !== null ? sbBalanceCredits : await readServerUserBalance(userId);
  if (bal !== null && bal < costCredits) {
    return {
      allowed: false,
      error: `Insufficient credits (${bal} Cr available, ${costCredits} Cr required).`,
    };
  }

  const result = await execute();
  if (result.ok && bal !== null) {
    if (cfg?.isServiceRole && isUuidUser && sbBalanceCredits !== null) {
      const refJobId = jobId || `job_${Date.now().toString(36)}`;
      const refIdemKey = idempotencyKey || `${refJobId}_${Date.now().toString(36)}`;
      const walletRpcResp = await fetch(`${cfg.url}/rest/v1/rpc/consume_wallet_credits`, {
        method: 'POST',
        headers: {
          apikey: cfg.key,
          Authorization: `Bearer ${cfg.key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          p_user_id: userId,
          p_cost_micros: costCredits * 1_000_000,
          p_action_type: 'image_gen',
          p_reference_id: refJobId,
          p_idempotency_key: refIdemKey,
          p_reason: `AI generation capture (${costCredits} Cr)`,
        }),
      }).catch(() => null);

      if (walletRpcResp?.ok) {
        const rpcJson = (await walletRpcResp.json()) as {
          ok?: boolean;
          balance_after_micros?: number;
        };
        if (rpcJson.ok && typeof rpcJson.balance_after_micros === 'number') {
          await setServerUserBalance(
            userId,
            Math.max(0, Math.round(rpcJson.balance_after_micros / 1_000_000))
          );
          return { allowed: true };
        }
      }

      const rpcResp = await fetch(`${cfg.url}/rest/v1/rpc/capture_generation_credits`, {
        method: 'POST',
        headers: {
          apikey: cfg.key,
          Authorization: `Bearer ${cfg.key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          p_user_id: userId,
          p_cost_micros: costCredits * 1_000_000,
          p_job_id: refJobId,
          p_idempotency_key: refIdemKey,
          p_reason: `AI generation capture (${costCredits} Cr)`,
        }),
      }).catch(() => null);

      if (rpcResp?.ok) {
        const rpcJson = (await rpcResp.json()) as {
          ok?: boolean;
          balance_after_micros?: number;
        };
        if (rpcJson.ok && typeof rpcJson.balance_after_micros === 'number') {
          await setServerUserBalance(
            userId,
            Math.max(0, Math.round(rpcJson.balance_after_micros / 1_000_000))
          );
          return { allowed: true };
        }
      }
    }
    await setServerUserBalance(userId, Math.max(0, bal - costCredits));
  }
  return { allowed: true };
}

type LabeledImageInput = { mimeType: string; data: string; label?: string };

async function callLiveImageApi(
  prompt: string,
  preferredProvider?: string,
  inputImage?: LabeledImageInput,
  resolution: '1K' | '2K' | '4K' = '2K',
  strictApiKeyOnly = false,
  extraImages: LabeledImageInput[] = [],
  referenceImage?: { mimeType: string; data: string; matchMode: ReferenceMatchMode }
): Promise<{
  imageUrl: string | null;
  providerUsed: string;
  modelId: string;
  configured: boolean;
  attempts: ProviderAttemptRecord[];
  providerCostUsdMicros: number;
  error?: string;
}> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const attempts: ProviderAttemptRecord[] = [];
  let lastGeminiError: string | undefined;

  const providerSettings = await readServerProviderSettings();
  const primary = resolveGeminiModel();
  if (
    providerSettings.geminiKillSwitch ||
    providerSettings.disabledModelIds.includes(primary.modelId)
  ) {
    return {
      configured: Boolean(geminiKey),
      imageUrl: null,
      providerUsed: primary.label,
      modelId: primary.modelId,
      attempts,
      providerCostUsdMicros: 0,
      error: 'Google Gemini generation is currently paused by the administrator.',
    };
  }

  if (strictApiKeyOnly && !geminiKey) {
    return {
      configured: false,
      imageUrl: null,
      providerUsed: preferredProvider || 'Google Gemini',
      modelId: primary.modelId,
      attempts,
      providerCostUsdMicros: 0,
      error: 'GEMINI_API_KEY is not configured on the server.',
    };
  }

  if (isProviderCircuitOpen(primary.modelId)) {
    return {
      configured: Boolean(geminiKey),
      imageUrl: null,
      providerUsed: primary.label,
      modelId: primary.modelId,
      attempts,
      providerCostUsdMicros: 0,
      error: 'AI provider is temporarily cooling down after repeated errors. Please retry shortly.',
    };
  }

  // Google Gemini Image Models (via Google AI Studio GEMINI_API_KEY)
  if (geminiKey) {
    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [];

    if (inputImage) {
      parts.push({
        text: inputImage.label
          ? `OUTFIT PIECE 1 (${inputImage.label}):`
          : 'OUTFIT PIECE 1:',
      });
      parts.push({
        inlineData: {
          mimeType: inputImage.mimeType,
          data: inputImage.data,
        },
      });
    }
    extraImages.forEach((extraImg, idx) => {
      parts.push({
        text: extraImg.label
          ? `OUTFIT PIECE ${idx + 2} (${extraImg.label}):`
          : `OUTFIT PIECE ${idx + 2}:`,
      });
      parts.push({
        inlineData: {
          mimeType: extraImg.mimeType,
          data: extraImg.data,
        },
      });
    });
    if (referenceImage) {
      parts.push({
        text: `STYLE REFERENCE PHOTO (MATCH ONLY ${referenceImage.matchMode
          .replace(/_/g, ' ')
          .toUpperCase()} — STRICTLY DO NOT COPY OR OVERWRITE THE UPLOADED GARMENT):`,
      });
      parts.push({
        inlineData: {
          mimeType: referenceImage.mimeType,
          data: referenceImage.data,
        },
      });
    }
    parts.push({ text: prompt });

    const candidatesToTry = [primary];

    for (const candidate of candidatesToTry) {
      const endpointUrl = assertSafeUpstreamUrl(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(candidate.apiModelId)}:generateContent`
      ).toString();

      for (let attemptIdx = 0; attemptIdx < MAX_RETRYABLE_ATTEMPTS; attemptIdx++) {
        const attStart = Date.now();
        let resp: Response;
        try {
          resp = await fetch(endpointUrl, {
            method: 'POST',
            signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': geminiKey,
            },
            body: JSON.stringify({
              contents: [{ parts }],
              generationConfig: {
                responseModalities: ['TEXT', 'IMAGE'],
              },
            }),
          });
        } catch (err) {
          const latencyMs = Date.now() - attStart;
          const isTimeout = err instanceof Error && err.name === 'TimeoutError';
          lastGeminiError = isTimeout
            ? 'AI provider request timed out. Please try again.'
            : 'Failed to reach AI provider.';
          attempts.push(
            buildRedactedAttemptRecord({
              modelId: candidate.modelId,
              httpStatus: isTimeout ? 504 : 502,
              latencyMs,
              resolution,
              requestMeta: { modelId: candidate.modelId, resolution },
              responseMeta: { error: lastGeminiError },
              errorMessage: lastGeminiError,
            })
          );
          if (attemptIdx + 1 < MAX_RETRYABLE_ATTEMPTS) {
            await new Promise((r) => setTimeout(r, 400 * (attemptIdx + 1)));
            continue;
          }
          break;
        }

        const latencyMs = Date.now() - attStart;
        const reqId = resp.headers.get('x-goog-request-id') || undefined;

        if (resp.ok) {
          const json = (await resp.json()) as {
            responseId?: string;
            usageMetadata?: GeminiUsageMetadata;
            candidates?: Array<{
              content?: {
                parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }>;
              };
            }>;
          };
          const imgPart = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
          const mime = imgPart?.inlineData?.mimeType || 'image/png';
          const imageUrl = validateProviderImageOutput(mime, imgPart?.inlineData?.data);
          if (imageUrl) {
            recordProviderSuccess(primary.modelId);
          }

          const attempt = buildRedactedAttemptRecord({
            modelId: candidate.modelId,
            httpStatus: resp.status,
            latencyMs,
            providerRequestId: json.responseId || reqId,
            resolution,
            usageMetadata: json.usageMetadata,
            requestMeta: { modelId: candidate.modelId, resolution, hasInputImage: Boolean(inputImage) },
            responseMeta: { responseId: json.responseId, usageMetadata: json.usageMetadata, hasImage: Boolean(imageUrl) },
          });
          attempts.push(attempt);

          if (imageUrl) {
            return {
              configured: true,
              imageUrl,
              providerUsed: candidate.label,
              modelId: candidate.modelId,
              attempts,
              providerCostUsdMicros: attempt.providerCostUsdMicros,
            };
          }
          lastGeminiError = 'AI provider returned an empty or unsupported image payload.';
          break;
        } else {
          const errBody = await resp.text().catch(() => '');
          lastGeminiError = mapSafeProviderError(resp.status);
          attempts.push(
            buildRedactedAttemptRecord({
              modelId: candidate.modelId,
              httpStatus: resp.status,
              latencyMs,
              providerRequestId: reqId,
              resolution,
              requestMeta: { modelId: candidate.modelId, resolution },
              responseMeta: { status: resp.status, body: errBody.slice(0, 400) },
              errorMessage: errBody,
            })
          );
          const isRetryable = resp.status === 429 || resp.status >= 500;
          if (isRetryable && attemptIdx + 1 < MAX_RETRYABLE_ATTEMPTS) {
            await new Promise((r) => setTimeout(r, 400 * (attemptIdx + 1)));
            continue;
          }
          break;
        }
      }
    }
  }

  return {
    configured: Boolean(geminiKey),
    imageUrl: null,
    providerUsed: preferredProvider || 'Google Gemini',
    modelId: resolveGeminiModel().modelId,
    attempts,
    providerCostUsdMicros: 0,
    error: lastGeminiError || 'Gemini image generation failed. Please try again.',
  };
}

const createModelInputSchema = z.object({
  aiModel: z.string().min(1),
  gender: z.string().min(1),
  skinTone: z.string().min(1),
  height: z.string().min(1),
  ageRange: z.string().min(1),
  build: z.string().min(1),
  additionalDetails: z.string().optional().default(''),
  uniqueSeed: z.number().optional(),
  accessToken: z.string().optional(),
  userId: z.string().optional(),
  userEmail: z.string().optional(),
});

export const createModelServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => createModelInputSchema.parse(data))
  .handler(async ({ data }) => {
    const seedTag = data.uniqueSeed ?? Math.floor(Math.random() * 1_000_000);
    const prompt = buildSimplifiedModelAvatarPrompt({
      ...data,
      seedTag,
    });

    const traceId = createTraceId();
    const modelJobId = `mdl_${Date.now().toString(36)}`;
    const actor = await resolveGenerationActor(data);
    let apiResult!: Awaited<ReturnType<typeof callLiveImageApi>>;
    const creditGate = await checkAndDeductServerCredits(actor.userId, 5, async () => {
      apiResult = await callLiveImageApi(prompt, data.aiModel, undefined, '2K', true);
      return { ok: Boolean(apiResult.imageUrl && !apiResult.error) };
    });
    if (!creditGate.allowed) {
      return {
        modelId: modelJobId,
        provider: data.aiModel,
        configured: true,
        error: creditGate.error,
        prompt,
        previewImage: null,
      };
    }

    await persistGenerationToSupabase({
      id: modelJobId,
      traceId,
      userId: actor.userId,
      userEmail: actor.userEmail,
      modelId: apiResult.modelId,
      modelName: data.aiModel,
      promptRedacted: String(redactPayload(prompt)),
      resolution: '2K',
      aspectRatio: '3:4',
      status: apiResult.imageUrl && !apiResult.error ? 'succeeded' : 'failed',
      creditsChargedMicros: apiResult.imageUrl && !apiResult.error ? 5_000_000 : 0,
      providerCostUsdMicros: apiResult.providerCostUsdMicros,
      latencyMs: apiResult.attempts.reduce((s, a) => s + a.latencyMs, 0),
      attempts: apiResult.attempts,
    }).catch(() => undefined);

    return {
      modelId: modelJobId,
      provider: apiResult.providerUsed,
      configured: apiResult.configured,
      error: apiResult.error,
      prompt,
      previewImage: apiResult.imageUrl,
    };
  });

const generateLocationInputSchema = z.object({
  aiModel: z.string().min(1),
  resolution: z.enum(['1K', '2K', '4K']),
  aspectRatio: z.string().min(1),
  description: z.string().min(3),
  accessToken: z.string().optional(),
  userId: z.string().optional(),
  userEmail: z.string().optional(),
});

export const generateLocationServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => generateLocationInputSchema.parse(data))
  .handler(async ({ data }) => {
    const prompt = [
      `Architectural fashion photography location backdrop (${data.resolution}, ${data.aspectRatio}).`,
      `Environment: ${data.description.trim()}.`,
      `Natural directional lighting, clean floor plane for full-body model placement, no people in frame.`,
    ].join(' ');

    const traceId = createTraceId();
    const locJobId = `loc_${Date.now().toString(36)}`;
    const actor = await resolveGenerationActor(data);
    let apiResult!: Awaited<ReturnType<typeof callLiveImageApi>>;
    const creditGate = await checkAndDeductServerCredits(actor.userId, 5, async () => {
      apiResult = await callLiveImageApi(prompt, data.aiModel, undefined, data.resolution, true);
      return { ok: Boolean(apiResult.imageUrl && !apiResult.error) };
    });
    if (!creditGate.allowed) {
      return {
        locationId: locJobId,
        provider: data.aiModel,
        configured: true,
        error: creditGate.error,
        prompt,
        previewImage: null,
      };
    }

    await persistGenerationToSupabase({
      id: locJobId,
      traceId,
      userId: actor.userId,
      userEmail: actor.userEmail,
      modelId: apiResult.modelId,
      modelName: data.aiModel,
      promptRedacted: String(redactPayload(prompt)),
      resolution: data.resolution,
      aspectRatio: data.aspectRatio,
      status: apiResult.imageUrl && !apiResult.error ? 'succeeded' : 'failed',
      creditsChargedMicros: apiResult.imageUrl && !apiResult.error ? 5_000_000 : 0,
      providerCostUsdMicros: apiResult.providerCostUsdMicros,
      latencyMs: apiResult.attempts.reduce((s, a) => s + a.latencyMs, 0),
      attempts: apiResult.attempts,
    }).catch(() => undefined);

    return {
      locationId: locJobId,
      provider: apiResult.providerUsed,
      configured: apiResult.configured,
      error: apiResult.error,
      prompt,
      previewImage: apiResult.imageUrl,
    };
  });

const generateCatalogInputSchema = z.object({
  productName: z.string().min(1),
  category: z.string().min(1),
  aiModel: z.string().min(1),
  gender: z.string().min(1),
  modelName: z.string().min(1),
  modelTag: z.string().optional().default(''),
  modelBuild: z.string().optional().default(''),
  backdrop: z.string().min(1),
  aspectRatio: z.string().min(1),
  resolution: z.enum(['1K', '2K', '4K']),
  additionalPrompt: z.string().optional().default(''),
  garmentDataUrl: z.string().optional(),
  primaryGarmentLabel: z.string().optional().default(''),
  extraGarmentDataUrls: z.array(z.string()).max(3).optional().default([]),
  extraGarmentLabels: z.array(z.string()).max(3).optional().default([]),
  shootMode: z
    .enum(['on_model', 'product_studio', 'white_cutout', 'ghost_mannequin'])
    .optional()
    .default('on_model'),
  productStagingStyle: z.string().max(64).optional().default('marble-podium'),
  autoPromptMode: z.boolean().optional().default(false),
  garmentDescription: z.string().max(500).optional().default(''),
  oneLineComment: z.string().max(400).optional().default(''),
  referenceImageDataUrl: z.string().optional(),
  referenceMatchMode: z
    .enum(['background', 'pose', 'lighting', 'background_and_pose'])
    .optional()
    .default('background'),
  accessToken: z.string().optional(),
  userId: z.string().optional(),
  userEmail: z.string().optional(),
  idempotencyKey: z.string().optional(),
});

function parseDataUrl(dataUrl?: string): { mimeType: string; data: string } | undefined {
  return parseValidatedImageDataUrl(dataUrl);
}

async function analyzeUploadedGarments(params: {
  primary?: { mimeType: string; data: string };
  primaryHint: string;
  extras: Array<{ mimeType: string; data: string }>;
  extraHints: string[];
}): Promise<AnalyzedGarmentPiece[]> {
  const all = [
    ...(params.primary ? [{ img: params.primary, hint: params.primaryHint }] : []),
    ...params.extras.map((img, i) => ({ img, hint: (params.extraHints[i] || '').trim() })),
  ];
  if (all.length === 0) return [];

  const fallback = all.map((item, idx) => ({
    index: idx + 1,
    label: item.hint || `Outfit Piece ${idx + 1}`,
  }));

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiKey) return fallback;

  try {
    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
      {
        text: `Analyze each uploaded fashion image (1..${all.length}) regardless of lighting or resolution. Return ONLY a JSON array of ${all.length} concise, detail-rich descriptions (15-24 words each) specifying: exact item type/body placement (topwear, bottomwear, dress, outerwear, footwear, watch, jewellery, bag), exact color/shade, fabric/material, pattern/embroidery, neckline/sleeve/hem cut, and hardware/trim. Treat every item equally. Optional user hints: ${all
          .map((item, i) => `#${i + 1}: "${item.hint || 'none'}"`)
          .join(', ')}.`,
      },
    ];
    all.forEach((item, idx) => {
      parts.push({ text: `Image #${idx + 1}:` });
      parts.push({ inlineData: { mimeType: item.img.mimeType, data: item.img.data } });
    });

    const resp = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': geminiKey,
        },
        signal: AbortSignal.timeout(6000),
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 450,
            responseMimeType: 'application/json',
          },
        }),
      }
    );
    if (!resp.ok) return fallback;
    const json = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(rawText) as unknown;
    if (!Array.isArray(parsed)) return fallback;

    return all.map((item, idx) => {
      const visionDesc = typeof parsed[idx] === 'string' ? parsed[idx].trim() : '';
      const combined =
        item.hint && visionDesc
          ? `${item.hint} (${visionDesc})`
          : visionDesc || fallback[idx].label;
      return { index: idx + 1, label: combined };
    });
  } catch {
    return fallback;
  }
}

const nanoBananaDirectSchema = z.object({
  prompt: z.string().min(1),
  resolution: z.enum(['1K', '2K', '4K']).optional().default('2K'),
  imageDataUrl: z.string().optional(),
  accessToken: z.string().optional(),
  userId: z.string().optional(),
  userEmail: z.string().optional(),
});

/**
 * Dedicated endpoint calling Google Gemini `gemini-nano-banana-2.1` exclusively via GEMINI_API_KEY.
 */
export const generateNanoBananaImageServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => nanoBananaDirectSchema.parse(data))
  .handler(async ({ data }) => {
    const traceId = createTraceId();
    const jobId = `NB-${Date.now().toString(36).toUpperCase()}`;
    const actor = await resolveGenerationActor(data);
    const costCredits = getResolutionCreditCost(data.resolution);
    let apiResult!: Awaited<ReturnType<typeof callLiveImageApi>>;
    const creditGate = await checkAndDeductServerCredits(actor.userId, costCredits, async () => {
      apiResult = await callLiveImageApi(
        data.prompt,
        NANO_BANANA_MODEL_ID,
        parseDataUrl(data.imageDataUrl),
        data.resolution,
        true
      );
      return { ok: Boolean(apiResult.imageUrl && !apiResult.error) };
    });
    if (!creditGate.allowed) {
      return {
        jobId,
        traceId,
        modelId: NANO_BANANA_MODEL_ID,
        provider: NANO_BANANA_LABEL,
        configured: true,
        imageUrl: null,
        attempts: [] as ProviderAttemptRecord[],
        error: creditGate.error,
      };
    }

    await persistGenerationToSupabase({
      id: jobId,
      traceId,
      userId: actor.userId,
      userEmail: actor.userEmail,
      modelId: NANO_BANANA_MODEL_ID,
      modelName: NANO_BANANA_LABEL,
      promptRedacted: String(redactPayload(data.prompt)),
      resolution: data.resolution,
      aspectRatio: '3:4',
      status: apiResult.imageUrl && !apiResult.error ? 'succeeded' : 'failed',
      creditsChargedMicros: apiResult.imageUrl && !apiResult.error ? costCredits * 1_000_000 : 0,
      providerCostUsdMicros: apiResult.providerCostUsdMicros,
      latencyMs: apiResult.attempts.reduce((s, a) => s + a.latencyMs, 0),
      attempts: apiResult.attempts,
    }).catch(() => undefined);

    return {
      jobId,
      traceId,
      modelId: NANO_BANANA_MODEL_ID,
      provider: NANO_BANANA_LABEL,
      configured: apiResult.configured,
      imageUrl: apiResult.imageUrl,
      attempts: apiResult.attempts,
      error: apiResult.error,
    };
  });

/**
 * Durable async job submission for catalog photoshoots.
 * Transitions queued -> running -> succeeded/failed independently of the client HTTP connection.
 */
export const submitCatalogShootJobServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => generateCatalogInputSchema.parse(data))
  .handler(async ({ data }) => {
    const prompt = buildBackendEnhancedShootPrompt(data);
    const traceId = createTraceId();
    const jobId = `AT-${Math.floor(1000 + Math.random() * 9000)}`;
    const actor = await resolveGenerationActor(data);
    if (!actor.userId) {
      return {
        accepted: false as const,
        jobId,
        traceId,
        status: 'failed' as const,
        error: 'Unauthorized: please sign in to run generation.',
      };
    }
    const ownerKey = actor.userId;
    const rateKey = `gen:${ownerKey}`;

    const rateCheck = checkRateLimit(rateKey, 15, 60_000);
    if (!rateCheck.allowed) {
      return {
        accepted: false as const,
        jobId,
        traceId,
        status: 'failed' as const,
        error: `Rate limit exceeded. Retry in ${rateCheck.retryAfterSeconds}s.`,
      };
    }

    let parsedGarment: { mimeType: string; data: string } | undefined;
    try {
      parsedGarment = parseDataUrl(data.garmentDataUrl);
    } catch (err) {
      return {
        accepted: false as const,
        jobId,
        traceId,
        status: 'failed' as const,
        error: err instanceof Error ? err.message : 'Invalid garment image.',
      };
    }

    const { job, deduplicated } = await createOrGetIdempotentJob({
      jobId,
      traceId,
      userId: ownerKey,
      userEmail: actor.userEmail,
      idempotencyKey: data.idempotencyKey,
      modelId: NANO_BANANA_MODEL_ID,
      provider: data.aiModel,
      configured: true,
      prompt,
      renderImage: null,
      attempts: [],
      providerCostUsdMicros: 0,
    });

    if (deduplicated) {
      return {
        accepted: true as const,
        jobId: job.jobId,
        traceId: job.traceId,
        status: job.status,
        deduplicated: true,
      };
    }

    // Detached background execution
    void (async () => {
      try {
        await transitionJob(job.jobId, 'running');
        const costCredits = getResolutionCreditCost(data.resolution);
        let apiResult!: Awaited<ReturnType<typeof callLiveImageApi>>;
        const creditGate = await withConcurrencyLimit(rateKey, 2, () =>
          checkAndDeductServerCredits(
            actor.userId,
            costCredits,
            async () => {
              apiResult = await callLiveImageApi(
                prompt,
                data.aiModel,
                parsedGarment,
                data.resolution,
                true
              );
              return { ok: Boolean(apiResult.imageUrl && !apiResult.error) };
            },
            job.jobId,
            data.idempotencyKey
          )
        );

        if (!creditGate.allowed) {
          await transitionJob(job.jobId, 'failed', { error: creditGate.error });
          return;
        }

        const succeeded = Boolean(apiResult.imageUrl && !apiResult.error);
        await transitionJob(job.jobId, succeeded ? 'succeeded' : 'failed', {
          provider: apiResult.configured ? apiResult.providerUsed : data.aiModel,
          configured: apiResult.configured,
          renderImage: apiResult.imageUrl,
          attempts: apiResult.attempts,
          providerCostUsdMicros: apiResult.providerCostUsdMicros,
          error: apiResult.error,
        });

        await persistCatalogShootRecord({
          jobId: job.jobId,
          traceId: job.traceId,
          actor,
          data,
          prompt,
          costCredits,
          apiResult,
          succeeded,
        });
      } catch (err) {
        await transitionJob(job.jobId, 'failed', {
          error: err instanceof Error ? err.message : 'Background job execution failed.',
        });
      }
    })();

    return {
      accepted: true as const,
      jobId: job.jobId,
      traceId: job.traceId,
      status: job.status,
      deduplicated: false,
    };
  });

const jobLookupSchema = z.object({
  jobId: z.string().min(1),
  accessToken: z.string().optional(),
  userId: z.string().optional(),
});

export const getGenerationJobStatusServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => jobLookupSchema.parse(data))
  .handler(async ({ data }) => {
    const verified = data.accessToken
      ? await verifySupabaseAccessToken(data.accessToken)
      : null;
    if (!verified) return null;
    const isAdmin = isAllowedAdminEmail(verified.email);
    return getAuthorizedJob(data.jobId, verified.id, isAdmin);
  });

export const cancelGenerationJobServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => jobLookupSchema.parse(data))
  .handler(async ({ data }) => {
    const verified = data.accessToken
      ? await verifySupabaseAccessToken(data.accessToken)
      : null;
    if (!verified) return null;
    const isAdmin = isAllowedAdminEmail(verified.email);
    const cancelled = await cancelAuthorizedJob(data.jobId, verified.id, isAdmin);
    return cancelled;
  });

/**
 * Single-request synchronous catalog shoot execution for serverless/edge Workers.
 * Avoids cross-isolate in-memory job lookup failures on Cloudflare Workers.
 */
export const runCatalogShootServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => generateCatalogInputSchema.parse(data))
  .handler(async ({ data }) => {
    const traceId = createTraceId();
    const jobId = `AT-${Math.floor(1000 + Math.random() * 9000)}`;
    const actor = await resolveGenerationActor(data);
    if (!actor.userId) {
      return {
        ok: false as const,
        jobId,
        traceId,
        error: 'Unauthorized: please sign in to run generation.',
      };
    }
    const ownerKey = actor.userId;
    const rateKey = `gen:${ownerKey}`;

    const rateCheck = checkRateLimit(rateKey, 15, 60_000);
    if (!rateCheck.allowed) {
      return {
        ok: false as const,
        jobId,
        traceId,
        error: `Rate limit exceeded. Retry in ${rateCheck.retryAfterSeconds}s.`,
      };
    }

    let parsedGarment: { mimeType: string; data: string } | undefined;
    let parsedExtraGarments: Array<{ mimeType: string; data: string }> = [];
    let parsedReference: { mimeType: string; data: string } | undefined;
    try {
      parsedGarment = parseDataUrl(data.garmentDataUrl);
      parsedExtraGarments = (data.extraGarmentDataUrls || [])
        .map((url) => parseDataUrl(url))
        .filter((x): x is { mimeType: string; data: string } => Boolean(x));
      if (data.referenceImageDataUrl) {
        parsedReference = parseDataUrl(data.referenceImageDataUrl);
      }
    } catch (err) {
      return {
        ok: false as const,
        jobId,
        traceId,
        error: err instanceof Error ? err.message : 'Invalid uploaded image.',
      };
    }

    if (data.autoPromptMode && data.garmentDescription.trim().length < 5) {
      return {
        ok: false as const,
        jobId,
        traceId,
        error:
          'Please describe your uploaded garment photo in Auto-Prompt mode (at least 5 characters) to prevent errors.',
      };
    }

    const analyzedPieces = data.autoPromptMode
      ? []
      : await analyzeUploadedGarments({
          primary: parsedGarment,
          primaryHint: (
            data.garmentDescription ||
            data.primaryGarmentLabel ||
            `${data.category} — ${data.productName}`
          ).trim(),
          extras: parsedExtraGarments,
          extraHints: data.extraGarmentLabels || [],
        });

    let prompt: string;
    let promptSource: 'gemini-flash' | 'deterministic' | 'studio-manual' = 'studio-manual';
    let learnedSignals: string[] = [];

    if (data.autoPromptMode) {
      const compiled = await compileIntelligentPrompt({
        oneLineComment: data.oneLineComment,
        garmentDescription: data.garmentDescription,
        category: data.category,
        modelName: data.modelName,
        gender: data.gender,
        modelTag: data.modelTag,
        modelBuild: data.modelBuild,
        backdrop: data.backdrop,
        aspectRatio: data.aspectRatio,
        referenceMatchMode: data.referenceMatchMode,
        hasReferenceImage: Boolean(parsedReference),
        garmentImage: parsedGarment,
        referenceImage: parsedReference,
      });
      prompt = compiled.finalPrompt;
      promptSource = compiled.source;
      learnedSignals = compiled.learnedSignals;
    } else {
      prompt = buildBackendEnhancedShootPrompt(data, analyzedPieces);
    }

    prompt = applyShootModeContract({
      shootMode: data.shootMode,
      basePrompt:
        data.shootMode === 'on_model'
          ? prompt
          : data.autoPromptMode
            ? data.oneLineComment
            : data.additionalPrompt,
      productName: data.productName,
      category: data.category,
      aspectRatio: data.aspectRatio,
      productStagingStyle: data.productStagingStyle,
    });

    const modeMeta = SHOOT_MODE_DESCRIPTORS[data.shootMode];

    const labeledPrimary: LabeledImageInput | undefined = parsedGarment
      ? { ...parsedGarment, label: analyzedPieces[0]?.label }
      : undefined;
    const labeledExtras: LabeledImageInput[] = parsedExtraGarments.map((img, idx) => ({
      ...img,
      label: analyzedPieces[(parsedGarment ? 1 : 0) + idx]?.label,
    }));
    const refInput = parsedReference
      ? { ...parsedReference, matchMode: data.referenceMatchMode }
      : undefined;

    const costCredits = getResolutionCreditCost(data.resolution);
    let apiResult!: Awaited<ReturnType<typeof callLiveImageApi>>;
    const creditGate = await withConcurrencyLimit(rateKey, 2, () =>
      checkAndDeductServerCredits(
        actor.userId,
        costCredits,
        async () => {
          apiResult = await callLiveImageApi(
            prompt,
            data.aiModel,
            labeledPrimary,
            data.resolution,
            true,
            labeledExtras,
            refInput
          );
          return { ok: Boolean(apiResult.imageUrl && !apiResult.error) };
        },
        jobId,
        data.idempotencyKey
      )
    );

    if (!creditGate.allowed) {
      return {
        ok: false as const,
        jobId,
        traceId,
        error: creditGate.error,
      };
    }

    const succeeded = Boolean(apiResult.imageUrl && !apiResult.error);
    if (!succeeded && apiResult.configured) {
      recordProviderFailure(apiResult.modelId);
    }
    await persistCatalogShootRecord({
      jobId,
      traceId,
      actor,
      data,
      prompt,
      costCredits,
      apiResult,
      succeeded,
    });

    return {
      ok: true as const,
      jobId,
      traceId,
      modelId: apiResult.modelId,
      provider: apiResult.configured ? apiResult.providerUsed : data.aiModel,
      configured: apiResult.configured,
      renderImage: apiResult.imageUrl,
      attempts: apiResult.attempts,
      providerCostUsdMicros: apiResult.providerCostUsdMicros,
      error: apiResult.error,
      prompt,
      promptSource,
      learnedSignals,
      shootMode: modeMeta.id,
    };
  });

const colorwayVariantInputSchema = z.object({
  sourceImageDataUrl: z.string().min(1),
  targetColor: z.string().trim().min(2).max(60),
  productName: z.string().min(1).max(160),
  category: z.string().min(1).max(80),
  aspectRatio: z.string().min(1).default('3:4'),
  resolution: z.enum(['1K', '2K', '4K']).default('2K'),
  accessToken: z.string().optional(),
  idempotencyKey: z.string().optional(),
});

/**
 * 1-Click Colorway Variant: recolors an approved shoot output while strictly locking
 * model, pose, camera framing, background, lighting, and garment construction.
 */
export const runColorwayVariantServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => colorwayVariantInputSchema.parse(data))
  .handler(async ({ data }) => {
    const traceId = createTraceId();
    const jobId = `CW-${Math.floor(1000 + Math.random() * 9000)}`;
    const actor = await resolveGenerationActor(data);
    if (!actor.userId) {
      return {
        ok: false as const,
        jobId,
        traceId,
        error: 'Unauthorized: please sign in to generate colorway variants.',
      };
    }

    const rateKey = `gen:${actor.userId}`;
    const rateCheck = checkRateLimit(rateKey, 15, 60_000);
    if (!rateCheck.allowed) {
      return {
        ok: false as const,
        jobId,
        traceId,
        error: `Rate limit exceeded. Retry in ${rateCheck.retryAfterSeconds}s.`,
      };
    }

    let sourceImage: { mimeType: string; data: string } | undefined;
    try {
      sourceImage = parseDataUrl(data.sourceImageDataUrl);
    } catch (err) {
      return {
        ok: false as const,
        jobId,
        traceId,
        error: err instanceof Error ? err.message : 'Invalid source image.',
      };
    }
    if (!sourceImage) {
      return {
        ok: false as const,
        jobId,
        traceId,
        error: 'A valid source image data URL is required for colorway variants.',
      };
    }

    const prompt = applyColorwayContract({
      targetColor: data.targetColor,
      productName: data.productName,
      category: data.category,
      aspectRatio: data.aspectRatio,
    });

    const costCredits = getResolutionCreditCost(data.resolution);
    let apiResult!: Awaited<ReturnType<typeof callLiveImageApi>>;
    const creditGate = await withConcurrencyLimit(rateKey, 2, () =>
      checkAndDeductServerCredits(
        actor.userId,
        costCredits,
        async () => {
          apiResult = await callLiveImageApi(
            prompt,
            'Google Gemini',
            { ...sourceImage!, label: `SOURCE LOOK TO RECOLOR TO ${data.targetColor.toUpperCase()}` },
            data.resolution,
            true
          );
          return { ok: Boolean(apiResult.imageUrl && !apiResult.error) };
        },
        jobId,
        data.idempotencyKey
      )
    );

    if (!creditGate.allowed) {
      return {
        ok: false as const,
        jobId,
        traceId,
        error: creditGate.error,
      };
    }

    const succeeded = Boolean(apiResult.imageUrl && !apiResult.error);
    if (!succeeded && apiResult.configured) {
      recordProviderFailure(apiResult.modelId);
    }

    return {
      ok: true as const,
      jobId,
      traceId,
      colorName: data.targetColor,
      renderImage: apiResult.imageUrl,
      error: apiResult.error,
      modelId: apiResult.modelId,
      providerCostUsdMicros: apiResult.providerCostUsdMicros,
      creditsCharged: succeeded ? costCredits : 0,
    };
  });

async function persistCatalogShootRecord(params: {
  jobId: string;
  traceId: string;
  actor: { userId?: string; userEmail?: string };
  data: z.infer<typeof generateCatalogInputSchema>;
  prompt: string;
  costCredits: number;
  apiResult: Awaited<ReturnType<typeof callLiveImageApi>>;
  succeeded: boolean;
}) {
  const ownerFolder = (params.actor.userId || 'anonymous').replace(/[^a-zA-Z0-9_-]/g, '_');
  const extraUrls = (params.data.extraGarmentDataUrls || []).filter((u) => u.startsWith('data:'));
  const [sourceImagePath, renderImagePath, ...extraSourceImagePaths] = await Promise.all([
    params.data.garmentDataUrl
      ? uploadDataUrlToSupabaseStorage({
          bucket: 'garments',
          objectPath: `${ownerFolder}/${params.jobId}.jpg`,
          dataUrl: params.data.garmentDataUrl,
        })
      : Promise.resolve(null),
    params.succeeded && params.apiResult.imageUrl?.startsWith('data:')
      ? uploadDataUrlToSupabaseStorage({
          bucket: 'renders',
          objectPath: `${ownerFolder}/${params.jobId}.png`,
          dataUrl: params.apiResult.imageUrl,
        })
      : Promise.resolve(null),
    ...extraUrls.map((url, idx) =>
      uploadDataUrlToSupabaseStorage({
        bucket: 'garments',
        objectPath: `${ownerFolder}/${params.jobId}_extra_${idx + 1}.jpg`,
        dataUrl: url,
      })
    ),
  ]);

  await persistGenerationToSupabase({
    id: params.jobId,
    traceId: params.traceId,
    userId: params.actor.userId,
    userEmail: params.actor.userEmail,
    modelId: params.apiResult.modelId,
    modelName: params.data.aiModel,
    promptRedacted: String(redactPayload(params.prompt)),
    resolution: params.data.resolution,
    aspectRatio: params.data.aspectRatio,
    status: params.succeeded ? 'succeeded' : 'failed',
    creditsChargedMicros: params.succeeded ? params.costCredits * 1_000_000 : 0,
    providerCostUsdMicros: params.apiResult.providerCostUsdMicros,
    latencyMs: params.apiResult.attempts.reduce((s, a) => s + a.latencyMs, 0),
    productName: params.data.productName,
    category: params.data.category,
    gender: params.data.gender,
    castingModelName: params.data.modelName,
    castingModelTag: params.data.modelTag,
    backdrop: params.data.backdrop,
    userGuidance: params.data.additionalPrompt,
    sourceImagePath: sourceImagePath || undefined,
    extraSourceImagePaths: extraSourceImagePaths.filter((p): p is string => Boolean(p)),
    renderImagePath: renderImagePath || undefined,
    attempts: params.apiResult.attempts,
  }).catch(() => undefined);
}
