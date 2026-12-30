import handler from '@tanstack/react-start/server-entry';
import { handleGenerationQueueBatch } from './lib/server/core/generation-consumer';
import type { GenerationQueueMessage, QueueBatchHandle } from './lib/server/core/generation-queue';
import { handleMobileApiRequest } from './lib/server/mobile-api';

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://checkout.razorpay.com https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; media-src 'self' data: blob: https:; connect-src 'self' https://*.supabase.co https://generativelanguage.googleapis.com https://api.razorpay.com https://lumberjack.razorpay.com https://challenges.cloudflare.com; frame-src https://api.razorpay.com https://challenges.cloudflare.com; object-src 'none'; frame-ancestors 'none'; base-uri 'self'",
};

export default {
  async fetch(request: Request, env: unknown, ctx: unknown): Promise<Response> {
    const mobileResp = await handleMobileApiRequest(
      request,
      env as { GENERATION_QUEUE?: Parameters<typeof handleMobileApiRequest>[1] extends { GENERATION_QUEUE?: infer Q } ? Q : never }
    );
    const response =
      mobileResp ??
      (await (handler as {
        fetch: (req: Request, e: unknown, c: unknown) => Promise<Response>;
      }).fetch(request, env, ctx));

    const headers = new Headers(response.headers);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
      if (!headers.has(k)) headers.set(k, v);
    }

    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/app') || pathname.startsWith('/admin') || pathname.startsWith('/api/')) {
      headers.set('Cache-Control', 'private, no-store');
    }

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },

  /**
   * Cloudflare Queues consumer entry point (UAT only).
   * Connected to the existing Gemini generation pipeline via `handleGenerationQueueBatch`.
   * NOTE: `POST /api/v1/generate` remains gated at 501 QUEUE_NOT_BOUND until live E2E
   * certification passes.
   */
  async queue(batch: QueueBatchHandle<GenerationQueueMessage>): Promise<void> {
    await handleGenerationQueueBatch(batch);
  },
};
