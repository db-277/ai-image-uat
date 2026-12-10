import { describe, expect, it, vi } from 'vitest';
import * as supabaseAdmin from '../server/core/supabase-admin';
import {
  executeVideoReelPipeline,
  VIDEO_REEL_CREDIT_COST,
} from '../server/video-pipeline';
import { getWalletSnapshotForUser, grantWalletCreditsServer } from '../server/wallet';

describe('Agency Video & Reels Pipeline (Phase 4)', () => {
  it('deducts 18 Credits on successful 15s Reel render and refunds 18 Credits on failure', async () => {
    const spy = vi.spyOn(supabaseAdmin, 'getSupabaseServerConfig').mockReturnValue(null);
    const userId = `video-user-${Date.now()}`;

    await grantWalletCreditsServer({
      userId,
      bucket: 'addon',
      credits: 30,
      actionType: 'addon_purchase',
      referenceId: 'ord_vid_1',
      idempotencyKey: `idem_vid_${userId}`,
      reason: 'Video test pack',
    });

    // Wallet now has 10 welcome + 30 addon = 40 Cr
    const successRes = await executeVideoReelPipeline({
      userId,
      sourceImageUrl: 'https://example.com/look.jpg',
      script: 'Studio silk drape showcase in 9:16.',
      voiceId: 'default',
    });
    expect(successRes.job.status).toBe('ready');
    expect(successRes.job.creditsCharged).toBe(VIDEO_REEL_CREDIT_COST);
    expect(successRes.job.outputMp4Url).toBeTruthy();
    expect(successRes.totalCreditsAfter).toBe(22);

    // Simulated failure must auto-refund 18 Cr
    const failRes = await executeVideoReelPipeline({
      userId,
      sourceImageUrl: 'https://example.com/look.jpg',
      script: 'Failure refund test.',
      simulateFailure: true,
    });
    expect(failRes.job.status).toBe('failed');
    expect(failRes.job.refunded).toBe(true);

    const afterWallet = await getWalletSnapshotForUser(userId);
    expect(afterWallet.totalCredits).toBe(22);

    spy.mockRestore();
  });

  it('rejects video render when balance is below 18 Credits', async () => {
    const spy = vi.spyOn(supabaseAdmin, 'getSupabaseServerConfig').mockReturnValue(null);
    const lowUser = `low-video-user-${Date.now()}`; // starts with 10 Cr

    await expect(
      executeVideoReelPipeline({
        userId: lowUser,
        sourceImageUrl: 'https://example.com/look.jpg',
        script: 'Not enough credits.',
      })
    ).rejects.toThrow(/Insufficient credits/i);

    spy.mockRestore();
  });
});
