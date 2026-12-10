import { describe, expect, it } from 'vitest';
import { computeGrossMarginPercent } from '../server/finops';

describe('Admin FinOps Margin Telemetry (Phase 6)', () => {
  it('computes accurate gross margins across Image, Marketing & Video unit economics', () => {
    // 1K Image: ~₹7.75 rev vs ~₹3.32 COGS -> ~57.2%
    expect(computeGrossMarginPercent(7.75, 3.32)).toBe(57.2);

    // Marketing Campaign (5 Cr): ~₹38.75 rev vs ₹9.00 COGS -> ~76.8%
    expect(computeGrossMarginPercent(38.75, 9)).toBe(76.8);

    // 15s Video Reel (18 Cr): ~₹139.50 rev vs ₹70.00 COGS -> ~49.8%
    expect(computeGrossMarginPercent(139.5, 70)).toBe(49.8);

    // Zero revenue guard
    expect(computeGrossMarginPercent(0, 10)).toBe(0);
  });
});
