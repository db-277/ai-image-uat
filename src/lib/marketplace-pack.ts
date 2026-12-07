import { strToU8, zipSync } from 'fflate';

export interface MarketplaceShotSpec {
  id: 'front-pdp' | 'editorial-walk' | 'back-detail' | 'macro-weave';
  label: string;
  marketplaceTag: string;
  aspectRatio: string;
  guidance: string;
}

export const MARKETPLACE_PACK_SHOTS: MarketplaceShotSpec[] = [
  {
    id: 'front-pdp',
    label: 'Front Hero (PDP)',
    marketplaceTag: '01-front-pdp-3x4',
    aspectRatio: '3:4',
    guidance:
      'Full-body front e-commerce catalog pose facing the camera, clean posture, sharp garment silhouette and full hemline visible.',
  },
  {
    id: 'editorial-walk',
    label: '3/4 Editorial Walk',
    marketplaceTag: '02-editorial-walk-4x5',
    aspectRatio: '4:5',
    guidance:
      'Three-quarter dynamic walking pose showing natural fabric drape, sleeve/skirt flow, and editorial movement.',
  },
  {
    id: 'back-detail',
    label: 'Back & Drape Detail',
    marketplaceTag: '03-back-drape-3x4',
    aspectRatio: '3:4',
    guidance:
      'Back / rear three-quarter angle highlighting back tailoring, neckline/blouse cut, pallu or hem fall, and garment fit.',
  },
  {
    id: 'macro-weave',
    label: 'Macro Fabric & Trim',
    marketplaceTag: '04-macro-detail-1x1',
    aspectRatio: '1:1',
    guidance:
      'Close-up macro fashion detail shot focusing on fabric weave, embroidery, zari/print texture, stitching, and trim.',
  },
];

export interface MarketplacePackResult {
  id: string;
  label: string;
  marketplaceTag: string;
  aspectRatio: string;
  image: string;
  jobId: string;
}

function parseDataUrlImage(dataUrl: string): { ext: string; bytes: Uint8Array } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return { ext: 'png', bytes: new Uint8Array(0) };
  const mime = match[1].toLowerCase();
  const ext = mime.includes('jpeg') || mime.includes('jpg') ? 'jpg' : mime.includes('webp') ? 'webp' : 'png';
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { ext, bytes };
}

/**
 * Packages a 4-Shot Marketplace Pack and its SKU manifest into a downloadable ZIP archive.
 */
export function buildMarketplacePackZip(params: {
  skuTitle: string;
  modelName: string;
  backdrop: string;
  resolution: string;
  shots: MarketplacePackResult[];
}): Uint8Array {
  const slug =
    params.skuTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'atelier-sku';

  const entries: Record<string, Uint8Array> = {};
  const manifestShots: Array<{
    id: string;
    label: string;
    aspectRatio: string;
    jobId: string;
    file: string;
  }> = [];

  for (const shot of params.shots) {
    const { ext, bytes } = parseDataUrlImage(shot.image);
    const filename = `${shot.marketplaceTag}.${ext}`;
    if (bytes.length > 0) {
      entries[`${slug}/${filename}`] = bytes;
    }
    manifestShots.push({
      id: shot.id,
      label: shot.label,
      aspectRatio: shot.aspectRatio,
      jobId: shot.jobId,
      file: filename,
    });
  }

  entries[`${slug}/manifest.json`] = strToU8(
    JSON.stringify(
      {
        skuTitle: params.skuTitle,
        modelName: params.modelName,
        backdrop: params.backdrop,
        resolution: params.resolution,
        exportedAt: new Date().toISOString(),
        shots: manifestShots,
      },
      null,
      2
    )
  );

  return zipSync(entries, { level: 6 });
}
