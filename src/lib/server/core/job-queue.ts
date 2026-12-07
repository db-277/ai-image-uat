import type { ProviderAttemptRecord } from '../../admin/gemini-adapter';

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
  renderImage: string | null;
  attempts: ProviderAttemptRecord[];
  providerCostUsdMicros: number;
  error?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

const STALE_JOB_TIMEOUT_MS = 120_000;
const JOBS_STORE_FILE = '.atelier-jobs.json';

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
  __atelierJobsLoaded?: boolean;
};

let jobsWriteQueue: Promise<void> = Promise.resolve();

async function getJobsFs() {
  try {
    const fs = await import('node:fs/promises');
    const path = await import('node:path');
    return { fs, filePath: path.resolve(process.cwd(), JOBS_STORE_FILE) };
  } catch {
    return null;
  }
}

async function getJobMap(): Promise<Map<string, GenerationJobRecord>> {
  if (!globalJobs.__atelierJobs) {
    globalJobs.__atelierJobs = new Map<string, GenerationJobRecord>();
  }
  if (!globalJobs.__atelierJobsLoaded) {
    globalJobs.__atelierJobsLoaded = true;
    const io = await getJobsFs();
    if (io) {
      try {
        const raw = await io.fs.readFile(io.filePath, 'utf8');
        const entries = JSON.parse(raw) as Array<[string, GenerationJobRecord]>;
        if (Array.isArray(entries)) {
          for (const [k, v] of entries) {
            if (k && v) globalJobs.__atelierJobs.set(k, v);
          }
        }
      } catch {
        // File may not exist yet
      }
    }
  }
  return globalJobs.__atelierJobs;
}

async function persistJobs(map: Map<string, GenerationJobRecord>): Promise<void> {
  const io = await getJobsFs();
  if (!io) return;
  const trimmed = Array.from(map.entries()).slice(-200);
  const payload = JSON.stringify(trimmed);
  jobsWriteQueue = jobsWriteQueue
    .then(async () => {
      const tmp = `${io.filePath}.tmp`;
      await io.fs.writeFile(tmp, payload, 'utf8');
      await io.fs.rename(tmp, io.filePath);
    })
    .catch(() => undefined);
  await jobsWriteQueue;
}

export async function createOrGetIdempotentJob(
  record: Omit<GenerationJobRecord, 'status' | 'createdAtMs' | 'updatedAtMs'>
): Promise<{ job: GenerationJobRecord; deduplicated: boolean }> {
  const map = await getJobMap();
  if (record.idempotencyKey) {
    for (const existing of map.values()) {
      if (
        existing.idempotencyKey === record.idempotencyKey &&
        existing.userId === record.userId
      ) {
        return { job: existing, deduplicated: true };
      }
    }
  }

  const now = Date.now();
  const created: GenerationJobRecord = {
    ...record,
    status: 'queued',
    createdAtMs: now,
    updatedAtMs: now,
  };
  map.set(created.jobId, created);
  await persistJobs(map);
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
  const map = await getJobMap();
  const current = map.get(jobId);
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
  await persistJobs(map);
  return updated;
}

export async function getAuthorizedJob(
  jobId: string,
  requesterUserId: string | undefined,
  isAdmin: boolean
): Promise<{ ok: true; job: GenerationJobRecord } | { ok: false; error: string }> {
  const map = await getJobMap();
  const job = map.get(jobId);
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
