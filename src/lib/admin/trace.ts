export function createTraceId(): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 18);
  return `tr_${Date.now().toString(36)}_${randomPart}`;
}

export function maskSecret(value?: string | null): string {
  if (!value) return '••••••••';
  const trimmed = value.trim();
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

export function maskEmail(email?: string | null): string {
  if (!email || !email.includes('@')) return '•••@•••';
  const [local, domain] = email.split('@');
  const visibleLocal = local.length <= 2 ? local[0] || '•' : `${local.slice(0, 2)}•••`;
  return `${visibleLocal}@${domain}`;
}

const SENSITIVE_KEY_RE = /(key|secret|token|password|authorization|cookie|signature)/i;

export function redactPayload(input: unknown): unknown {
  if (input === null || input === undefined) return input;
  if (typeof input === 'string') {
    return input
      .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_GEMINI_KEY]')
      .replace(/AQ\.[0-9A-Za-z_-]{20,}/g, '[REDACTED_API_KEY]')
      .replace(/sk-[0-9A-Za-z_-]{20,}/g, '[REDACTED_SECRET_KEY]')
      .replace(/Bearer\s+[0-9A-Za-z._-]+/gi, 'Bearer [REDACTED]');
  }
  if (Array.isArray(input)) {
    return input.map((item) => redactPayload(item));
  }
  if (typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (SENSITIVE_KEY_RE.test(k)) {
        out[k] = typeof v === 'string' ? maskSecret(v) : '[REDACTED]';
      } else {
        out[k] = redactPayload(v);
      }
    }
    return out;
  }
  return input;
}
