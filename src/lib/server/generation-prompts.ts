import { resolveEnvironmentPrompt } from '../environments';

export interface AnalyzedGarmentPiece {
  index: number;
  label: string;
}

export function buildSimplifiedModelAvatarPrompt(data: {
  gender: string;
  skinTone: string;
  height: string;
  ageRange: string;
  build: string;
  additionalDetails?: string;
  seedTag: number;
}): string {
  const isSet = (val?: string) => Boolean(val && val.trim() && val.trim().toLowerCase() !== 'any');

  const genderLabel =
    data.gender === 'Kids — Boys'
      ? 'young boy fashion model'
      : data.gender === 'Kids — Girls'
        ? 'young girl fashion model'
        : data.gender === 'Men'
          ? 'adult male fashion model'
          : 'adult female fashion model';

  const traits: string[] = [genderLabel];
  if (isSet(data.ageRange)) traits.push(`age ${data.ageRange.trim()}`);
  if (isSet(data.height)) traits.push(`height ${data.height.trim()}`);
  if (isSet(data.build)) traits.push(`${data.build.trim().toLowerCase()} body build`);
  if (isSet(data.skinTone)) traits.push(`${data.skinTone.trim().toLowerCase()} skin tone`);

  const bodysuitTone = isSet(data.skinTone)
    ? `${data.skinTone.trim().toLowerCase()} skin-tone`
    : 'neutral matte beige skin-tone';

  const cleanDetails = (data.additionalDetails || '').replace(/\s+/g, ' ').trim();

  return [
    `Studio fashion casting portrait (#${data.seedTag}), upper body three-quarter view.`,
    `Subject: ${traits.join(', ')}.`,
    cleanDetails ? `Appearance details: ${cleanDetails}.` : '',
    `Attire: plain seamless matte ${bodysuitTone} fitted studio bodysuit, zero logos, zero patterns, no jewelry or extra clothing.`,
    `Background & Lighting: neutral minimalist light-gray studio backdrop, soft diffused daylight, natural skin texture, sharp focus.`,
  ]
    .filter(Boolean)
    .join(' ');
}

export function buildBackendEnhancedShootPrompt(
  data: {
    resolution: '1K' | '2K' | '4K';
    aspectRatio: string;
    productName: string;
    category: string;
    modelName: string;
    modelTag?: string;
    modelBuild?: string;
    gender: string;
    backdrop: string;
    additionalPrompt?: string;
    extraGarmentDataUrls?: string[];
  },
  analyzedPieces: AnalyzedGarmentPiece[] = []
): string {
  const extra = (data.additionalPrompt || '').trim();
  const extraPieceCount = Array.isArray(data.extraGarmentDataUrls)
    ? data.extraGarmentDataUrls.filter(Boolean).length
    : 0;
  const modelDescriptor = [
    data.modelName,
    data.gender,
    data.modelTag?.trim(),
    data.modelBuild ? `${data.modelBuild} build` : '',
  ]
    .filter(Boolean)
    .join(', ');

  const totalPieces = Math.max(1 + extraPieceCount, analyzedPieces.length);
  const pieceManifest =
    analyzedPieces.length > 0
      ? `Complete Outfit Manifest (ALL ${analyzedPieces.length} PIECES REQUIRED EQUALLY): ${analyzedPieces
          .map((p) => `[Piece ${p.index}: ${p.label}]`)
          .join('; ')}.`
      : `Apparel Category & Garment: ${data.category} — "${data.productName}".`;

  return [
    `High-fashion commercial e-commerce catalog photoshoot (${data.resolution} resolution, ${data.aspectRatio} framing).`,
    `Subject: ${modelDescriptor}, natural editorial pose framed so every garment and accessory piece is clearly visible, photorealistic skin texture, accurate anatomy and proportions.`,
    pieceManifest,
    `Garment Draping Rule (STRICT): Completely neglect, ignore, and remove any reference skin-tone bodysuit or base underlayer. Dress and style the model 100% exclusively in the uploaded piece(s) ("${data.productName}"). Zero bodysuit seams, necklines, or base-layer fabric may show through or remain.`,
    `Fidelity & Anti-Hallucination: Reconstruct crisp, studio-grade fabric weave, true color, embroidery, print, trim, buttons, metallic hardware, neckline, and sleeve/hem cut from every uploaded reference image—even if the source photo has uneven lighting or low resolution—without inventing unrequested logos or altering cuts.`,
    totalPieces > 1
      ? `Multi-Piece Styling Rule (STRICT): Render all ${totalPieces} uploaded pieces simultaneously with equal visual priority. Never drop, merge, or swap pieces, and prevent color or pattern bleeding between items.`
      : '',
    `Environment & Lighting: ${resolveEnvironmentPrompt(data.backdrop)}.`,
    extra ? `Creative direction: ${extra}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
}
