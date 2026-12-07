export const IST_TIMEZONE = 'Asia/Kolkata';

/**
 * Formats any ISO timestamp, epoch ms, or Date into Indian Standard Time (IST / Asia/Kolkata).
 */
export function formatIST(
  input?: string | number | Date | null,
  options: { includeSeconds?: boolean; includeSuffix?: boolean } = {}
): string {
  const { includeSeconds = true, includeSuffix = true } = options;
  if (!input) return '—';
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return String(input);

  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: includeSeconds ? '2-digit' : undefined,
    hour12: true,
  }).format(date);

  return includeSuffix ? `${parts} IST` : parts;
}

/**
 * Returns YYYY-MM-DD in Indian Standard Time (Asia/Kolkata).
 */
export function nowISTDateString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Returns `DD MMM YYYY, HH:MM AM/PM IST` for display in ledgers & activity logs.
 */
export function nowISTTimestamp(date: Date = new Date()): string {
  return formatIST(date, { includeSeconds: false, includeSuffix: true });
}
