import { getSupabaseServerConfig, supabaseRest } from '../core/supabase-admin';

export interface PersistedThread {
  id: string;
  userId: string;
  title: string;
  updatedAt: string;
}

export interface PersistedMonitor {
  id: string;
  userId: string;
  label: string;
  query: string;
  region: string;
  countryCode: string;
  cadence: string;
  status: 'active' | 'paused';
  lastRunAt: string | null;
}

const g = globalThis as typeof globalThis & {
  __atelierMarketThreads?: Map<string, PersistedThread>;
  __atelierMarketMonitors?: Map<string, PersistedMonitor>;
  __atelierMarketJobs?: Map<string, { status: string; resultJson?: unknown }>;
};

function memThreads() {
  if (!g.__atelierMarketThreads) g.__atelierMarketThreads = new Map();
  return g.__atelierMarketThreads;
}

function memMonitors() {
  if (!g.__atelierMarketMonitors) g.__atelierMarketMonitors = new Map();
  return g.__atelierMarketMonitors;
}

function memJobs() {
  if (!g.__atelierMarketJobs) g.__atelierMarketJobs = new Map();
  return g.__atelierMarketJobs;
}

export async function recordAiUsageAudit(params: {
  userId: string;
  action: string;
  provider: string;
  latencyMs: number;
  estimatedCostInr: number;
  status: string;
}): Promise<void> {
  const cfg = getSupabaseServerConfig();
  if (!cfg) return;
  await supabaseRest('ai_usage_audit', {
    method: 'POST',
    body: JSON.stringify({
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      user_id: params.userId,
      action: params.action,
      provider: params.provider,
      latency_ms: Math.max(0, Math.round(params.latencyMs)),
      estimated_cost_inr: params.estimatedCostInr,
      status: params.status,
    }),
  }).catch(() => {});
}

export async function upsertThreadAndMessages(params: {
  threadId: string;
  userId: string;
  title: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  evidenceJson?: unknown;
}): Promise<void> {
  const cfg = getSupabaseServerConfig();
  if (!cfg) {
    memThreads().set(params.threadId, {
      id: params.threadId,
      userId: params.userId,
      title: params.title,
      updatedAt: new Date().toISOString(),
    });
    return;
  }

  await supabaseRest('market_threads', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({
      id: params.threadId,
      user_id: params.userId,
      title: params.title.slice(0, 120),
      updated_at: new Date().toISOString(),
    }),
  }).catch(() => {});

  const latest = params.messages[params.messages.length - 1];
  if (latest) {
    await supabaseRest('market_messages', {
      method: 'POST',
      body: JSON.stringify({
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        thread_id: params.threadId,
        user_id: params.userId,
        role: latest.role,
        content: latest.content,
        evidence_json: params.evidenceJson ?? null,
      }),
    }).catch(() => {});
  }
}

export async function listUserMonitors(userId: string): Promise<PersistedMonitor[]> {
  const cfg = getSupabaseServerConfig();
  if (!cfg) {
    return [...memMonitors().values()].filter((m) => m.userId === userId);
  }
  const res = await supabaseRest<
    Array<{
      id: string;
      user_id: string;
      label: string;
      query: string;
      region: string;
      country_code: string;
      cadence: string;
      status: 'active' | 'paused';
      last_run_at: string | null;
    }>
  >(`market_monitors?user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=12`);

  if (!res.ok || !Array.isArray(res.data)) return [];
  return res.data.map((r) => ({
    id: r.id,
    userId: r.user_id,
    label: r.label,
    query: r.query,
    region: r.region,
    countryCode: r.country_code,
    cadence: r.cadence,
    status: r.status,
    lastRunAt: r.last_run_at,
  }));
}

export async function saveUserMonitor(monitor: PersistedMonitor): Promise<void> {
  const cfg = getSupabaseServerConfig();
  if (!cfg) {
    memMonitors().set(monitor.id, monitor);
    return;
  }
  await supabaseRest('market_monitors', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({
      id: monitor.id,
      user_id: monitor.userId,
      label: monitor.label,
      query: monitor.query,
      region: monitor.region,
      country_code: monitor.countryCode,
      cadence: monitor.cadence,
      status: monitor.status,
      last_run_at: monitor.lastRunAt,
    }),
  }).catch(() => {});
}

export async function getIdempotentMarketJob(
  userId: string,
  idempotencyKey: string
): Promise<{ status: string; resultJson?: unknown } | null> {
  const cfg = getSupabaseServerConfig();
  if (!cfg) {
    return memJobs().get(`${userId}:${idempotencyKey}`) || null;
  }
  const res = await supabaseRest<Array<{ status: string; result_json: unknown }>>(
    `market_jobs?user_id=eq.${encodeURIComponent(userId)}&idempotency_key=eq.${encodeURIComponent(idempotencyKey)}&limit=1`
  );
  if (!res.ok || !Array.isArray(res.data) || res.data.length === 0) return null;
  return { status: res.data[0]!.status, resultJson: res.data[0]!.result_json };
}

export async function saveMarketJob(params: {
  id: string;
  userId: string;
  idempotencyKey: string;
  status: 'pending' | 'completed' | 'failed' | 'refunded';
  creditsCharged: number;
  providerTrace?: unknown;
  resultJson?: unknown;
  error?: string;
}): Promise<void> {
  const cfg = getSupabaseServerConfig();
  if (!cfg) {
    memJobs().set(`${params.userId}:${params.idempotencyKey}`, {
      status: params.status,
      resultJson: params.resultJson,
    });
    return;
  }
  await supabaseRest('market_jobs', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({
      id: params.id,
      user_id: params.userId,
      idempotency_key: params.idempotencyKey,
      status: params.status,
      credits_charged: params.creditsCharged,
      provider_trace_json: params.providerTrace ?? null,
      result_json: params.resultJson ?? null,
      error: params.error ?? null,
      updated_at: new Date().toISOString(),
    }),
  }).catch(() => {});
}
