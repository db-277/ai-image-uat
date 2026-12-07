import { describe, expect, it } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import {
  DEFAULT_BRAND_TWIN,
  buildBrandTwinGuidance,
  readBrandTwin,
} from '../brand-twin';
import {
  MARKETPLACE_PACK_SHOTS,
  buildMarketplacePackZip,
} from '../marketplace-pack';

describe('House Brand Twin & 4-Shot Marketplace Pack', () => {
  it('builds deterministic Brand Twin creative guidance from defaults', () => {
    const twin = readBrandTwin();
    expect(twin.signatureModelName).toBe(DEFAULT_BRAND_TWIN.signatureModelName);
    const guidance = buildBrandTwinGuidance(twin);
    expect(guidance).toContain('House Brand Twin');
    expect(guidance).toContain(twin.lightingStyle);
    expect(guidance).toContain('#18181B');
  });

  it('defines 4 distinct marketplace pack angles and exports a valid ZIP with manifest', () => {
    expect(MARKETPLACE_PACK_SHOTS.map((s) => s.id)).toEqual([
      'front-pdp',
      'editorial-walk',
      'back-detail',
      'macro-weave',
    ]);

    const dummyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const zipBytes = buildMarketplacePackZip({
      skuTitle: 'Banarasi Silk Saree',
      modelName: 'Ananya Rao',
      backdrop: 'Pure White E-Commerce',
      resolution: '2K',
      shots: MARKETPLACE_PACK_SHOTS.map((s, idx) => ({
        id: s.id,
        label: s.label,
        marketplaceTag: s.marketplaceTag,
        aspectRatio: s.aspectRatio,
        image: dummyPng,
        jobId: `AT-100${idx}`,
      })),
    });

    expect(zipBytes[0]).toBe(0x50);
    expect(zipBytes[1]).toBe(0x4b);

    const unzipped = unzipSync(zipBytes);
    expect(Object.keys(unzipped)).toContain('banarasi-silk-saree/manifest.json');
    expect(Object.keys(unzipped)).toContain('banarasi-silk-saree/01-front-pdp-3x4.png');
    expect(Object.keys(unzipped)).toContain('banarasi-silk-saree/04-macro-detail-1x1.png');

    const manifest = JSON.parse(strFromU8(unzipped['banarasi-silk-saree/manifest.json'])) as {
      skuTitle: string;
      shots: unknown[];
    };
    expect(manifest.skuTitle).toBe('Banarasi Silk Saree');
    expect(manifest.shots).toHaveLength(4);
  });
});
