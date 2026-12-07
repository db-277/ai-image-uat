import { createTraceId, redactPayload } from './trace';

export interface AuditLogEntry {
  id: string;
  seq: number;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  beforeState?: unknown;
  afterState?: unknown;
  reason: string;
  ipAddr: string;
  userAgent: string;
  traceId: string;
  prevHash: string;
  hash: string;
  createdAt: string;
}

const GENESIS_HASH = '0000000000000000000000000000000000000000000000000000000000000000';

async function sha256Hex(payload: string): Promise<string> {
  const bytes = new TextEncoder().encode(payload);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function canonicalEntryInput(entry: Omit<AuditLogEntry, 'hash'>): string {
  return JSON.stringify({
    id: entry.id,
    seq: entry.seq,
    actorId: entry.actorId,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    beforeState: entry.beforeState ?? null,
    afterState: entry.afterState ?? null,
    reason: entry.reason,
    traceId: entry.traceId,
    prevHash: entry.prevHash,
    createdAt: entry.createdAt,
  });
}

export class AuditLogStore {
  private entries: AuditLogEntry[] = [];

  async append(input: {
    actorId: string;
    action: string;
    entityType: string;
    entityId: string;
    beforeState?: unknown;
    afterState?: unknown;
    reason: string;
    ipAddr?: string;
    userAgent?: string;
    traceId?: string;
  }): Promise<AuditLogEntry> {
    if (!input.reason.trim()) {
      throw new Error('Audit reason is mandatory.');
    }

    const prevHash =
      this.entries.length > 0 ? this.entries[this.entries.length - 1].hash : GENESIS_HASH;
    const base: Omit<AuditLogEntry, 'hash'> = {
      id: `aud_${Date.now().toString(36)}_${this.entries.length + 1}`,
      seq: this.entries.length + 1,
      actorId: input.actorId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      beforeState: redactPayload(input.beforeState),
      afterState: redactPayload(input.afterState),
      reason: input.reason.trim(),
      ipAddr: input.ipAddr || '127.0.0.1',
      userAgent: input.userAgent || 'atelier-admin',
      traceId: input.traceId || createTraceId(),
      prevHash,
      createdAt: new Date().toISOString(),
    };

    const hash = await sha256Hex(canonicalEntryInput(base));
    const fullEntry: AuditLogEntry = { ...base, hash };
    this.entries.push(fullEntry);
    return fullEntry;
  }

  list(): AuditLogEntry[] {
    return [...this.entries].reverse();
  }

  async verifyChain(): Promise<{ valid: boolean; checkedCount: number; brokenAtSeq?: number }> {
    let expectedPrev = GENESIS_HASH;
    for (const entry of this.entries) {
      if (entry.prevHash !== expectedPrev) {
        return { valid: false, checkedCount: entry.seq, brokenAtSeq: entry.seq };
      }
      const { hash, ...rest } = entry;
      const recomputed = await sha256Hex(canonicalEntryInput(rest));
      if (recomputed !== hash) {
        return { valid: false, checkedCount: entry.seq, brokenAtSeq: entry.seq };
      }
      expectedPrev = hash;
    }
    return { valid: true, checkedCount: this.entries.length };
  }

  /** Test-only helper to simulate tampering for verification tests */
  _unsafeTamperForTest(index: number, patch: Partial<AuditLogEntry>): void {
    if (this.entries[index]) {
      this.entries[index] = { ...this.entries[index], ...patch };
    }
  }
}

export const auditLogStore = new AuditLogStore();
