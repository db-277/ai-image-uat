import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { CREDIT_COSTS } from '../plans';
import { checkDistributedRateLimit } from './core/security';
import { verifySupabaseAccessToken } from './core/supabase-admin';
import {
  getIdempotentMarketJob,
  listUserMonitors,
  recordAiUsageAudit,
  saveMarketJob,
  saveUserMonitor,
  upsertThreadAndMessages,
  type PersistedMonitor,
} from './market-engine/persistence';
import { inspectMediaWithGemini, type GeminiMediaInspection } from './providers/gemini';
import { logStructuredEvent, sanitizeUntrustedText } from './providers/types';
import { fetchMarketSocialSignals, type MarketSocialSignals } from './social-trends';
import {
  consumeWalletCreditsServer,
  getWalletSnapshotForUser,
  grantWalletCreditsServer,
} from './wallet';

export const SOCIAL_KIT_CREDIT_COST = CREDIT_COSTS.MARKETING_CAMPAIGN; // 5 Credits
export const SOCIAL_VISUAL_CREDIT_COST = CREDIT_COSTS.IMAGE_1K; // 1 Credit

export interface SocialChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface SocialAgentChatResponse {
  reply: string;
  quickReplies: string[];
  signals: MarketSocialSignals;
  mediaInspection?: GeminiMediaInspection | null;
  detectedRegion: string;
  detectedCountry: string;
  detectedLanguage: string;
  readyToGenerate: boolean;
}

export interface SocialPostCard {
  id: string;
  format: 'ad_photo' | 'carousel' | 'story' | 'reels';
  formatLabel: string;
  title: string;
  hook: string;
  caption: string;
  hashtags: string[];
  cta: string;
  whereToPost: string;
  whenToPost: string;
  scriptOrSlides?: string[];
  visualPrompt: string;
  generatedImageUrl?: string;
}

function inferMarketFromConversation(messages: SocialChatMessage[]): {
  topic: string;
  region: string;
  countryCode: string;
  language: string;
} {
  const userText = messages
    .filter((m) => m.role === 'user')
    .map((m) => m.content)
    .join(' ');
  const lower = userText.toLowerCase();

  const knownRegion = userText.match(
    /\b(Mumbai|Delhi|Delhi NCR|Surat|Ahmedabad|Jaipur|Bengaluru|London|Dubai|New York|USA|UK|UAE|India|Global)\b/i
  );
  const regionMatch = userText.match(/\b(?:in|for|across)\s+([A-Z][a-zA-Z\s,&-]{2,28})(?:[.,!?\n]|$)/);
  const region = knownRegion?.[1] || regionMatch?.[1]?.trim() || 'Global';
  const countryCode = /london|uk/i.test(lower)
    ? 'UK'
    : /dubai|uae/i.test(lower)
      ? 'AE'
      : /new york|usa/i.test(lower)
        ? 'US'
        : 'IN';
  const langMatch = userText.match(/\b(Gujarati|Hindi|Hinglish|Marathi|Tamil|Arabic|French|English)\b/i);
  const language = langMatch?.[1]
    ? langMatch[1].charAt(0).toUpperCase() + langMatch[1].slice(1)
    : 'English';

  return {
    topic: sanitizeUntrustedText(userText, 120) || 'Fashion collection',
    region,
    countryCode,
    language,
  };
}

const chatInputSchema = z.object({
  accessToken: z.string().min(1),
  threadId: z.string().max(80).optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(2000),
      })
    )
    .min(1)
    .max(20),
  referenceUrl: z.string().max(500).optional(),
  hasMediaAttached: z.boolean().optional(),
  imageDataUrl: z.string().max(6_000_000).optional(),
});

/**
 * Conversational Market Engine AI Agent (0 Cr).
 * Orchestrates provider adapters + optional Gemini Vision inspection, persists thread & audit logs.
 */
export const chatWithSocialAgent = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof chatInputSchema>) => chatInputSchema.parse(data))
  .handler(async ({ data }): Promise<SocialAgentChatResponse> => {
    const start = Date.now();
    const reqId = `req-${Date.now()}`;
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const rl = await checkDistributedRateLimit(`social_chat:${verified.id}`, 40, 60 * 60 * 1000);
    if (!rl.allowed) throw new Error(`Rate limit reached. Retry in ${rl.retryAfterSeconds}s.`);

    const market = inferMarketFromConversation(data.messages);
    const [signals, vision] = await Promise.all([
      fetchMarketSocialSignals({
        topic: market.topic,
        region: market.region,
        countryCode: market.countryCode,
        language: market.language,
        referenceUrl: data.referenceUrl,
      }),
      data.imageDataUrl ? inspectMediaWithGemini(data.imageDataUrl) : Promise.resolve(null),
    ]);

    const userTurns = data.messages.filter((m) => m.role === 'user').length;
    const readyToGenerate = market.topic.trim().length >= 8;
    const totalCostInr = Number((signals.estimatedCostInr + (vision?.estimatedCostInr || 0)).toFixed(4));

    let reply = '';
    let quickReplies = [
      'Lead with 15s Drape Reveal Reel',
      'Target Festive / Bridal Buyers',
      'Make the caption punchy & sales-focused',
    ];

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (apiKey) {
      try {
        const convo = data.messages
          .slice(-8)
          .map((m) => `${m.role === 'user' ? 'User' : 'MarketEngine'}: ${sanitizeUntrustedText(m.content, 500)}`)
          .join('\n');
        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    {
                      text: `You are ATELIER's Market Engine AI Agent. Never invent search volumes or metrics; mark hypotheses clearly. Return ONLY valid JSON (no markdown fences):

<CONVERSATION>
${convo}
</CONVERSATION>

<VERIFIED_AND_ESTIMATED_SIGNALS>
Region: ${signals.region} (${signals.countryCode})
Search Signals: ${signals.googleTrends.join(' | ')}
Competitor / Reference: ${signals.pillars.competitorAnalysis}
Hashtags: ${signals.hashtagInsights.map((h) => h.tag).join(', ') || 'None verified'}
${vision?.data ? `Inspected Garment Image: ${vision.data.garmentType} · ${vision.data.colorPalette} · ${vision.data.fabricAndCraft}` : ''}
</VERIFIED_AND_ESTIMATED_SIGNALS>

JSON Schema:
{
  "reply": "3-4 crisp plain-text sentences (no ** markdown) analyzing their idea against the signals above and guiding the next step",
  "quickReplies": ["3 short clickable options"]
}`,
                    },
                  ],
                },
              ],
              generationConfig: { temperature: 0.35, responseMimeType: 'application/json' },
            }),
            signal: AbortSignal.timeout(12000),
          }
        );

        if (resp.ok) {
          const json = (await resp.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const raw = json.candidates?.[0]?.content?.parts?.[0]?.text;
          if (raw) {
            const parsed = JSON.parse(raw) as { reply?: string; quickReplies?: string[] };
            if (parsed.reply) {
              reply = parsed.reply.replace(/\*\*/g, '').trim();
              if (Array.isArray(parsed.quickReplies) && parsed.quickReplies.length > 0) {
                quickReplies = parsed.quickReplies.slice(0, 3);
              }
            }
          }
        }
      } catch {
        // Explicit fallback below
      }
    }

    if (!reply) {
      const visionNote = vision?.data
        ? ` From your attached image, I see ${vision.data.colorPalette} ${vision.data.garmentType} (${vision.data.fabricAndCraft}).`
        : '';
      reply =
        userTurns === 1
          ? `Analyzing ${market.region} (${market.countryCode}) for "${market.topic.slice(0, 50)}".${visionNote} ${signals.pillars.marketResearch} My strategy hypothesis: lead with a 15s Reveal Reel + 3-Slide Texture Carousel around ${signals.bestPostingWindow}. Who is your main buyer, and should captions be in ${market.language} or Hinglish?`
          : `Direction locked for ${market.region} (${market.language}).${visionNote} Recommended opening hook: "${signals.viralHooks[0]}". Reply with any price/offer detail, or click Generate Kit (${SOCIAL_KIT_CREDIT_COST} Cr) below when ready.`;
    }

    const threadId = data.threadId || `chat-${Date.now()}`;
    await Promise.all([
      upsertThreadAndMessages({
        threadId,
        userId: verified.id,
        title: market.topic.slice(0, 48),
        messages: [...data.messages, { role: 'assistant', content: reply }],
        evidenceJson: signals.evidenceClaims,
      }),
      recordAiUsageAudit({
        userId: verified.id,
        action: 'market_engine_chat',
        provider: signals.sourceSummary,
        latencyMs: Date.now() - start,
        estimatedCostInr: totalCostInr,
        status: 'ok',
      }),
    ]);

    logStructuredEvent({
      requestId: reqId,
      userId: verified.id,
      action: 'chatWithSocialAgent',
      provider: signals.sourceSummary,
      status: 'ok',
      latencyMs: Date.now() - start,
      estimatedCostInr: totalCostInr,
    });

    return {
      reply,
      quickReplies,
      signals,
      mediaInspection: vision?.data || null,
      detectedRegion: market.region,
      detectedCountry: market.countryCode,
      detectedLanguage: market.language,
      readyToGenerate,
    };
  });

const generateKitInputSchema = z.object({
  accessToken: z.string().min(1),
  idempotencyKey: z.string().max(100).optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(2000),
      })
    )
    .min(1)
    .max(20),
  referenceUrl: z.string().max(500).optional(),
  selectedFormat: z.enum(['full_pack', 'ad_photo', 'carousel', 'story', 'reels']).default('full_pack'),
});

/**
 * Generates ready-to-post social assets from the chat strategy (5 Cr, idempotent + auto-refunded on failure).
 */
export const generateSocialPostKit = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof generateKitInputSchema>) => generateKitInputSchema.parse(data))
  .handler(async ({ data }): Promise<{ cards: SocialPostCard[]; signals: MarketSocialSignals; totalCreditsAfter?: number }> => {
    const start = Date.now();
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const rl = await checkDistributedRateLimit(`social_kit:${verified.id}`, 15, 60 * 60 * 1000);
    if (!rl.allowed) throw new Error(`Rate limit reached. Retry in ${rl.retryAfterSeconds}s.`);

    const idemKey = data.idempotencyKey || `kit-${verified.id}-${Date.now()}`;
    const existingJob = await getIdempotentMarketJob(verified.id, idemKey);
    if (existingJob?.status === 'completed' && existingJob.resultJson) {
      return existingJob.resultJson as { cards: SocialPostCard[]; signals: MarketSocialSignals; totalCreditsAfter?: number };
    }

    const wallet = await getWalletSnapshotForUser(verified.id);
    if (wallet.totalCredits < SOCIAL_KIT_CREDIT_COST) {
      throw new Error(`Insufficient credits. Need ${SOCIAL_KIT_CREDIT_COST} Cr to generate your Social Kit.`);
    }

    const refId = `social-kit-${Date.now()}`;
    const debit = await consumeWalletCreditsServer({
      userId: verified.id,
      credits: SOCIAL_KIT_CREDIT_COST,
      actionType: 'campaign_create',
      referenceId: refId,
      idempotencyKey: idemKey,
      reason: 'Market Engine Ready-to-Post Social Kit',
    });
    if (!debit.ok) throw new Error(debit.error || 'Credit deduction failed.');

    try {
      const market = inferMarketFromConversation(data.messages);
      const signals = await fetchMarketSocialSignals({
        topic: market.topic,
        region: market.region,
        countryCode: market.countryCode,
        language: market.language,
        referenceUrl: data.referenceUrl,
      });

      const verifiedTags = signals.hashtagInsights.map((h) => h.tag).slice(0, 4);
      const hashtags =
        verifiedTags.length > 0
          ? verifiedTags
          : ['#ATELIERStudio', '#InstagramFashion', '#StyleEdit', '#ShopTheDrop'];

      const allCards: SocialPostCard[] = [
        {
          id: 'ig-post',
          format: 'ad_photo',
          formatLabel: 'Instagram Post (4:5)',
          title: `Hero Feed Post — ${market.region}`,
          hook: signals.viralHooks[0] || `See the real drape of ${market.topic.slice(0, 32)}`,
          caption: `${signals.viralHooks[0]}\n\nCrafted for ${market.region} (${market.language}) — studio-accurate color, breathable weave, and effortless styling.\n\nComment "LINK" or tap bio to order.`,
          hashtags,
          cta: 'Comment "LINK" for sizing & dispatch details',
          whereToPost: 'Instagram Feed (4:5) + Cross-post to Facebook Page',
          whenToPost: signals.bestPostingWindow,
          visualPrompt: `4:5 editorial fashion lookbook photo for ${market.topic}, warm natural studio daylight, crisp fabric texture`,
        },
        {
          id: 'ig-carousel',
          format: 'carousel',
          formatLabel: 'Carousel (4:5)',
          title: '3-Slide Detail & Styling Carousel',
          hook: signals.viralHooks[1] || '3 details to check before ordering',
          caption: `Swipe through every detail before you decide:\n1. Full silhouette\n2. Macro fabric texture\n3. Occasion styling for ${market.region}\n\nSave this post for your next wardrobe refresh.`,
          hashtags,
          cta: 'Save & DM "STYLE" for personal pairing help',
          whereToPost: 'Instagram Carousel (4:5)',
          whenToPost: '12:30 PM – 2:00 PM local time [Estimate]',
          scriptOrSlides: [
            'Slide 1: Full hero silhouette + bold hook overlay',
            'Slide 2: Macro close-up of weave, border & finish',
            'Slide 3: Two styling options + "Save & DM STYLE" CTA',
          ],
          visualPrompt: `4:5 macro fabric and styling detail shot of ${market.topic}, clean editorial lighting`,
        },
        {
          id: 'ig-story',
          format: 'story',
          formatLabel: 'Instagram Story (9:16)',
          title: 'Interactive Poll Story',
          hook: 'Which styling wins — Look A or Look B?',
          caption: 'Quick poll: Would you wear this for a festive evening or a daytime celebration? Vote below & tap for express dispatch.',
          hashtags: hashtags.slice(0, 2),
          cta: 'Poll Sticker: "Evening Glam" vs "Daytime Chic"',
          whereToPost: 'Instagram Stories (9:16) with Poll + Link Sticker',
          whenToPost: '6:00 PM – 7:30 PM local time [Estimate]',
          visualPrompt: `9:16 vertical candid Instagram story shot of ${market.topic}, lifestyle lighting`,
        },
        {
          id: 'ig-reel',
          format: 'reels',
          formatLabel: '15s Reel (9:16)',
          title: '15s Viral Drape & Reveal Reel',
          hook: signals.viralHooks[2] || 'POV: You found the look everyone is saving',
          caption: `${signals.viralHooks[2]}\n\nWatch how it catches the light in real movement. Limited studio batch available now.`,
          hashtags,
          cta: 'Tap audio + Share with someone who needs this look',
          whereToPost: 'Instagram Reels (9:16) + Facebook Reels',
          whenToPost: signals.bestPostingWindow,
          scriptOrSlides: [
            '0–3s Hook: Close-up flat-lay snap into natural light drape reveal',
            '3–10s Proof: Slow 360° movement + macro texture zoom with on-screen text',
            '10–15s CTA: Final pose + "Comment LINK for dispatch"',
          ],
          visualPrompt: `9:16 vertical cinematic fashion reel frame of ${market.topic} in motion, warm golden hour studio`,
        },
      ];

      const cards =
        data.selectedFormat === 'full_pack'
          ? allCards
          : allCards.filter((c) => c.format === data.selectedFormat);

      const payload = { cards, signals, totalCreditsAfter: debit.totalCreditsAfter };
      await Promise.all([
        saveMarketJob({
          id: refId,
          userId: verified.id,
          idempotencyKey: idemKey,
          status: 'completed',
          creditsCharged: SOCIAL_KIT_CREDIT_COST,
          providerTrace: signals.providerTrace,
          resultJson: payload,
        }),
        recordAiUsageAudit({
          userId: verified.id,
          action: 'market_engine_kit',
          provider: signals.sourceSummary,
          latencyMs: Date.now() - start,
          estimatedCostInr: signals.estimatedCostInr,
          status: 'completed',
        }),
      ]);

      return payload;
    } catch (err) {
      await grantWalletCreditsServer({
        userId: verified.id,
        bucket: 'addon',
        credits: SOCIAL_KIT_CREDIT_COST,
        actionType: 'refund',
        referenceId: refId,
        idempotencyKey: `refund-${refId}`,
        reason: 'Auto-refund: Market Engine kit generation failed',
      }).catch(() => {});
      await saveMarketJob({
        id: refId,
        userId: verified.id,
        idempotencyKey: idemKey,
        status: 'refunded',
        creditsCharged: 0,
        error: err instanceof Error ? err.message : 'Unknown error',
      });
      throw err;
    }
  });

const visualInputSchema = z.object({
  accessToken: z.string().min(1),
  prompt: z.string().min(3).max(600),
});

export const generateSocialVisual = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof visualInputSchema>) => visualInputSchema.parse(data))
  .handler(async ({ data }): Promise<{ imageUrl: string; totalCreditsAfter?: number }> => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const wallet = await getWalletSnapshotForUser(verified.id);
    if (wallet.totalCredits < SOCIAL_VISUAL_CREDIT_COST) {
      throw new Error(`Insufficient credits (${SOCIAL_VISUAL_CREDIT_COST} Cr needed).`);
    }

    const refId = `social-vis-${Date.now()}`;
    const debit = await consumeWalletCreditsServer({
      userId: verified.id,
      credits: SOCIAL_VISUAL_CREDIT_COST,
      actionType: 'image_gen',
      referenceId: refId,
      idempotencyKey: `social-vis-${verified.id}-${Date.now()}`,
      reason: 'Market Engine Visual Render',
    });
    if (!debit.ok) throw new Error(debit.error || 'Credit deduction failed.');

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      await grantWalletCreditsServer({
        userId: verified.id,
        bucket: 'addon',
        credits: SOCIAL_VISUAL_CREDIT_COST,
        actionType: 'refund',
        referenceId: refId,
        idempotencyKey: `refund-${refId}`,
        reason: 'Auto-refund: GEMINI_API_KEY not configured',
      }).catch(() => {});
      throw new Error('Image model unavailable right now. Upload your own photo or try again shortly.');
    }

    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: data.prompt }] }],
            generationConfig: { responseModalities: ['IMAGE'] },
          }),
          signal: AbortSignal.timeout(25000),
        }
      );
      if (!resp.ok) throw new Error(`Image generation failed (HTTP ${resp.status})`);
      const json = (await resp.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }> };
        }>;
      };
      const part = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      if (!part?.inlineData?.data) throw new Error('No image returned by model');
      const mime = part.inlineData.mimeType || 'image/png';
      return {
        imageUrl: `data:${mime};base64,${part.inlineData.data}`,
        totalCreditsAfter: debit.totalCreditsAfter,
      };
    } catch (err) {
      await grantWalletCreditsServer({
        userId: verified.id,
        bucket: 'addon',
        credits: SOCIAL_VISUAL_CREDIT_COST,
        actionType: 'refund',
        referenceId: refId,
        idempotencyKey: `refund-${refId}`,
        reason: 'Auto-refund: Social visual failed',
      }).catch(() => {});
      throw err;
    }
  });

export const listMyMonitors = createServerFn({ method: 'POST' })
  .validator((data: { accessToken: string }) => z.object({ accessToken: z.string().min(1) }).parse(data))
  .handler(async ({ data }): Promise<PersistedMonitor[]> => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');
    return listUserMonitors(verified.id);
  });

export const saveMarketMonitor = createServerFn({ method: 'POST' })
  .validator(
    (data: {
      accessToken: string;
      label: string;
      query: string;
      region: string;
      countryCode: string;
    }) =>
      z
        .object({
          accessToken: z.string().min(1),
          label: z.string().min(2).max(100),
          query: z.string().min(2).max(400),
          region: z.string().min(2).max(60),
          countryCode: z.string().min(2).max(4),
        })
        .parse(data)
  )
  .handler(async ({ data }): Promise<PersistedMonitor> => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');
    const monitor: PersistedMonitor = {
      id: `mon-${Date.now()}`,
      userId: verified.id,
      label: data.label,
      query: data.query,
      region: data.region,
      countryCode: data.countryCode,
      cadence: 'Weekly',
      status: 'active',
      lastRunAt: new Date().toISOString(),
    };
    await saveUserMonitor(monitor);
    return monitor;
  });
