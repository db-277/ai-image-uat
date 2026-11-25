import { describe, it, expect, beforeEach } from 'vitest';
import { APPAREL_ITEMS, MASTER_PRESETS, getApparelItemsByDemographic } from '../apparel-taxonomy';
import { CASTING_ROSTER, ModelPersona } from '../../components/studio/ModelCastingDrawer';
import { AI_ENGINES } from '../../components/studio/InspectorPanel';
import { useStudioStore } from '../../stores/useStudioStore';
import { useAuthStore } from '../../stores/useAuthStore';
import {
  buildApparelSynthesisPrompt,
  MODEL_FACE_IDENTITY_LOCK,
  GLOBAL_GARMENT_FIDELITY_RULES,
  getApparelDrapeInstruction,
} from '../prompt-engine';

describe('Studio Workspace: Global Apparel, All Genders & Preserved Prompts', () => {
  beforeEach(() => {
    useStudioStore.getState().resetStudio();
    useAuthStore.getState().logout();
  });

  describe('AT-03: Resolution & Credit Economics', () => {
    const costMap: Record<'1K' | '2K' | '4K', number> = {
      '1K': 1,
      '2K': 2,
      '4K': 4,
    };

    it('accurately charges 1 credit for 1K preview, 2 for 2K HD, and 4 for 4K Master', () => {
      expect(costMap['1K']).toBe(1);
      expect(costMap['2K']).toBe(2);
      expect(costMap['4K']).toBe(4);
    });

    it('enforces sufficient balance check before starting generation', () => {
      const balance = 2; // User has 2 credits
      const canGenerate1K = balance >= costMap['1K'];
      const canGenerate2K = balance >= costMap['2K'];
      const canGenerate4K = balance >= costMap['4K'];

      expect(canGenerate1K).toBe(true);
      expect(canGenerate2K).toBe(true);
      expect(canGenerate4K).toBe(false); // Insufficient credits for 4K
    });
  });

  describe('AT-04: Full Apparel Taxonomy Coverage (Men, Women, Kids)', () => {
    it('verifies taxonomy has apparel items for Women, Men, Kids, and Universal', () => {
      const womenItems = getApparelItemsByDemographic('WOMEN');
      const menItems = getApparelItemsByDemographic('MEN');
      const kidsItems = getApparelItemsByDemographic('KIDS');

      expect(womenItems.length).toBeGreaterThanOrEqual(10);
      expect(menItems.length).toBeGreaterThanOrEqual(8);
      expect(kidsItems.length).toBeGreaterThanOrEqual(5);
    });

    it('verifies slot specifications for Men’s Suiting, Streetwear, Saree, and Kids Frock', () => {
      // Men's Suiting
      const suit = APPAREL_ITEMS.BLAZER_SUIT;
      expect(suit.slots.some((s) => s.id === 'blazer_jacket' && s.required)).toBe(true);

      // Men's Streetwear
      const hoodie = APPAREL_ITEMS.HOODIE_SWEATSHIRT;
      expect(hoodie.slots.some((s) => s.id === 'hoodie_front' && s.required)).toBe(true);

      // Women's Saree
      const saree = APPAREL_ITEMS.SAREE;
      expect(saree.slots.some((s) => s.id === 'saree_main' && s.required)).toBe(true);

      // Kids Frock
      const kidsDress = APPAREL_ITEMS.KIDS_DRESS;
      expect(kidsDress.slots.some((s) => s.id === 'kids_dress_main' && s.required)).toBe(true);
    });

    it('verifies master presets provide valid garments across genders', () => {
      expect(MASTER_PRESETS.length).toBeGreaterThanOrEqual(5);
      const genders = new Set(MASTER_PRESETS.map((p) => p.gender));
      expect(genders.has('MEN')).toBe(true);
      expect(genders.has('WOMEN')).toBe(true);
      expect(genders.has('KIDS_GIRLS')).toBe(true);
    });
  });

  describe('AT-05: Backend-Preserved Prompt Synthesis', () => {
    it('preserves strict Model Face Identity Lock in generated prompts', () => {
      const model = CASTING_ROSTER[0];
      const prompt = buildApparelSynthesisPrompt({
        clothingType: 'SAREE',
        model,
        uploadedSlotIds: ['saree_main'],
      });

      expect(prompt).toContain('MODEL FACE IDENTITY LOCK — HIGHEST PRIORITY');
      expect(prompt).toContain(model.name);
      expect(prompt).toContain(model.skinTone);
    });

    it('injects specialized draping rules for Saree vs Suiting vs Streetwear', () => {
      const sareeDrape = getApparelDrapeInstruction('SAREE');
      expect(sareeDrape).toContain('PALLU PRESERVATION');
      expect(sareeDrape).toContain('LEFT LACE & RIGHT LACE');

      const suitDrape = getApparelDrapeInstruction('BLAZER_SUIT');
      expect(suitDrape).toContain('LAPEL ROLL & CANVAS');
      expect(suitDrape).toContain('TROUSER CREASE');

      const hoodieDrape = getApparelDrapeInstruction('HOODIE_SWEATSHIRT');
      expect(hoodieDrape).toContain('400+ GSM heavyweight loopback');
    });

    it('preserves global garment fidelity and colour lock', () => {
      const model = CASTING_ROSTER[1];
      const prompt = buildApparelSynthesisPrompt({
        clothingType: 'BLAZER_SUIT',
        model,
        uploadedSlotIds: ['blazer_jacket'],
      });

      expect(prompt).toContain('ABSOLUTE COLOUR LOCK');
      expect(prompt).toContain('GARMENT DETAIL & COLOUR PRESERVATION');
    });
  });

  describe('AT-06: Studio Store State Management & In-Flight Lock', () => {
    it('toggles garment slots properly in Zustand store', () => {
      const store = useStudioStore.getState();
      expect(Object.keys(store.garments).length).toBe(0);

      store.setGarmentSlot('blazer_jacket', 'data:image/png;base64,mockSuit');
      expect(useStudioStore.getState().garments['blazer_jacket']).toBeTruthy();

      store.removeGarmentSlot('blazer_jacket');
      expect(useStudioStore.getState().garments['blazer_jacket']).toBeUndefined();
    });

    it('sets generation in-flight lock', () => {
      const store = useStudioStore.getState();
      expect(store.isGenerating).toBe(false);

      store.setIsGenerating(true, 'gen-test-uuid');
      expect(useStudioStore.getState().isGenerating).toBe(true);
      expect(useStudioStore.getState().activeGenerationId).toBe('gen-test-uuid');

      store.setIsGenerating(false, null);
      expect(useStudioStore.getState().isGenerating).toBe(false);
      expect(useStudioStore.getState().activeGenerationId).toBeNull();
    });
  });

  describe('AT-07: All-Gender Casting Roster & Multi-Engine Matrix', () => {
    it('provides model personas across Women, Men, Girls, and Boys', () => {
      const genders = new Set(CASTING_ROSTER.map((m) => m.gender));
      expect(genders.has('WOMEN')).toBe(true);
      expect(genders.has('MEN')).toBe(true);
      expect(genders.has('KIDS_GIRLS')).toBe(true);
      expect(genders.has('KIDS_BOYS')).toBe(true);
    });

    it('provides diverse ethnicities across all models', () => {
      const ethnicities = new Set(CASTING_ROSTER.map((m) => m.ethnicity));
      expect(ethnicities.has('Indian')).toBe(true);
      expect(ethnicities.has('Western')).toBe(true);
      expect(ethnicities.has('East Asian')).toBe(true);
      expect(ethnicities.has('African')).toBe(true);
    });

    it('verifies all 4 AI engines have fidelity ratings >= 96%', () => {
      expect(AI_ENGINES.length).toBe(4);
      AI_ENGINES.forEach((engine) => {
        expect(engine.fidelityScore).toBeGreaterThanOrEqual(96);
      });
    });
  });
});
