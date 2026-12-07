import { auditLogStore } from './audit';
import { assertAdminAccess, type AdminActor } from './rbac';
import { createTraceId } from './trace';

export const MICRO_CREDITS_PER_CREDIT = 1_000_000;

export type LedgerEntryType =
  | 'PURCHASE'
  | 'SUBSCRIPTION_GRANT'
  | 'PROMO_GRANT'
  | 'HOLD'
  | 'CAPTURE'
  | 'RELEASE'
  | 'REFUND'
  | 'CHARGEBACK'
  | 'ADJUSTMENT_ADMIN'
  | 'EXPIRY'
  | 'TRANSFER'
  | 'REVERSAL';

export interface CreditAccount {
  id: string;
  tenantId: string;
  orgId: string;
  userId: string;
  availableMicros: number;
  heldMicros: number;
  updatedAt: string;
}

export interface LedgerEntry {
  id: string;
  accountId: string;
  tenantId: string;
  type: LedgerEntryType;
  amountMicros: number; // signed change to availableMicros (or net)
  heldDeltaMicros: number;
  balanceAfterMicros: number;
  heldAfterMicros: number;
  referenceType: string;
  referenceId: string;
  idempotencyKey: string;
  expiresAt?: string;
  createdBy: string;
  reason: string;
  traceId: string;
  createdAt: string;
}

export interface PendingAdjustment {
  id: string;
  accountId: string;
  amountMicros: number;
  reason: string;
  requestedBy: string;
  status: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';
  approvedBy?: string;
  createdAt: string;
}

function assertSafeInt(n: number, label: string): void {
  if (!Number.isSafeInteger(n)) {
    throw new Error(`${label} must be a safe integer (no floats allowed). Got: ${n}`);
  }
}

export class CreditLedgerService {
  private accounts = new Map<string, CreditAccount>();
  private entries: LedgerEntry[] = [];
  private byIdempotency = new Map<string, LedgerEntry>();
  private pendingAdjustments = new Map<string, PendingAdjustment>();
  private accountLocks = new Map<string, Promise<void>>();
  readonly fourEyesThresholdMicros = 50 * MICRO_CREDITS_PER_CREDIT;

  private async withAccountLock<T>(accountId: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.accountLocks.get(accountId) || Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.accountLocks.set(accountId, prev.then(() => next));
    await prev;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  getOrCreateAccount(params: {
    id: string;
    tenantId: string;
    orgId: string;
    userId: string;
  }): CreditAccount {
    const existing = this.accounts.get(params.id);
    if (existing) return existing;
    const acc: CreditAccount = {
      ...params,
      availableMicros: 0,
      heldMicros: 0,
      updatedAt: new Date().toISOString(),
    };
    this.accounts.set(params.id, acc);
    return acc;
  }

  getAccount(accountId: string): CreditAccount | undefined {
    return this.accounts.get(accountId);
  }

  listEntries(accountId?: string): LedgerEntry[] {
    const filtered = accountId
      ? this.entries.filter((e) => e.accountId === accountId)
      : this.entries;
    return [...filtered].reverse();
  }

  listPendingAdjustments(): PendingAdjustment[] {
    return Array.from(this.pendingAdjustments.values());
  }

  private recordEntry(
    account: CreditAccount,
    params: {
      type: LedgerEntryType;
      amountMicros: number;
      heldDeltaMicros: number;
      referenceType: string;
      referenceId: string;
      idempotencyKey: string;
      expiresAt?: string;
      createdBy: string;
      reason: string;
      traceId?: string;
    }
  ): LedgerEntry {
    assertSafeInt(params.amountMicros, 'amountMicros');
    assertSafeInt(params.heldDeltaMicros, 'heldDeltaMicros');

    const nextAvailable = account.availableMicros + params.amountMicros;
    const nextHeld = account.heldMicros + params.heldDeltaMicros;
    if (nextAvailable < 0) {
      throw new Error('INSUFFICIENT_CREDITS: available balance cannot become negative.');
    }
    if (nextHeld < 0) {
      throw new Error('INVALID_HOLD_STATE: held balance cannot become negative.');
    }

    account.availableMicros = nextAvailable;
    account.heldMicros = nextHeld;
    account.updatedAt = new Date().toISOString();

    const entry: LedgerEntry = {
      id: `led_${Date.now().toString(36)}_${this.entries.length + 1}`,
      accountId: account.id,
      tenantId: account.tenantId,
      type: params.type,
      amountMicros: params.amountMicros,
      heldDeltaMicros: params.heldDeltaMicros,
      balanceAfterMicros: nextAvailable,
      heldAfterMicros: nextHeld,
      referenceType: params.referenceType,
      referenceId: params.referenceId,
      idempotencyKey: params.idempotencyKey,
      expiresAt: params.expiresAt,
      createdBy: params.createdBy,
      reason: params.reason,
      traceId: params.traceId || createTraceId(),
      createdAt: new Date().toISOString(),
    };

    this.entries.push(entry);
    this.byIdempotency.set(params.idempotencyKey, entry);
    return entry;
  }

  async credit(params: {
    accountId: string;
    type: 'PURCHASE' | 'SUBSCRIPTION_GRANT' | 'PROMO_GRANT' | 'REFUND';
    amountMicros: number;
    referenceType: string;
    referenceId: string;
    idempotencyKey: string;
    expiresAt?: string;
    createdBy: string;
    reason: string;
    traceId?: string;
  }): Promise<LedgerEntry> {
    if (params.amountMicros <= 0) throw new Error('Credit amount must be positive.');
    return this.withAccountLock(params.accountId, async () => {
      const dup = this.byIdempotency.get(params.idempotencyKey);
      if (dup) return dup;
      const account = this.accounts.get(params.accountId);
      if (!account) throw new Error(`Account ${params.accountId} not found`);
      return this.recordEntry(account, {
        ...params,
        heldDeltaMicros: 0,
      });
    });
  }

  async hold(params: {
    accountId: string;
    amountMicros: number;
    generationRequestId: string;
    idempotencyKey: string;
    traceId?: string;
  }): Promise<LedgerEntry> {
    if (params.amountMicros <= 0) throw new Error('Hold amount must be positive.');
    return this.withAccountLock(params.accountId, async () => {
      const dup = this.byIdempotency.get(params.idempotencyKey);
      if (dup) return dup;
      const account = this.accounts.get(params.accountId);
      if (!account) throw new Error(`Account ${params.accountId} not found`);
      return this.recordEntry(account, {
        type: 'HOLD',
        amountMicros: -params.amountMicros,
        heldDeltaMicros: params.amountMicros,
        referenceType: 'generation_request',
        referenceId: params.generationRequestId,
        idempotencyKey: params.idempotencyKey,
        createdBy: 'system',
        reason: 'Reserve credits for generation request',
        traceId: params.traceId,
      });
    });
  }

  async captureAndRelease(params: {
    accountId: string;
    heldMicros: number;
    captureMicros: number;
    generationRequestId: string;
    idempotencyKey: string;
    traceId?: string;
  }): Promise<{ captureEntry: LedgerEntry; releaseEntry?: LedgerEntry }> {
    assertSafeInt(params.heldMicros, 'heldMicros');
    assertSafeInt(params.captureMicros, 'captureMicros');
    if (params.captureMicros < 0 || params.captureMicros > params.heldMicros) {
      throw new Error('Capture amount must be between 0 and heldMicros.');
    }

    return this.withAccountLock(params.accountId, async () => {
      const account = this.accounts.get(params.accountId);
      if (!account) throw new Error(`Account ${params.accountId} not found`);

      const captureKey = `${params.idempotencyKey}:capture`;
      const existingCapture = this.byIdempotency.get(captureKey);
      if (existingCapture) {
        return {
          captureEntry: existingCapture,
          releaseEntry: this.byIdempotency.get(`${params.idempotencyKey}:release`),
        };
      }

      const captureEntry = this.recordEntry(account, {
        type: 'CAPTURE',
        amountMicros: 0,
        heldDeltaMicros: -params.captureMicros,
        referenceType: 'generation_request',
        referenceId: params.generationRequestId,
        idempotencyKey: captureKey,
        createdBy: 'system',
        reason: 'Capture actual generation cost',
        traceId: params.traceId,
      });

      const remainder = params.heldMicros - params.captureMicros;
      let releaseEntry: LedgerEntry | undefined;
      if (remainder > 0) {
        releaseEntry = this.recordEntry(account, {
          type: 'RELEASE',
          amountMicros: remainder,
          heldDeltaMicros: -remainder,
          referenceType: 'generation_request',
          referenceId: params.generationRequestId,
          idempotencyKey: `${params.idempotencyKey}:release`,
          createdBy: 'system',
          reason: 'Release unused held credits',
          traceId: params.traceId,
        });
      }

      return { captureEntry, releaseEntry };
    });
  }

  async adjustAdmin(params: {
    actor: AdminActor;
    accountId: string;
    amountMicros: number;
    reason: string;
    idempotencyKey: string;
    traceId?: string;
  }): Promise<{ status: 'APPLIED' | 'PENDING_APPROVAL'; entry?: LedgerEntry; pending?: PendingAdjustment }> {
    assertAdminAccess(params.actor, params.traceId);
    if (!params.reason.trim()) {
      throw new Error('Admin adjustment reason is mandatory.');
    }
    assertSafeInt(params.amountMicros, 'amountMicros');

    if (Math.abs(params.amountMicros) > this.fourEyesThresholdMicros) {
      const pending: PendingAdjustment = {
        id: `adj_${Date.now().toString(36)}_${this.pendingAdjustments.size + 1}`,
        accountId: params.accountId,
        amountMicros: params.amountMicros,
        reason: params.reason.trim(),
        requestedBy: params.actor.id,
        status: 'PENDING_APPROVAL',
        createdAt: new Date().toISOString(),
      };
      this.pendingAdjustments.set(pending.id, pending);
      await auditLogStore.append({
        actorId: params.actor.id,
        action: 'ledger.adjustment.requested',
        entityType: 'credit_account',
        entityId: params.accountId,
        afterState: pending,
        reason: params.reason,
        traceId: params.traceId,
      });
      return { status: 'PENDING_APPROVAL', pending };
    }

    const entry = await this.withAccountLock(params.accountId, async () => {
      const dup = this.byIdempotency.get(params.idempotencyKey);
      if (dup) return dup;
      const account = this.accounts.get(params.accountId);
      if (!account) throw new Error(`Account ${params.accountId} not found`);
      return this.recordEntry(account, {
        type: 'ADJUSTMENT_ADMIN',
        amountMicros: params.amountMicros,
        heldDeltaMicros: 0,
        referenceType: 'admin_action',
        referenceId: params.actor.id,
        idempotencyKey: params.idempotencyKey,
        createdBy: `admin:${params.actor.id}`,
        reason: params.reason.trim(),
        traceId: params.traceId,
      });
    });

    await auditLogStore.append({
      actorId: params.actor.id,
      action: 'ledger.adjustment.applied',
      entityType: 'credit_account',
      entityId: params.accountId,
      afterState: { amountMicros: params.amountMicros, balanceAfterMicros: entry.balanceAfterMicros },
      reason: params.reason,
      traceId: params.traceId,
    });

    return { status: 'APPLIED', entry };
  }

  async approveAdjustment(params: {
    approver: AdminActor;
    adjustmentId: string;
    reason: string;
    traceId?: string;
  }): Promise<LedgerEntry> {
    assertAdminAccess(params.approver, params.traceId);
    const pending = this.pendingAdjustments.get(params.adjustmentId);
    if (!pending || pending.status !== 'PENDING_APPROVAL') {
      throw new Error('Adjustment not found or already resolved.');
    }
    if (pending.requestedBy === params.approver.id) {
      throw new Error('Four-eyes violation: approver must differ from requester.');
    }

    const entry = await this.withAccountLock(pending.accountId, async () => {
      const account = this.accounts.get(pending.accountId);
      if (!account) throw new Error(`Account ${pending.accountId} not found`);
      return this.recordEntry(account, {
        type: 'ADJUSTMENT_ADMIN',
        amountMicros: pending.amountMicros,
        heldDeltaMicros: 0,
        referenceType: 'admin_action',
        referenceId: pending.id,
        idempotencyKey: `approve:${pending.id}`,
        createdBy: `admin:${params.approver.id}`,
        reason: `${pending.reason} (Approved: ${params.reason})`,
        traceId: params.traceId,
      });
    });

    pending.status = 'APPROVED';
    pending.approvedBy = params.approver.id;

    await auditLogStore.append({
      actorId: params.approver.id,
      action: 'ledger.adjustment.approved',
      entityType: 'credit_account',
      entityId: pending.accountId,
      afterState: { adjustmentId: pending.id, balanceAfterMicros: entry.balanceAfterMicros },
      reason: params.reason,
      traceId: params.traceId,
    });

    return entry;
  }

  verifyReconciliation(accountId: string): {
    balanced: boolean;
    availableMicros: number;
    heldMicros: number;
    derivedAvailableMicros: number;
    derivedHeldMicros: number;
    driftMicros: number;
  } {
    const account = this.accounts.get(accountId);
    if (!account) throw new Error(`Account ${accountId} not found`);
    const acctEntries = this.entries.filter((e) => e.accountId === accountId);
    const derivedAvailable = acctEntries.reduce((s, e) => s + e.amountMicros, 0);
    const derivedHeld = acctEntries.reduce((s, e) => s + e.heldDeltaMicros, 0);
    const drift =
      account.availableMicros - derivedAvailable + (account.heldMicros - derivedHeld);
    return {
      balanced: drift === 0,
      availableMicros: account.availableMicros,
      heldMicros: account.heldMicros,
      derivedAvailableMicros: derivedAvailable,
      derivedHeldMicros: derivedHeld,
      driftMicros: drift,
    };
  }
}

export const creditLedger = new CreditLedgerService();
