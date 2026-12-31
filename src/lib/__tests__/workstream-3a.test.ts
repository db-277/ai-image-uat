import { describe, expect, it, vi } from 'vitest';
import {
  mobileGenerateSchema,
  validateCatalogSelections,
} from '../contracts/mobile-generation';
import { computeGenerationPayloadFingerprint } from '../server/core/generation-queue';
import {
  validateCanonicalStoragePath,
  verifyOwnedStorageObject,
} from '../server/core/storage-guard';

const USER_A = '4f52ffa0-733e-4ed4-b58a-d1f942ae0589';
const USER_B = '11111111-2222-4333-8444-555555555555';

const VALID_PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

describe('Workstream 3A — Shared Contract, Storage Guard & Fingerprint', () => {
  it('1. Keeps legacy minimal API payload backward-compatible', () => {
    const parsed = mobileGenerateSchema.safeParse({
      prompt: 'Minimalist ivory silk blouse',
      resolution: '1K',
      idempotencyKey: 'idem-legacy-1234',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.autoPromptMode).toBe(false);
      expect(parsed.data.aspectRatio).toBe('3:4');
      expect(parsed.data.category).toBe('Apparel');
      expect(parsed.data.gender).toBe('Women');
    }
  });

  it('2. Requires garmentDescription >= 5 chars in Auto-Prompt mode', () => {
    const missing = mobileGenerateSchema.safeParse({
      autoPromptMode: true,
      idempotencyKey: 'idem-auto-1234',
    });
    expect(missing.success).toBe(false);

    const tooShort = mobileGenerateSchema.safeParse({
      autoPromptMode: true,
      garmentDescription: 'red',
      idempotencyKey: 'idem-auto-1234',
    });
    expect(tooShort.success).toBe(false);

    const valid = mobileGenerateSchema.safeParse({
      autoPromptMode: true,
      garmentDescription: 'Ivory Kanchipuram silk saree with gold zari border',
      oneLineComment: 'Soft morning courtyard editorial light',
      idempotencyKey: 'idem-auto-1234',
    });
    expect(valid.success).toBe(true);
  });

  it('3. Rejects referenceMatchMode without referenceImagePath', () => {
    const res = mobileGenerateSchema.safeParse({
      prompt: 'Editorial wool coat shoot',
      referenceMatchMode: 'pose',
    });
    expect(res.success).toBe(false);
  });

  it('4. Validates casting model and backdrop strictly against authoritative catalog', () => {
    expect(
      validateCatalogSelections({
        castingModelId: 'priya-sharma',
        backdrop: 'travertine-editorial',
      })
    ).toEqual({ ok: true });

    const badModel = validateCatalogSelections({ castingModelId: 'invented-model-xyz' });
    expect(badModel.ok).toBe(false);

    const badBackdrop = validateCatalogSelections({ backdrop: 'random-free-text' });
    expect(badBackdrop.ok).toBe(false);
  });

  it('5. Rejects traversal, encoded, multi-segment, and cross-user storage paths', () => {
    expect(validateCanonicalStoragePath(`${USER_A}/garment_1.png`, USER_A)).toEqual({
      ok: true,
      normalizedPath: `${USER_A}/garment_1.png`,
    });

    // Cross-user -> 403
    const crossUser = validateCanonicalStoragePath(`${USER_B}/garment_1.png`, USER_A);
    expect(crossUser.ok).toBe(false);
    if (!crossUser.ok) expect(crossUser.status).toBe(403);

    // Traversal / encoded / query / fragment / backslash -> 400
    for (const bad of [
      `../${USER_A}/garment_1.png`,
      `${USER_A}%2f..%2f${USER_B}/secret.png`,
      `${USER_A}/garment_1.png?token=abc`,
      `${USER_A}/garment_1.png#frag`,
      `${USER_A}\\garment_1.png`,
      `/${USER_A}/garment_1.png`,
      `${USER_A}/sub/garment_1.png`,
      `not-a-uuid/garment_1.png`,
    ]) {
      const check = validateCanonicalStoragePath(bad, USER_A);
      expect(check.ok).toBe(false);
      if (!check.ok) expect(check.status).toBe(400);
    }
  });

  it('6. Rejects spoofed MIME / invalid magic bytes and missing storage objects', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://xdldpicqbirzbtzsvgec.supabase.co');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test.sig');

    // Spoofed PNG (contains plain text bytes)
    const spoofed = await verifyOwnedStorageObject({
      bucket: 'garments',
      objectPath: `${USER_A}/spoof.png`,
      userId: USER_A,
      fetchImpl: async () =>
        new Response('not a real png file', {
          status: 200,
          headers: { 'content-type': 'image/png' },
        }),
    });
    expect(spoofed.ok).toBe(false);
    if (!spoofed.ok) expect(spoofed.code).toBe('INVALID_IMAGE_BYTES');

    // Missing object (404)
    const missing = await verifyOwnedStorageObject({
      bucket: 'garments',
      objectPath: `${USER_A}/missing.png`,
      userId: USER_A,
      fetchImpl: async () => new Response('not found', { status: 404 }),
    });
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.code).toBe('IMAGE_NOT_FOUND');

    // Valid PNG magic bytes
    const valid = await verifyOwnedStorageObject({
      bucket: 'garments',
      objectPath: `${USER_A}/valid.png`,
      userId: USER_A,
      fetchImpl: async () =>
        new Response(VALID_PNG_BYTES, {
          status: 200,
          headers: { 'content-type': 'image/png' },
        }),
    });
    expect(valid.ok).toBe(true);

    vi.unstubAllEnvs();
  });

  it('7. Fingerprints all 14 canonical generation-affecting fields deterministically', async () => {
    const base = {
      prompt: 'Editorial shoot',
      modelId: 'gemini-nano-banana-3',
      resolution: '1K' as '1K' | '2K' | '4K',
      aspectRatio: '3:4',
      autoPromptMode: false,
      garmentDescription: 'Ivory silk blouse',
      oneLineComment: 'Soft daylight',
      garmentImagePath: `${USER_A}/g1.png`,
      referenceImagePath: `${USER_A}/r1.png`,
      referenceMatchMode: 'pose',
      castingModelId: 'priya-sharma',
      backdrop: 'travertine-editorial',
      category: 'Apparel',
      gender: 'Women',
    };

    const hBase = await computeGenerationPayloadFingerprint(base);
    const hNorm = await computeGenerationPayloadFingerprint({
      ...base,
      prompt: '  Editorial   shoot  ',
      garmentDescription: '  Ivory  silk blouse ',
    });
    expect(hBase).toBe(hNorm);

    // Changing ANY single generation-affecting field changes the hash
    const mutations: Array<Partial<typeof base>> = [
      { resolution: '4K' },
      { aspectRatio: '4:5' },
      { autoPromptMode: true },
      { garmentDescription: 'Black linen kurta' },
      { oneLineComment: 'Dramatic rim light' },
      { garmentImagePath: `${USER_A}/g2.png` },
      { referenceImagePath: `${USER_A}/r2.png` },
      { referenceMatchMode: 'lighting' },
      { castingModelId: 'ananya-roy' },
      { backdrop: 'charcoal-editorial' },
      { category: 'Couture' },
      { gender: 'Men' },
    ];

    for (const patch of mutations) {
      const hMut = await computeGenerationPayloadFingerprint({ ...base, ...patch });
      expect(hMut).not.toBe(hBase);
    }
  });
});
