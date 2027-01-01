import { z } from 'zod';
import { createTraceId, redactPayload } from '../admin/trace';
import { getResolutionCreditCost } from '../ai-models';
import {
  mobileGenerateSchema,
  validateCatalogSelections,
} from '../contracts/mobile-generation';
import { createSupabaseWalletHoldClient } from './core/generation-consumer';
import { persistGenerationToSupabase } from './core/generation-persist';
import {
  dispatchGenerationJob,
  type GenerationQueueMessage,
  type QueueProducerBinding,
} from './core/generation-queue';
import { createOrGetIdempotentJob, getAuthorizedJob, transitionJob } from './core/job-queue';
import { checkDistributedRateLimit } from './core/security';
import { verifyOwnedStorageObject } from './core/storage-guard';
import {
  getSupabaseServerConfig,
  isAllowedAdminEmail,
  signSupabaseStoragePaths,
  supabaseRest,
  uploadDataUrlToSupabaseStorage,
  verifySupabaseAccessToken,
} from './core/supabase-admin';
import { callLiveImageApi } from './generation';
import { buildSimplifiedModelAvatarPrompt } from './generation-prompts';

const API_JSON_HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'private, no-store',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: API_JSON_HEADERS });
}

function errorResponse(code: string, message: string, status: number, traceId: string): Response {
  return jsonResponse({ ok: false, code, message, traceId }, status);
}

function extractBearerToken(request: Request): string | null {
  const auth = request.headers.get('authorization') || request.headers.get('Authorization') || '';
  const match = auth.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();
  return token && token.length >= 10 ? token : null;
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const signUploadSchema = z.object({
  bucket: z.enum(['garments']).default('garments'),
  purpose: z.enum(['garment', 'extra', 'reference']).default('garment'),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  byteSize: z.number().int().positive().max(20 * 1024 * 1024),
});

async function handleSignUpload(request: Request, userId: string, traceId: string): Promise<Response> {
  const rate = await checkDistributedRateLimit(`mobile:upload_sign:${userId}`, 30, 60);
  if (!rate.allowed) {
    return errorResponse(
      'RATE_LIMITED',
      `Too many upload requests. Retry in ${rate.retryAfterSeconds}s.`,
      429,
      traceId
    );
  }

  const cfg = getSupabaseServerConfig();
  if (!cfg?.isServiceRole) {
    return errorResponse('SERVICE_UNAVAILABLE', 'Storage service not configured.', 503, traceId);
  }

  let parsed: z.infer<typeof signUploadSchema>;
  try {
    parsed = signUploadSchema.parse(await request.json());
  } catch {
    return errorResponse('INVALID_REQUEST', 'Invalid upload parameters.', 400, traceId);
  }

  const ext = MIME_TO_EXT[parsed.mimeType] || 'jpg';
  const objectPath = `${userId}/${parsed.purpose}_${crypto.randomUUID()}.${ext}`;

  try {
    const resp = await fetch(
      `${cfg.url}/storage/v1/object/upload/sign/${parsed.bucket}/${objectPath}`,
      {
        method: 'POST',
        signal: AbortSignal.timeout(8_000),
        headers: {
          apikey: cfg.key,
          Authorization: `Bearer ${cfg.key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ upsert: false }),
      }
    );
    if (!resp.ok) {
      return errorResponse('UPLOAD_SIGN_FAILED', 'Could not authorize upload.', 502, traceId);
    }
    const json = (await resp.json()) as { url?: string };
    if (!json.url) {
      return errorResponse('UPLOAD_SIGN_FAILED', 'Missing signed upload URL.', 502, traceId);
    }
    const signedUploadUrl = json.url.startsWith('http')
      ? json.url
      : `${cfg.url}/storage/v1${json.url}`;

    return jsonResponse({
      ok: true,
      objectPath,
      bucket: parsed.bucket,
      signedUploadUrl,
      expiresInSeconds: 300,
    });
  } catch {
    return errorResponse('UPLOAD_SIGN_TIMEOUT', 'Storage signing timed out.', 504, traceId);
  }
}

async function handleGetCredits(userId: string, traceId: string): Promise<Response> {
  const cfg = getSupabaseServerConfig();
  if (!cfg) {
    return errorResponse('LEDGER_UNAVAILABLE', 'Credit ledger not configured.', 503, traceId);
  }

  const acctRes = await supabaseRest<
    Array<{
      id: string;
      available_micros: number;
      plan_credits_micros: number;
      addon_credits_micros: number;
      held_micros: number;
    }>
  >(
    `credit_accounts?select=id,available_micros,plan_credits_micros,addon_credits_micros,held_micros&user_id=eq.${encodeURIComponent(userId)}&currency=eq.CREDITS&limit=1`
  );

  if (!acctRes.ok) {
    return errorResponse('LEDGER_UNAVAILABLE', 'Unable to read credit balance.', 503, traceId);
  }

  const acct = Array.isArray(acctRes.data) ? acctRes.data[0] : undefined;
  let ledger: Array<{
    id: string;
    type: string;
    amountCredits: number;
    balanceAfterCredits: number;
    referenceId: string;
    reason: string;
    createdAt: string;
  }> = [];

  if (acct?.id) {
    const ledRes = await supabaseRest<
      Array<{
        id: string;
        type: string;
        amount_micros: number;
        balance_after_micros: number;
        reference_id: string;
        reason: string;
        created_at: string;
      }>
    >(
      `credit_ledger_entries?select=id,type,amount_micros,balance_after_micros,reference_id,reason,created_at&account_id=eq.${encodeURIComponent(acct.id)}&order=created_at.desc&limit=30`
    );
    if (ledRes.ok && Array.isArray(ledRes.data)) {
      ledger = ledRes.data.map((r) => ({
        id: r.id,
        type: r.type,
        amountCredits: Number(r.amount_micros || 0) / 1_000_000,
        balanceAfterCredits: Number(r.balance_after_micros || 0) / 1_000_000,
        referenceId: r.reference_id,
        reason: r.reason,
        createdAt: r.created_at,
      }));
    }
  }

  return jsonResponse({
    ok: true,
    balanceCredits: acct ? Math.max(0, Math.round(Number(acct.available_micros || 0) / 1_000_000)) : 0,
    planCredits: acct ? Math.max(0, Math.round(Number(acct.plan_credits_micros || 0) / 1_000_000)) : 0,
    addonCredits: acct ? Math.max(0, Math.round(Number(acct.addon_credits_micros || 0) / 1_000_000)) : 0,
    heldCredits: acct ? Math.max(0, Math.round(Number(acct.held_micros || 0) / 1_000_000)) : 0,
    currency: 'CREDITS',
    resolutionCosts: {
      '1K': getResolutionCreditCost('1K'),
      '2K': getResolutionCreditCost('2K'),
      '4K': getResolutionCreditCost('4K'),
    },
    ledger,
  });
}

async function handleListGenerations(url: URL, userId: string, traceId: string): Promise<Response> {
  const cfg = getSupabaseServerConfig();
  if (!cfg) {
    return errorResponse('SERVICE_UNAVAILABLE', 'Database not configured.', 503, traceId);
  }

  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit') || 20) || 20));
  const offset = Math.max(0, Number(url.searchParams.get('offset') || 0) || 0);

  const res = await supabaseRest<
    Array<{
      id: string;
      trace_id: string;
      user_id: string;
      prompt_redacted: string;
      params?: {
        jobId?: string;
        productName?: string;
        category?: string;
        castingModelName?: string;
        backdrop?: string;
        sourceImagePath?: string;
        renderImagePath?: string;
        creditsChargedMicros?: number;
        latencyMs?: number;
      };
      resolution?: string;
      aspect_ratio?: string;
      created_at: string;
    }>
  >(
    `generation_requests?select=id,trace_id,user_id,prompt_redacted,params,resolution,aspect_ratio,created_at` +
      `&user_id=eq.${encodeURIComponent(userId)}&status=eq.succeeded` +
      `&order=created_at.desc&limit=${limit + 1}&offset=${offset}`
  );

  if (!res.ok || !Array.isArray(res.data)) {
    return errorResponse('FETCH_FAILED', 'Unable to load creations.', 500, traceId);
  }

  const hasMore = res.data.length > limit;
  const pageRows = hasMore ? res.data.slice(0, limit) : res.data;

  const [signedRenders, signedSources] = await Promise.all([
    signSupabaseStoragePaths(
      'renders',
      pageRows.map((r) => r.params?.renderImagePath || '').filter(Boolean)
    ),
    signSupabaseStoragePaths(
      'garments',
      pageRows.map((r) => r.params?.sourceImagePath || '').filter(Boolean)
    ),
  ]);

  const items = pageRows
    .map((row) => {
      const p = row.params || {};
      const renderImage = p.renderImagePath ? signedRenders[p.renderImagePath] || '' : '';
      const sourceImage = p.sourceImagePath ? signedSources[p.sourceImagePath] || '' : '';
      if (!renderImage) return null;
      return {
        id: p.jobId || row.id,
        traceId: row.trace_id,
        title: p.productName || 'Catalog Photoshoot',
        category: p.category || 'Apparel',
        sourceImage,
        renderImage,
        resolution: row.resolution || '2K',
        aspectRatio: row.aspect_ratio || '3:4',
        creditsUsed: Math.max(0, Math.round((Number(p.creditsChargedMicros) || 0) / 1_000_000)),
        renderDurationMs: Number(p.latencyMs) || undefined,
        date: row.created_at.slice(0, 10),
        modelName: p.castingModelName,
        backdrop: p.backdrop,
        createdAt: row.created_at,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  return jsonResponse({ ok: true, items, limit, offset, hasMore });
}

async function handleGetGenerationById(
  jobId: string,
  userId: string,
  userEmail: string,
  traceId: string
): Promise<Response> {
  const result = await getAuthorizedJob(jobId, userId, isAllowedAdminEmail(userEmail));
  if (!result.ok) {
    const status = result.error.startsWith('Forbidden') ? 403 : 404;
    return errorResponse(status === 403 ? 'FORBIDDEN' : 'NOT_FOUND', result.error, status, traceId);
  }
  const j = result.job;
  return jsonResponse({
    ok: true,
    job: {
      jobId: j.jobId,
      traceId: j.traceId,
      status: j.status,
      renderImage: j.renderImage,
      error: j.error,
      createdAt: new Date(j.createdAtMs).toISOString(),
      updatedAt: new Date(j.updatedAtMs).toISOString(),
    },
  });
}

async function handleDeleteAccount(
  request: Request,
  userId: string,
  userEmail: string,
  traceId: string
): Promise<Response> {
  let body: { confirm?: boolean } = {};
  try {
    body = (await request.json()) as { confirm?: boolean };
  } catch {
    return errorResponse('INVALID_REQUEST', 'Request body must be JSON.', 400, traceId);
  }
  if (body.confirm !== true) {
    return errorResponse('CONFIRMATION_REQUIRED', 'Must pass { confirm: true } to delete account.', 400, traceId);
  }
  if (isAllowedAdminEmail(userEmail)) {
    return errorResponse('FORBIDDEN', 'Owner admin account cannot be self-deleted.', 403, traceId);
  }

  const cfg = getSupabaseServerConfig();
  if (!cfg?.isServiceRole) {
    return errorResponse('SERVICE_UNAVAILABLE', 'Account deletion service not configured.', 503, traceId);
  }

  const partialFailures: string[] = [];

  for (const bucket of ['garments', 'renders', 'personas']) {
    try {
      let offset = 0;
      const PAGE_SIZE = 100;
      for (let page = 0; page < 50; page++) {
        const listResp = await fetch(`${cfg.url}/storage/v1/object/list/${bucket}`, {
          method: 'POST',
          signal: AbortSignal.timeout(10_000),
          headers: {
            apikey: cfg.key,
            Authorization: `Bearer ${cfg.key}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ prefix: `${userId}/`, limit: PAGE_SIZE, offset }),
        });
        if (!listResp.ok) {
          partialFailures.push(`storage:${bucket}:list`);
          break;
        }
        const items = (await listResp.json()) as Array<{ name?: string }>;
        if (!Array.isArray(items) || items.length === 0) break;
        const prefixes = items.map((i) => (i.name ? `${userId}/${i.name}` : '')).filter(Boolean);
        if (prefixes.length > 0) {
          const delResp = await fetch(`${cfg.url}/storage/v1/object/${bucket}`, {
            method: 'DELETE',
            signal: AbortSignal.timeout(10_000),
            headers: {
              apikey: cfg.key,
              Authorization: `Bearer ${cfg.key}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ prefixes }),
          });
          if (!delResp.ok) partialFailures.push(`storage:${bucket}:delete`);
        }
        if (items.length < PAGE_SIZE) break;
        offset += PAGE_SIZE;
      }
    } catch {
      partialFailures.push(`storage:${bucket}`);
    }
  }

  for (const [label, path] of [
    ['social_integrations', `social_integrations?user_id=eq.${encodeURIComponent(userId)}`],
    ['generation_jobs', `generation_jobs?user_id=eq.${encodeURIComponent(userId)}`],
    ['generation_requests', `generation_requests?user_id=eq.${encodeURIComponent(userId)}`],
    ['profiles', `profiles?id=eq.${encodeURIComponent(userId)}`],
  ] as const) {
    const res = await supabaseRest(path, { method: 'DELETE' });
    if (!res.ok) partialFailures.push(label);
  }

  const authDel = await fetch(`${cfg.url}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
    signal: AbortSignal.timeout(10_000),
    headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` },
  }).catch(() => null);
  if (!authDel?.ok) partialFailures.push('auth_user');

  const ok = partialFailures.length === 0;
  return jsonResponse(
    {
      ok,
      status: ok ? 'deleted' : 'partial',
      partialFailures,
      retryable: !ok,
      traceId,
    },
    ok ? 200 : 207
  );
}

export { mobileGenerateSchema } from '../contracts/mobile-generation';

export interface MobileApiEnv {
  GENERATION_QUEUE?: QueueProducerBinding<GenerationQueueMessage>;
}

async function handlePostGenerate(
  request: Request,
  user: { id: string; email: string },
  traceId: string,
  env?: MobileApiEnv
): Promise<Response> {
  if (!env?.GENERATION_QUEUE) {
    return errorResponse(
      'QUEUE_NOT_BOUND',
      'Durable generation queue binding (GENERATION_QUEUE) is not available in this environment.',
      501,
      traceId
    );
  }

  const rate = await checkDistributedRateLimit(`mobile:generate:${user.id}`, 10, 60);
  if (!rate.allowed) {
    return errorResponse(
      'RATE_LIMITED',
      `Too many generation requests. Retry in ${rate.retryAfterSeconds}s.`,
      429,
      traceId
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return errorResponse('INVALID_REQUEST', 'Request body must be valid JSON.', 400, traceId);
  }

  const headerKey =
    request.headers.get('idempotency-key') || request.headers.get('Idempotency-Key') || '';
  const merged =
    rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
      ? {
          ...(rawBody as Record<string, unknown>),
          ...(headerKey && !(rawBody as Record<string, unknown>).idempotencyKey
            ? { idempotencyKey: headerKey }
            : {}),
        }
      : rawBody;

  const parsedResult = mobileGenerateSchema.safeParse(merged);
  if (!parsedResult.success) {
    return errorResponse(
      'INVALID_REQUEST',
      parsedResult.error.issues[0]?.message || 'Invalid generation payload.',
      400,
      traceId
    );
  }

  const parsed = parsedResult.data;
  const idempotencyKey = parsed.idempotencyKey || headerKey.trim();
  if (!idempotencyKey || idempotencyKey.length < 8) {
    return errorResponse(
      'IDEMPOTENCY_KEY_REQUIRED',
      'Provide an Idempotency-Key header or idempotencyKey body field (8–128 chars).',
      400,
      traceId
    );
  }

  const catalogCheck = validateCatalogSelections({
    castingModelId: parsed.castingModelId,
    backdrop: parsed.backdrop,
  });
  if (!catalogCheck.ok) {
    return errorResponse('CATALOG_ITEM_UNAVAILABLE', catalogCheck.message, 400, traceId);
  }

  let verifiedGarmentPath: string | undefined;
  if (parsed.garmentImagePath) {
    const garmentCheck = await verifyOwnedStorageObject({
      bucket: 'garments',
      objectPath: parsed.garmentImagePath,
      userId: user.id,
    });
    if (!garmentCheck.ok) {
      return errorResponse(garmentCheck.code, garmentCheck.error, garmentCheck.status, traceId);
    }
    verifiedGarmentPath = garmentCheck.objectPath;
  }

  let verifiedReferencePath: string | undefined;
  if (parsed.referenceImagePath) {
    const refCheck = await verifyOwnedStorageObject({
      bucket: 'garments',
      objectPath: parsed.referenceImagePath,
      userId: user.id,
    });
    if (!refCheck.ok) {
      return errorResponse(refCheck.code, refCheck.error, refCheck.status, traceId);
    }
    verifiedReferencePath = refCheck.objectPath;
  }

  const costCredits = getResolutionCreditCost(parsed.resolution);
  const costMicros = costCredits * 1_000_000;
  const jobId = `mob_${crypto.randomUUID().replace(/-/g, '')}`;

  const result = await dispatchGenerationJob(
    {
      jobId,
      traceId,
      userId: user.id,
      userEmail: user.email,
      idempotencyKey,
      modelId: parsed.modelId || 'gemini-nano-banana-3',
      provider: 'gemini',
      prompt: parsed.prompt || parsed.garmentDescription || '',
      resolution: parsed.resolution,
      costMicros,
      aspectRatio: parsed.aspectRatio,
      autoPromptMode: parsed.autoPromptMode,
      garmentDescription: parsed.garmentDescription,
      oneLineComment: parsed.oneLineComment,
      garmentImagePath: verifiedGarmentPath,
      referenceImagePath: verifiedReferencePath,
      referenceMatchMode: parsed.referenceMatchMode,
      castingModelId: parsed.castingModelId,
      backdrop: parsed.backdrop,
      category: parsed.category,
      gender: parsed.gender,
    },
    {
      store: {
        createOrGet: (record) => createOrGetIdempotentJob(record),
        get: async (id) => {
          const auth = await getAuthorizedJob(id, user.id, true);
          return auth.ok ? auth.job : null;
        },
        markRunning: (id) => transitionJob(id, 'running'),
        markSucceeded: (id, renderImage) => transitionJob(id, 'succeeded', { renderImage }),
        markFailed: (id, error) => transitionJob(id, 'failed', { error }),
        markDispatchFailed: async (id, error) => {
          // Keep job in `queued` status so reconciliation can re-dispatch cleanly.
          console.error('[MOBILE_API] Queue dispatch failed for persisted job:', { id, error });
          const auth = await getAuthorizedJob(id, user.id, true);
          return auth.ok ? auth.job : null;
        },
      },
      wallet: createSupabaseWalletHoldClient(),
      queue: env.GENERATION_QUEUE,
    }
  );

  if (result.ok) {
    return jsonResponse(
      {
        ok: true,
        jobId: result.job.jobId,
        traceId: result.job.traceId,
        status: result.job.status,
        deduplicated: result.deduplicated,
        resolution: parsed.resolution,
        costCredits,
      },
      202
    );
  }

  if (result.stage === 'idempotency_conflict') {
    return jsonResponse(
      {
        ok: false,
        code: 'IDEMPOTENCY_CONFLICT',
        message: result.error,
        existingJobId: result.job.jobId,
        traceId,
      },
      409
    );
  }

  if (result.stage === 'hold') {
    return errorResponse(
      'INSUFFICIENT_CREDITS',
      result.error || 'Insufficient credits.',
      402,
      traceId
    );
  }

  return jsonResponse(
    {
      ok: false,
      code: 'DISPATCH_FAILED',
      message: result.error,
      jobId: result.job.jobId,
      recoverable: true,
      traceId,
    },
    503
  );
}

const mobileCreateModelSchema = z.object({
  aiModel: z.string().min(1).default('Nano Banana 2'),
  gender: z.string().min(1),
  skinTone: z.string().optional().default('Any'),
  height: z.string().optional().default('Any'),
  ageRange: z.string().optional().default('Any'),
  build: z.string().optional().default('Any'),
  additionalDetails: z.string().max(500).optional().default(''),
});

async function handleGenerateModel(
  request: Request,
  verified: { id: string; email?: string | null },
  traceId: string
): Promise<Response> {
  const rate = await checkDistributedRateLimit(`mobile:create_model:${verified.id}`, 10, 60);
  if (!rate.allowed) {
    return errorResponse('RATE_LIMITED', 'Too many model requests. Please wait.', 429, traceId);
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return errorResponse('INVALID_REQUEST', 'Invalid JSON request body.', 400, traceId);
  }
  const parsed = mobileCreateModelSchema.safeParse(raw);
  if (!parsed.success) {
    return errorResponse(
      'INVALID_REQUEST',
      parsed.error.issues[0]?.message || 'Invalid model request.',
      400,
      traceId
    );
  }

  const data = parsed.data;
  const seedTag = Math.floor(Math.random() * 1_000_000);
  const prompt = buildSimplifiedModelAvatarPrompt({
    gender: data.gender,
    skinTone: data.skinTone,
    height: data.height,
    ageRange: data.ageRange,
    build: data.build,
    additionalDetails: data.additionalDetails,
    seedTag,
  });

  const modelJobId = `mdl_${crypto.randomUUID().replace(/-/g, '')}`;
  const idempotencyKey = `mdl_${modelJobId}`;
  const wallet = createSupabaseWalletHoldClient();
  const reserve = await wallet.reserve({
    userId: verified.id,
    costMicros: 5_000_000,
    idempotencyKey,
    referenceId: modelJobId,
    reason: 'custom_model_generation',
  });
  if (!reserve.ok) {
    return errorResponse(
      'INSUFFICIENT_CREDITS',
      'Not enough credits (5 credits required).',
      402,
      traceId
    );
  }

  let apiResult: Awaited<ReturnType<typeof callLiveImageApi>>;
  try {
    apiResult = await callLiveImageApi(prompt, data.aiModel, undefined, '2K', true);
  } catch (err) {
    await wallet
      .release({
        userId: verified.id,
        referenceId: modelJobId,
        idempotencyKey,
        reason: 'model_generation_error',
      })
      .catch(() => undefined);
    return errorResponse(
      'GENERATION_FAILED',
      err instanceof Error ? err.message : 'Failed to generate model portrait.',
      502,
      traceId
    );
  }

  const succeeded = Boolean(apiResult.imageUrl && !apiResult.error);
  let storedUrl = apiResult.imageUrl;
  let storedObjectPath: string | null = null;
  if (succeeded && apiResult.imageUrl && apiResult.imageUrl.startsWith('data:image/')) {
    try {
      const uploadPath = `${verified.id}/models/${modelJobId}.png`;
      await uploadDataUrlToSupabaseStorage({
        bucket: 'renders',
        objectPath: uploadPath,
        dataUrl: apiResult.imageUrl,
      });
      storedObjectPath = uploadPath;
      const signed = await signSupabaseStoragePaths('renders', [uploadPath], 3600);
      if (signed[uploadPath]) {
        storedUrl = signed[uploadPath];
      }
    } catch {
      // Fallback to data URL if signing/upload fails transiently
    }
  }

  if (succeeded) {
    await wallet
      .capture({
        userId: verified.id,
        referenceId: modelJobId,
        idempotencyKey,
        reason: 'custom_model_succeeded',
      })
      .catch(() => undefined);
  } else {
    await wallet
      .release({
        userId: verified.id,
        referenceId: modelJobId,
        idempotencyKey,
        reason: apiResult.error || 'provider_failed',
      })
      .catch(() => undefined);
  }

  await persistGenerationToSupabase({
    id: modelJobId,
    traceId,
    userId: verified.id,
    userEmail: verified.email || undefined,
    modelId: apiResult.modelId,
    modelName: data.aiModel,
    promptRedacted: String(redactPayload(prompt)),
    resolution: '2K',
    aspectRatio: '3:4',
    status: succeeded ? 'succeeded' : 'failed',
    creditsChargedMicros: succeeded ? 5_000_000 : 0,
    providerCostUsdMicros: apiResult.providerCostUsdMicros,
    latencyMs: apiResult.attempts.reduce((s, a) => s + a.latencyMs, 0),
    attempts: apiResult.attempts,
    renderImagePath: storedObjectPath || undefined,
    clientSource: 'mobile',
  }).catch(() => undefined);

  if (!succeeded || !storedUrl) {
    return errorResponse(
      'GENERATION_FAILED',
      apiResult.error || 'Failed to generate model portrait.',
      502,
      traceId
    );
  }

  return jsonResponse({
    ok: true,
    modelId: modelJobId,
    provider: apiResult.providerUsed,
    previewImage: storedUrl,
    objectPath: storedObjectPath,
    creditsCharged: 5,
    prompt,
    traceId,
  });
}

const mobileGenerateLocationSchema = z.object({
  aiModel: z.string().min(1).default('Nano Banana 2'),
  resolution: z.enum(['1K', '2K', '4K']).default('2K'),
  aspectRatio: z.string().min(1).default('16:9'),
  description: z.string().trim().min(3).max(500),
});

async function handleGenerateLocation(
  request: Request,
  verified: { id: string; email?: string | null },
  traceId: string
): Promise<Response> {
  const rate = await checkDistributedRateLimit(`mobile:create_location:${verified.id}`, 10, 60);
  if (!rate.allowed) {
    return errorResponse('RATE_LIMITED', 'Too many location requests. Please wait.', 429, traceId);
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return errorResponse('INVALID_REQUEST', 'Invalid JSON request body.', 400, traceId);
  }
  const parsed = mobileGenerateLocationSchema.safeParse(raw);
  if (!parsed.success) {
    return errorResponse(
      'INVALID_REQUEST',
      parsed.error.issues[0]?.message || 'Invalid location request.',
      400,
      traceId
    );
  }

  const data = parsed.data;
  const prompt = [
    `Architectural fashion photography location backdrop (${data.resolution}, ${data.aspectRatio}).`,
    `Environment: ${data.description}.`,
    `Natural directional lighting, clean floor plane for full-body model placement, no people in frame.`,
  ].join(' ');

  const locJobId = `loc_${crypto.randomUUID().replace(/-/g, '')}`;
  const idempotencyKey = `loc_${locJobId}`;
  const wallet = createSupabaseWalletHoldClient();
  const reserve = await wallet.reserve({
    userId: verified.id,
    costMicros: 5_000_000,
    idempotencyKey,
    referenceId: locJobId,
    reason: 'custom_location_generation',
  });
  if (!reserve.ok) {
    return errorResponse(
      'INSUFFICIENT_CREDITS',
      'Not enough credits (5 credits required).',
      402,
      traceId
    );
  }

  let apiResult: Awaited<ReturnType<typeof callLiveImageApi>>;
  try {
    apiResult = await callLiveImageApi(prompt, data.aiModel, undefined, data.resolution, true);
  } catch (err) {
    await wallet
      .release({
        userId: verified.id,
        referenceId: locJobId,
        idempotencyKey,
        reason: 'location_generation_error',
      })
      .catch(() => undefined);
    return errorResponse(
      'GENERATION_FAILED',
      err instanceof Error ? err.message : 'Failed to generate location.',
      502,
      traceId
    );
  }

  const succeeded = Boolean(apiResult.imageUrl && !apiResult.error);
  let storedUrl = apiResult.imageUrl;
  let storedObjectPath: string | null = null;
  if (succeeded && apiResult.imageUrl && apiResult.imageUrl.startsWith('data:image/')) {
    try {
      const uploadPath = `${verified.id}/locations/${locJobId}.png`;
      await uploadDataUrlToSupabaseStorage({
        bucket: 'renders',
        objectPath: uploadPath,
        dataUrl: apiResult.imageUrl,
      });
      storedObjectPath = uploadPath;
      const signed = await signSupabaseStoragePaths('renders', [uploadPath], 3600);
      if (signed[uploadPath]) {
        storedUrl = signed[uploadPath];
      }
    } catch {
      // Fallback to data URL if signing/upload fails transiently
    }
  }

  if (succeeded) {
    await wallet
      .capture({
        userId: verified.id,
        referenceId: locJobId,
        idempotencyKey,
        reason: 'custom_location_succeeded',
      })
      .catch(() => undefined);
  } else {
    await wallet
      .release({
        userId: verified.id,
        referenceId: locJobId,
        idempotencyKey,
        reason: apiResult.error || 'provider_failed',
      })
      .catch(() => undefined);
  }

  await persistGenerationToSupabase({
    id: locJobId,
    traceId,
    userId: verified.id,
    userEmail: verified.email || undefined,
    modelId: apiResult.modelId,
    modelName: data.aiModel,
    promptRedacted: String(redactPayload(prompt)),
    resolution: data.resolution,
    aspectRatio: data.aspectRatio,
    status: succeeded ? 'succeeded' : 'failed',
    creditsChargedMicros: succeeded ? 5_000_000 : 0,
    providerCostUsdMicros: apiResult.providerCostUsdMicros,
    latencyMs: apiResult.attempts.reduce((s, a) => s + a.latencyMs, 0),
    attempts: apiResult.attempts,
    renderImagePath: storedObjectPath || undefined,
    clientSource: 'mobile',
  }).catch(() => undefined);

  if (!succeeded || !storedUrl) {
    return errorResponse(
      'GENERATION_FAILED',
      apiResult.error || 'Failed to generate location.',
      502,
      traceId
    );
  }

  return jsonResponse({
    ok: true,
    locationId: locJobId,
    provider: apiResult.providerUsed,
    previewImage: storedUrl,
    objectPath: storedObjectPath,
    creditsCharged: 5,
    prompt,
    traceId,
  });
}

/**
 * Versioned REST API dispatcher (`/api/v1/*`) for ATELIER Mobile.
 * Returns null if the request path is not handled by the mobile API.
 */
export async function handleMobileApiRequest(
  request: Request,
  env?: MobileApiEnv
): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/api/v1/')) return null;

  const traceId = createTraceId();
  const token = extractBearerToken(request);
  if (!token) {
    return errorResponse('UNAUTHORIZED', 'Missing Bearer access token.', 401, traceId);
  }

  const verified = await verifySupabaseAccessToken(token);
  if (!verified) {
    return errorResponse('UNAUTHORIZED', 'Invalid or expired access token.', 401, traceId);
  }

  const method = request.method.toUpperCase();
  const path = url.pathname;

  if (method === 'POST' && path === '/api/v1/uploads/sign') {
    return handleSignUpload(request, verified.id, traceId);
  }
  if (method === 'GET' && path === '/api/v1/credits') {
    return handleGetCredits(verified.id, traceId);
  }
  if (method === 'GET' && path === '/api/v1/generations') {
    return handleListGenerations(url, verified.id, traceId);
  }
  if (method === 'GET' && path.startsWith('/api/v1/generations/')) {
    const jobId = decodeURIComponent(path.slice('/api/v1/generations/'.length)).trim();
    if (!jobId) {
      return errorResponse('INVALID_REQUEST', 'Missing generation ID.', 400, traceId);
    }
    return handleGetGenerationById(jobId, verified.id, verified.email, traceId);
  }
  if (method === 'DELETE' && path === '/api/v1/account') {
    return handleDeleteAccount(request, verified.id, verified.email, traceId);
  }
  if (method === 'POST' && path === '/api/v1/generate') {
    return handlePostGenerate(request, verified, traceId, env);
  }
  if (method === 'POST' && path === '/api/v1/models/generate') {
    return handleGenerateModel(request, verified, traceId);
  }
  if (method === 'POST' && path === '/api/v1/locations/generate') {
    return handleGenerateLocation(request, verified, traceId);
  }

  return errorResponse('NOT_FOUND', 'Unknown API endpoint.', 404, traceId);
}
