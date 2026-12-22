import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => {
    let validatorFn = (d: unknown) => d;
    const builder = {
      validator(fn: (d: unknown) => unknown) {
        validatorFn = fn;
        return builder;
      },
      handler(fn: (ctx: { data: unknown }) => unknown) {
        return async (ctx: { data: unknown }) => fn({ data: validatorFn(ctx.data) });
      },
    };
    return builder;
  },
}));

import * as supabaseAdmin from '../server/core/supabase-admin';
import {
  estimateMotionVideoPricing,
  generateProductMotionVideoServerFn,
  MOTION_PRESETS,
} from '../server/video-motion';

describe('fal.ai Product Motion Video Gateway (Option 3)', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('routes presets to Luma Ray 2, Kling Pro, and Runway Gen-4 Turbo with accurate pricing', () => {
    expect(MOTION_PRESETS.turntable_360.providerLabel).toBe('Luma Ray 2');
    expect(MOTION_PRESETS.editorial_walk.providerLabel).toBe('Kling Pro');
    expect(MOTION_PRESETS.dolly_zoom.providerLabel).toBe('Runway Gen-4 Turbo');

    expect(estimateMotionVideoPricing('turntable_360', 5)).toMatchObject({
      estimatedCostUsd: 0.4,
      creditsRequired: 8,
    });
    expect(estimateMotionVideoPricing('dolly_zoom', 10)).toMatchObject({
      estimatedCostUsd: 0.5,
      creditsRequired: 11,
    });
  });

  it('fails closed when accessToken is invalid or FAL_KEY is missing', async () => {
    vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValue(null);
    const unauth = await generateProductMotionVideoServerFn({
      data: {
        accessToken: 'bad-token',
        sourceImageUrl: 'https://example.com/bag.jpg',
        presetId: 'turntable_360',
        aspectRatio: '1:1',
        durationSec: 5,
      },
    });
    expect(unauth.ok).toBe(false);
    expect(unauth.error).toMatch(/Unauthorized/i);

    vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValue({
      id: 'user-1',
      email: 'u@example.com',
    });
    delete process.env.FAL_KEY;
    const noKey = await generateProductMotionVideoServerFn({
      data: {
        accessToken: 'good-token',
        sourceImageUrl: 'https://example.com/bag.jpg',
        presetId: 'macro_sparkle',
        aspectRatio: '4:5',
        durationSec: 5,
      },
    });
    expect(noKey.ok).toBe(false);
    expect(noKey.error).toMatch(/FAL_KEY is not configured/i);
  });
});
