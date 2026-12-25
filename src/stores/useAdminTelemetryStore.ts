import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { safeIndexedDBStorage } from '../lib/safe-storage';
import type { ProviderAttemptRecord } from '../lib/admin/gemini-adapter';

export interface AdminGenerationRecord {
  id: string;
  traceId: string;
  userId: string;
  userEmail: string;
  modelId: string;
  modelName: string;
  resolution: '1K' | '2K' | '4K';
  aspectRatio: string;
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
  referenceImage?: string;
  referenceMatchMode?: string;
  primaryGarmentLabel?: string;
  extraGarmentLabels?: string[];
  promptSource?: string;
  learnedSignals?: string[];
  sourceImage?: string;
  extraSourceImages?: string[];
  promptRedacted: string;
  status: 'succeeded' | 'failed' | 'refunded';
  creditsChargedMicros: number;
  providerCostUsdMicros: number;
  latencyMs: number;
  renderImage?: string;
  attempts: ProviderAttemptRecord[];
  createdAt: string;
}

export interface AdminAuditRecord {
  id: string;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  reason: string;
  traceId: string;
  prevHash: string;
  hash: string;
  createdAt: string;
}

export interface AdminLedgerRecord {
  id: string;
  accountId: string;
  userEmail: string;
  type: 'PURCHASE' | 'HOLD' | 'CAPTURE' | 'RELEASE' | 'REFUND' | 'ADJUSTMENT_ADMIN';
  amountMicros: number;
  balanceAfterMicros: number;
  referenceId: string;
  reason: string;
  traceId: string;
  createdAt: string;
}

export interface AdminIncidentRecord {
  id: string;
  providerSlug: string;
  severity: 'warning' | 'critical';
  title: string;
  status: 'open' | 'resolved';
  createdAt: string;
}

export interface AdminUserRecord {
  id: string;
  email: string;
  fullName: string;
  brandName: string;
  status: 'active' | 'suspended' | 'erased';
  plan: string;
  authProvider?: string;
  createdAt: string;
  lastLoginId?: string;
  lastLoginAt?: string;
}

export interface AdminModerationRecord {
  id: string;
  generationId: string;
  traceId: string;
  promptRedacted: string;
  verdict: 'pending' | 'approved' | 'blocked';
  ruleHit: string;
  reviewedBy?: string;
  createdAt: string;
}

interface AdminTelemetryState {
  impersonatingUserId: string | null;
  geminiKillSwitch: boolean;
  disabledModelIds: string[];
  users: AdminUserRecord[];
  generations: AdminGenerationRecord[];
  ledgerEntries: AdminLedgerRecord[];
  auditLogs: AdminAuditRecord[];
  incidents: AdminIncidentRecord[];
  moderationQueue: AdminModerationRecord[];
  hydrateFromServer: (data: {
    users: AdminUserRecord[];
    generations: AdminGenerationRecord[];
    ledgerEntries: AdminLedgerRecord[];
    auditLogs: AdminAuditRecord[];
  }) => void;
  startImpersonation: (userId: string, actorId: string, reason: string) => void;
  stopImpersonation: (actorId: string) => void;
  upsertUser: (user: AdminUserRecord) => void;
  updateUserStatus: (userId: string, status: AdminUserRecord['status'], actorId: string, reason: string) => void;
  eraseUserGdpr: (userId: string, actorId: string, reason: string) => void;
  reviewModeration: (id: string, verdict: 'approved' | 'blocked', actorId: string, reason: string) => void;
  toggleGeminiKillSwitch: (actorId: string, reason: string) => void;
  toggleModelKillSwitch: (modelId: string, actorId: string, reason: string) => void;
  recordGeneration: (gen: AdminGenerationRecord) => void;
  recordLedgerEntry: (entry: AdminLedgerRecord) => void;
  recordAuditLog: (entry: Omit<AdminAuditRecord, 'id' | 'prevHash' | 'hash' | 'createdAt'>) => void;
  refundGeneration: (genId: string, actorId: string, reason: string) => void;
}

function quickHash(input: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  return (
    (h1 >>> 0).toString(16).padStart(8, '0') +
    (h2 >>> 0).toString(16).padStart(8, '0')
  );
}

function mergeById<T extends { id: string }>(serverItems: T[], localItems: T[], limit: number): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of [...serverItems, ...localItems]) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      out.push(item);
    }
    if (out.length >= limit) break;
  }
  return out;
}

function pushServerEvent(
  kind: 'user' | 'ledger' | 'audit' | 'generation' | 'provider_controls',
  payload: unknown
): void {
  if (typeof window === 'undefined' || import.meta.env?.MODE === 'test') return;
  Promise.all([import('../lib/server/admin-db'), import('../lib/api/client')])
    .then(([{ recordTelemetryEventServerFn }, { tokenStorage }]) => {
      const accessToken = tokenStorage.getAccessToken() || undefined;
      return recordTelemetryEventServerFn({ data: { kind, payload, accessToken } });
    })
    .catch(() => undefined);
}

export const useAdminTelemetryStore = create<AdminTelemetryState>()(
  persist(
    (set, get) => ({
      impersonatingUserId: null,
      geminiKillSwitch: false,
      disabledModelIds: [],
      users: [],
      generations: [],
      ledgerEntries: [],
      auditLogs: [],
      incidents: [],
      moderationQueue: [],
      hydrateFromServer: (data) =>
        set((state) => ({
          users: mergeById(data.users, state.users, 500),
          generations: mergeById(data.generations, state.generations, 500),
          ledgerEntries: mergeById(data.ledgerEntries, state.ledgerEntries, 1000),
          auditLogs: mergeById(data.auditLogs, state.auditLogs, 1000),
        })),
      startImpersonation: (userId, actorId, reason) => {
        set({ impersonatingUserId: userId });
        get().recordAuditLog({
          actorId,
          action: 'user.impersonation.started',
          entityType: 'user',
          entityId: userId,
          reason,
          traceId: `tr_${Date.now().toString(36)}`,
        });
      },
      stopImpersonation: (actorId) => {
        const current = get().impersonatingUserId;
        if (!current) return;
        set({ impersonatingUserId: null });
        get().recordAuditLog({
          actorId,
          action: 'user.impersonation.stopped',
          entityType: 'user',
          entityId: current,
          reason: 'Admin ended read-only impersonation session',
          traceId: `tr_${Date.now().toString(36)}`,
        });
      },
      upsertUser: (user) => {
        pushServerEvent('user', user);
        set((state) => {
          const exists = state.users.some((u) => u.id === user.id);
          return {
            users: exists
              ? state.users.map((u) => (u.id === user.id ? user : u))
              : [user, ...state.users],
          };
        });
      },
      updateUserStatus: (userId, status, actorId, reason) => {
        set((state) => ({
          users: state.users.map((u) => (u.id === userId ? { ...u, status } : u)),
        }));
        get().recordAuditLog({
          actorId,
          action: `user.status.${status}`,
          entityType: 'user',
          entityId: userId,
          reason,
          traceId: `tr_${Date.now().toString(36)}`,
        });
      },
      eraseUserGdpr: (userId, actorId, reason) => {
        const anonEmail = `erased-${userId.slice(0, 8)}@anonymized.local`;
        set((state) => ({
          users: state.users.map((u) =>
            u.id === userId
              ? { ...u, email: anonEmail, fullName: 'Erased User', brandName: 'Erased', status: 'erased' }
              : u
          ),
          generations: state.generations.map((g) =>
            g.userId === userId ? { ...g, userEmail: anonEmail } : g
          ),
          ledgerEntries: state.ledgerEntries.map((l) =>
            l.accountId === userId ? { ...l, userEmail: anonEmail } : l
          ),
        }));
        get().recordAuditLog({
          actorId,
          action: 'user.gdpr.erased',
          entityType: 'user',
          entityId: userId,
          reason,
          traceId: `tr_${Date.now().toString(36)}`,
        });
      },
      reviewModeration: (id, verdict, actorId, reason) => {
        set((state) => ({
          moderationQueue: state.moderationQueue.map((m) =>
            m.id === id ? { ...m, verdict, reviewedBy: actorId } : m
          ),
        }));
        get().recordAuditLog({
          actorId,
          action: `moderation.${verdict}`,
          entityType: 'moderation_event',
          entityId: id,
          reason,
          traceId: `tr_${Date.now().toString(36)}`,
        });
      },
      toggleGeminiKillSwitch: (actorId, reason) => {
        const next = !get().geminiKillSwitch;
        set({ geminiKillSwitch: next });
        pushServerEvent('provider_controls', {
          geminiKillSwitch: next,
          disabledModelIds: get().disabledModelIds,
        });
        get().recordAuditLog({
          actorId,
          action: next ? 'provider.kill_switch.enabled' : 'provider.kill_switch.disabled',
          entityType: 'provider',
          entityId: 'google-gemini',
          reason,
          traceId: `tr_${Date.now().toString(36)}`,
        });
      },
      toggleModelKillSwitch: (modelId, actorId, reason) => {
        const current = get().disabledModelIds;
        const nextDisabled = current.includes(modelId)
          ? current.filter((id) => id !== modelId)
          : [...current, modelId];
        set({ disabledModelIds: nextDisabled });
        pushServerEvent('provider_controls', {
          geminiKillSwitch: get().geminiKillSwitch,
          disabledModelIds: nextDisabled,
        });
        get().recordAuditLog({
          actorId,
          action: nextDisabled.includes(modelId) ? 'model.disabled' : 'model.enabled',
          entityType: 'model',
          entityId: modelId,
          reason,
          traceId: `tr_${Date.now().toString(36)}`,
        });
      },
      recordGeneration: (gen) => {
        pushServerEvent('generation', gen);
        set((state) => ({
          generations: [gen, ...state.generations].slice(0, 500),
        }));
      },
      recordLedgerEntry: (entry) => {
        pushServerEvent('ledger', entry);
        set((state) => ({
          ledgerEntries: [entry, ...state.ledgerEntries].slice(0, 1000),
        }));
      },
      recordAuditLog: (input) =>
        set((state) => {
          const prevHash = state.auditLogs[0]?.hash || '0000000000000000';
          const createdAt = new Date().toISOString();
          const id = `aud_${Date.now().toString(36)}_${state.auditLogs.length + 1}`;
          const hash = quickHash(
            JSON.stringify({ id, ...input, prevHash, createdAt })
          );
          const fullEntry = { id, ...input, prevHash, hash, createdAt };
          pushServerEvent('audit', fullEntry);
          return {
            auditLogs: [fullEntry, ...state.auditLogs].slice(0, 1000),
          };
        }),
      refundGeneration: (genId, actorId, reason) => {
        const gen = get().generations.find((g) => g.id === genId);
        if (!gen || gen.status === 'refunded') return;
        set((state) => ({
          generations: state.generations.map((g) =>
            g.id === genId ? { ...g, status: 'refunded' } : g
          ),
        }));
        get().recordLedgerEntry({
          id: `led_${Date.now().toString(36)}`,
          accountId: gen.userId,
          userEmail: gen.userEmail,
          type: 'REFUND',
          amountMicros: gen.creditsChargedMicros,
          balanceAfterMicros: gen.creditsChargedMicros,
          referenceId: gen.id,
          reason,
          traceId: gen.traceId,
          createdAt: new Date().toISOString(),
        });
        get().recordAuditLog({
          actorId,
          action: 'generation.refund',
          entityType: 'generation_request',
          entityId: genId,
          reason,
          traceId: gen.traceId,
        });
      },
    }),
    {
      name: 'atelier-admin-telemetry-v1',
      storage: createJSONStorage(() => safeIndexedDBStorage),
      partialize: (state) => ({
        ...state,
        generations: state.generations.slice(0, 50),
      }),
    }
  )
);
