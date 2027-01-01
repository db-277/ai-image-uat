import type { ProviderAttemptRecord } from '../../admin/gemini-adapter';
import { appendServerGeneration } from '../telemetry-store';
import { getSupabaseServerConfig, supabaseRest } from './supabase-admin';

const DEFAULT_TENANT_UUID = '00000000-0000-0000-0000-000000000001';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(value?: string | null): value is string {
  return Boolean(value && UUID_RE.test(value.trim()));
}

export async function persistGenerationToSupabase(params: {
  id: string;
  traceId: string;
  userId?: string;
  userEmail?: string;
  modelId: string;
  modelName?: string;
  promptRedacted: string;
  resolution: '1K' | '2K' | '4K';
  aspectRatio: string;
  status: 'succeeded' | 'failed';
  creditsChargedMicros?: number;
  providerCostUsdMicros?: number;
  latencyMs?: number;
  productName?: string;
  category?: string;
  gender?: string;
  castingModelName?: string;
  castingModelTag?: string;
  backdrop?: string;
  userGuidance?: string;
  autoPromptMode?: boolean;
  garmentDescription?: string;
  oneLineComment?: string;
  referenceImagePath?: string;
  referenceMatchMode?: string;
  primaryGarmentLabel?: string;
  extraGarmentLabels?: string[];
  promptSource?: string;
  learnedSignals?: string[];
  sourceImagePath?: string;
  extraSourceImagePaths?: string[];
  renderImagePath?: string;
  clientSource?: 'mobile' | 'web';
  environment?: 'uat' | 'production';
  attempts: ProviderAttemptRecord[];
}): Promise<{ persisted: boolean; error?: string }> {
  // Always persist to server-side telemetry store so /admin has real-time cross-session visibility
  await appendServerGeneration({
    id: params.id,
    traceId: params.traceId,
    userId: params.userId || 'anonymous',
    userEmail: params.userEmail || 'studio-user',
    modelId: params.modelId,
    modelName: params.modelName || params.modelId,
    resolution: params.resolution,
    aspectRatio: params.aspectRatio,
    productName: params.productName,
    category: params.category,
    gender: params.gender,
    castingModelName: params.castingModelName,
    castingModelTag: params.castingModelTag,
    backdrop: params.backdrop,
    userGuidance: params.userGuidance,
    autoPromptMode: params.autoPromptMode,
    garmentDescription: params.garmentDescription,
    oneLineComment: params.oneLineComment,
    referenceMatchMode: params.referenceMatchMode,
    primaryGarmentLabel: params.primaryGarmentLabel,
    extraGarmentLabels: params.extraGarmentLabels,
    promptSource: params.promptSource,
    learnedSignals: params.learnedSignals,
    promptRedacted: params.promptRedacted,
    status: params.status,
    creditsChargedMicros: params.creditsChargedMicros ?? 0,
    providerCostUsdMicros: params.providerCostUsdMicros ?? 0,
    latencyMs: params.latencyMs ?? 0,
    attempts: params.attempts,
    createdAt: new Date().toISOString(),
  });

  const cfg = getSupabaseServerConfig();
  if (!cfg) return { persisted: false, error: 'SUPABASE_NOT_CONFIGURED' };

  const inferredEnv: 'uat' | 'production' =
    params.environment ??
    (cfg.url.includes('xdldpicqbirzbtzsvgec') ? 'uat' : 'production');

  const reqInsert = await supabaseRest<Array<{ id: string }>>('generation_requests', {
    method: 'POST',
    body: JSON.stringify({
      tenant_id: DEFAULT_TENANT_UUID,
      org_id: DEFAULT_TENANT_UUID,
      user_id: isUuid(params.userId) ? params.userId : DEFAULT_TENANT_UUID,
      prompt_redacted: params.promptRedacted,
      params: {
        jobId: params.id,
        modelId: params.modelId,
        modelName: params.modelName || params.modelId,
        userEmail: params.userEmail,
        rawUserId: params.userId || 'anonymous',
        productName: params.productName,
        category: params.category,
        gender: params.gender,
        castingModelName: params.castingModelName,
        castingModelTag: params.castingModelTag,
        backdrop: params.backdrop,
        userGuidance: params.userGuidance,
        autoPromptMode: params.autoPromptMode,
        garmentDescription: params.garmentDescription,
        oneLineComment: params.oneLineComment,
        referenceImagePath: params.referenceImagePath,
        referenceMatchMode: params.referenceMatchMode,
        primaryGarmentLabel: params.primaryGarmentLabel,
        extraGarmentLabels: params.extraGarmentLabels,
        promptSource: params.promptSource,
        learnedSignals: params.learnedSignals,
        sourceImagePath: params.sourceImagePath,
        extraSourceImagePaths: params.extraSourceImagePaths,
        renderImagePath: params.renderImagePath,
        clientSource: params.clientSource ?? 'web',
        environment: inferredEnv,
        creditsChargedMicros: params.creditsChargedMicros ?? 0,
        providerCostUsdMicros: params.providerCostUsdMicros ?? 0,
        latencyMs: params.latencyMs ?? 0,
        attempts: params.attempts,
      },
      resolution: params.resolution,
      aspect_ratio: params.aspectRatio,
      n: 1,
      idempotency_key: params.id,
      trace_id: params.traceId,
      status: params.status,
    }),
  });

  if (!reqInsert.ok) {
    return { persisted: false, error: reqInsert.error };
  }

  const insertedRequestId = Array.isArray(reqInsert.data) ? reqInsert.data[0]?.id : undefined;
  if (insertedRequestId && params.attempts.length > 0) {
    const providerRes = await supabaseRest<Array<{ id: string }>>(
      'providers?select=id&slug=eq.google-gemini&limit=1'
    );
    const providerId =
      providerRes.ok && Array.isArray(providerRes.data) ? providerRes.data[0]?.id : undefined;
    if (providerId) {
      await supabaseRest('generation_attempts', {
        method: 'POST',
        body: JSON.stringify(
          params.attempts.map((a, idx) => ({
            generation_request_id: insertedRequestId,
            provider_id: providerId,
            attempt_number: idx + 1,
            http_status: a.httpStatus,
            latency_ms: a.latencyMs,
            provider_request_id: a.providerRequestId || null,
            provider_cost_usd_micros: a.providerCostUsdMicros,
            error_class: a.errorClass || null,
          }))
        ),
      }).catch(() => undefined);
    }
  }

  return { persisted: true };
}
