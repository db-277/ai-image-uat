import { beforeEach, describe, expect, it } from 'vitest';
import {
  applyColorwayContract,
  applyShootModeContract,
  isProviderCircuitOpen,
  recordProviderFailure,
  recordProviderSuccess,
  resetModelGatewayCircuitsForTests,
  SHOOT_MODE_DESCRIPTORS,
} from '../server/model-gateway';

describe('Enterprise AI Model Gateway (Stage A)', () => {
  beforeEach(() => {
    resetModelGatewayCircuitsForTests();
  });

  it('exposes complete mode descriptors for all 4 Fashion & Lifestyle shoot modes', () => {
    expect(SHOOT_MODE_DESCRIPTORS.on_model.requiresModel).toBe(true);
    expect(SHOOT_MODE_DESCRIPTORS.product_studio.requiresModel).toBe(false);
    expect(SHOOT_MODE_DESCRIPTORS.white_cutout.requiresModel).toBe(false);
    expect(SHOOT_MODE_DESCRIPTORS.ghost_mannequin.requiresModel).toBe(false);
  });

  it('enforces pure white #FFFFFF and zero people for white_cutout mode', () => {
    const prompt = applyShootModeContract({
      shootMode: 'white_cutout',
      basePrompt: 'ignored base',
      productName: 'Leather Tote Bag',
      category: 'Handbag',
      aspectRatio: '1:1',
    });
    expect(prompt).toContain('#FFFFFF');
    expect(prompt).toContain('PRODUCT LOCK (IMMUTABLE)');
    expect(prompt).toContain('ZERO people or hands');
  });

  it('enforces invisible mannequin reconstruction for ghost_mannequin mode', () => {
    const prompt = applyShootModeContract({
      shootMode: 'ghost_mannequin',
      basePrompt: '',
      productName: 'Linen Blazer',
      category: 'Outerwear',
      aspectRatio: '3:4',
    });
    expect(prompt).toContain('ghost mannequin');
    expect(prompt).toContain('inner back neckline');
    expect(prompt).toContain('ZERO people');
  });

  it('injects selected staging preset and no-model constraint for product_studio mode', () => {
    const prompt = applyShootModeContract({
      shootMode: 'product_studio',
      basePrompt: 'Warm golden sunset rim light',
      productName: 'Rose Oud Perfume',
      category: 'Fragrance',
      aspectRatio: '4:5',
      productStagingStyle: 'water-reflection',
    });
    expect(prompt).toContain('rippled water mirror surface');
    expect(prompt).toContain('NO human model');
    expect(prompt).toContain('Warm golden sunset rim light');
  });

  it('opens circuit breaker after repeated failures, allows half-open after cooldown, and resets on success', () => {
    const id = 'gemini-test';
    expect(isProviderCircuitOpen(id, 1000)).toBe(false);

    recordProviderFailure(id, 1000);
    recordProviderFailure(id, 1001);
    recordProviderFailure(id, 1002);
    expect(isProviderCircuitOpen(id, 1003)).toBe(false);

    recordProviderFailure(id, 1004);
    expect(isProviderCircuitOpen(id, 5000)).toBe(true);

    // After 30s cooldown, half-open trial is allowed
    expect(isProviderCircuitOpen(id, 35_000)).toBe(false);

    // Success resets circuit completely
    recordProviderSuccess(id);
    expect(isProviderCircuitOpen(id, 35_001)).toBe(false);
  });

  it('builds strict COLOR CHANGE ONLY contract for colorway variants and rejects empty color', () => {
    expect(() =>
      applyColorwayContract({
        targetColor: '   ',
        productName: 'Silk Saree',
        category: 'Saree',
        aspectRatio: '3:4',
      })
    ).toThrow(/Target color is required/i);

    const prompt = applyColorwayContract({
      targetColor: 'Burgundy',
      productName: 'Silk Saree',
      category: 'Saree',
      aspectRatio: '3:4',
    });
    expect(prompt).toContain('COLOR CHANGE ONLY');
    expect(prompt).toContain('Burgundy');
    expect(prompt).toContain('IMMUTABLE LOCK (DO NOT CHANGE)');
  });
});
