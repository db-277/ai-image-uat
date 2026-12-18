import { sanitizeUntrustedText, type ProviderResult } from './types';

export interface GeminiMediaInspection {
  garmentType: string;
  colorPalette: string;
  fabricAndCraft: string;
  occasionVibe: string;
}

/**
 * Inspects an attached image Data URL via Gemini 2.5 Flash Vision to extract garment DNA.
 */
export async function inspectMediaWithGemini(imageDataUrl?: string): Promise<ProviderResult<GeminiMediaInspection>> {
  const start = Date.now();
  const now = new Date().toISOString();
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey || !imageDataUrl?.startsWith('data:image/')) {
    return {
      provider: 'gemini_vision',
      status: 'unavailable',
      data: null,
      fetchedAt: now,
      latencyMs: 0,
      estimatedCostInr: 0,
      error: !apiKey ? 'GEMINI_API_KEY not configured' : 'No image data URL provided',
    };
  }

  const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    return {
      provider: 'gemini_vision',
      status: 'degraded',
      data: null,
      fetchedAt: now,
      latencyMs: 0,
      estimatedCostInr: 0,
      error: 'Unsupported image encoding',
    };
  }

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { inlineData: { mimeType: match[1], data: match[2] } },
                {
                  text: 'Inspect this fashion garment image and return ONLY valid JSON: {"garmentType":"...","colorPalette":"...","fabricAndCraft":"...","occasionVibe":"..."}',
                },
              ],
            },
          ],
          generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
        }),
        signal: AbortSignal.timeout(10000),
      }
    );
    if (!resp.ok) {
      return {
        provider: 'gemini_vision',
        status: 'degraded',
        data: null,
        fetchedAt: now,
        latencyMs: Date.now() - start,
        estimatedCostInr: 0,
        error: `HTTP ${resp.status}`,
      };
    }

    const json = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const raw = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) throw new Error('Empty vision response');
    const parsed = JSON.parse(raw) as Partial<GeminiMediaInspection>;
    return {
      provider: 'gemini_vision',
      status: 'verified',
      data: {
        garmentType: sanitizeUntrustedText(parsed.garmentType || 'Fashion garment', 80),
        colorPalette: sanitizeUntrustedText(parsed.colorPalette || 'Natural studio tones', 80),
        fabricAndCraft: sanitizeUntrustedText(parsed.fabricAndCraft || 'Tailored textile finish', 100),
        occasionVibe: sanitizeUntrustedText(parsed.occasionVibe || 'Editorial D2C look', 80),
      },
      fetchedAt: now,
      latencyMs: Date.now() - start,
      estimatedCostInr: 0.18,
    };
  } catch (err) {
    return {
      provider: 'gemini_vision',
      status: 'degraded',
      data: null,
      fetchedAt: now,
      latencyMs: Date.now() - start,
      estimatedCostInr: 0,
      error: err instanceof Error ? err.message : 'Vision inspection failed',
    };
  }
}
