/**
 * Backend Prompt Intelligence Engine (Auto-Prompt Mode).
 * Observes a user's one-line comment, compulsory garment description, and optional
 * reference photo, simplifies them into a structured studio photography prompt,
 * and enforces strict non-overwrite garment & reference isolation rules.
 */

export type ReferenceMatchMode = 'background' | 'pose' | 'lighting' | 'background_and_pose';

export interface AutoPromptInput {
  oneLineComment: string;
  garmentDescription: string;
  category: string;
  modelName: string;
  gender: string;
  modelTag?: string;
  modelBuild?: string;
  backdrop: string;
  aspectRatio: string;
  resolution?: '1K' | '2K' | '4K';
  extraPiecesSummary?: string;
  referenceMatchMode?: ReferenceMatchMode;
  hasReferenceImage: boolean;
  garmentImage?: { mimeType: string; data: string };
  referenceImage?: { mimeType: string; data: string };
}

export interface CompiledIntelligentPrompt {
  finalPrompt: string;
  source: 'gemini-flash' | 'deterministic';
  garmentLockSummary: string;
  referenceDirective: string;
  learnedSignals: string[];
}

export function buildReferenceIsolationDirective(
  mode: ReferenceMatchMode,
  hasReferenceImage: boolean
): string {
  if (!hasReferenceImage) {
    return '';
  }
  switch (mode) {
    case 'pose':
      return 'REFERENCE PHOTO ISOLATION (POSE ONLY): Copy ONLY the body posture, stance, head tilt, hand placement, and camera framing from the REFERENCE PHOTO. Strictly IGNORE the reference photo clothing, fabric, colors, print, and background.';
    case 'lighting':
      return 'REFERENCE PHOTO ISOLATION (LIGHTING ONLY): Copy ONLY the light direction, shadow hardness, color temperature, and tonal mood from the REFERENCE PHOTO. Strictly IGNORE the reference photo clothing, pose, face, and background.';
    case 'background_and_pose':
      return 'REFERENCE PHOTO ISOLATION (BACKGROUND + POSE ONLY): Copy ONLY the setting/background environment and the body posture/framing from the REFERENCE PHOTO. Strictly DO NOT copy or overwrite with the reference photo clothing, fabric, pattern, or colors.';
    case 'background':
    default:
      return 'REFERENCE PHOTO ISOLATION (BACKGROUND ONLY): Copy ONLY the background environment, architecture, surface textures, props, and ambient depth from the REFERENCE PHOTO. Strictly DO NOT copy the reference person, face, pose, or clothing.';
  }
}

export function buildDeterministicIntelligentPrompt(
  input: AutoPromptInput
): CompiledIntelligentPrompt {
  const garmentDesc = input.garmentDescription.trim();
  const comment = input.oneLineComment.trim();
  const matchMode: ReferenceMatchMode = input.referenceMatchMode || 'background';

  if (garmentDesc.length < 5) {
    throw new Error(
      'Garment description is required in Auto-Prompt mode (at least 5 characters) so the uploaded garment stays accurate.'
    );
  }

  const garmentLockSummary = `LOCKED GARMENT (IMMUTABLE): ${garmentDesc} (${input.category}). Preserve exact color, fabric texture, weave, embroidery, print, neckline, sleeves, seams, buttons, and silhouette from the uploaded garment photo with zero redesign or replacement.`;
  const referenceDirective = buildReferenceIsolationDirective(
    matchMode,
    input.hasReferenceImage
  );

  const settingLine = input.hasReferenceImage && (matchMode === 'background' || matchMode === 'background_and_pose')
    ? 'Match the environment and background architecture strictly from the provided REFERENCE PHOTO.'
    : `Setting & Backdrop: ${input.backdrop}.`;

  const directionLine = comment
    ? `Creative Direction (from user comment): ${comment}. Translate into crisp editorial fashion photography with authentic natural lighting, balanced exposure, sharp garment focus, and believable floor contact shadows.`
    : 'Creative Direction: Clean editorial fashion catalog photoshoot with crisp studio daylight, true-to-life color rendition, sharp garment focus, and natural skin texture.';

  const modelLine = [
    `Subject: ${input.modelName} (${input.gender})`,
    input.modelTag ? `style: ${input.modelTag}` : '',
    input.modelBuild ? `build: ${input.modelBuild}` : '',
  ]
    .filter(Boolean)
    .join(', ');

  const learnedSignals: string[] = [
    `Garment lock: ${garmentDesc.slice(0, 80)}`,
    comment ? `Direction: ${comment.slice(0, 80)}` : 'Direction: Editorial default',
    input.hasReferenceImage ? `Reference match: ${matchMode.replace(/_/g, ' ')} (no garment overwrite)` : 'Reference: none',
  ];

  const extraPiecesLine = input.extraPiecesSummary?.trim()
    ? `Additional Outfit Pieces to Include: ${input.extraPiecesSummary.trim()}.`
    : '';
  const resolutionLabel = input.resolution || '2K';

  const finalPrompt = [
    'High-resolution commercial fashion photography.',
    garmentLockSummary,
    extraPiecesLine,
    modelLine + '.',
    settingLine,
    directionLine,
    referenceDirective,
    `Framing & Output: ${input.aspectRatio} aspect ratio at ${resolutionLabel} resolution, tack-sharp textile detail, realistic drape physics, natural depth of field, zero watermarks, zero text overlays, zero extra accessories that obscure the garment.`,
  ]
    .filter(Boolean)
    .join('\n\n');

  return {
    finalPrompt,
    source: 'deterministic',
    garmentLockSummary,
    referenceDirective,
    learnedSignals,
  };
}

/**
 * Observes the user's inputs (and optional garment/reference images via Gemini Flash)
 * to simplify and produce a high-precision provider-ready prompt.
 * Falls back cleanly to deterministic compilation when GEMINI_API_KEY is unset or unavailable.
 */
export async function compileIntelligentPrompt(
  input: AutoPromptInput
): Promise<CompiledIntelligentPrompt> {
  const baseline = buildDeterministicIntelligentPrompt(input);
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiKey) {
    return baseline;
  }

  const matchMode: ReferenceMatchMode = input.referenceMatchMode || 'background';

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

  if (input.garmentImage) {
    parts.push({ text: 'PRIMARY GARMENT PHOTO (IMMUTABLE SOURCE OF TRUTH FOR CLOTHING):' });
    parts.push({
      inlineData: { mimeType: input.garmentImage.mimeType, data: input.garmentImage.data },
    });
  }

  if (input.hasReferenceImage && input.referenceImage) {
    parts.push({
      text: `SECONDARY REFERENCE PHOTO (MATCH ONLY ${matchMode.replace(/_/g, ' ').toUpperCase()} — NEVER COPY CLOTHING):`,
    });
    parts.push({
      inlineData: { mimeType: input.referenceImage.mimeType, data: input.referenceImage.data },
    });
  }

  parts.push({
    text: [
      'You are ATELIER Prompt Intelligence Engine. Simplify the user input into one precise, unambiguous fashion-photoshoot prompt for an image generation model.',
      `Mandatory garment description from user: "${input.garmentDescription.trim()}" (${input.category}).`,
      `User one-line comment: "${input.oneLineComment.trim() || 'Clean editorial lookbook shot'}".`,
      `Model: ${input.modelName} (${input.gender}${input.modelBuild ? `, ${input.modelBuild}` : ''}).`,
      input.extraPiecesSummary?.trim()
        ? `Additional outfit pieces: ${input.extraPiecesSummary.trim()}.`
        : '',
      `Output format: ${input.aspectRatio} aspect ratio, ${input.resolution || '2K'} resolution.`,
      input.hasReferenceImage
        ? `Reference photo attached. Match mode: ${matchMode}. Describe ONLY the matched ${matchMode.replace(/_/g, ' ')} attributes cleanly — strictly forbid copying the clothing/garment from the reference photo.`
        : `Backdrop: ${input.backdrop}.`,
      'Return strict JSON with keys:',
      '- "simplifiedPrompt": concise 90-140 word photography prompt describing garment fidelity, subject, setting, lighting, camera lens, pose, and composition.',
      '- "learnedSignals": array of 3-5 short bullet strings summarizing what you extracted and simplified.',
    ].join('\n'),
  });

  try {
    const resp = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': geminiKey,
        },
        signal: AbortSignal.timeout(6000),
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 500,
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    if (!resp.ok) return baseline;

    const json = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(rawText) as {
      simplifiedPrompt?: unknown;
      learnedSignals?: unknown;
    };

    const simplified =
      typeof parsed.simplifiedPrompt === 'string' ? parsed.simplifiedPrompt.trim() : '';
    if (!simplified) return baseline;

    const signals = Array.isArray(parsed.learnedSignals)
      ? parsed.learnedSignals.filter((s): s is string => typeof s === 'string').slice(0, 5)
      : baseline.learnedSignals;

    // Always append immutable garment lock & reference isolation footer
    const finalPrompt = [
      simplified,
      baseline.garmentLockSummary,
      baseline.referenceDirective,
    ]
      .filter(Boolean)
      .join('\n\n');

    return {
      finalPrompt,
      source: 'gemini-flash',
      garmentLockSummary: baseline.garmentLockSummary,
      referenceDirective: baseline.referenceDirective,
      learnedSignals: signals.length > 0 ? signals : baseline.learnedSignals,
    };
  } catch {
    return baseline;
  }
}
