import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import {
  getSupabaseServerConfig,
  supabaseRest,
  verifySupabaseAccessToken,
} from '../core/supabase-admin';
import { getBrandProfileForUser } from './brand';
import { runContentSafetyChecks, type SafetyFlag } from './safety';

export interface ContentApprovalItem {
  id: string;
  userId: string;
  campaignId: string;
  assetId: string;
  formatLabel: string;
  title: string;
  caption: string;
  hashtags: string[];
  cta: string;
  mediaUrl: string;
  aiDisclosureLabel: string;
  safetyFlags: SafetyFlag[];
  status: 'pending' | 'approved' | 'rejected';
  reviewedAt: string | null;
  createdAt: string;
}

const globalApprovalsStore = globalThis as typeof globalThis & {
  __atelierContentApprovals?: Map<string, ContentApprovalItem>;
};

function getDevApprovalsStore() {
  if (!globalApprovalsStore.__atelierContentApprovals) {
    globalApprovalsStore.__atelierContentApprovals = new Map();
  }
  return globalApprovalsStore.__atelierContentApprovals;
}

export const submitDraftToApprovalInbox = createServerFn({ method: 'POST' })
  .validator(
    (data: {
      accessToken: string;
      campaignId: string;
      assetId: string;
      formatLabel: string;
      title: string;
      caption: string;
      hashtags: string[];
      cta: string;
      mediaUrl?: string;
    }) =>
      z
        .object({
          accessToken: z.string().min(1),
          campaignId: z.string().min(1),
          assetId: z.string().min(1),
          formatLabel: z.string().min(1).max(80),
          title: z.string().min(1).max(160),
          caption: z.string().min(1).max(4000),
          hashtags: z.array(z.string()).max(30),
          cta: z.string().max(300).default(''),
          mediaUrl: z.string().optional(),
        })
        .parse(data)
  )
  .handler(async ({ data }): Promise<ContentApprovalItem> => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const brand = await getBrandProfileForUser(verified.id);
    const safety = runContentSafetyChecks({
      caption: data.caption,
      cta: data.cta,
      brand,
    });

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const item: ContentApprovalItem = {
      id,
      userId: verified.id,
      campaignId: data.campaignId,
      assetId: data.assetId,
      formatLabel: data.formatLabel,
      title: data.title,
      caption: data.caption,
      hashtags: data.hashtags,
      cta: data.cta,
      mediaUrl: data.mediaUrl || '',
      aiDisclosureLabel: safety.aiDisclosureLabel,
      safetyFlags: safety.flags,
      status: 'pending',
      reviewedAt: null,
      createdAt: now,
    };

    const cfg = getSupabaseServerConfig();
    if (!cfg) {
      getDevApprovalsStore().set(id, item);
      return item;
    }

    await supabaseRest('content_approvals', {
      method: 'POST',
      body: JSON.stringify({
        id: item.id,
        user_id: item.userId,
        campaign_id: item.campaignId,
        asset_id: item.assetId,
        format_label: item.formatLabel,
        title: item.title,
        caption: item.caption,
        hashtags: item.hashtags,
        cta: item.cta,
        media_url: item.mediaUrl,
        ai_disclosure_label: item.aiDisclosureLabel,
        safety_flags: item.safetyFlags,
        status: 'pending',
      }),
    });

    return item;
  });

export const listMyApprovals = createServerFn({ method: 'POST' })
  .validator((data: { accessToken: string }) =>
    z.object({ accessToken: z.string().min(1) }).parse(data)
  )
  .handler(async ({ data }): Promise<ContentApprovalItem[]> => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const cfg = getSupabaseServerConfig();
    if (!cfg) {
      return Array.from(getDevApprovalsStore().values())
        .filter((a) => a.userId === verified.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    const res = await supabaseRest<
      Array<{
        id: string;
        user_id: string;
        campaign_id: string;
        asset_id: string;
        format_label: string;
        title: string;
        caption: string;
        hashtags: string[];
        cta: string;
        media_url: string | null;
        ai_disclosure_label: string;
        safety_flags: SafetyFlag[];
        status: 'pending' | 'approved' | 'rejected';
        reviewed_at: string | null;
        created_at: string;
      }>
    >(
      `content_approvals?user_id=eq.${encodeURIComponent(verified.id)}&order=created_at.desc&limit=50`
    );

    return (Array.isArray(res.data) ? res.data : []).map((r) => ({
      id: r.id,
      userId: r.user_id,
      campaignId: r.campaign_id,
      assetId: r.asset_id,
      formatLabel: r.format_label,
      title: r.title,
      caption: r.caption,
      hashtags: r.hashtags || [],
      cta: r.cta || '',
      mediaUrl: r.media_url || '',
      aiDisclosureLabel: r.ai_disclosure_label,
      safetyFlags: Array.isArray(r.safety_flags) ? r.safety_flags : [],
      status: r.status,
      reviewedAt: r.reviewed_at,
      createdAt: r.created_at,
    }));
  });

export const decideApprovalItem = createServerFn({ method: 'POST' })
  .validator(
    (data: {
      accessToken: string;
      approvalId: string;
      decision: 'approved' | 'rejected';
      editedCaption?: string;
    }) =>
      z
        .object({
          accessToken: z.string().min(1),
          approvalId: z.string().min(1),
          decision: z.enum(['approved', 'rejected']),
          editedCaption: z.string().max(4000).optional(),
        })
        .parse(data)
  )
  .handler(async ({ data }): Promise<ContentApprovalItem> => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const brand = await getBrandProfileForUser(verified.id);
    const now = new Date().toISOString();
    const cfg = getSupabaseServerConfig();

    if (!cfg) {
      const existing = getDevApprovalsStore().get(data.approvalId);
      if (!existing || existing.userId !== verified.id) {
        throw new Error('Approval item not found.');
      }
      const nextCaption = data.editedCaption !== undefined ? data.editedCaption : existing.caption;
      const safety = runContentSafetyChecks({ caption: nextCaption, cta: existing.cta, brand });
      if (data.decision === 'approved' && !safety.passed) {
        throw new Error(
          safety.flags.find((f) => f.severity === 'error')?.message ||
            'Draft failed brand safety check.'
        );
      }
      const updated: ContentApprovalItem = {
        ...existing,
        caption: nextCaption,
        safetyFlags: safety.flags,
        status: data.decision,
        reviewedAt: now,
      };
      getDevApprovalsStore().set(updated.id, updated);
      return updated;
    }

    const res = await supabaseRest<
      Array<{
        id: string;
        user_id: string;
        campaign_id: string;
        asset_id: string;
        format_label: string;
        title: string;
        caption: string;
        hashtags: string[];
        cta: string;
        media_url: string | null;
        ai_disclosure_label: string;
        safety_flags: SafetyFlag[];
        status: 'pending' | 'approved' | 'rejected';
        reviewed_at: string | null;
        created_at: string;
      }>
    >(
      `content_approvals?id=eq.${encodeURIComponent(data.approvalId)}&user_id=eq.${encodeURIComponent(verified.id)}&limit=1`
    );
    const row = Array.isArray(res.data) ? res.data[0] : undefined;
    if (!row) throw new Error('Approval item not found.');

    const nextCaption = data.editedCaption !== undefined ? data.editedCaption : row.caption;
    const safety = runContentSafetyChecks({ caption: nextCaption, cta: row.cta || '', brand });
    if (data.decision === 'approved' && !safety.passed) {
      throw new Error(
        safety.flags.find((f) => f.severity === 'error')?.message ||
          'Draft failed brand safety check.'
      );
    }

    await supabaseRest(`content_approvals?id=eq.${encodeURIComponent(data.approvalId)}`, {
      method: 'PATCH',
      body: JSON.stringify({
        caption: nextCaption,
        safety_flags: safety.flags,
        status: data.decision,
        reviewed_at: now,
      }),
    });

    return {
      id: row.id,
      userId: row.user_id,
      campaignId: row.campaign_id,
      assetId: row.asset_id,
      formatLabel: row.format_label,
      title: row.title,
      caption: nextCaption,
      hashtags: row.hashtags || [],
      cta: row.cta || '',
      mediaUrl: row.media_url || '',
      aiDisclosureLabel: row.ai_disclosure_label,
      safetyFlags: safety.flags,
      status: data.decision,
      reviewedAt: now,
      createdAt: row.created_at,
    };
  });
