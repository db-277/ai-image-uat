import type { ProductPlan } from '../plans';
import { DEFAULT_PRODUCT_PLANS } from '../plans';
import { getSupabaseServerConfig, supabaseRest } from './core/supabase-admin';
import type {
  AdminAuditRecord,
  AdminGenerationRecord,
  AdminLedgerRecord,
  AdminUserRecord,
} from '../../stores/useAdminTelemetryStore';

export interface ServerProviderSettings {
  geminiKillSwitch: boolean;
  disabledModelIds: string[];
}

export interface ServerTelemetrySnapshot {
  users: AdminUserRecord[];
  generations: AdminGenerationRecord[];
  ledgerEntries: AdminLedgerRecord[];
  auditLogs: AdminAuditRecord[];
  plans?: ProductPlan[];
  userBalances?: Record<string, number>;
  providerSettings?: ServerProviderSettings;
}

const memorySnapshot: ServerTelemetrySnapshot = {
  users: [],
  generations: [],
  ledgerEntries: [],
  auditLogs: [],
  plans: DEFAULT_PRODUCT_PLANS,
  userBalances: {},
  providerSettings: {
    geminiKillSwitch: false,
    disabledModelIds: [],
  },
};

const TELEMETRY_STATE_KEY = 'telemetry_snapshot';

function normalizeSnapshot(parsed: Partial<ServerTelemetrySnapshot>): ServerTelemetrySnapshot {
  memorySnapshot.users = Array.isArray(parsed.users) ? parsed.users : [];
  memorySnapshot.generations = Array.isArray(parsed.generations) ? parsed.generations : [];
  memorySnapshot.ledgerEntries = Array.isArray(parsed.ledgerEntries) ? parsed.ledgerEntries : [];
  memorySnapshot.auditLogs = Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [];
  memorySnapshot.plans =
    Array.isArray(parsed.plans) && parsed.plans.length > 0
      ? parsed.plans
      : DEFAULT_PRODUCT_PLANS;
  memorySnapshot.userBalances =
    parsed.userBalances && typeof parsed.userBalances === 'object'
      ? parsed.userBalances
      : {};
  memorySnapshot.providerSettings =
    parsed.providerSettings && typeof parsed.providerSettings === 'object'
      ? {
          geminiKillSwitch: Boolean(parsed.providerSettings.geminiKillSwitch),
          disabledModelIds: Array.isArray(parsed.providerSettings.disabledModelIds)
            ? parsed.providerSettings.disabledModelIds
            : [],
        }
      : { geminiKillSwitch: false, disabledModelIds: [] };
  return memorySnapshot;
}

export async function readServerTelemetry(): Promise<ServerTelemetrySnapshot> {
  const cfg = getSupabaseServerConfig();
  if (!cfg) return memorySnapshot;

  try {
    const res = await supabaseRest<Array<{ state_json: Partial<ServerTelemetrySnapshot> }>>(
      `app_runtime_state?state_key=eq.${TELEMETRY_STATE_KEY}&select=state_json&limit=1`
    );
    if (res.ok && Array.isArray(res.data) && res.data[0]?.state_json) {
      return normalizeSnapshot(res.data[0].state_json);
    }
  } catch {
    // Fallback to in-memory snapshot if DB unavailable
  }
  return memorySnapshot;
}

async function writeServerTelemetry(snapshot: ServerTelemetrySnapshot): Promise<void> {
  const cfg = getSupabaseServerConfig();
  if (!cfg) return;

  await supabaseRest('app_runtime_state', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({
      state_key: TELEMETRY_STATE_KEY,
      state_json: snapshot,
      updated_at: new Date().toISOString(),
    }),
  }).catch(() => {});
}

export async function appendServerGeneration(gen: AdminGenerationRecord): Promise<void> {
  const snap = await readServerTelemetry();
  snap.generations = [gen, ...snap.generations.filter((g) => g.id !== gen.id)].slice(0, 500);
  await writeServerTelemetry(snap);
}

export async function upsertServerUser(user: AdminUserRecord): Promise<void> {
  const snap = await readServerTelemetry();
  const exists = snap.users.some((u) => u.id === user.id || u.email === user.email);
  snap.users = exists
    ? snap.users.map((u) => (u.id === user.id || u.email === user.email ? { ...u, ...user } : u))
    : [user, ...snap.users];
  await writeServerTelemetry(snap);
}

export async function appendServerLedgerEntry(entry: AdminLedgerRecord): Promise<void> {
  const snap = await readServerTelemetry();
  snap.ledgerEntries = [entry, ...snap.ledgerEntries.filter((e) => e.id !== entry.id)].slice(0, 1000);
  await writeServerTelemetry(snap);
}

export async function appendServerAuditLog(entry: AdminAuditRecord): Promise<void> {
  const snap = await readServerTelemetry();
  snap.auditLogs = [entry, ...snap.auditLogs.filter((a) => a.id !== entry.id)].slice(0, 1000);
  await writeServerTelemetry(snap);
}

export async function readServerPlans(): Promise<ProductPlan[]> {
  const snap = await readServerTelemetry();
  const list = snap.plans && snap.plans.length > 0 ? snap.plans : DEFAULT_PRODUCT_PLANS;
  return [...list].sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function upsertServerPlan(plan: ProductPlan): Promise<ProductPlan[]> {
  const snap = await readServerTelemetry();
  const current = snap.plans && snap.plans.length > 0 ? snap.plans : [...DEFAULT_PRODUCT_PLANS];
  const exists = current.some((p) => p.id === plan.id);
  const next = exists
    ? current.map((p) => (p.id === plan.id ? plan : p))
    : [...current, plan];
  snap.plans = next.sort((a, b) => a.sortOrder - b.sortOrder);
  await writeServerTelemetry(snap);
  return snap.plans;
}

export async function deleteServerPlan(planId: string): Promise<ProductPlan[]> {
  const snap = await readServerTelemetry();
  const current = snap.plans && snap.plans.length > 0 ? snap.plans : [...DEFAULT_PRODUCT_PLANS];
  snap.plans = current.filter((p) => p.id !== planId);
  await writeServerTelemetry(snap);
  return snap.plans;
}

export async function readServerUserBalance(userId: string): Promise<number | null> {
  const snap = await readServerTelemetry();
  const bal = snap.userBalances?.[userId];
  return typeof bal === 'number' && Number.isFinite(bal) ? bal : null;
}

export async function setServerUserBalance(userId: string, balanceCredits: number): Promise<void> {
  const snap = await readServerTelemetry();
  if (!snap.userBalances) snap.userBalances = {};
  snap.userBalances[userId] = Math.max(0, Math.round(balanceCredits));
  await writeServerTelemetry(snap);
}

export async function readServerProviderSettings(): Promise<ServerProviderSettings> {
  const snap = await readServerTelemetry();
  return (
    snap.providerSettings || {
      geminiKillSwitch: false,
      disabledModelIds: [],
    }
  );
}

export async function setServerProviderSettings(
  settings: ServerProviderSettings
): Promise<void> {
  const snap = await readServerTelemetry();
  snap.providerSettings = {
    geminiKillSwitch: Boolean(settings.geminiKillSwitch),
    disabledModelIds: Array.isArray(settings.disabledModelIds) ? settings.disabledModelIds : [],
  };
  await writeServerTelemetry(snap);
}
