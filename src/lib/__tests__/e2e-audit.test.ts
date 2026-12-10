import { describe, it, expect, beforeEach } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { ARCHIVE_ITEMS } from '../../routes/app/creations';
import { CREDIT_PLANS } from '../../routes/app/billing';
import { CASTING_ROSTER } from '../../components/studio/ModelCastingDrawer';
import { useAuthStore } from '../../stores/useAuthStore';
import { useStudioStore } from '../../stores/useStudioStore';

describe('Step 5: End-to-End Audit & Subsystem Verification', () => {
  beforeEach(() => {
    useAuthStore.getState().logout();
    useStudioStore.getState().resetStudio();
  });

  describe('AT-10: Billing & Credit Pack Integrity', () => {
    it('verifies all 3 credit packs have valid pricing economics', () => {
      expect(CREDIT_PLANS.length).toBe(3);

      const starter = CREDIT_PLANS.find((p) => p.id === 'starter-studio');
      const growth = CREDIT_PLANS.find((p) => p.id === 'studio-growth');
      const enterprise = CREDIT_PLANS.find((p) => p.id === 'atelier-pro');

      expect(starter).toBeDefined();
      expect(growth).toBeDefined();
      expect(enterprise).toBeDefined();

      // Enterprise volume discount: price per credit must be lower for larger packs
      expect(enterprise!.pricePerCredit).toBeLessThan(growth!.pricePerCredit);
      expect(growth!.pricePerCredit).toBeLessThan(starter!.pricePerCredit);
    });

    it('credits user wallet properly upon purchase verification', () => {
      useAuthStore.getState().setAuth({
        accessToken: 'test_token',
        refreshToken: 'test_refresh',
        tokenType: 'Bearer',
        expiresIn: 3600,
        user: {
          id: 'u-1',
          email: 'test@brand.com',
          fullName: 'Test User',
          role: 'USER',
          creditBalance: 50,
          emailVerified: true,
          createdAt: new Date().toISOString(),
        },
      });

      expect(useAuthStore.getState().creditBalance).toBe(50);

      // Simulate purchasing Studio Growth Pack (+250 credits)
      useAuthStore.getState().updateCreditBalance(50 + 250);
      expect(useAuthStore.getState().creditBalance).toBe(300);
    });
  });

  describe('AT-11: Asset Vault & fflate ZIP Packaging', () => {
    it('verifies archive dataset contains complete fashion photoshoot metadata', () => {
      expect(ARCHIVE_ITEMS.length).toBeGreaterThanOrEqual(4);
      ARCHIVE_ITEMS.forEach((item) => {
        expect(item.id).toMatch(/^AT-\d+/);
        expect(item.renderImage).toBeTruthy();
        expect(item.sourceImage).toBeTruthy();
        expect(item.engine).toBeTruthy();
        expect(item.resolution).toBeTruthy();
        expect(item.prompt).toBeTruthy();
      });
    });

    it('compresses looks manifest and asset buffers into a valid ZIP archive using fflate', () => {
      const mockManifest = JSON.stringify({
        project: 'ATELIER Archive Export',
        itemsCount: 2,
        exportDate: new Date().toISOString(),
      });

      const zipEntries: Record<string, Uint8Array> = {
        'manifest.json': strToU8(mockManifest),
        'AT-8831_Crimson_Banarasi.txt': strToU8('4K Synthesis details for Banarasi Drape'),
      };

      const zipped = zipSync(zipEntries, { level: 6 });
      expect(zipped).toBeInstanceOf(Uint8Array);
      expect(zipped.length).toBeGreaterThan(0);

      // Standard ZIP file signature: 0x50, 0x4B, 0x03, 0x04 ("PK\x03\x04")
      expect(zipped[0]).toBe(0x50);
      expect(zipped[1]).toBe(0x4b);
    });
  });

  describe('AT-12: Casting Personas & Demographic Matrix', () => {
    it('contains comprehensive casting representation across all major demographics', () => {
      expect(CASTING_ROSTER.length).toBeGreaterThanOrEqual(6);
      const priya = CASTING_ROSTER.find((m) => m.name === 'Priya Sharma');
      expect(priya).toBeDefined();
      expect(priya?.ethnicity).toBe('Indian');
      expect(priya?.specialty).toContain('Banarasi');

      const aarav = CASTING_ROSTER.find((m) => m.name === 'Aarav Patel');
      expect(aarav).toBeDefined();
      expect(aarav?.gender).toBe('MEN');
    });
  });
});
