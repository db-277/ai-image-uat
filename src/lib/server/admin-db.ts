import { createServerFn } from '@tanstack/react-start';
import type { ProviderAttemptRecord } from '../admin/gemini-adapter';
import {
  getSupabaseServerConfig,
  isAllowedAdminEmail,
  requireAdminSession,
  signSupabaseStoragePaths,
  supabaseRest,
  verifySupabaseAccessToken,
} from './core/supabase-admin';
import {
  appendServerAuditLog,
  appendServerGeneration,
  appendServerLedgerEntry,
  readServerTelemetry,
  readServerUserBalance,
  setServerProviderSettings,
  setServerUserBalance,
  upsertServerUser,
  type ServerProviderSettings,
} from './telemetry-store';
import type {
  AdminAuditRecord,
  AdminGenerationRecord,
  AdminLedgerRecord,
  AdminUserRecord,
} from '../../stores/useAdminTelemetryStore';

const DEFAULT_TENANT_UUID = '00000000-0000-0000-0000-000000000001';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(value?: string | null): value is string {
  return Boolean(value && UUID_RE.test(value.trim()));
}

async function fetchSupabaseAuthUsers(): Promise<AdminUserRecord[]> {
  const cfg = getSupabaseServerConfig();
  if (!cfg || !cfg.isServiceRole) return [];
  const allUsers: AdminUserRecord[] = [];
  const perPage = 100;

  try {
    for (let page = 1; page <= 10; page++) {
      const resp = await fetch(
        `${cfg.url}/auth/v1/admin/users?page=${page}&per_page=${perPage}`,
        {
          headers: {
            apikey: cfg.key,
            Authorization: `Bearer ${cfg.key}`,
          },
        }
      );
      if (!resp.ok) break;
      const json = (await resp.json()) as {
        users?: Array<{
          id: string;
          email?: string;
          created_at?: string;
          last_sign_in_at?: string;
          app_metadata?: { provider?: string };
          user_metadata?: { full_name?: string; name?: string; brand_name?: string };
        }>;
      };
      const batch = json.users || [];
      for (const u of batch) {
        allUsers.push({
          id: u.id,
          email: u.email || 'unknown',
          fullName:
            u.user_metadata?.full_name ||
            u.user_metadata?.name ||
            u.email?.split('@')[0] ||
            'User',
          brandName: u.user_metadata?.brand_name || 'ATELIER Studio',
          status: 'active',
          plan: 'Studio',
          authProvider: u.app_metadata?.provider || 'email',
          createdAt: u.created_at || new Date().toISOString(),
          lastLoginAt: u.last_sign_in_at || undefined,
        });
      }
      if (batch.length < perPage) break;
    }
    return allUsers;
  } catch {
    return allUsers;
  }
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

export const verifyAdminOwnerServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => {
    const email =
      data && typeof data === 'object' && 'email' in data
        ? String((data as { email: unknown }).email || '').trim().toLowerCase()
        : '';
    const accessToken =
      data && typeof data === 'object' && 'accessToken' in data
        ? String((data as { accessToken?: unknown }).accessToken || '').trim() || undefined
        : undefined;
    return { email, accessToken };
  })
  .handler(async ({ data }) => {
    const cfg = getSupabaseServerConfig();
    if (!cfg || !data.accessToken) {
      return {
        authorized: false,
        configured: Boolean(cfg),
        reason: 'AUTH_REQUIRED',
      };
    }

    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified || (data.email && verified.email !== data.email)) {
      return {
        authorized: false,
        configured: true,
        reason: 'INVALID_SESSION',
      };
    }

    const dbAdmin = await supabaseRest<Array<{ id: string; role?: string; status?: string }>>(
      `admin_users?email=eq.${encodeURIComponent(verified.email)}&status=eq.active&select=id,role,status&limit=1`
    );
    const row = dbAdmin.ok && Array.isArray(dbAdmin.data) ? dbAdmin.data[0] : undefined;
    const matched = Boolean(row && (!row.role || row.role === 'owner' || row.role === 'admin'));
    return {
      authorized: matched,
      configured: true,
      reason: matched ? 'OWNER_VERIFIED' : 'NOT_OWNER',
    };
  });

export const recordTelemetryEventServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => data as {
    kind: 'user' | 'ledger' | 'audit' | 'generation' | 'provider_controls';
    payload: unknown;
    accessToken?: string;
  })
  .handler(async ({ data }) => {
    const cfg = getSupabaseServerConfig();
    if (cfg) {
      const verified = await verifySupabaseAccessToken(data.accessToken);
      if (!verified) {
        return { ok: false as const, error: 'Unauthorized telemetry event' };
      }
      if (
        (data.kind === 'ledger' || data.kind === 'user' || data.kind === 'provider_controls') &&
        !isAllowedAdminEmail(verified.email)
      ) {
        return { ok: false as const, error: 'Admin privileges required' };
      }
    }

    if (data.kind === 'user') {
      await upsertServerUser(data.payload as AdminUserRecord);
    } else if (data.kind === 'ledger') {
      await appendServerLedgerEntry(data.payload as AdminLedgerRecord);
    } else if (data.kind === 'audit') {
      await appendServerAuditLog(data.payload as AdminAuditRecord);
    } else if (data.kind === 'generation') {
      await appendServerGeneration(data.payload as AdminGenerationRecord);
    } else if (data.kind === 'provider_controls') {
      await setServerProviderSettings(data.payload as ServerProviderSettings);
    }
    return { ok: true as const };
  });

export const fetchAdminDashboardDataServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => ({
    adminEmail:
      data && typeof data === 'object' && 'adminEmail' in data
        ? String((data as { adminEmail?: unknown }).adminEmail || '').trim().toLowerCase()
        : '',
    accessToken:
      data && typeof data === 'object' && 'accessToken' in data
        ? String((data as { accessToken?: unknown }).accessToken || '').trim() || undefined
        : undefined,
  }))
  .handler(async ({ data }) => {
    const auth = await requireAdminSession(data);
    if (!auth.ok) {
      return {
        users: [],
        generations: [],
        ledgerEntries: [],
        auditLogs: [],
      };
    }
    const [serverSnap, authUsers, sbGenRes, sbLedgerRes, sbAuditRes] = await Promise.all([
      readServerTelemetry(),
      fetchSupabaseAuthUsers(),
      supabaseRest(
        'generation_requests?select=id,trace_id,user_id,prompt_redacted,params,resolution,aspect_ratio,status,created_at&order=created_at.desc&limit=100'
      ),
      supabaseRest<
        Array<{
          id: string;
          account_id: string;
          type: AdminLedgerRecord['type'];
          amount_micros: number;
          balance_after_micros: number;
          reference_id: string;
          reason: string;
          created_by?: string;
          created_at: string;
        }>
      >(
        'credit_ledger_entries?select=id,account_id,type,amount_micros,balance_after_micros,reference_id,reason,created_by,created_at&order=created_at.desc&limit=100'
      ),
      supabaseRest<
        Array<{
          id: string;
          actor_id: string;
          action: string;
          entity_type: string;
          entity_id: string;
          reason: string;
          trace_id: string;
          prev_hash: string;
          hash: string;
          created_at: string;
        }>
      >(
        'audit_logs?select=id,actor_id,action,entity_type,entity_id,reason,trace_id,prev_hash,hash,created_at&order=created_at.desc&limit=100'
      ),
    ]);

    const mergedUsers = [...serverSnap.users];
    for (const au of authUsers) {
      const existing = mergedUsers.find((u) => u.id === au.id || u.email === au.email);
      if (!existing) {
        mergedUsers.push(au);
      } else {
        existing.authProvider = existing.authProvider || au.authProvider;
        existing.lastLoginAt = existing.lastLoginAt || au.lastLoginAt;
      }
    }

    const mergedGenerations = [...serverSnap.generations];
    if (sbGenRes.ok && Array.isArray(sbGenRes.data)) {
      type SbGenParams = {
        jobId?: string;
        modelId?: string;
        modelName?: string;
        userEmail?: string;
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
        creditsChargedMicros?: number;
        providerCostUsdMicros?: number;
        latencyMs?: number;
        attempts?: ProviderAttemptRecord[];
      };
      const rows = sbGenRes.data as Array<{
        id: string;
        trace_id: string;
        user_id: string;
        prompt_redacted: string;
        params?: SbGenParams;
        resolution?: '1K' | '2K' | '4K';
        aspect_ratio?: string;
        status?: 'succeeded' | 'failed' | 'refunded';
        created_at: string;
      }>;

      const [signedGarments, signedRenders] = await Promise.all([
        signSupabaseStoragePaths(
          'garments',
          rows
            .flatMap((r) => [
              r.params?.sourceImagePath || '',
              r.params?.referenceImagePath || '',
              ...(Array.isArray(r.params?.extraSourceImagePaths)
                ? r.params.extraSourceImagePaths
                : []),
            ])
            .filter(Boolean)
        ),
        signSupabaseStoragePaths(
          'renders',
          rows.map((r) => r.params?.renderImagePath || '').filter(Boolean)
        ),
      ]);

      for (const row of rows) {
        const p = row.params || {};
        const jobId = p.jobId || row.id;
        const sourceUrl = p.sourceImagePath ? signedGarments[p.sourceImagePath] : undefined;
        const referenceUrl = p.referenceImagePath
          ? signedGarments[p.referenceImagePath]
          : undefined;
        const extraSourceUrls = Array.isArray(p.extraSourceImagePaths)
          ? p.extraSourceImagePaths
              .map((path) => signedGarments[path])
              .filter((u): u is string => Boolean(u))
          : undefined;
        const renderUrl = p.renderImagePath ? signedRenders[p.renderImagePath] : undefined;
        const existingIdx = mergedGenerations.findIndex(
          (g) => g.id === jobId || g.traceId === row.trace_id
        );
        if (existingIdx >= 0) {
          const existing = mergedGenerations[existingIdx];
          mergedGenerations[existingIdx] = {
            ...existing,
            sourceImage: existing.sourceImage || sourceUrl,
            referenceImage: existing.referenceImage || referenceUrl,
            extraSourceImages: existing.extraSourceImages?.length
              ? existing.extraSourceImages
              : extraSourceUrls,
            renderImage: existing.renderImage || renderUrl,
            productName: existing.productName || p.productName,
            category: existing.category || p.category,
            gender: existing.gender || p.gender,
            castingModelName: existing.castingModelName || p.castingModelName,
            castingModelTag: existing.castingModelTag || p.castingModelTag,
            backdrop: existing.backdrop || p.backdrop,
            userGuidance: existing.userGuidance ?? p.userGuidance,
            autoPromptMode: existing.autoPromptMode ?? p.autoPromptMode,
            garmentDescription: existing.garmentDescription ?? p.garmentDescription,
            oneLineComment: existing.oneLineComment ?? p.oneLineComment,
            referenceMatchMode: existing.referenceMatchMode ?? p.referenceMatchMode,
            primaryGarmentLabel: existing.primaryGarmentLabel ?? p.primaryGarmentLabel,
            extraGarmentLabels: existing.extraGarmentLabels?.length
              ? existing.extraGarmentLabels
              : p.extraGarmentLabels,
            promptSource: existing.promptSource ?? p.promptSource,
            learnedSignals: existing.learnedSignals?.length
              ? existing.learnedSignals
              : p.learnedSignals,
          };
          continue;
        }
        const matchedUser = mergedUsers.find((u) => u.id === row.user_id);
        mergedGenerations.push({
          id: jobId,
          traceId: row.trace_id,
          userId: row.user_id,
          userEmail: p.userEmail || matchedUser?.email || 'studio-user',
          modelId: p.modelId || 'gemini-2.5-flash-image',
          modelName: p.modelName || p.modelId || 'Gemini Image',
          resolution: row.resolution || '2K',
          aspectRatio: row.aspect_ratio || '3:4',
          productName: p.productName,
          category: p.category,
          gender: p.gender,
          castingModelName: p.castingModelName,
          castingModelTag: p.castingModelTag,
          backdrop: p.backdrop,
          userGuidance: p.userGuidance,
          autoPromptMode: p.autoPromptMode,
          garmentDescription: p.garmentDescription,
          oneLineComment: p.oneLineComment,
          referenceImage: referenceUrl,
          referenceMatchMode: p.referenceMatchMode,
          primaryGarmentLabel: p.primaryGarmentLabel,
          extraGarmentLabels: p.extraGarmentLabels,
          promptSource: p.promptSource,
          learnedSignals: p.learnedSignals,
          sourceImage: sourceUrl,
          extraSourceImages: extraSourceUrls,
          renderImage: renderUrl,
          promptRedacted: row.prompt_redacted,
          status: row.status || 'succeeded',
          creditsChargedMicros: Number(p.creditsChargedMicros) || 0,
          providerCostUsdMicros: Number(p.providerCostUsdMicros) || 0,
          latencyMs: Number(p.latencyMs) || 0,
          attempts: Array.isArray(p.attempts) ? p.attempts : [],
          createdAt: row.created_at,
        });
      }
    }

    const mergedLedger = [...serverSnap.ledgerEntries];
    if (sbLedgerRes.ok && Array.isArray(sbLedgerRes.data)) {
      for (const row of sbLedgerRes.data) {
        if (!mergedLedger.some((e) => e.id === row.id || e.referenceId === row.reference_id)) {
          mergedLedger.push({
            id: row.id,
            accountId: row.account_id,
            userEmail: row.created_by || 'studio-user',
            type: row.type,
            amountMicros: Number(row.amount_micros) || 0,
            balanceAfterMicros: Number(row.balance_after_micros) || 0,
            referenceId: row.reference_id,
            reason: row.reason,
            traceId: row.reference_id,
            createdAt: row.created_at,
          });
        }
      }
    }

    const mergedAudits = [...serverSnap.auditLogs];
    if (sbAuditRes.ok && Array.isArray(sbAuditRes.data)) {
      for (const row of sbAuditRes.data) {
        if (!mergedAudits.some((a) => a.id === row.id)) {
          mergedAudits.push({
            id: row.id,
            actorId: row.actor_id,
            action: row.action,
            entityType: row.entity_type,
            entityId: row.entity_id,
            reason: row.reason,
            traceId: row.trace_id,
            prevHash: row.prev_hash,
            hash: row.hash,
            createdAt: row.created_at,
          });
        }
      }
    }

    return {
      users: mergedUsers,
      generations: mergedGenerations,
      ledgerEntries: mergedLedger,
      auditLogs: mergedAudits,
    };
  }
);

export const fetchGlobalAdminStatusServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => ({
    adminEmail:
      data && typeof data === 'object' && 'adminEmail' in data
        ? String((data as { adminEmail?: unknown }).adminEmail || '').trim().toLowerCase()
        : '',
    accessToken:
      data && typeof data === 'object' && 'accessToken' in data
        ? String((data as { accessToken?: unknown }).accessToken || '').trim() || undefined
        : undefined,
  }))
  .handler(async ({ data }) => {
    const auth = await requireAdminSession(data);
    if (!auth.ok) {
      return {
        supabaseConfigured: false,
        supabaseServiceRole: false,
        supabaseTablesReady: false,
        supabaseError: auth.error,
        generationCount: 0,
        ledgerCount: 0,
        auditCount: 0,
        gcpConfigured: false,
        gcpMonitoringReady: false,
        gcpQuotaSeriesCount: 0,
        gcpError: undefined,
      };
    }
    const cfg = getSupabaseServerConfig();
    const gcpProjectId = process.env.GCP_PROJECT_ID?.trim();
    const gcpAccessToken = process.env.GCP_ACCESS_TOKEN?.trim();

    let supabaseTablesReady = false;
    let supabaseError: string | undefined;
    let generationCount = 0;
    let ledgerCount = 0;
    let auditCount = 0;

    if (cfg) {
      const genRes = await supabaseRest(
        'generation_requests?select=id&order=created_at.desc&limit=50'
      );
      if (genRes.ok && Array.isArray(genRes.data)) {
        supabaseTablesReady = true;
        generationCount = genRes.data.length;
        const [ledRes, audRes] = await Promise.all([
          supabaseRest('credit_ledger_entries?select=id&order=created_at.desc&limit=50'),
          supabaseRest('audit_logs?select=id&order=created_at.desc&limit=50'),
        ]);
        if (ledRes.ok && Array.isArray(ledRes.data)) ledgerCount = ledRes.data.length;
        if (audRes.ok && Array.isArray(audRes.data)) auditCount = audRes.data.length;
      } else {
        supabaseError = genRes.error;
      }
    }

    let gcpMonitoringReady = false;
    let gcpQuotaSeriesCount = 0;
    let gcpError: string | undefined;

    if (gcpProjectId && gcpAccessToken) {
      try {
        const end = new Date().toISOString();
        const start = new Date(Date.now() - 3600_000).toISOString();
        const url =
          `https://monitoring.googleapis.com/v3/projects/${encodeURIComponent(gcpProjectId)}/timeSeries` +
          `?filter=${encodeURIComponent('metric.type="serviceruntime.googleapis.com/api/request_count"')}` +
          `&interval.startTime=${encodeURIComponent(start)}&interval.endTime=${encodeURIComponent(end)}`;
        const resp = await fetch(url, {
          headers: { Authorization: `Bearer ${gcpAccessToken}` },
        });
        if (resp.ok) {
          const json = (await resp.json()) as { timeSeries?: unknown[] };
          gcpMonitoringReady = true;
          gcpQuotaSeriesCount = (json.timeSeries || []).length;
        } else {
          gcpError = `GCP Monitoring HTTP ${resp.status}`;
        }
      } catch (err) {
        gcpError = err instanceof Error ? err.message : 'GCP Monitoring fetch failed';
      }
    }

    return {
      supabaseConfigured: Boolean(cfg),
      supabaseServiceRole: Boolean(cfg?.isServiceRole),
      supabaseTablesReady,
      supabaseError,
      generationCount,
      ledgerCount,
      auditCount,
      gcpConfigured: Boolean(gcpProjectId && gcpAccessToken),
      gcpMonitoringReady,
      gcpQuotaSeriesCount,
      gcpError,
    };
  }
);

export const grantUserCreditsServerFn = createServerFn({ method: 'POST' })
  .validator(
    (data: {
      adminEmail: string;
      accessToken?: string;
      targetUserId: string;
      targetUserEmail: string;
      amountCredits: number;
      purpose: 'PROMO' | 'TESTING' | 'ADJUSTMENT_ADMIN';
      reason: string;
      currentClientCredits?: number;
    }) => data
  )
  .handler(async ({ data }) => {
    const auth = await requireAdminSession(data);
    if (!auth.ok) {
      return { ok: false as const, error: auth.error };
    }

    const delta = Math.round(Number(data.amountCredits) || 0);
    if (delta === 0) {
      return { ok: false as const, error: 'Credit amount must be non-zero.' };
    }
    const reason = (data.reason || '').trim();
    if (reason.length < 3) {
      return { ok: false as const, error: 'Please provide a brief reason (min 3 chars).' };
    }

    const MICRO = 1_000_000;
    let supabaseAccountId: string | undefined;
    let sbCurrentCredits: number | null = null;

    if (isUuid(data.targetUserId) && getSupabaseServerConfig()) {
      const acctRes = await supabaseRest<Array<{ id: string; available_micros: number }>>(
        `credit_accounts?select=id,available_micros&user_id=eq.${encodeURIComponent(data.targetUserId)}&currency=eq.CREDITS&limit=1`
      );
      if (acctRes.ok && Array.isArray(acctRes.data) && acctRes.data[0]) {
        supabaseAccountId = acctRes.data[0].id;
        sbCurrentCredits = Math.round(Number(acctRes.data[0].available_micros || 0) / MICRO);
      }
    }

    const existingServerBal = await readServerUserBalance(data.targetUserId);
    const baseBalance =
      sbCurrentCredits !== null
        ? sbCurrentCredits
        : existingServerBal !== null
          ? existingServerBal
          : Math.max(0, data.currentClientCredits ?? 0);
    const nextBalance = Math.max(0, baseBalance + delta);
    await setServerUserBalance(data.targetUserId, nextBalance);

    const nowIso = new Date().toISOString();
    const traceId = `tr_${Date.now().toString(36)}`;
    const entryId = `led_${Date.now().toString(36)}`;
    const purposeTag =
      data.purpose === 'PROMO'
        ? '[Promotional]'
        : data.purpose === 'TESTING'
          ? '[Testing]'
          : '[Adjustment]';
    const ledgerType =
      data.purpose === 'PROMO'
        ? 'PROMO_GRANT'
        : data.purpose === 'ADJUSTMENT_ADMIN'
          ? 'ADJUSTMENT_ADMIN'
          : 'PURCHASE';
    const referenceId = `${data.purpose.toLowerCase()}_${Date.now().toString(36)}`;

    if (isUuid(data.targetUserId) && getSupabaseServerConfig()) {
      const upsertAcct = await supabaseRest<Array<{ id: string }>>('credit_accounts', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify({
          ...(supabaseAccountId ? { id: supabaseAccountId } : {}),
          tenant_id: DEFAULT_TENANT_UUID,
          org_id: DEFAULT_TENANT_UUID,
          user_id: data.targetUserId,
          currency: 'CREDITS',
          available_micros: nextBalance * MICRO,
          held_micros: 0,
          updated_at: nowIso,
        }),
      });
      const resolvedAccountId =
        (upsertAcct.ok && Array.isArray(upsertAcct.data) ? upsertAcct.data[0]?.id : undefined) ||
        supabaseAccountId;

      if (resolvedAccountId) {
        await supabaseRest('credit_ledger_entries', {
          method: 'POST',
          body: JSON.stringify({
            account_id: resolvedAccountId,
            tenant_id: DEFAULT_TENANT_UUID,
            type: ledgerType,
            amount_micros: delta * MICRO,
            balance_after_micros: nextBalance * MICRO,
            held_after_micros: 0,
            reference_type: 'admin_grant',
            reference_id: referenceId,
            idempotency_key: entryId,
            created_by: data.targetUserEmail,
            reason: `${purposeTag} ${reason}`,
            prev_hash: 'server',
            hash: `h_${entryId}`,
          }),
        }).catch(() => undefined);
      }

      await supabaseRest('audit_logs', {
        method: 'POST',
        body: JSON.stringify({
          actor_id: auth.email,
          action: 'ledger.credits.granted',
          entity_type: 'credit_account',
          entity_id: data.targetUserId,
          reason: `${purposeTag} ${delta >= 0 ? '+' : ''}${delta} Cr to ${data.targetUserEmail}: ${reason}`,
          trace_id: traceId,
          prev_hash: 'server',
          hash: `h_${entryId}`,
        }),
      }).catch(() => undefined);
    }

    const ledgerEntry: AdminLedgerRecord = {
      id: entryId,
      accountId: data.targetUserId,
      userEmail: data.targetUserEmail,
      type: data.purpose === 'ADJUSTMENT_ADMIN' ? 'ADJUSTMENT_ADMIN' : 'PURCHASE',
      amountMicros: delta * MICRO,
      balanceAfterMicros: nextBalance * MICRO,
      referenceId,
      reason: `${purposeTag} ${reason}`,
      traceId,
      createdAt: nowIso,
    };

    await appendServerLedgerEntry(ledgerEntry);
    await appendServerAuditLog({
      id: `aud_${Date.now().toString(36)}`,
      actorId: data.adminEmail.trim().toLowerCase(),
      action: 'ledger.credits.granted',
      entityType: 'credit_account',
      entityId: data.targetUserId,
      reason: `${purposeTag} ${delta >= 0 ? '+' : ''}${delta} Cr to ${data.targetUserEmail}: ${reason}`,
      traceId,
      prevHash: 'server',
      hash: `h_${entryId}`,
      createdAt: nowIso,
    });

    return {
      ok: true as const,
      newBalanceCredits: nextBalance,
      ledgerEntry,
    };
  });

export const fetchUserCreditsServerFn = createServerFn({ method: 'POST' })
  .validator((data: { userId: string; accessToken?: string }) => ({
    userId: String(data?.userId || '').trim(),
    accessToken: data?.accessToken ? String(data.accessToken).trim() : undefined,
  }))
  .handler(async ({ data }) => {
    if (!data.accessToken) {
      return { hasServerBalance: false as const, credits: 0 };
    }

    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) {
      return { hasServerBalance: false as const, credits: 0 };
    }

    const targetUserId = data.userId || verified.id;
    if (verified.id !== targetUserId) {
      const adminCheck = await requireAdminSession({ accessToken: data.accessToken });
      if (!adminCheck.ok) {
        return { hasServerBalance: false as const, credits: 0 };
      }
    }

    if (isUuid(targetUserId) && getSupabaseServerConfig()) {
      const acctRes = await supabaseRest<Array<{ available_micros: number }>>(
        `credit_accounts?select=available_micros&user_id=eq.${encodeURIComponent(targetUserId)}&currency=eq.CREDITS&limit=1`
      );
      if (acctRes.ok && Array.isArray(acctRes.data) && acctRes.data[0]) {
        const credits = Math.max(
          0,
          Math.round(Number(acctRes.data[0].available_micros || 0) / 1_000_000)
        );
        await setServerUserBalance(targetUserId, credits);
        return { hasServerBalance: true as const, credits };
      }
    }

    const bal = await readServerUserBalance(targetUserId);
    if (bal === null) return { hasServerBalance: false as const, credits: 0 };
    return { hasServerBalance: true as const, credits: bal };
  });

export const fetchUserCreationsServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => {
    const accessToken =
      data && typeof data === 'object' && 'accessToken' in data
        ? String((data as { accessToken?: unknown }).accessToken || '').trim() || undefined
        : undefined;
    return { accessToken };
  })
  .handler(async ({ data }) => {
    const verified = data.accessToken
      ? await verifySupabaseAccessToken(data.accessToken)
      : null;
    if (!verified || !getSupabaseServerConfig()) {
      return { ok: false as const, items: [] };
    }

    const res = await supabaseRest<
      Array<{
        id: string;
        trace_id: string;
        user_id: string;
        prompt_redacted: string;
        params?: {
          jobId?: string;
          modelName?: string;
          productName?: string;
          category?: string;
          castingModelName?: string;
          backdrop?: string;
          renderImagePath?: string;
          creditsChargedMicros?: number;
          latencyMs?: number;
        };
        resolution?: string;
        aspect_ratio?: string;
        created_at: string;
      }>
    >(
      `generation_requests?select=id,trace_id,user_id,prompt_redacted,params,resolution,aspect_ratio,created_at&user_id=eq.${encodeURIComponent(verified.id)}&status=eq.succeeded&order=created_at.desc&limit=50`
    );

    if (!res.ok || !Array.isArray(res.data)) {
      return { ok: false as const, items: [] };
    }

    const signedRenders = await signSupabaseStoragePaths(
      'renders',
      res.data.map((r) => r.params?.renderImagePath || '').filter(Boolean)
    );

    const items = res.data
      .map((row) => {
        const p = row.params || {};
        const renderImage = p.renderImagePath ? signedRenders[p.renderImagePath] || '' : '';
        if (!renderImage) return null;
        return {
          id: p.jobId || row.id,
          userId: verified.id,
          title: p.productName || 'Catalog Photoshoot',
          category: p.category || 'Apparel',
          sourceImage: '',
          renderImage,
          engine: p.modelName || 'Gemini Nano Banana 2.1',
          resolution: row.resolution || '2K',
          aspectRatio: row.aspect_ratio || '3:4',
          creditsUsed: Math.max(1, Math.round((Number(p.creditsChargedMicros) || 0) / 1_000_000)),
          renderDurationMs: Number(p.latencyMs) || undefined,
          date: row.created_at.slice(0, 10),
          prompt: row.prompt_redacted,
          modelName: p.castingModelName,
          backdrop: p.backdrop,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    return { ok: true as const, items };
  });
