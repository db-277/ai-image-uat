export type ProviderStatus = 'verified' | 'degraded' | 'unavailable';

export interface ProviderResult<T> {
  provider: string;
  status: ProviderStatus;
  data: T | null;
  fetchedAt: string;
  latencyMs: number;
  estimatedCostInr: number;
  error?: string;
}

export interface EvidenceClaim {
  claim: string;
  claimType: 'verified' | 'estimate' | 'hypothesis';
  source: string;
  fetchedAt: string;
}

/**
 * Strips prompt-injection patterns and normalizes untrusted external HTML/text
 * before passing into any LLM prompt.
 */
export function sanitizeUntrustedText(raw: string, maxLen = 400): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/(?:ignore\s+previous\s+instructions|system\s*:|assistant\s*:|<\|.*?\|>)/gi, '[redacted]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Emits structured JSON operational logs for latency, provider health, and cost tracking.
 */
export function logStructuredEvent(event: {
  requestId: string;
  userId?: string;
  action: string;
  provider: string;
  status: string;
  latencyMs: number;
  estimatedCostInr?: number;
  detail?: string;
}): void {
  console.info(
    JSON.stringify({
      ts: new Date().toISOString(),
      service: 'atelier-market-engine',
      ...event,
    })
  );
}
