import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { checkRateLimit } from './core/security';
import {
  getSupabaseServerConfig,
  supabaseRest,
  verifySupabaseAccessToken,
} from './core/supabase-admin';
import { getStoredMetaTokenForUser } from './meta-oauth';

export interface PublishedPostRecord {
  id: string;
  userId: string;
  campaignId: string | null;
  platform: 'instagram' | 'facebook' | 'meta_ads';
  externalPostId: string;
  mediaType: 'image' | 'carousel' | 'reel' | 'ad_campaign';
  caption: string;
  status: 'published' | 'PAUSED';
  publishedAt: string;
}

const globalDevPosts = globalThis as typeof globalThis & {
  __atelierDevPublishedPosts?: PublishedPostRecord[];
};

function getDevPosts(): PublishedPostRecord[] {
  if (!globalDevPosts.__atelierDevPublishedPosts) {
    globalDevPosts.__atelierDevPublishedPosts = [];
  }
  return globalDevPosts.__atelierDevPublishedPosts;
}

async function savePublishedPost(post: PublishedPostRecord) {
  const cfg = getSupabaseServerConfig();
  if (!cfg) {
    getDevPosts().unshift(post);
    return;
  }
  await supabaseRest('social_published_posts', {
    method: 'POST',
    body: JSON.stringify({
      id: post.id,
      user_id: post.userId,
      campaign_id: post.campaignId,
      platform: post.platform,
      external_post_id: post.externalPostId,
      media_type: post.mediaType,
      caption: post.caption,
      metrics_json: { status: post.status },
      published_at: post.publishedAt,
    }),
  });
}

export const publishOrganicToMeta = createServerFn({ method: 'POST' })
  .validator(
    (data: {
      accessToken: string;
      campaignId?: string;
      platform: 'instagram' | 'facebook';
      mediaType: 'image' | 'reel';
      mediaUrl: string;
      caption: string;
    }) =>
      z
        .object({
          accessToken: z.string().min(1),
          campaignId: z.string().optional(),
          platform: z.enum(['instagram', 'facebook']),
          mediaType: z.enum(['image', 'reel']),
          mediaUrl: z.string().url(),
          caption: z.string().min(1).max(2200),
        })
        .parse(data)
  )
  .handler(async ({ data }) => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const rl = checkRateLimit(`meta_publish:${verified.id}`, 15, 60 * 60 * 1000);
    if (!rl.allowed) {
      throw new Error(`Publishing rate limit reached. Retry in ${rl.retryAfterSeconds}s.`);
    }

    const stored = await getStoredMetaTokenForUser(verified.id);
    if (!stored) {
      throw new Error('Connect your Meta (Instagram & Facebook) account in Settings first.');
    }

    const { row, accessToken: metaToken } = stored;
    let externalPostId = `meta_sim_${data.platform}_${crypto.randomUUID().slice(0, 10)}`;

    if (!metaToken.startsWith('meta_sim_token_')) {
      if (data.platform === 'facebook' && row.page_id) {
        const endpoint =
          data.mediaType === 'reel'
            ? `https://graph.facebook.com/v21.0/${row.page_id}/videos`
            : `https://graph.facebook.com/v21.0/${row.page_id}/photos`;
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: data.mediaUrl,
            file_url: data.mediaUrl,
            caption: data.caption,
            description: data.caption,
            access_token: metaToken,
          }),
        });
        if (!resp.ok) {
          throw new Error(`Facebook publish failed (${resp.status}).`);
        }
        const json = (await resp.json()) as { id?: string; post_id?: string };
        externalPostId = json.post_id || json.id || externalPostId;
      } else if (data.platform === 'instagram' && row.ig_business_id) {
        const createContainer = await fetch(
          `https://graph.facebook.com/v21.0/${row.ig_business_id}/media`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...(data.mediaType === 'reel'
                ? { media_type: 'REELS', video_url: data.mediaUrl }
                : { image_url: data.mediaUrl }),
              caption: data.caption,
              access_token: metaToken,
            }),
          }
        );
        if (!createContainer.ok) {
          throw new Error(`Instagram media container failed (${createContainer.status}).`);
        }
        const containerJson = (await createContainer.json()) as { id?: string };
        if (containerJson.id) {
          const publishResp = await fetch(
            `https://graph.facebook.com/v21.0/${row.ig_business_id}/media_publish`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                creation_id: containerJson.id,
                access_token: metaToken,
              }),
            }
          );
          if (publishResp.ok) {
            const pubJson = (await publishResp.json()) as { id?: string };
            externalPostId = pubJson.id || containerJson.id;
          }
        }
      }
    }

    const post: PublishedPostRecord = {
      id: crypto.randomUUID(),
      userId: verified.id,
      campaignId: data.campaignId || null,
      platform: data.platform,
      externalPostId,
      mediaType: data.mediaType,
      caption: data.caption,
      status: 'published',
      publishedAt: new Date().toISOString(),
    };
    await savePublishedPost(post);
    return { post };
  });

export const pushMetaAdDraft = createServerFn({ method: 'POST' })
  .validator(
    (data: {
      accessToken: string;
      campaignId: string;
      campaignName: string;
      objective: string;
      primaryText: string;
      headline: string;
    }) =>
      z
        .object({
          accessToken: z.string().min(1),
          campaignId: z.string().min(1),
          campaignName: z.string().min(2).max(120),
          objective: z.string().min(2),
          primaryText: z.string().min(2),
          headline: z.string().min(2),
        })
        .parse(data)
  )
  .handler(async ({ data }) => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const stored = await getStoredMetaTokenForUser(verified.id);
    if (!stored) {
      throw new Error('Connect your Meta Ad Account in Settings first.');
    }

    const { row, accessToken: metaToken } = stored;
    let externalCampaignId = `meta_ad_draft_${crypto.randomUUID().slice(0, 10)}`;

    // Always create Meta Ad Campaigns in PAUSED state so user reviews spend in Ads Manager
    if (!metaToken.startsWith('meta_sim_token_') && row.ad_account_id) {
      const resp = await fetch(
        `https://graph.facebook.com/v21.0/${row.ad_account_id}/campaigns`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: `[ATELIER] ${data.campaignName}`,
            objective: data.objective || 'OUTCOME_SALES',
            status: 'PAUSED',
            special_ad_categories: [],
            access_token: metaToken,
          }),
        }
      );
      if (!resp.ok) {
        throw new Error(`Meta Ads API error (${resp.status}).`);
      }
      const json = (await resp.json()) as { id?: string };
      externalCampaignId = json.id || externalCampaignId;
    }

    const post: PublishedPostRecord = {
      id: crypto.randomUUID(),
      userId: verified.id,
      campaignId: data.campaignId,
      platform: 'meta_ads',
      externalPostId: externalCampaignId,
      mediaType: 'ad_campaign',
      caption: `${data.headline} — ${data.primaryText}`,
      status: 'PAUSED',
      publishedAt: new Date().toISOString(),
    };
    await savePublishedPost(post);

    return {
      adDraft: post,
      safetyNote: 'Created in PAUSED state in Meta Ads Manager. Review budget & activate when ready.',
    };
  });
