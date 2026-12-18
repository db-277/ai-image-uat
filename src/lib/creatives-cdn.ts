/**
 * Resolves static creative asset URLs.
 * When VITE_CREATIVES_CDN_URL is configured (e.g. R2 custom domain or Supabase public bucket),
 * rewrites `/creatives/<file>` to `${VITE_CREATIVES_CDN_URL}/<file>` so large JPEGs do not
 * need to live in the git repository or Worker static bundle.
 */
export function creativeAssetUrl(assetPath: string, cdnOverride?: string): string {
  const base = (
    cdnOverride ??
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_CREATIVES_CDN_URL) ??
    ''
  )
    .trim()
    .replace(/\/+$/, '');

  if (!base) return assetPath;
  const normalized = assetPath.replace(/^\/+creatives\/+/, '').replace(/^\/+/, '');
  return `${base}/${normalized}`;
}
