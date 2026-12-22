import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { checkRateLimit } from './core/security';
import { verifySupabaseAccessToken } from './core/supabase-admin';
import { consumeWalletCreditsServer, grantWalletCreditsServer } from './wallet';

export type MotionAspectRatio = '9:16' | '4:5' | '1:1' | '16:9';
export type MotionDurationSec = 5 | 10;
export type MotionPresetId =
  | 'turntable_360'
  | 'editorial_walk'
  | 'dolly_zoom'
  | 'fabric_breeze'
  | 'macro_sparkle';

export interface MotionPresetMeta {
  id: MotionPresetId;
  label: string;
  providerLabel: 'Luma Ray 2' | 'Kling Pro' | 'Runway Gen-4 Turbo';
  falEndpoint: string;
  costUsdPerSec: number;
  creditsPer5s: number;
  creditsPer10s: number;
  promptTemplate: string;
}

export const MOTION_PRESETS: Record<MotionPresetId, MotionPresetMeta> = {
  turntable_360: {
    id: 'turntable_360',
    label: '360° Product Orbit',
    providerLabel: 'Luma Ray 2',
    falEndpoint: 'fal-ai/luma-dream-machine/ray-2/image-to-video',
    costUsdPerSec: 0.08,
    creditsPer5s: 8,
    creditsPer10s: 15,
    promptTemplate:
      'Smooth cinematic 360-degree camera orbit around the hero fashion/lifestyle product. Preserve exact product shape, color, texture, logos, and studio lighting reflections. Zero morphing or redesign.',
  },
  editorial_walk: {
    id: 'editorial_walk',
    label: 'On-Model Runway Walk',
    providerLabel: 'Kling Pro',
    falEndpoint: 'fal-ai/kling-video/v1.6/pro/image-to-video',
    costUsdPerSec: 0.1,
    creditsPer5s: 10,
    creditsPer10s: 18,
    promptTemplate:
      'Natural slow-motion editorial fashion walk toward camera. Realistic garment drape physics, natural posture and subtle facial expression. Keep exact garment pattern, color, embroidery, and silhouette locked.',
  },
  dolly_zoom: {
    id: 'dolly_zoom',
    label: 'Slow Dolly Reveal',
    providerLabel: 'Runway Gen-4 Turbo',
    falEndpoint: 'fal-ai/runway/gen-4/turbo',
    costUsdPerSec: 0.05,
    creditsPer5s: 6,
    creditsPer10s: 11,
    promptTemplate:
      'Steady luxury commercial slow dolly push-in reveal focusing on fine material craftsmanship and stitching. Clean natural depth of field, stable horizon, zero distortion.',
  },
  fabric_breeze: {
    id: 'fabric_breeze',
    label: 'Fabric Breeze & Drape',
    providerLabel: 'Kling Pro',
    falEndpoint: 'fal-ai/kling-video/v1.6/pro/image-to-video',
    costUsdPerSec: 0.1,
    creditsPer5s: 10,
    creditsPer10s: 18,
    promptTemplate:
      'Gentle studio wind catches the fabric, creating silky natural flow and soft shimmering light movement while the product and model identity remain completely faithful.',
  },
  macro_sparkle: {
    id: 'macro_sparkle',
    label: 'Macro Light Sweep',
    providerLabel: 'Luma Ray 2',
    falEndpoint: 'fal-ai/luma-dream-machine/ray-2/image-to-video',
    costUsdPerSec: 0.08,
    creditsPer5s: 8,
    creditsPer10s: 15,
    promptTemplate:
      'Ultra-smooth macro studio light sweep gliding across metallic hardware, jewelry facets, glass, or fine embroidery highlights. Crisp specular reflections, luxury commercial pacing.',
  },
};

export function estimateMotionVideoPricing(presetId: MotionPresetId, durationSec: MotionDurationSec) {
  const preset = MOTION_PRESETS[presetId];
  return {
    providerLabel: preset.providerLabel,
    falEndpoint: preset.falEndpoint,
    estimatedCostUsd: Number((preset.costUsdPerSec * durationSec).toFixed(2)),
    creditsRequired: durationSec === 10 ? preset.creditsPer10s : preset.creditsPer5s,
  };
}

const motionVideoInputSchema = z.object({
  accessToken: z.string().min(1),
  sourceImageUrl: z.string().min(1),
  presetId: z.enum([
    'turntable_360',
    'editorial_walk',
    'dolly_zoom',
    'fabric_breeze',
    'macro_sparkle',
  ]),
  aspectRatio: z.enum(['9:16', '4:5', '1:1', '16:9']).default('9:16'),
  durationSec: z.union([z.literal(5), z.literal(10)]).default(5),
  customDirection: z.string().max(300).optional().default(''),
});

/**
 * Submits a real AI Image-to-Video product motion job via fal.ai queue API
 * routing to Luma Ray 2, Kling Pro, or Runway Gen-4 Turbo.
 * Fails closed when FAL_KEY is missing in production; auto-refunds credits on submit error.
 */
export const generateProductMotionVideoServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => motionVideoInputSchema.parse(data))
  .handler(async ({ data }) => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) {
      return { ok: false as const, error: 'Unauthorized: invalid or expired session.' };
    }

    const rate = checkRateLimit(`motion:${verified.id}`, 8, 60_000);
    if (!rate.allowed) {
      return {
        ok: false as const,
        error: `Rate limit exceeded. Retry in ${rate.retryAfterSeconds}s.`,
      };
    }

    const preset = MOTION_PRESETS[data.presetId];
    const pricing = estimateMotionVideoPricing(data.presetId, data.durationSec);
    const falKey = process.env.FAL_KEY?.trim();

    if (!falKey) {
      return {
        ok: false as const,
        configured: false as const,
        error:
          'FAL_KEY is not configured on the server. Add FAL_KEY in Cloudflare Worker secrets to enable real AI motion video generation.',
        pricing,
      };
    }

    const jobId = `MOT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const debit = await consumeWalletCreditsServer({
      userId: verified.id,
      credits: pricing.creditsRequired,
      actionType: 'video_reel',
      referenceId: jobId,
      idempotencyKey: `motion:${jobId}`,
      reason: `AI Motion Video (${preset.label}, ${data.durationSec}s, ${data.aspectRatio})`,
    });

    if (!debit.ok) {
      return {
        ok: false as const,
        configured: true as const,
        error: debit.error || 'Insufficient credits.',
        pricing,
      };
    }

    const prompt = data.customDirection.trim()
      ? `${preset.promptTemplate} Direction: ${data.customDirection.trim()}`
      : preset.promptTemplate;

    try {
      const resp = await fetch(`https://queue.fal.run/${preset.falEndpoint}`, {
        method: 'POST',
        headers: {
          Authorization: `Key ${falKey}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({
          prompt,
          image_url: data.sourceImageUrl,
          aspect_ratio: data.aspectRatio,
          duration: String(data.durationSec),
        }),
      });

      if (!resp.ok) {
        await grantWalletCreditsServer({
          userId: verified.id,
          bucket: 'addon',
          credits: pricing.creditsRequired,
          actionType: 'refund',
          referenceId: jobId,
          idempotencyKey: `motion_refund:${jobId}`,
          reason: `Auto-refund: fal.ai returned HTTP ${resp.status} for ${jobId}`,
        });
        return {
          ok: false as const,
          configured: true as const,
          error: `Video provider rejected request (HTTP ${resp.status}). ${pricing.creditsRequired} Cr refunded.`,
          pricing,
        };
      }

      const json = (await resp.json()) as {
        request_id?: string;
        status_url?: string;
        response_url?: string;
      };

      return {
        ok: true as const,
        configured: true as const,
        jobId,
        requestId: json.request_id || null,
        statusUrl: json.status_url || null,
        responseUrl: json.response_url || null,
        presetId: data.presetId,
        aspectRatio: data.aspectRatio,
        durationSec: data.durationSec,
        creditsCharged: pricing.creditsRequired,
        pricing,
        totalCreditsAfter: debit.totalCreditsAfter,
      };
    } catch (err) {
      await grantWalletCreditsServer({
        userId: verified.id,
        bucket: 'addon',
        credits: pricing.creditsRequired,
        actionType: 'refund',
        referenceId: jobId,
        idempotencyKey: `motion_refund:${jobId}`,
        reason: `Auto-refund: fal.ai error for ${jobId}`,
      });
      return {
        ok: false as const,
        configured: true as const,
        error:
          (err instanceof Error ? err.message : 'Video provider request failed.') +
          ` ${pricing.creditsRequired} Cr refunded.`,
        pricing,
      };
    }
  });

const pollMotionVideoSchema = z.object({
  accessToken: z.string().min(1),
  statusUrl: z.string().url(),
  responseUrl: z.string().url().optional(),
});

function isAllowedFalQueueUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && parsed.hostname === 'queue.fal.run';
  } catch {
    return false;
  }
}

/**
 * Polls an active fal.ai queue job for status and returns the finished MP4 URL once COMPLETED.
 * Strictly validates that queue URLs resolve to https://queue.fal.run to prevent SSRF.
 */
export const pollProductMotionVideoServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => pollMotionVideoSchema.parse(data))
  .handler(async ({ data }) => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) {
      return { ok: false as const, status: 'UNAUTHORIZED' as const, error: 'Unauthorized: invalid or expired session.' };
    }

    if (!isAllowedFalQueueUrl(data.statusUrl) || (data.responseUrl && !isAllowedFalQueueUrl(data.responseUrl))) {
      return { ok: false as const, status: 'INVALID_URL' as const, error: 'Blocked non-fal.ai status URL.' };
    }

    const falKey = process.env.FAL_KEY?.trim();
    if (!falKey) {
      return { ok: false as const, status: 'UNCONFIGURED' as const, error: 'FAL_KEY is not configured on the server.' };
    }

    try {
      const statusResp = await fetch(data.statusUrl, {
        method: 'GET',
        headers: { Authorization: `Key ${falKey}` },
        signal: AbortSignal.timeout(10_000),
      });
      if (!statusResp.ok) {
        return {
          ok: false as const,
          status: 'ERROR' as const,
          error: `fal.ai status check failed (HTTP ${statusResp.status}).`,
        };
      }

      const statusJson = (await statusResp.json()) as {
        status?: 'IN_QUEUE' | 'IN_PROGRESS' | 'COMPLETED' | string;
        response_url?: string;
        error?: string;
      };

      if (statusJson.status !== 'COMPLETED') {
        return {
          ok: true as const,
          status: (statusJson.status || 'IN_PROGRESS') as string,
          videoUrl: null,
        };
      }

      const fetchUrl =
        data.responseUrl ||
        (statusJson.response_url && isAllowedFalQueueUrl(statusJson.response_url)
          ? statusJson.response_url
          : null);

      if (!fetchUrl) {
        return {
          ok: false as const,
          status: 'ERROR' as const,
          error: 'Completed job did not return a valid fal.ai response URL.',
        };
      }

      const resultResp = await fetch(fetchUrl, {
        method: 'GET',
        headers: { Authorization: `Key ${falKey}` },
        signal: AbortSignal.timeout(12_000),
      });
      if (!resultResp.ok) {
        return {
          ok: false as const,
          status: 'ERROR' as const,
          error: `fal.ai result fetch failed (HTTP ${resultResp.status}).`,
        };
      }

      const resultJson = (await resultResp.json()) as {
        video?: { url?: string };
        output?: { url?: string };
      };
      const videoUrl = resultJson.video?.url || resultJson.output?.url || null;

      return {
        ok: true as const,
        status: 'COMPLETED' as const,
        videoUrl,
      };
    } catch (err) {
      return {
        ok: false as const,
        status: 'ERROR' as const,
        error: err instanceof Error ? err.message : 'Status poll failed.',
      };
    }
  });
