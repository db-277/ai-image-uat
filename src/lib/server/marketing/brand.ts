import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import {
  getSupabaseServerConfig,
  supabaseRest,
  verifySupabaseAccessToken,
} from '../core/supabase-admin';

export type BuyerType = 'designer' | 'wholesale' | 'manufacturer' | 'brand';

export interface BrandProfileRecord {
  userId: string;
  brandName: string;
  buyerType: BuyerType;
  tone: string;
  primaryColor: string;
  websiteUrl: string;
  instagramHandle: string;
  targetCities: string;
  languages: string;
  lockedOffers: string;
  bannedWords: string;
  aiDisclosureEnabled: boolean;
  updatedAt: string;
}

const globalBrandStore = globalThis as typeof globalThis & {
  __atelierBrandProfiles?: Map<string, BrandProfileRecord>;
};

function getDevBrandStore() {
  if (!globalBrandStore.__atelierBrandProfiles) {
    globalBrandStore.__atelierBrandProfiles = new Map();
  }
  return globalBrandStore.__atelierBrandProfiles;
}

export function defaultBrandProfile(userId: string): BrandProfileRecord {
  return {
    userId,
    brandName: 'ATELIER Studio',
    buyerType: 'brand',
    tone: 'Contemporary Editorial',
    primaryColor: '#18181b',
    websiteUrl: '',
    instagramHandle: '',
    targetCities: '',
    languages: 'English',
    lockedOffers: '',
    bannedWords: '',
    aiDisclosureEnabled: true,
    updatedAt: new Date().toISOString(),
  };
}

export async function getBrandProfileForUser(userId: string): Promise<BrandProfileRecord> {
  const cfg = getSupabaseServerConfig();
  if (!cfg) {
    return getDevBrandStore().get(userId) || defaultBrandProfile(userId);
  }
  const res = await supabaseRest<
    Array<{
      user_id: string;
      brand_name: string;
      buyer_type: BuyerType;
      tone: string;
      primary_color: string;
      website_url: string | null;
      instagram_handle: string | null;
      target_cities: string | null;
      languages: string | null;
      locked_offers: string | null;
      banned_words: string | null;
      ai_disclosure_enabled: boolean;
      updated_at: string;
    }>
  >(`brand_profiles?user_id=eq.${encodeURIComponent(userId)}&limit=1`);

  const row = Array.isArray(res.data) ? res.data[0] : undefined;
  if (!row) return defaultBrandProfile(userId);

  return {
    userId: row.user_id,
    brandName: row.brand_name,
    buyerType: row.buyer_type,
    tone: row.tone,
    primaryColor: row.primary_color,
    websiteUrl: row.website_url || '',
    instagramHandle: row.instagram_handle || '',
    targetCities: row.target_cities || '',
    languages: row.languages || 'English',
    lockedOffers: row.locked_offers || '',
    bannedWords: row.banned_words || '',
    aiDisclosureEnabled: row.ai_disclosure_enabled,
    updatedAt: row.updated_at,
  };
}

export const getMyBrandProfile = createServerFn({ method: 'POST' })
  .validator((data: { accessToken: string }) =>
    z.object({ accessToken: z.string().min(1) }).parse(data)
  )
  .handler(async ({ data }): Promise<BrandProfileRecord> => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');
    return getBrandProfileForUser(verified.id);
  });

export const upsertBrandProfile = createServerFn({ method: 'POST' })
  .validator(
    (data: {
      accessToken: string;
      brandName: string;
      buyerType: BuyerType;
      tone: string;
      primaryColor?: string;
      websiteUrl?: string;
      instagramHandle?: string;
      targetCities?: string;
      languages?: string;
      lockedOffers?: string;
      bannedWords?: string;
      aiDisclosureEnabled?: boolean;
    }) =>
      z
        .object({
          accessToken: z.string().min(1),
          brandName: z.string().min(1).max(100),
          buyerType: z.enum(['designer', 'wholesale', 'manufacturer', 'brand']),
          tone: z.string().min(1).max(80),
          primaryColor: z.string().max(24).default('#18181b'),
          websiteUrl: z.string().max(240).optional(),
          instagramHandle: z.string().max(80).optional(),
          targetCities: z.string().max(200).optional(),
          languages: z.string().max(120).optional(),
          lockedOffers: z.string().max(400).optional(),
          bannedWords: z.string().max(400).optional(),
          aiDisclosureEnabled: z.boolean().default(true),
        })
        .parse(data)
  )
  .handler(async ({ data }): Promise<BrandProfileRecord> => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const now = new Date().toISOString();
    const record: BrandProfileRecord = {
      userId: verified.id,
      brandName: data.brandName.trim(),
      buyerType: data.buyerType,
      tone: data.tone.trim(),
      primaryColor: (data.primaryColor || '#18181b').trim(),
      websiteUrl: (data.websiteUrl || '').trim(),
      instagramHandle: (data.instagramHandle || '').trim(),
      targetCities: (data.targetCities || '').trim(),
      languages: (data.languages || 'English').trim(),
      lockedOffers: (data.lockedOffers || '').trim(),
      bannedWords: (data.bannedWords || '').trim(),
      aiDisclosureEnabled: data.aiDisclosureEnabled ?? true,
      updatedAt: now,
    };

    const cfg = getSupabaseServerConfig();
    if (!cfg) {
      getDevBrandStore().set(verified.id, record);
      return record;
    }

    await supabaseRest('brand_profiles?on_conflict=user_id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify({
        user_id: record.userId,
        brand_name: record.brandName,
        buyer_type: record.buyerType,
        tone: record.tone,
        primary_color: record.primaryColor,
        website_url: record.websiteUrl,
        instagram_handle: record.instagramHandle,
        target_cities: record.targetCities,
        languages: record.languages,
        locked_offers: record.lockedOffers,
        banned_words: record.bannedWords,
        ai_disclosure_enabled: record.aiDisclosureEnabled,
        updated_at: now,
      }),
    });

    return record;
  });
