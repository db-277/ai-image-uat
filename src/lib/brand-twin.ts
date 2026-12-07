import type { GenderOption } from './ai-models';
import { supabase } from './supabase';

export const BRAND_KIT_STORAGE_KEY = 'atelier-brand-kit-v1';

export const LIGHTING_STYLE_OPTIONS = [
  'Warm Editorial Daylight',
  'Crisp Pure E-Commerce Studio',
  'Golden Hour Architectural',
  'Moody Luxury Runway',
] as const;

export interface BrandTwinProfile {
  name: string;
  tone: string;
  colors: string[];
  twinEnabled: boolean;
  signatureGender: GenderOption;
  signatureModelName: string;
  signatureBackdrop: string;
  lightingStyle: string;
  updatedAt?: string;
}

export const DEFAULT_BRAND_TWIN: BrandTwinProfile = {
  name: 'ATELIER Studio',
  tone: 'Quiet confidence, architectural tailoring & natural daylight',
  colors: ['#18181B', '#FAF9F6', '#D4AF37', '#71717A'],
  twinEnabled: false,
  signatureGender: 'Women',
  signatureModelName: 'Elena Vance',
  signatureBackdrop: 'Pure White E-Commerce',
  lightingStyle: 'Warm Editorial Daylight',
};

export function readBrandTwin(): BrandTwinProfile {
  if (typeof localStorage === 'undefined') return DEFAULT_BRAND_TWIN;
  try {
    const raw = localStorage.getItem(BRAND_KIT_STORAGE_KEY);
    if (!raw) return DEFAULT_BRAND_TWIN;
    const parsed = JSON.parse(raw) as Partial<BrandTwinProfile>;
    return {
      ...DEFAULT_BRAND_TWIN,
      ...parsed,
      colors:
        Array.isArray(parsed.colors) && parsed.colors.length > 0
          ? parsed.colors
          : DEFAULT_BRAND_TWIN.colors,
    };
  } catch {
    return DEFAULT_BRAND_TWIN;
  }
}

export function saveBrandTwin(profile: BrandTwinProfile): void {
  const payload: BrandTwinProfile = {
    ...profile,
    updatedAt: new Date().toISOString(),
  };
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(BRAND_KIT_STORAGE_KEY, JSON.stringify(payload));
  }
  if (supabase) {
    void supabase.auth.updateUser({ data: { brand_twin: payload } }).catch(() => undefined);
  }
}

export async function syncBrandTwinFromCloud(): Promise<BrandTwinProfile | null> {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getUser();
    const cloud = data.user?.user_metadata?.brand_twin as Partial<BrandTwinProfile> | undefined;
    if (!cloud || typeof cloud !== 'object') return null;
    const merged: BrandTwinProfile = {
      ...DEFAULT_BRAND_TWIN,
      ...cloud,
      colors:
        Array.isArray(cloud.colors) && cloud.colors.length > 0
          ? cloud.colors
          : DEFAULT_BRAND_TWIN.colors,
    };
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(BRAND_KIT_STORAGE_KEY, JSON.stringify(merged));
    }
    return merged;
  } catch {
    return null;
  }
}

export function buildBrandTwinGuidance(profile: BrandTwinProfile): string {
  const palette = profile.colors.slice(0, 3).join(', ');
  return `House Brand Twin (${profile.name}): ${profile.lightingStyle} lighting, ${profile.tone}. Maintain color harmony with brand palette (${palette}).`;
}
