import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildDeterministicIntelligentPrompt,
  buildReferenceIsolationDirective,
  compileIntelligentPrompt,
} from '../server/prompt-intelligence';

describe('Prompt Intelligence Engine (Auto-Prompt Mode)', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('requires a compulsory garment description (>= 5 chars) to prevent errors', () => {
    expect(() =>
      buildDeterministicIntelligentPrompt({
        oneLineComment: 'Sunset street shot',
        garmentDescription: '',
        category: 'Saree',
        modelName: 'Ananya Sharma',
        gender: 'Women',
        backdrop: 'Parisian Street',
        aspectRatio: '3:4',
        hasReferenceImage: false,
      })
    ).toThrow(/Garment description is required/i);

    expect(() =>
      buildDeterministicIntelligentPrompt({
        oneLineComment: 'Sunset street shot',
        garmentDescription: 'Red',
        category: 'Saree',
        modelName: 'Ananya Sharma',
        gender: 'Women',
        backdrop: 'Parisian Street',
        aspectRatio: '3:4',
        hasReferenceImage: false,
      })
    ).toThrow(/Garment description is required/i);
  });

  it('produces strict non-overwrite reference isolation directives for every match mode', () => {
    expect(buildReferenceIsolationDirective('background', false)).toBe('');

    const bg = buildReferenceIsolationDirective('background', true);
    expect(bg).toMatch(/BACKGROUND ONLY/i);
    expect(bg).toMatch(/DO NOT copy/i);

    const pose = buildReferenceIsolationDirective('pose', true);
    expect(pose).toMatch(/POSE ONLY/i);
    expect(pose).toMatch(/IGNORE the reference photo clothing/i);

    const lighting = buildReferenceIsolationDirective('lighting', true);
    expect(lighting).toMatch(/LIGHTING ONLY/i);
    expect(lighting).toMatch(/IGNORE the reference photo clothing/i);

    const both = buildReferenceIsolationDirective('background_and_pose', true);
    expect(both).toMatch(/BACKGROUND \+ POSE ONLY/i);
    expect(both).toMatch(/DO NOT copy or overwrite/i);
  });

  it('falls back deterministically when GEMINI_API_KEY is unset and preserves garment lock', async () => {
    delete process.env.GEMINI_API_KEY;
    const result = await compileIntelligentPrompt({
      oneLineComment: 'Golden hour terrace in Milan, relaxed stride',
      garmentDescription: 'Emerald green Banarasi silk saree with gold zari border',
      category: 'Saree',
      modelName: 'Ananya Sharma',
      gender: 'Women',
      backdrop: 'Courtyard Cafe',
      aspectRatio: '3:4',
      referenceMatchMode: 'background_and_pose',
      hasReferenceImage: true,
    });

    expect(result.source).toBe('deterministic');
    expect(result.finalPrompt).toContain('LOCKED GARMENT (IMMUTABLE)');
    expect(result.finalPrompt).toContain('Emerald green Banarasi silk saree');
    expect(result.finalPrompt).toContain('BACKGROUND + POSE ONLY');
    expect(result.learnedSignals.length).toBeGreaterThanOrEqual(3);
  });

  it('uses Gemini Flash simplification when configured and always appends garment lock & reference isolation', async () => {
    process.env.GEMINI_API_KEY = 'test-gemini-key';
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      simplifiedPrompt: 'Editorial 85mm full-length shot in warm Milanese twilight.',
                      learnedSignals: ['Locked emerald silk drape', 'Matched twilight cafe mood'],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const result = await compileIntelligentPrompt({
      oneLineComment: 'Milan evening cafe vibe',
      garmentDescription: 'Emerald silk evening gown with pleated waist',
      category: 'Gown',
      modelName: 'Elena Vance',
      gender: 'Women',
      backdrop: 'Courtyard Cafe',
      aspectRatio: '4:5',
      referenceMatchMode: 'background',
      hasReferenceImage: true,
    });

    expect(result.source).toBe('gemini-flash');
    expect(result.finalPrompt).toContain('Editorial 85mm full-length shot');
    expect(result.finalPrompt).toContain('LOCKED GARMENT (IMMUTABLE)');
    expect(result.finalPrompt).toContain('REFERENCE PHOTO ISOLATION (BACKGROUND ONLY)');
    expect(result.learnedSignals).toEqual([
      'Locked emerald silk drape',
      'Matched twilight cafe mood',
    ]);
  });
});
