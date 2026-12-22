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
  pollProductMotionVideoServerFn,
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

  it('blocks non-fal.ai SSRF URLs and returns videoUrl whenCOMPLETED', async () => {
    vi.spyOn(supabaseAdmin, 'verifySupabaseAccessToken').mockResolvedValue({
      id: 'user-1',
      email: 'u@example.com',
    });
    process.env.FAL_KEY = 'test-fal-key';

    const ssrf = await pollProductMotionVideoServerFn({
      data: {
        accessToken: 'good-token',
        statusUrl: 'https://evil.internal/metadata',
      },
    });
    expect(ssrf.ok).toBe(false);
    expect(ssrf.status).toBe('INVALID_URL');

    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status: 'COMPLETED',
          response_url: 'https://queue.fal.run/fal-ai/luma/requests/req-1',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ video: { url: 'https://fal.media/files/out.mp4' } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const done = await pollProductMotionVideoServerFn({
      data: {
        accessToken: 'good-token',
        statusUrl: 'https://queue.fal.run/fal-ai/luma/requests/req-1/status',
      },
    });
    expect(done.ok).toBe(true);
    expect(done.status).toBe('COMPLETED');
    if (done.ok && done.status === 'COMPLETED') {
      expect(done.videoUrl).toBe('https://fal.media/files/out.mp4');
    }
  });
});
