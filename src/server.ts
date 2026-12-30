import handler from '@tanstack/react-start/server-entry';
import {
  UAT_DLQ_QUEUE,
  processGenerationDlqBatch,
  type GenerationQueueMessage,
  type QueueBatchHandle,
} from './lib/server/core/generation-queue';
import { handleMobileApiRequest } from './lib/server/mobile-api';
import { supabaseRest } from './lib/server/core/supabase-admin';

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
    const mobileResp = await handleMobileApiRequest(request);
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
   * Primary queue remains gated behind end-to-end reliability testing while
   * POST /api/v1/generate returns 501 QUEUE_NOT_BOUND.
   */
  async queue(batch: QueueBatchHandle<GenerationQueueMessage>): Promise<void> {
    if (batch.queue === UAT_DLQ_QUEUE) {
      await processGenerationDlqBatch(batch, {
        store: {
          createOrGet: async () => {
            throw new Error('Not supported in DLQ consumer');
          },
          get: async (jobId) => {
            const res = await supabaseRest<Array<{ payload_json: unknown }>>(
              `generation_jobs?job_id=eq.${encodeURIComponent(jobId)}&select=payload_json&limit=1`
            );
            return (res.data?.[0]?.payload_json as never) ?? null;
          },
          markRunning: async () => null,
          markSucceeded: async () => null,
          markFailed: async (jobId, error) => {
            await supabaseRest(`generation_jobs?job_id=eq.${encodeURIComponent(jobId)}`, {
              method: 'PATCH',
              body: JSON.stringify({ status: 'failed', updated_at: new Date().toISOString() }),
            });
            console.error('[DLQ] Generation job failed:', { jobId, error });
            return null;
          },
        },
        wallet: {
          reserve: async () => ({ ok: false, error: 'Not supported in DLQ consumer' }),
          capture: async () => ({ ok: false, error: 'Not supported in DLQ consumer' }),
          release: async ({ userId, referenceId, idempotencyKey, reason }) => {
            const res = await supabaseRest('rpc/release_wallet_hold', {
              method: 'POST',
              body: JSON.stringify({
                p_user_id: userId,
                p_reference_id: referenceId,
                p_idempotency_key: idempotencyKey,
                p_reason: reason,
              }),
            });
            return { ok: res.ok, error: res.error };
          },
        },
      });
      return;
    }

    // Primary queue consumer stays inert until end-to-end provider wiring is approved.
    for (const msg of batch.messages) {
      console.info('[QUEUE] Primary consumer received message while gated:', {
        queue: batch.queue,
        jobId: msg.body?.jobId,
        attempts: msg.attempts,
      });
      msg.ack();
    }
  },
};
