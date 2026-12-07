import { describe, expect, it } from 'vitest';
import { AuditLogStore } from '../admin/audit';
import {
  buildRedactedAttemptRecord,
  computeExactGeminiCostUsdMicros,
  estimateGeminiCostUsdMicros,
  normalizeGeminiError,
} from '../admin/gemini-adapter';
import { CreditLedgerService, MICRO_CREDITS_PER_CREDIT } from '../admin/ledger';
import {
  AdminAuthorizationError,
  assertAdminAccess,
  readPiiField,
  type AdminActor,
} from '../admin/rbac';
import { maskEmail, maskSecret, redactPayload } from '../admin/trace';

const primaryAdmin: AdminActor = {
  id: 'adm-1',
  email: 'founder@atelier.fashion',
  mfaVerified: true,
};

const secondaryApprover: AdminActor = {
  id: 'adm-2',
  email: 'cofounder@atelier.fashion',
  mfaVerified: true,
};

describe('Admin Portal Phase 1-3: Single-Admin Security, Audit Chain, Ledger & Gemini Adapter', () => {
  it('enforces MFA and reason-gated PII unmasking for single admin', () => {
    expect(() => assertAdminAccess(primaryAdmin)).not.toThrow();

    expect(() =>
      assertAdminAccess({ ...primaryAdmin, mfaVerified: false })
    ).toThrow(AdminAuthorizationError);

    const masked = readPiiField(primaryAdmin, 'creator@example.com');
    expect(masked.unmasked).toBe(false);
    expect(masked.value).toBe('cr•••@example.com');

    const unmasked = readPiiField(
      primaryAdmin,
      'creator@example.com',
      'Investigating billing dispute #99'
    );
    expect(unmasked.unmasked).toBe(true);
    expect(unmasked.value).toBe('creator@example.com');
  });

  it('maintains SHA-256 hash-chained audit logs and detects tampering', async () => {
    const store = new AuditLogStore();
    await store.append({
      actorId: primaryAdmin.id,
      action: 'provider.kill_switch.enabled',
      entityType: 'provider',
      entityId: 'google-gemini',
      reason: 'Latency spike mitigation',
    });
    await store.append({
      actorId: primaryAdmin.id,
      action: 'ledger.adjustment.applied',
      entityType: 'credit_account',
      entityId: 'acc-1',
      reason: 'Customer goodwill credit',
    });

    const validResult = await store.verifyChain();
    expect(validResult.valid).toBe(true);
    expect(validResult.checkedCount).toBe(2);

    store._unsafeTamperForTest(0, { reason: 'Altered reason' });
    const tamperedResult = await store.verifyChain();
    expect(tamperedResult.valid).toBe(false);
    expect(tamperedResult.brokenAtSeq).toBe(1);
  });

  it('redacts secrets and masks emails/keys in payloads', () => {
    expect(maskSecret('AQ.Ab8RN6LWYNQ_T8QQ53768')).toBe('AQ.A••••3768');
    expect(maskEmail('amelia@studioserein.com')).toBe('am•••@studioserein.com');

    const redacted = redactPayload({
      apiKey: 'AQ.Ab8RN6LWYNQ_T8QQ53768MMHl4CRbHB1',
      auth: 'Bearer secret_token_123456',
      prompt: 'Editorial shoot with key AIzaSyDummyKeyValue123456789012345',
    }) as Record<string, string>;

    expect(redacted.apiKey).not.toContain('T8QQ');
    expect(redacted.auth).toBe('Bearer [REDACTED]');
    expect(redacted.prompt).toContain('[REDACTED_GEMINI_KEY]');
  });

  it('handles Hold -> Capture -> Release, idempotency, concurrency, and four-eyes approvals with zero drift', async () => {
    const ledger = new CreditLedgerService();
    ledger.getOrCreateAccount({
      id: 'acc-100',
      tenantId: 'ten-1',
      orgId: 'org-1',
      userId: 'usr-1',
    });

    await ledger.credit({
      accountId: 'acc-100',
      type: 'PURCHASE',
      amountMicros: 20 * MICRO_CREDITS_PER_CREDIT,
      referenceType: 'razorpay_order',
      referenceId: 'order_123',
      idempotencyKey: 'purchase-order_123',
      createdBy: 'system',
      reason: 'Razorpay credit pack',
    });

    // Idempotent replay of same purchase does not double-credit
    await ledger.credit({
      accountId: 'acc-100',
      type: 'PURCHASE',
      amountMicros: 20 * MICRO_CREDITS_PER_CREDIT,
      referenceType: 'razorpay_order',
      referenceId: 'order_123',
      idempotencyKey: 'purchase-order_123',
      createdBy: 'system',
      reason: 'Razorpay credit pack',
    });

    // 50 concurrent hold requests of 1 credit each against 20 credits -> only 20 succeed, 0 negative balance
    const holdResults = await Promise.allSettled(
      Array.from({ length: 50 }, (_, idx) =>
        ledger.hold({
          accountId: 'acc-100',
          amountMicros: 1 * MICRO_CREDITS_PER_CREDIT,
          generationRequestId: `gen-${idx}`,
          idempotencyKey: `hold-gen-${idx}`,
        })
      )
    );
    const fulfilled = holdResults.filter((r) => r.status === 'fulfilled').length;
    expect(fulfilled).toBe(20);

    // Capture 500k micros and release 500k micros on gen-0
    await ledger.captureAndRelease({
      accountId: 'acc-100',
      heldMicros: 1 * MICRO_CREDITS_PER_CREDIT,
      captureMicros: 500_000,
      generationRequestId: 'gen-0',
      idempotencyKey: 'settle-gen-0',
    });

    const recon = ledger.verifyReconciliation('acc-100');
    expect(recon.balanced).toBe(true);
    expect(recon.driftMicros).toBe(0);
    expect(recon.availableMicros).toBe(500_000);

    // Four-eyes approval for large adjustment (> 50 Cr)
    const adj = await ledger.adjustAdmin({
      actor: primaryAdmin,
      accountId: 'acc-100',
      amountMicros: 100 * MICRO_CREDITS_PER_CREDIT,
      reason: 'Enterprise SLA compensation',
      idempotencyKey: 'adj-sla-1',
    });
    expect(adj.status).toBe('PENDING_APPROVAL');
    expect(adj.pending).toBeDefined();

    await expect(
      ledger.approveAdjustment({
        approver: primaryAdmin,
        adjustmentId: adj.pending!.id,
        reason: 'Self approval attempt',
      })
    ).rejects.toThrow(/Four-eyes/);

    await ledger.approveAdjustment({
      approver: secondaryApprover,
      adjustmentId: adj.pending!.id,
      reason: 'Verified SLA incident',
    });

    expect(ledger.verifyReconciliation('acc-100').balanced).toBe(true);
  });

  it('normalizes Google Gemini errors and estimates micro-USD costs accurately', () => {
    expect(normalizeGeminiError(429, 'Quota exceeded limit: 0').errorClass).toBe('QUOTA');
    expect(normalizeGeminiError(429, 'Rate limit RPM').retryable).toBe(true);
    expect(normalizeGeminiError(403, 'PERMISSION_DENIED').errorClass).toBe('AUTH');
    expect(estimateGeminiCostUsdMicros('gemini-2.5-flash-image', '2K')).toBe(39_000);
    expect(estimateGeminiCostUsdMicros('gemini-3-pro-image', '4K')).toBe(240_000);
    expect(
      computeExactGeminiCostUsdMicros(
        'gemini-2.5-flash-image',
        { promptTokenCount: 1000, candidatesTokenCount: 1290, totalTokenCount: 2290 },
        '2K'
      )
    ).toBe(39_000);

    const attempt = buildRedactedAttemptRecord({
      modelId: 'gemini-2.5-flash-image',
      httpStatus: 200,
      latencyMs: 3200,
      resolution: '2K',
      requestMeta: { apiKey: 'AQ.Ab8RN6LWYNQ_T8QQ53768', model: 'gemini-2.5-flash-image' },
      responseMeta: { ok: true },
    });
    expect(attempt.providerCostUsdMicros).toBe(39_000);
    expect((attempt.redactedRequest as Record<string, string>).apiKey).not.toContain('T8QQ');
  });
});
