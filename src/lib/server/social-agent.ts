import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { CREDIT_COSTS } from '../plans';
import { checkDistributedRateLimit } from './core/security';
import { verifySupabaseAccessToken } from './core/supabase-admin';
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

  const regionMatch = userText.match(/\b(?:in|for|across)\s+([A-Z][a-zA-Z\s,&-]{2,28})(?:[.,!?\n]|$)/);
  const knownRegion = userText.match(
    /\b(Mumbai|Delhi|Delhi NCR|Surat|Ahmedabad|Jaipur|Bengaluru|London|Dubai|New York|USA|UK|UAE|India|Global)\b/i
  );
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
    topic: userText.slice(0, 120) || 'Fashion collection',
    region,
    countryCode,
    language,
  };
}

const chatInputSchema = z.object({
  accessToken: z.string().min(1),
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
});

/**
 * Conversational Muse/Grok-style Social Media Strategist (0 Cr).
 * Analyzes user input against live market-specific viral trends and guides growth choices.
 */
export const chatWithSocialAgent = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof chatInputSchema>) => chatInputSchema.parse(data))
  .handler(async ({ data }): Promise<SocialAgentChatResponse> => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const rl = await checkDistributedRateLimit(`social_chat:${verified.id}`, 40, 60 * 60 * 1000);
    if (!rl.allowed) throw new Error(`Rate limit reached. Retry in ${rl.retryAfterSeconds}s.`);

    const market = inferMarketFromConversation(data.messages);
    const signals = await fetchMarketSocialSignals({
      topic: market.topic,
      region: market.region,
      countryCode: market.countryCode,
      language: market.language,
      referenceUrl: data.referenceUrl,
    });

    const userTurns = data.messages.filter((m) => m.role === 'user').length;
    const readyToGenerate = market.topic.trim().length >= 8;

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (apiKey) {
      try {
        const convo = data.messages
          .slice(-8)
          .map((m) => `${m.role === 'user' ? 'User' : 'SocialBot'}: ${m.content}`)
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
                      text: `You are ATELIER's Muse/Grok-style Social Media Marketing Agent. Guide the user conversationally using live market-specific viral trends and growth insights. Be crisp, practical, and never generic. Return ONLY valid JSON:

Conversation:
${convo}

Market Signals (${signals.region}, ${signals.countryCode}):
- Google Trends: ${signals.googleTrends.join(' | ')}
- Instagram Trends: ${signals.instagramTrends.join(' | ')}
- Viral Hooks: ${signals.viralHooks.join(' | ')}
- Best Window: ${signals.bestPostingWindow}
${signals.referenceSummary ? `- Reference Link: ${signals.referenceSummary}` : ''}
${data.hasMediaAttached ? '- User attached their own media/looks.' : ''}

JSON Schema:
{
  "reply": "3-4 crisp sentences analyzing their idea against the viral trends above, recommending the highest-growth Instagram format/hook, and asking 1 sharp guiding question (e.g., audience, offer, or tone) if helpful",
  "quickReplies": ["3 short clickable follow-up options the user can tap to steer the strategy"]
}`,
                    },
                  ],
                },
              ],
              generationConfig: { temperature: 0.4, responseMimeType: 'application/json' },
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
              return {
                reply: parsed.reply.trim(),
                quickReplies:
                  Array.isArray(parsed.quickReplies) && parsed.quickReplies.length > 0
                    ? parsed.quickReplies.slice(0, 3)
                    : [
                        'Focus on 15s Viral Reel + Hook',
                        'Target Luxury / Bridal Buyers',
                        'Use Hinglish / Regional Caption',
                      ],
                signals,
                detectedRegion: market.region,
                detectedCountry: market.countryCode,
                detectedLanguage: market.language,
                readyToGenerate,
              };
            }
          }
        }
      } catch {
        // Fallback below
      }
    }

    const reply =
      userTurns === 1
        ? `Great starting idea for ${market.region}! Right now in ${market.countryCode}, "${signals.instagramTrends[0]}" is driving the strongest organic saves & shares, backed by "${signals.googleTrends[0]}". I recommend leading with a 15s Reveal Reel + 3-Slide Texture Carousel around ${signals.bestPostingWindow}. Who is your main buyer (bridal, festive gifting, or everyday D2C), and do you want ${market.language} or Hinglish captions?`
        : `Got it — locking in that direction for ${market.region} (${market.language}). Your strongest opening hook is "${signals.viralHooks[0]}". Reply with any price/offer detail you want highlighted, or click **Generate Ready-to-Post Kit (5 Cr)** below whenever you're ready.`;

    return {
      reply,
      quickReplies: [
        'Lead with 15s Drape Reveal Reel',
        'Target Festive / Bridal Buyers',
        'Make the caption punchy & sales-focused',
      ],
      signals,
      detectedRegion: market.region,
      detectedCountry: market.countryCode,
      detectedLanguage: market.language,
      readyToGenerate,
    };
  });

const generateKitInputSchema = z.object({
  accessToken: z.string().min(1),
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
 * Generates ready-to-post Instagram / Social Media cards from the chat strategy (5 Cr).
 */
export const generateSocialPostKit = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof generateKitInputSchema>) => generateKitInputSchema.parse(data))
  .handler(async ({ data }): Promise<{ cards: SocialPostCard[]; signals: MarketSocialSignals; totalCreditsAfter?: number }> => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const rl = await checkDistributedRateLimit(`social_kit:${verified.id}`, 15, 60 * 60 * 1000);
    if (!rl.allowed) throw new Error(`Rate limit reached. Retry in ${rl.retryAfterSeconds}s.`);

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
      idempotencyKey: `social-kit-${verified.id}-${Date.now()}`,
      reason: 'Social Media Agent Ready-to-Post Kit',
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

      const allCards: SocialPostCard[] = [
        {
          id: 'ig-post',
          format: 'ad_photo',
          formatLabel: 'Instagram Post (4:5)',
          title: `Hero Feed Post — ${market.region}`,
          hook: signals.viralHooks[0] || `See the real drape of ${market.topic.slice(0, 32)}`,
          caption: `${signals.viralHooks[0]}\n\nCrafted for ${market.region} (${market.language}) — studio-accurate color, breathable weave, and effortless styling from day to evening.\n\nComment "LINK" or tap bio to order.`,
          hashtags: ['#ATELIERStudio', '#InstagramFashion', '#StyleEdit', '#ShopTheDrop'],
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
          caption: `Swipe through every detail before you decide →\n1. Full silhouette\n2. Macro fabric texture\n3. Occasion styling for ${market.region}\n\nSave this post for your next wardrobe refresh.`,
          hashtags: ['#FashionCarousel', '#FabricDetails', '#Lookbook', '#OOTD'],
          cta: 'Save & DM "STYLE" for personal pairing help',
          whereToPost: 'Instagram Carousel (4:5)',
          whenToPost: '12:30 PM – 2:00 PM local time',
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
          hashtags: ['#StoryPoll', '#NewDrop'],
          cta: 'Poll Sticker: "Evening Glam ✨" vs "Daytime Chic ☀️"',
          whereToPost: 'Instagram Stories (9:16) with Poll + Link Sticker',
          whenToPost: '6:00 PM – 7:30 PM local time',
          visualPrompt: `9:16 vertical candid Instagram story shot of ${market.topic}, lifestyle lighting`,
        },
        {
          id: 'ig-reel',
          format: 'reels',
          formatLabel: '15s Reel (9:16)',
          title: '15s Viral Drape & Reveal Reel',
          hook: signals.viralHooks[2] || 'POV: You found the look everyone is saving',
          caption: `${signals.viralHooks[2]}\n\nWatch how it catches the light in real movement. Limited studio batch available now.`,
          hashtags: ['#ReelsFashion', '#TrendingReels', '#StyleReel', '#D2CFashion'],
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

      return { cards, signals, totalCreditsAfter: debit.totalCreditsAfter };
    } catch (err) {
      await grantWalletCreditsServer({
        userId: verified.id,
        bucket: 'addon',
        credits: SOCIAL_KIT_CREDIT_COST,
        actionType: 'refund',
        referenceId: refId,
        idempotencyKey: `refund-${refId}`,
        reason: 'Auto-refund: Social Kit generation error',
      }).catch(() => {});
      throw err;
    }
  });

const visualInputSchema = z.object({
  accessToken: z.string().min(1),
  prompt: z.string().min(3).max(600),
});

/**
 * Generates a single visual for a Social Post Card on demand (1 Cr).
 */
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
      reason: 'Social Agent Visual Render',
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
