import { ClothingType, DemographicsCategory, Framing } from './api/types';
import { APPAREL_ITEMS } from './apparel-taxonomy';
import { ModelPersona } from '../components/studio/ModelCastingDrawer';

export interface PromptBuildParams {
  clothingType: ClothingType;
  model: ModelPersona;
  userPrompt?: string;
  engineName?: string;
  resolution?: '1K' | '2K' | '4K';
  aspectRatio?: string;
  environmentName?: string;
  framing?: Framing;
  uploadedSlotIds: string[];
}

/**
 * Strict Model Facial Identity Lock Template (Preserved directly from Backend PromptBuilderServiceImpl)
 */
export const MODEL_FACE_IDENTITY_LOCK = `
## MODEL FACE IDENTITY LOCK — HIGHEST PRIORITY
Reproduce the exact same person's face from the chosen model identity reference.
- Maintain the exact facial structure, face shape, forehead, eyebrows, eyes, eye spacing, nose, lips, cheeks, jawline, chin, skin tone, and distinctive facial characteristics.
- Preserve the natural skin texture without artificial beauty smoothing or plastic appearance.
- Do not generate a new face, substitute another model, blend identities, or alter age.
- Face identity preservation is strictly more important than pose, hairstyle, background, or lighting.
`;

/**
 * Global Garment Fidelity & Colour Lock Rules
 */
export const GLOBAL_GARMENT_FIDELITY_RULES = `
## GARMENT DETAIL & COLOUR PRESERVATION — CRITICAL
- Preserve all original garment prints, patterns, embroidery, weave textures, buttons, zippers, lapels, and borders exactly as shown in reference.
- ABSOLUTE COLOUR LOCK: Do not brighten, darken, warm, cool, fade, desaturate, or recolour the garment to match the background or lighting. Reference garment colour takes absolute precedence over creative lighting.
- NATURAL FIT & DRAPE: Garment must follow natural body contours with physically believable gravity, fabric tension, natural folds, and realistic volume. Never look like a flat cutout or pasted texture.
- SEAMLESS BACKGROUND INTEGRATION: Realistic ambient light bounce and ground contact shadows with zero halo or cutout artifacts.
`;

/**
 * Apparel-Specific Specialized Drape Instructions (Preserved & expanded for every category)
 */
export function getApparelDrapeInstruction(clothingType: ClothingType): string {
  switch (clothingType) {
    case 'SAREE':
      return `
### SAREE SPECIFIC RULES — STRICT DESIGN SEPARATION
- LEFT LACE & RIGHT LACE: Preserve individual left and right border designs distinctly without pattern transfer or cross-swapping.
- PALLU PRESERVATION: Pallu design, motifs, zari embroidery, and borders must remain exclusive to the pallu. Never transfer pallu patterns onto the main body fabric.
- PLEATS & DRAPING: Maintain natural waist pleating, realistic diagonal chest drape, and authentic pallu fall over the left shoulder.
`;

    case 'LEHNGA_CHOLI':
      return `
### LEHENGA CHOLI RULES
- KALIDAR FLARE: Render the lehenga skirt with full 360-degree volumetric flare, authentic hem weight, and preserved border embroidery.
- CHOLI FIT: Fitted bodice contouring natural bust and waist, realistic sleeve tension, exact neckline preservation.
- DUPATTA INTEGRATION: Delicate sheer organza or silk drape falling gracefully across shoulder or arm with visible border embroidery.
`;

    case 'BLAZER_SUIT':
      return `
### MEN'S TAILORING & SARTORIAL SUITING RULES
- LAPEL ROLL & CANVAS: Preserve authentic peak or notch lapel roll with dimensional chest canvas structure.
- SHOULDER EXPRESSION: Clean structured shoulder pads, natural sleeve pitch, clean armhole pitch.
- TROUSER CREASE: Razor-sharp pressed front crease running down the center of each trouser leg, natural break over footwear.
`;

    case 'HOODIE_SWEATSHIRT':
      return `
### STREETWEAR & HEAVYWEIGHT FLEECE RULES
- HOOD STRUCTURE: Double-layered hood resting naturally over shoulders without flattening.
- FLEECE WEIGHT: Render 400+ GSM heavyweight loopback French terry or brushed fleece with authentic micro-grain texture.
- RIBBING & SEAMS: Heavy ribbed waistband and cuffs with natural slouch drape at wrists and waist.
`;

    case 'DRESS':
    case 'GOWN':
      return `
### HAUTE COUTURE DRESS & EVENING GOWN RULES
- SILHOUETTE FLOW: Follow exact silhouette (A-line, mermaid, bias-cut, or slip) with natural fabric movement.
- SEAMS & BIAS: Realistic tension along bias seams, realistic hemline movement responding to model stance.
`;

    case 'SHERWANI':
    case 'KURTA_MEN':
      return `
### MEN'S REGAL ETHNIC RULES
- MANDARIN COLLAR: Clean structured bandhgala collar standing upright with exact button placket alignment.
- FABRIC TEXTURE: Authentic raw silk, brocade, or jamawar weave with metallic zari reflection.
- CHURIDAR GATHERING: Authentic gathers/churis around calves and ankles above traditional juttis.
`;

    case 'KIDS_DRESS':
    case 'KIDS_TSHIRT':
    case 'KIDS_KURTA':
    case 'KIDS_LEHENGA':
    case 'KIDS_SHORTS':
    case 'ROMPER':
    case 'DUNGAREES':
      return `
### CHILDREN'S APPAREL & AGE-APPROPRIATE PHOTOGRAPHY RULES
- PROPORTIONS: Natural childlike proportions and playful, innocent, candid expression.
- FABRIC SOFTNESS: Render soft organic cottons, gentle jersey, or lightweight festive silks without stiff adult tailoring.
`;

    default:
      return `
### CONTEMPORARY READY-TO-WEAR RULES
- ACCURATE FIT: Garment follows natural anatomical form with realistic draping, seam lines, and fabric physics.
`;
  }
}

/**
 * Builds the comprehensive prompt incorporating backend templates and specific apparel rules
 */
export function buildApparelSynthesisPrompt(params: PromptBuildParams): string {
  const apparel = APPAREL_ITEMS[params.clothingType] || APPAREL_ITEMS.SAREE;
  const drapeRules = getApparelDrapeInstruction(params.clothingType);

  const basePrompt = params.userPrompt?.trim() || apparel.defaultPrompt;
  const envText = params.environmentName ? `Environment: ${params.environmentName}.` : '';
  const framingText = params.framing ? `Framing: ${params.framing.replace('_', ' ')}.` : '';

  return `
Create a high-end, award-winning fashion editorial photograph featuring the specified garment worn authentically by ${params.model.name}.

${MODEL_FACE_IDENTITY_LOCK}
Model Details:
- Name: ${params.model.name}
- Gender: ${params.model.gender}
- Ethnicity: ${params.model.ethnicity}
- Height & Stature: ${params.model.height}
- Skin Tone: ${params.model.skinTone}

${GLOBAL_GARMENT_FIDELITY_RULES}

${drapeRules}

## CREATIVE ART DIRECTION & STYLING
- Category: ${apparel.displayName} (${apparel.groupName})
- Direction: ${basePrompt}
- ${envText}
- ${framingText}
- Camera & Aesthetics: 85mm f/1.4 prime lens, tack-sharp focus on fabric weave, cinematic color grading, Vogue Italia editorial lighting.
`.trim();
}
