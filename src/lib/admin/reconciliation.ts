import type { AdminGenerationRecord } from '../../stores/useAdminTelemetryStore';

export interface ProviderUsageExportRow {
  providerRequestId: string;
  modelId: string;
  billedCostUsdMicros: number;
}

export type ReconciliationDiscrepancyType =
  | 'MISSING_IN_OURS'
  | 'MISSING_IN_THEIRS'
  | 'COST_MISMATCH'
  | 'DUPLICATE_CHARGE';

export interface ReconciliationDiscrepancy {
  type: ReconciliationDiscrepancyType;
  providerRequestId: string;
  oursCostUsdMicros: number;
  theirsCostUsdMicros: number;
  deltaUsdMicros: number;
}

export interface ReconciliationReport {
  runId: string;
  ranAt: string;
  totalOursCount: number;
  totalTheirsCount: number;
  matchedCount: number;
  discrepancies: ReconciliationDiscrepancy[];
}

export function reconcileProviderUsage(
  generations: AdminGenerationRecord[],
  providerRows: ProviderUsageExportRow[],
  toleranceMicros = 1_000
): ReconciliationReport {
  const oursByReqId = new Map<string, number>();
  for (const gen of generations) {
    for (const att of gen.attempts) {
      if (att.httpStatus < 400 && att.providerRequestId) {
        oursByReqId.set(att.providerRequestId, att.providerCostUsdMicros);
      }
    }
  }

  const seenTheirs = new Set<string>();
  const discrepancies: ReconciliationDiscrepancy[] = [];
  let matchedCount = 0;

  for (const row of providerRows) {
    if (seenTheirs.has(row.providerRequestId)) {
      discrepancies.push({
        type: 'DUPLICATE_CHARGE',
        providerRequestId: row.providerRequestId,
        oursCostUsdMicros: oursByReqId.get(row.providerRequestId) ?? 0,
        theirsCostUsdMicros: row.billedCostUsdMicros,
        deltaUsdMicros: row.billedCostUsdMicros,
      });
      continue;
    }
    seenTheirs.add(row.providerRequestId);

    const oursCost = oursByReqId.get(row.providerRequestId);
    if (oursCost === undefined) {
      discrepancies.push({
        type: 'MISSING_IN_OURS',
        providerRequestId: row.providerRequestId,
        oursCostUsdMicros: 0,
        theirsCostUsdMicros: row.billedCostUsdMicros,
        deltaUsdMicros: row.billedCostUsdMicros,
      });
      continue;
    }

    const delta = Math.abs(oursCost - row.billedCostUsdMicros);
    if (delta > toleranceMicros) {
      discrepancies.push({
        type: 'COST_MISMATCH',
        providerRequestId: row.providerRequestId,
        oursCostUsdMicros: oursCost,
        theirsCostUsdMicros: row.billedCostUsdMicros,
        deltaUsdMicros: row.billedCostUsdMicros - oursCost,
      });
    } else {
      matchedCount += 1;
    }
  }

  for (const [reqId, oursCost] of oursByReqId.entries()) {
    if (!seenTheirs.has(reqId)) {
      discrepancies.push({
        type: 'MISSING_IN_THEIRS',
        providerRequestId: reqId,
        oursCostUsdMicros: oursCost,
        theirsCostUsdMicros: 0,
        deltaUsdMicros: -oursCost,
      });
    }
  }

  return {
    runId: `rec_${Date.now().toString(36)}`,
    ranAt: new Date().toISOString(),
    totalOursCount: oursByReqId.size,
    totalTheirsCount: providerRows.length,
    matchedCount,
    discrepancies,
  };
}
