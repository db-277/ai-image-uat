import type { BrandProfileRecord } from './brand';

export interface SafetyFlag {
  code: 'BANNED_WORD' | 'UNVERIFIED_OFFER' | 'CAPTION_LENGTH' | 'AI_DISCLOSURE';
  severity: 'error' | 'warning' | 'info';
  message: string;
}

export interface SafetyCheckResult {
  passed: boolean;
  aiDisclosureLabel: string;
  flags: SafetyFlag[];
}

export const DEFAULT_AI_DISCLOSURE_LABEL =
  'AI-generated model · Synthetic visual created with ATELIER';

/**
 * Zero-cost deterministic compliance & brand guardrail check before owner approval.
 */
export function runContentSafetyChecks(params: {
  caption: string;
  cta: string;
  brand?: Partial<BrandProfileRecord> | null;
}): SafetyCheckResult {
  const flags: SafetyFlag[] = [];
  const combined = `${params.caption}\n${params.cta}`;
  const lower = combined.toLowerCase();

  // 1. Banned words check
  const bannedList = (params.brand?.bannedWords || '')
    .split(',')
    .map((w) => w.trim().toLowerCase())
    .filter(Boolean);
  for (const word of bannedList) {
    if (lower.includes(word)) {
      flags.push({
        code: 'BANNED_WORD',
        severity: 'error',
        message: `Contains banned brand term: "${word}". Remove before approving.`,
      });
    }
  }

  // 2. Unverified discount / offer hallucination check
  const hasPromoClaim = /(\b\d{1,2}%\s*off\b|\bfree shipping\b|\bbuy\s*1\s*get\s*1\b|\bflat\s*₹?\d+\s*off\b)/i.test(
    combined
  );
  if (hasPromoClaim) {
    const locked = (params.brand?.lockedOffers || '').trim().toLowerCase();
    const matchFound =
      locked.length > 0 &&
      locked
        .split(/[,;\n]/)
        .map((o) => o.trim())
        .filter(Boolean)
        .some((offer) => lower.includes(offer));
    if (!matchFound) {
      flags.push({
        code: 'UNVERIFIED_OFFER',
        severity: 'warning',
        message:
          'Contains a discount/shipping claim not listed in Brand Profile Locked Offers. Verify before publishing.',
      });
    }
  }

  // 3. Channel caption length check (Instagram max 2,200 chars)
  if (params.caption.length > 2200) {
    flags.push({
      code: 'CAPTION_LENGTH',
      severity: 'warning',
      message: `Caption (${params.caption.length} chars) exceeds Instagram 2,200-character limit.`,
    });
  }

  // 4. AI-generated model disclosure (India IT Rules 2026 / NY & EU AI Act 2026)
  const disclosureEnabled = params.brand?.aiDisclosureEnabled ?? true;
  const aiDisclosureLabel = disclosureEnabled ? DEFAULT_AI_DISCLOSURE_LABEL : '';
  if (disclosureEnabled) {
    flags.push({
      code: 'AI_DISCLOSURE',
      severity: 'info',
      message: `Mandatory export/ad disclosure attached: "${aiDisclosureLabel}".`,
    });
  }

  const hasError = flags.some((f) => f.severity === 'error');
  return {
    passed: !hasError,
    aiDisclosureLabel,
    flags,
  };
}
