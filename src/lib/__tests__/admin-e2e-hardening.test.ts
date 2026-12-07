import { describe, expect, it } from 'vitest';
import { CreditLedgerService, MICRO_CREDITS_PER_CREDIT } from '../admin/ledger';
import { reconcileProviderUsage } from '../admin/reconciliation';
import { useAdminTelemetryStore, type AdminGenerationRecord } from '../../stores/useAdminTelemetryStore';

describe('Admin Portal Phase 4-6: Reconciliation, Load, GDPR & Governance', () => {
  it('flags MISSING_IN_OURS, MISSING_IN_THEIRS, COST_MISMATCH, and DUPLICATE_CHARGE in reconciliation', () => {
    const gens: AdminGenerationRecord[] = [
      {
        id: 'AT-1',
        traceId: 'tr_1',
        userId: 'u1',
        userEmail: 'a@example.com',
        modelId: 'gemini-2.5-flash-image',
        modelName: 'Gemini 2.5 Flash Image',
        resolution: '2K',
        aspectRatio: '3:4',
        promptRedacted: 'test',
        status: 'succeeded',
        creditsChargedMicros: 3_000_000,
        providerCostUsdMicros: 39_000,
        latencyMs: 1200,
        attempts: [
          {
            id: 'att_1',
            providerSlug: 'google-gemini',
            modelId: 'gemini-2.5-flash-image',
            httpStatus: 200,
            latencyMs: 1200,
            providerRequestId: 'gem_match',
            providerCostUsdMicros: 39_000,
            redactedRequest: {},
            redactedResponse: {},
            createdAt: new Date().toISOString(),
          },
          {
            id: 'att_2',
            providerSlug: 'google-gemini',
            modelId: 'gemini-3-pro-image',
            httpStatus: 200,
            latencyMs: 2200,
            providerRequestId: 'gem_mismatch',
            providerCostUsdMicros: 134_000,
            redactedRequest: {},
            redactedResponse: {},
            createdAt: new Date().toISOString(),
          },
          {
            id: 'att_3',
            providerSlug: 'google-gemini',
            modelId: 'gemini-2.5-flash-image',
            httpStatus: 200,
            latencyMs: 1100,
            providerRequestId: 'gem_missing_theirs',
            providerCostUsdMicros: 39_000,
            redactedRequest: {},
            redactedResponse: {},
            createdAt: new Date().toISOString(),
          },
        ],
        createdAt: new Date().toISOString(),
      },
    ];

    const report = reconcileProviderUsage(gens, [
      { providerRequestId: 'gem_match', modelId: 'gemini-2.5-flash-image', billedCostUsdMicros: 39_000 },
      { providerRequestId: 'gem_match', modelId: 'gemini-2.5-flash-image', billedCostUsdMicros: 39_000 },
      { providerRequestId: 'gem_mismatch', modelId: 'gemini-3-pro-image', billedCostUsdMicros: 240_000 },
      { providerRequestId: 'gem_missing_ours', modelId: 'gemini-2.5-flash-image', billedCostUsdMicros: 39_000 },
    ]);

    expect(report.matchedCount).toBe(1);
    const types = report.discrepancies.map((d) => d.type);
    expect(types).toContain('DUPLICATE_CHARGE');
    expect(types).toContain('COST_MISMATCH');
    expect(types).toContain('MISSING_IN_OURS');
    expect(types).toContain('MISSING_IN_THEIRS');
  });

  it('handles 1,000 concurrent holds against one account with zero negative balance and zero drift', async () => {
    const ledger = new CreditLedgerService();
    ledger.getOrCreateAccount({
      id: 'load-acc',
      tenantId: 't1',
      orgId: 'o1',
      userId: 'u1',
    });

    await ledger.credit({
      accountId: 'load-acc',
      type: 'PURCHASE',
      amountMicros: 150 * MICRO_CREDITS_PER_CREDIT,
      referenceType: 'razorpay_order',
      referenceId: 'ord_load',
      idempotencyKey: 'ord_load',
      createdBy: 'system',
      reason: 'Load test balance',
    });

    const results = await Promise.allSettled(
      Array.from({ length: 1000 }, (_, i) =>
        ledger.hold({
          accountId: 'load-acc',
          amountMicros: 1 * MICRO_CREDITS_PER_CREDIT,
          generationRequestId: `load-gen-${i}`,
          idempotencyKey: `load-hold-${i}`,
        })
      )
    );

    const ok = results.filter((r) => r.status === 'fulfilled').length;
    expect(ok).toBe(150);

    const recon = ledger.verifyReconciliation('load-acc');
    expect(recon.balanced).toBe(true);
    expect(recon.availableMicros).toBe(0);
    expect(recon.heldMicros).toBe(150 * MICRO_CREDITS_PER_CREDIT);
    expect(recon.driftMicros).toBe(0);
  });

  it('anonymizes user PII on GDPR erasure while preserving ledger and audit integrity', () => {
    const store = useAdminTelemetryStore.getState();
    store.upsertUser({
      id: 'usr-gdpr-1',
      email: 'alice@maison.fr',
      fullName: 'Alice Moreau',
      brandName: 'Maison Alice',
      status: 'active',
      plan: 'Studio Growth',
      createdAt: new Date().toISOString(),
    });
    store.recordLedgerEntry({
      id: 'led-gdpr-1',
      accountId: 'usr-gdpr-1',
      userEmail: 'alice@maison.fr',
      type: 'PURCHASE',
      amountMicros: 50 * MICRO_CREDITS_PER_CREDIT,
      balanceAfterMicros: 50 * MICRO_CREDITS_PER_CREDIT,
      referenceId: 'ord_gdpr',
      reason: 'Razorpay Pack',
      traceId: 'tr_gdpr',
      createdAt: new Date().toISOString(),
    });

    store.eraseUserGdpr('usr-gdpr-1', 'admin:super_admin', 'GDPR Article 17 request');
    const updatedUser = useAdminTelemetryStore.getState().users.find((u) => u.id === 'usr-gdpr-1');
    const updatedLedger = useAdminTelemetryStore
      .getState()
      .ledgerEntries.find((l) => l.id === 'led-gdpr-1');

    expect(updatedUser?.status).toBe('erased');
    expect(updatedUser?.email).toContain('@anonymized.local');
    expect(updatedUser?.fullName).toBe('Erased User');
    expect(updatedLedger?.amountMicros).toBe(50 * MICRO_CREDITS_PER_CREDIT);
    expect(updatedLedger?.userEmail).toContain('@anonymized.local');
  });
});
