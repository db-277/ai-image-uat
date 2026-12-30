#!/usr/bin/env node
/* global process, console, fetch */
/**
 * ATELIER Phase 2B — Local Authenticated UAT API Certification Runner
 *
 * Security rules:
 * - Reads UAT_TOKEN strictly from process.env (never prints or logs tokens).
 * - Targets UAT Worker only (https://ai-image-uat.work-db27.workers.dev).
 * - Outputs redacted HTTP statuses, codes, job IDs, and trace IDs only.
 *
 * Usage:
 *   export UAT_TOKEN="<fresh Turnstile-issued UAT access token>"
 *   node scripts/certify-uat-phase2b.mjs
 */

const BASE_URL = (process.env.UAT_BASE_URL || 'https://ai-image-uat.work-db27.workers.dev').replace(/\/$/, '');
const TOKEN = (process.env.UAT_TOKEN || '').trim();

if (!TOKEN || TOKEN.length < 20) {
  console.error('Missing UAT_TOKEN env var. Export a fresh UAT access token in your local shell (do NOT commit or paste it in chat).');
  process.exit(1);
}

async function call(label, method, path, body, headers = {}, includeAuth = true) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(includeAuth ? { Authorization: `Bearer ${TOKEN}` } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json().catch(() => ({}));
  const summary = {
    test: label,
    status: res.status,
    ok: json.ok,
    code: json.code ?? null,
    jobId: json.jobId ?? json.existingJobId ?? null,
    deduplicated: json.deduplicated ?? null,
    traceId: json.traceId ?? null,
  };
  console.log(JSON.stringify(summary));
  return { status: res.status, json };
}

async function main() {
  const runId = Date.now().toString(36);
  const sharedKey = `cert-2b-${runId}`;

  // 1. Missing bearer token -> 401
  await call('missing_bearer', 'POST', '/api/v1/generate', { prompt: 'Test' }, {}, false);

  // 2. Invalid bearer token -> 401
  await call(
    'invalid_bearer',
    'POST',
    '/api/v1/generate',
    { prompt: 'Test' },
    { Authorization: 'Bearer invalid.jwt.token.for.cert' },
    false
  );

  // 3. Invalid payload -> 400
  await call('invalid_payload', 'POST', '/api/v1/generate', { prompt: 'x', resolution: '8K' });

  // 4. Missing idempotency key -> 400
  await call('missing_idempotency_key', 'POST', '/api/v1/generate', {
    prompt: 'Minimalist ivory silk blouse catalog photo',
    resolution: '1K',
  });

  // 5. Valid request -> 202
  const validPayload = {
    prompt: 'Minimalist ivory silk blouse on warm travertine studio backdrop',
    resolution: '1K',
    idempotencyKey: sharedKey,
  };
  const first = await call('valid_request', 'POST', '/api/v1/generate', validPayload);

  // 6. Repeated identical request -> 202 deduplicated: true
  await call('repeated_identical', 'POST', '/api/v1/generate', validPayload);

  // 7a. Same key + different prompt -> 409 IDEMPOTENCY_CONFLICT
  await call('idempotency_conflict_prompt', 'POST', '/api/v1/generate', {
    ...validPayload,
    prompt: 'Completely different linen kurta studio shoot',
  });

  // 7b. Same key + different resolution -> 409 IDEMPOTENCY_CONFLICT
  await call('idempotency_conflict_resolution', 'POST', '/api/v1/generate', {
    ...validPayload,
    resolution: '4K',
  });

  // 8. Concurrent identical requests -> 1 created / 1 deduplicated
  const concKey = `cert-conc-${runId}`;
  const concPayload = {
    prompt: 'Tailored charcoal wool blazer studio portrait',
    resolution: '1K',
    idempotencyKey: concKey,
  };
  await Promise.all([
    call('concurrent_a', 'POST', '/api/v1/generate', concPayload),
    call('concurrent_b', 'POST', '/api/v1/generate', concPayload),
  ]);

  // 9. Poll status if first job created
  if (first.json?.jobId) {
    await call('poll_status', 'GET', `/api/v1/generations/${encodeURIComponent(first.json.jobId)}`);
  }

  // 10. Check Creations list
  const list = await call('list_creations', 'GET', '/api/v1/generations?limit=5&offset=0');
  console.log(JSON.stringify({ test: 'creations_count', count: list.json?.items?.length ?? 0 }));
}

main().catch((err) => {
  console.error('Certification script error:', err?.message || err);
  process.exit(1);
});
