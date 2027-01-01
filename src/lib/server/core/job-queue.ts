import type { ProviderAttemptRecord } from '../../admin/gemini-adapter';
import { getSupabaseServerConfig, supabaseRest } from './supabase-admin';

export type GenerationJobStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';

export interface GenerationJobRecord {
  jobId: string;
  traceId: string;
  userId: string;
  userEmail?: string;
  idempotencyKey?: string;
  status: GenerationJobStatus;
  modelId: string;
  provider: string;
  configured: boolean;
  prompt: string;
  resolution?: '1K' | '2K' | '4K';
  aspectRatio?: string;
  autoPromptMode?: boolean;
  garmentDescription?: string;
  oneLineComment?: string;
  garmentImagePath?: string;
  referenceImagePath?: string;
  referenceMatchMode?: string;
  castingModelId?: string;
  backdrop?: string;
  category?: string;
  gender?: string;
  payloadFingerprint?: string;
  renderImage: string | null;
  attempts: ProviderAttemptRecord[];
  providerCostUsdMicros: number;
  error?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

const STALE_JOB_TIMEOUT_MS = 120_000;

const VALID_TRANSITIONS: Record<GenerationJobStatus, GenerationJobStatus[]> = {
  queued: ['running', 'cancelled', 'failed'],
  running: ['succeeded', 'failed', 'cancelled'],
  succeeded: [],
  failed: [],
  cancelled: [],
};

export function canTransitionJob(from: GenerationJobStatus, to: GenerationJobStatus): boolean {
  return VALID_TRANSITIONS[from].includes(to);
}

const globalJobs = globalThis as typeof globalThis & {
  __atelierJobs?: Map<string, GenerationJobRecord>;
};

function getMemJobs(): Map<string, GenerationJobRecord> {
  if (!globalJobs.__atelierJobs) {
    globalJobs.__atelierJobs = new Map<string, GenerationJobRecord>();
  }
  return globalJobs.__atelierJobs;
}

async function persistJobToDb(job: GenerationJobRecord): Promise<void> {
  const cfg = getSupabaseServerConfig();
  if (!cfg) return;
  const res = await supabaseRest('generation_jobs', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({
      job_id: job.jobId,
      user_id: job.userId,
      idempotency_key: job.idempotencyKey ?? null,
      status: job.status,
      payload_json: job,
      updated_at: new Date(job.updatedAtMs).toISOString(),
    }),
  });
  if (!res.ok && !process.env.VITEST) {
    throw new Error(`Failed to persist generation job ${job.jobId}: ${res.error || res.status}`);
  }
}

async function loadJobFromDb(jobId: string): Promise<GenerationJobRecord | null> {
  const cfg = getSupabaseServerConfig();
  if (!cfg) return null;
  const res = await supabaseRest<Array<{ payload_json: GenerationJobRecord }>>(
    `generation_jobs?job_id=eq.${encodeURIComponent(jobId)}&select=payload_json&limit=1`
  );
  if (!res.ok || !Array.isArray(res.data) || !res.data[0]?.payload_json) return null;
  const job = res.data[0].payload_json;
  getMemJobs().set(job.jobId, job);
  return job;
}

async function findIdempotentJobInDb(
  userId: string,
  idempotencyKey: string
): Promise<GenerationJobRecord | null> {
  const cfg = getSupabaseServerConfig();
  if (!cfg) return null;
  const res = await supabaseRest<Array<{ payload_json: GenerationJobRecord }>>(
    `generation_jobs?user_id=eq.${encodeURIComponent(userId)}&idempotency_key=eq.${encodeURIComponent(idempotencyKey)}&select=payload_json&limit=1`
  );
  if (!res.ok || !Array.isArray(res.data) || !res.data[0]?.payload_json) return null;
  const job = res.data[0].payload_json;
  getMemJobs().set(job.jobId, job);
  return job;
}

export async function createOrGetIdempotentJob(
  record: Omit<GenerationJobRecord, 'status' | 'createdAtMs' | 'updatedAtMs'>
): Promise<{ job: GenerationJobRecord; deduplicated: boolean }> {
  const map = getMemJobs();
  if (record.idempotencyKey) {
    for (const existing of map.values()) {
      if (
        existing.idempotencyKey === record.idempotencyKey &&
        existing.userId === record.userId
      ) {
        return { job: existing, deduplicated: true };
      }
    }
    const dbMatch = await findIdempotentJobInDb(record.userId, record.idempotencyKey);
    if (dbMatch) return { job: dbMatch, deduplicated: true };
  }

  const now = Date.now();
  const created: GenerationJobRecord = {
    ...record,
    status: 'queued',
    createdAtMs: now,
    updatedAtMs: now,
  };
  map.set(created.jobId, created);
  await persistJobToDb(created);
  return { job: created, deduplicated: false };
}

export async function transitionJob(
  jobId: string,
  nextStatus: GenerationJobStatus,
  patch: Partial<
    Pick<
      GenerationJobRecord,
      'renderImage' | 'attempts' | 'providerCostUsdMicros' | 'error' | 'provider' | 'configured'
    >
  > = {}
): Promise<GenerationJobRecord | null> {
  const map = getMemJobs();
  // Prefer authoritative DB state when configured so separate Worker isolates never overwrite
  // a newer status (e.g. queue consumer's `succeeded`) with a stale in-memory `queued` copy.
  const current = (await loadJobFromDb(jobId)) || map.get(jobId);
  if (!current) return null;
  if (!canTransitionJob(current.status, nextStatus)) {
    return current;
  }
  const updated: GenerationJobRecord = {
    ...current,
    ...patch,
    status: nextStatus,
    updatedAtMs: Date.now(),
  };
  map.set(jobId, updated);
  await persistJobToDb(updated);
  return updated;
}

export async function getAuthorizedJob(
  jobId: string,
  requesterUserId: string | undefined,
  isAdmin: boolean
): Promise<{ ok: true; job: GenerationJobRecord } | { ok: false; error: string }> {
  const map = getMemJobs();
  // Always read authoritative DB state when configured so polling hits reflect queue consumer
  // updates immediately and STALE_JOB_TIMEOUT_MS never overwrites a completed DB job.
  const job = (await loadJobFromDb(jobId)) || map.get(jobId);
  if (!job) {
    return { ok: false, error: 'Generation job not found.' };
  }
  if (!isAdmin && job.userId !== 'anonymous' && job.userId !== requesterUserId) {
    return { ok: false, error: 'Forbidden: job belongs to another account.' };
  }

  if (
    (job.status === 'queued' || job.status === 'running') &&
    Date.now() - job.updatedAtMs > STALE_JOB_TIMEOUT_MS
  ) {
    const failed = await transitionJob(job.jobId, 'failed', {
      error: 'Generation job timed out before completion. Please retry.',
    });
    return { ok: true, job: failed || job };
  }

  return { ok: true, job };
}

export async function cancelAuthorizedJob(
  jobId: string,
  requesterUserId: string | undefined,
  isAdmin: boolean
): Promise<{ ok: true; job: GenerationJobRecord } | { ok: false; error: string }> {
  const check = await getAuthorizedJob(jobId, requesterUserId, isAdmin);
  if (!check.ok) return check;
  if (check.job.status === 'succeeded' || check.job.status === 'failed' || check.job.status === 'cancelled') {
    return { ok: false, error: `Cannot cancel job in terminal state "${check.job.status}".` };
  }
  const cancelled = await transitionJob(jobId, 'cancelled', {
    error: 'Cancelled by user.',
  });
  return { ok: true, job: cancelled || check.job };
}

export function resetJobQueueForTests(): void {
  globalJobs.__atelierJobs?.clear();
}
