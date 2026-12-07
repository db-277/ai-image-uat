import { AI_ENGINE_OPTIONS } from '../ai-models';
import { redactPayload } from './trace';

export type ProviderErrorClass =
  | 'AUTH'
  | 'QUOTA'
  | 'RATE_LIMIT'
  | 'VALIDATION'
  | 'SAFETY'
  | 'TIMEOUT'
  | 'UPSTREAM_5XX'
  | 'UNKNOWN';

export interface NormalizedProviderError {
  errorClass: ProviderErrorClass;
  retryable: boolean;
  userMessage: string;
}

export interface GeminiUsageMetadata {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  totalTokenCount?: number;
}

export type JsonPrimitive = string | number | boolean | null;
export type RedactedSummary = Record<string, JsonPrimitive>;

export interface ProviderAttemptRecord {
  id: string;
  providerSlug: 'google-gemini';
  modelId: string;
  httpStatus: number;
  latencyMs: number;
  providerRequestId: string;
  providerCostUsdMicros: number;
  usageMetadata?: GeminiUsageMetadata;
  errorClass?: ProviderErrorClass;
  redactedRequest: RedactedSummary;
  redactedResponse: RedactedSummary;
  createdAt: string;
}

export function normalizeGeminiError(status: number, message?: string): NormalizedProviderError {
  const lower = (message || '').toLowerCase();
  if (status === 401 || status === 403 || lower.includes('permission_denied')) {
    return {
      errorClass: 'AUTH',
      retryable: false,
      userMessage: 'Upstream provider authentication or billing permission failed.',
    };
  }
  if (status === 429) {
    const isZeroQuota = lower.includes('limit: 0') || lower.includes('quota');
    return {
      errorClass: isZeroQuota ? 'QUOTA' : 'RATE_LIMIT',
      retryable: !isZeroQuota,
      userMessage: isZeroQuota
        ? 'Provider image quota exhausted or billing inactive.'
        : 'Provider rate limit reached; retrying.',
    };
  }
  if (status === 400) {
    return {
      errorClass: 'VALIDATION',
      retryable: false,
      userMessage: 'Generation parameters rejected by provider.',
    };
  }
  if (status >= 500) {
    return {
      errorClass: 'UPSTREAM_5XX',
      retryable: true,
      userMessage: 'Upstream provider temporarily unavailable.',
    };
  }
  return {
    errorClass: 'UNKNOWN',
    retryable: false,
    userMessage: message || 'Unknown provider error.',
  };
}

const TOKEN_RATES_USD_PER_1M: Record<string, { input: number; output: number }> = {
  'gemini-nano-banana-2.1': { input: 0.5, output: 60.0 },
  'gemini-3-pro-image': { input: 2.0, output: 120.0 },
  'gemini-3.1-flash-image': { input: 0.5, output: 60.0 },
  'gemini-2.5-flash-image': { input: 0.3, output: 30.0 },
  'gemini-3.1-flash-lite-image': { input: 0.25, output: 30.0 },
};

const LEGACY_ESTIMATED_USD_PER_IMAGE: Record<string, Record<'1K' | '2K' | '4K', number>> = {
  'gemini-3-pro-image': { '1K': 0.134, '2K': 0.134, '4K': 0.24 },
  'gemini-3.1-flash-image': { '1K': 0.067, '2K': 0.101, '4K': 0.15 },
  'gemini-2.5-flash-image': { '1K': 0.039, '2K': 0.039, '4K': 0.039 },
  'gemini-3.1-flash-lite-image': { '1K': 0.034, '2K': 0.034, '4K': 0.034 },
};

export function estimateGeminiCostUsdMicros(modelId: string, resolution: '1K' | '2K' | '4K'): number {
  const match = AI_ENGINE_OPTIONS.find((e) => e.modelId === modelId);
  if (match) {
    const usd = match.estimatedUsdPerImage[resolution] ?? match.estimatedUsdPerImage['2K'];
    return Math.round(usd * 1_000_000);
  }
  const legacy = LEGACY_ESTIMATED_USD_PER_IMAGE[modelId];
  if (legacy) {
    return Math.round((legacy[resolution] ?? legacy['2K']) * 1_000_000);
  }
  return 101_000;
}

export function computeExactGeminiCostUsdMicros(
  modelId: string,
  usage: GeminiUsageMetadata | undefined,
  resolution: '1K' | '2K' | '4K'
): number {
  if (!usage || (usage.promptTokenCount === undefined && usage.candidatesTokenCount === undefined)) {
    return estimateGeminiCostUsdMicros(modelId, resolution);
  }
  const rates = TOKEN_RATES_USD_PER_1M[modelId] || TOKEN_RATES_USD_PER_1M['gemini-2.5-flash-image'];
  const inputUsd = ((usage.promptTokenCount ?? 0) / 1_000_000) * rates.input;
  const outputUsd = ((usage.candidatesTokenCount ?? 0) / 1_000_000) * rates.output;
  return Math.round((inputUsd + outputUsd) * 1_000_000);
}

function toRedactedSummary(input: unknown): RedactedSummary {
  const redacted = redactPayload(input);
  if (!redacted || typeof redacted !== 'object' || Array.isArray(redacted)) {
    return { value: redacted === undefined ? null : String(redacted) };
  }
  const out: RedactedSummary = {};
  for (const [k, v] of Object.entries(redacted as Record<string, unknown>)) {
    if (v === null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      out[k] = v;
    } else if (v !== undefined) {
      out[k] = JSON.stringify(v);
    }
  }
  return out;
}

export function buildRedactedAttemptRecord(params: {
  modelId: string;
  httpStatus: number;
  latencyMs: number;
  providerRequestId?: string;
  resolution: '1K' | '2K' | '4K';
  usageMetadata?: GeminiUsageMetadata;
  requestMeta: unknown;
  responseMeta: unknown;
  errorMessage?: string;
}): ProviderAttemptRecord {
  const err =
    params.httpStatus >= 400
      ? normalizeGeminiError(params.httpStatus, params.errorMessage)
      : undefined;
  return {
    id: `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    providerSlug: 'google-gemini',
    modelId: params.modelId,
    httpStatus: params.httpStatus,
    latencyMs: params.latencyMs,
    providerRequestId: params.providerRequestId || `gem_${Date.now().toString(36)}`,
    providerCostUsdMicros:
      params.httpStatus < 400
        ? computeExactGeminiCostUsdMicros(params.modelId, params.usageMetadata, params.resolution)
        : 0,
    usageMetadata: params.usageMetadata,
    errorClass: err?.errorClass,
    redactedRequest: toRedactedSummary(params.requestMeta),
    redactedResponse: toRedactedSummary(params.responseMeta),
    createdAt: new Date().toISOString(),
  };
}
