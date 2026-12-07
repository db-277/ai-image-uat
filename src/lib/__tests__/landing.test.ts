import { describe, it, expect } from 'vitest';
import { clampPosition } from '../../components/landing/BeforeAfterSlider';
import { formatCityTime } from '../../components/landing/StudioTimezones';
import {
  getCreditsPerImage,
  calculateAtelierCost,
  calculateTraditionalCost,
  calculateSavings,
} from '../../components/landing/RoiCalculator';
import { LOOKBOOK_ITEMS } from '../../components/landing/LookbookSection';
import { AI_ENGINES } from '../../components/landing/EngineShowcase';

describe('Step 2: Interactive Landing Page Components & Math', () => {
  describe('BeforeAfterSlider clampPosition logic', () => {
    it('clamps negative values to 0', () => {
      expect(clampPosition(-25)).toBe(0);
      expect(clampPosition(-0.01)).toBe(0);
    });

    it('clamps overflow values to 100', () => {
      expect(clampPosition(105)).toBe(100);
      expect(clampPosition(999)).toBe(100);
    });

    it('rounds in-bounds percentages to 1 decimal place', () => {
      expect(clampPosition(50.456)).toBe(50.5);
      expect(clampPosition(33.333)).toBe(33.3);
    });
  });

  describe('StudioTimezones formatting', () => {
    it('formats a date to HH:mm string for given timezones', () => {
      const fixedDate = new Date('2026-11-25T12:30:00Z');
      const formattedUtc = formatCityTime(fixedDate, 'UTC');
      expect(formattedUtc).toBe('12:30');

      const formattedTokyo = formatCityTime(fixedDate, 'Asia/Tokyo');
      // UTC 12:30 is 21:30 in JST (UTC+9)
      expect(formattedTokyo).toBe('21:30');
    });
  });

  describe('ROI Calculator & Production Economics', () => {
    it('returns exact credit multiplier per resolution tier', () => {
      expect(getCreditsPerImage('1K')).toBe(1);
      expect(getCreditsPerImage('2K')).toBe(2);
      expect(getCreditsPerImage('4K')).toBe(4);
    });

    it('calculates atelier digital production cost correctly', () => {
      // 50 images at 2K = 100 credits * ₹16 = ₹1,600
      expect(calculateAtelierCost(50, '2K')).toBe(1600);
      // 100 images at 4K = 400 credits * ₹16 = ₹6,400
      expect(calculateAtelierCost(100, '4K')).toBe(6400);
    });

    it('calculates traditional physical photoshoot cost correctly', () => {
      // 50 looks * ₹2,800/look = ₹140,000
      expect(calculateTraditionalCost(50)).toBe(140000);
    });

    it('computes net savings and savings percentage', () => {
      const { savingsAmount, savingsPercent } = calculateSavings(60, '2K');
      const traditional = 60 * 2800; // 168,000
      const atelier = 60 * 2 * 16;   // 1,920
      expect(savingsAmount).toBe(traditional - atelier);
      expect(savingsPercent).toBeGreaterThanOrEqual(95);
    });
  });

  describe('Lookbook and AI Engine Catalog Sanity', () => {
    it('ensures all lookbook items contain required editorial attributes', () => {
      expect(LOOKBOOK_ITEMS.length).toBeGreaterThanOrEqual(6);
      LOOKBOOK_ITEMS.forEach((item) => {
        expect(item.id).toBeTruthy();
        expect(item.title).toBeTruthy();
        expect(item.flatlayUrl).toMatch(/^(https:\/\/|\/creatives\/)/);
        expect(item.renderUrl).toMatch(/^(https:\/\/|\/creatives\/)/);
        expect(item.credits).toBeGreaterThan(0);
      });
    });

    it('validates supported AI generation engines have valid rates', () => {
      expect(AI_ENGINES.length).toBe(4);
      AI_ENGINES.forEach((engine) => {
        expect(engine.name).toBeTruthy();
        expect(engine.fidelityScore).toBeGreaterThan(95);
        expect(engine.rates.length).toBe(3);
        const rate4k = engine.rates.find((r) => r.resolution === '4K');
        expect(rate4k?.credits).toBe(4);
      });
    });
  });
});
