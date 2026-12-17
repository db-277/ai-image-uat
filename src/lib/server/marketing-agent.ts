import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { CREDIT_COSTS } from '../plans';
import { checkDistributedRateLimit } from './core/security';
import {
  getSupabaseServerConfig,
  supabaseRest,
  verifySupabaseAccessToken,
} from './core/supabase-admin';
import {
  conductRegionalMarketResearch,
  type MarketIntelligenceBrief,
} from './market-research';
import {
  consumeWalletCreditsServer,
  getWalletSnapshotForUser,
  grantWalletCreditsServer,
} from './wallet';

export const MAX_CAMPAIGN_CHAT_TURNS = 20;
export const MAX_CAMPAIGN_WEEKLY_CHECKINS = 4;
export const CAMPAIGN_CREDIT_COST = CREDIT_COSTS.MARKETING_CAMPAIGN; // 5 Credits

export interface ProductionScriptBeat {
  beatRange: string;
  visualCue: string;
  voiceoverLine: string;
  captionOverlay: string;
  cameraNote: string;
}

export interface ReelScriptItem {
  id: string;
  title: string;
  hook: string;
  body: string;
  cta: string;
  visualDirection: string;
  beats?: ProductionScriptBeat[];
}

export interface PromotionalAssetItem {
  id: string;
  format: 'ad_photo' | 'story' | 'carousel' | 'before_after' | 'informative';
  formatLabel: string;
  title: string;
  whereToPost: string;
  whenToPost: string;
  howToPublish: string;
  hook: string;
  caption: string;
  hashtags: string[];
  cta: string;
  interactivePrompt?: string;
  slides?: string[];
  visualPrompt: string;
  aspectRatio: '1:1' | '4:5' | '9:16';
  generatedImageUrl?: string;
}

export interface GrowthProjections {
  targetReach: string;
  estImpressions: string;
  targetCtr: string;
  estCpc: string;
  estCpa: string;
  targetRoas: string;
  budgetSplit: string;
}

export interface CampaignPlaybook {
  executiveSummary: string;
  buyerPersonas: Array<{ name: string; profile: string; painPoint: string; trigger: string }>;
  contentCalendar: Array<{ week: number; theme: string; cadence: string; deliverables: string[] }>;
  reelScripts: ReelScriptItem[];
  promotionalAssets?: PromotionalAssetItem[];
  growthProjections?: GrowthProjections;
  metaAdsPlan: {
    objective: string;
    dailyBudgetSuggestion: string;
    targetingSummary: string;
    primaryText: string;
    headline: string;
    placement?: string;
    ctaButton?: string;
    howToSetup?: string;
  };
}

export interface UploadedCampaignMedia {
  name: string;
  mimeType: string;
  url: string;
}

export interface CampaignBriefSnapshot {
  brandName?: string;
  brandTone?: string;
  priceRange?: string;
  competitors?: string;
  referenceUrl?: string;
  monthlyAdBudget?: string;
  salesChannel?: string;
  kpiTarget?: string;
  seasonalEvent?: string;
  selectedFormat?: 'full_pack' | 'ad_photo' | 'carousel' | 'story' | 'reels' | 'meta_ad';
  attachedAssetUrls?: string[];
  uploadedMedia?: UploadedCampaignMedia[];
  approvedAngleIds?: string[];
  competitorNotes?: string;
  workflowStage?: number;
}

export interface CampaignRecord {
  id: string;
  userId: string;
  title: string;
  targetRegion: string;
  countryCode: string;
  language: string;
  industryNiche: string;
  objective: 'sales' | 'awareness' | 'leads' | 'launch';
  brandKitSnapshot: CampaignBriefSnapshot;
  researchBrief: MarketIntelligenceBrief;
  playbook: CampaignPlaybook;
  chatTurnsUsed: number;
  checkinsUsed: number;
  creditsCharged: number;
  status: 'researching' | 'active' | 'completed' | 'archived';
  createdAt: string;
}

export interface CampaignMessageRecord {
  id: string;
  campaignId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: string;
}

export interface WeeklyCheckinRecord {
  id: string;
  campaignId: string;
  weekNumber: number;
  metricsSnapshot: Record<string, number | string>;
  aiDiagnosis: string;
  nextWeekActions: string[];
  createdAt: string;
}

const globalDevCampaigns = globalThis as typeof globalThis & {
  __atelierDevCampaigns?: Map<string, CampaignRecord>;
  __atelierDevCampaignMsgs?: Map<string, CampaignMessageRecord[]>;
  __atelierDevCampaignCheckins?: Map<string, WeeklyCheckinRecord[]>;
};

function getDevStores() {
  if (!globalDevCampaigns.__atelierDevCampaigns) {
    globalDevCampaigns.__atelierDevCampaigns = new Map();
  }
  if (!globalDevCampaigns.__atelierDevCampaignMsgs) {
    globalDevCampaigns.__atelierDevCampaignMsgs = new Map();
  }
  if (!globalDevCampaigns.__atelierDevCampaignCheckins) {
    globalDevCampaigns.__atelierDevCampaignCheckins = new Map();
  }
  return {
    campaigns: globalDevCampaigns.__atelierDevCampaigns,
    messages: globalDevCampaigns.__atelierDevCampaignMsgs,
    checkins: globalDevCampaigns.__atelierDevCampaignCheckins,
  };
}

async function synthesizePlaybook(params: {
  title: string;
  targetRegion: string;
  countryCode: string;
  language: string;
  industryNiche: string;
  objective: string;
  brandName: string;
  brief: MarketIntelligenceBrief;
  enterpriseBrief?: CampaignBriefSnapshot;
}): Promise<CampaignPlaybook> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    try {
      const eb = params.enterpriseBrief || {};
      const prompt = `You are the Creative & Performance Director of ATELIER Marketing Team.
Build an agency-grade campaign playbook for:
- Brand: ${params.brandName}
- Brand Tone: ${eb.brandTone || 'Contemporary Editorial'}
- Price / AOV Range: ${eb.priceRange || 'Mid-to-Premium'}
- Key Competitors: ${eb.competitors || 'Regional D2C fashion brands'}
- Monthly Paid Ad Budget: ${eb.monthlyAdBudget || '₹25,000 – ₹50,000 / mo'}
- Primary Sales Channel: ${eb.salesChannel || 'D2C Storefront & Instagram'}
- Success KPI Target: ${eb.kpiTarget || '3.0x ROAS'}
- Seasonal / Retail Context: ${eb.seasonalEvent || 'Evergreen drop'}
- Campaign: ${params.title}
- Region: ${params.targetRegion} (${params.countryCode}) in ${params.language}
- Niche: ${params.industryNiche}
- Objective: ${params.objective}
- Regional Research: ${JSON.stringify(params.brief)}

Return ONLY valid JSON:
{
  "executiveSummary": "2-3 sentence strategic direction",
  "buyerPersonas": [{"name": "...", "profile": "...", "painPoint": "...", "trigger": "..."}],
  "contentCalendar": [
    {"week": 1, "theme": "...", "cadence": "4 Reels + 3 Carousels", "deliverables": ["..."]},
    {"week": 2, "theme": "...", "cadence": "...", "deliverables": ["..."]},
    {"week": 3, "theme": "...", "cadence": "...", "deliverables": ["..."]},
    {"week": 4, "theme": "...", "cadence": "...", "deliverables": ["..."]}
  ],
  "reelScripts": [
    {
      "id": "reel-1",
      "title": "...",
      "hook": "0-3s hook",
      "body": "3-12s script",
      "cta": "12-15s CTA",
      "visualDirection": "...",
      "beats": [
        {"beatRange": "0–3s", "visualCue": "...", "voiceoverLine": "...", "captionOverlay": "...", "cameraNote": "..."},
        {"beatRange": "3–10s", "visualCue": "...", "voiceoverLine": "...", "captionOverlay": "...", "cameraNote": "..."},
        {"beatRange": "10–13s", "visualCue": "...", "voiceoverLine": "...", "captionOverlay": "...", "cameraNote": "..."},
        {"beatRange": "13–15s", "visualCue": "...", "voiceoverLine": "...", "captionOverlay": "...", "cameraNote": "..."}
      ]
    }
  ],
  "promotionalAssets": [
    {
      "id": "promo-ad-photo",
      "format": "ad_photo",
      "formatLabel": "Ad Photo (4:5)",
      "title": "...",
      "whereToPost": "Instagram Feed & Meta Advantage+ Ads",
      "whenToPost": "Day 1 · 7:30 PM local time",
      "howToPublish": "Exact upload steps, aspect ratio, product tag & ad CTA",
      "hook": "Opening first line",
      "caption": "Full ready-to-paste caption in target language",
      "hashtags": ["#tag1", "#tag2", "#tag3", "#tag4", "#tag5"],
      "cta": "Exact CTA",
      "visualPrompt": "High-fashion studio promo photo prompt",
      "aspectRatio": "4:5"
    },
    {
      "id": "promo-story",
      "format": "story",
      "formatLabel": "Interactive Story (9:16)",
      "title": "...",
      "whereToPost": "Instagram & Facebook Stories",
      "whenToPost": "Day 2 · 1:00 PM local time",
      "howToPublish": "Upload 9:16 visual + add Poll / Q&A sticker",
      "hook": "...",
      "caption": "...",
      "hashtags": ["#tag1", "#tag2"],
      "cta": "Vote or DM keyword",
      "interactivePrompt": "Poll: Which styling? A) Classic / B) Festive",
      "visualPrompt": "Vertical 9:16 editorial story frame prompt",
      "aspectRatio": "9:16"
    },
    {
      "id": "promo-carousel",
      "format": "carousel",
      "formatLabel": "Multi-Slide Carousel (4:5)",
      "title": "...",
      "whereToPost": "Instagram Feed Carousel",
      "whenToPost": "Day 3 · 8:00 PM local time",
      "howToPublish": "Upload 4-5 slides in order with save-worthy CTA",
      "hook": "...",
      "caption": "...",
      "hashtags": ["#tag1", "#tag2", "#tag3"],
      "cta": "Save this guide",
      "slides": ["Slide 1: Hero Look", "Slide 2: Macro Fabric", "Slide 3: 3 Ways to Style", "Slide 4: Fit & Offer"],
      "visualPrompt": "Editorial carousel cover photo prompt",
      "aspectRatio": "4:5"
    },
    {
      "id": "promo-before-after",
      "format": "before_after",
      "formatLabel": "Before / After Proof (1:1)",
      "title": "...",
      "whereToPost": "Instagram Feed & Meta Retargeting",
      "whenToPost": "Day 5 · 7:00 PM local time",
      "howToPublish": "Pair flat-lay garment with on-model studio look",
      "hook": "...",
      "caption": "...",
      "hashtags": ["#tag1", "#tag2"],
      "cta": "Shop the real fit",
      "visualPrompt": "Split flat-lay vs on-model studio comparison prompt",
      "aspectRatio": "1:1"
    },
    {
      "id": "promo-informative",
      "format": "informative",
      "formatLabel": "Informative Craft Post (4:5)",
      "title": "...",
      "whereToPost": "Instagram Feed & Pinterest",
      "whenToPost": "Day 6 · 11:30 AM local time",
      "howToPublish": "Post clean macro detail with fabric/care caption",
      "hook": "...",
      "caption": "...",
      "hashtags": ["#tag1", "#tag2"],
      "cta": "DM for fabric & sizing details",
      "visualPrompt": "Macro studio textile & craftsmanship close-up prompt",
      "aspectRatio": "4:5"
    }
  ],
  "growthProjections": {
    "targetReach": "45,000 – 75,000",
    "estImpressions": "90,000 – 140,000",
    "targetCtr": "1.6% – 2.4%",
    "estCpc": "₹8 – ₹16 / click",
    "estCpa": "₹320 – ₹580 / order",
    "targetRoas": "3.0x – 4.2x",
    "budgetSplit": "65% Prospecting Reels/Ads · 25% Retargeting Before/After · 10% Story Boost"
  },
  "metaAdsPlan": {
    "objective": "OUTCOME_SALES",
    "dailyBudgetSuggestion": "₹500 - ₹1,200 / day",
    "targetingSummary": "...",
    "primaryText": "...",
    "headline": "..."
  }
}`;

      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.5, responseMimeType: 'application/json' },
          }),
          signal: AbortSignal.timeout(14000),
        }
      );
      if (resp.ok) {
        const json = (await resp.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const parsed = JSON.parse(text) as CampaignPlaybook;
          if (parsed.executiveSummary && Array.isArray(parsed.reelScripts)) {
            return parsed;
          }
        }
      }
    } catch {
      // Deterministic fallback below
    }
  }

  return {
    executiveSummary: `${params.brandName} will capture high-intent ${params.industryNiche} buyers in ${params.targetRegion} (${params.countryCode}) by pairing ATELIER studio lookbook imagery with localized 15s Reels and Meta Advantage+ retargeting.`,
    buyerPersonas: [
      {
        name: `${params.targetRegion} Style-Conscious Buyer`,
        profile: `24–38 urban professional shopping via Instagram & mobile storefront in ${params.language}.`,
        painPoint: 'Unsure how flat-lay garments actually drape or fit in real life.',
        trigger: 'Studio on-model motion reels + macro fabric detail shots.',
      },
      {
        name: 'Occasion & Festive Gifter',
        profile: '28–45 high-AOV shopper browsing seasonal collections.',
        painPoint: 'Generic catalog photos lack trust for premium price points.',
        trigger: 'Curated multi-piece outfit styling + clear quality guarantee.',
      },
    ],
    contentCalendar: [
      {
        week: 1,
        theme: 'Launch & Hook Testing',
        cadence: '4 Reels · 2 Carousels · Daily Stories',
        deliverables: ['3× 15s On-Model Transformation Reels', '2× Fabric Detail Carousels'],
      },
      {
        week: 2,
        theme: 'Social Proof & Styling Versatility',
        cadence: '3 Reels · 3 Carousels',
        deliverables: ['3 Ways to Style Reel', 'Meta Ads Engagement Retargeting'],
      },
      {
        week: 3,
        theme: 'Conversion Push & Offer',
        cadence: '4 Reels · 2 Meta Ad Sets',
        deliverables: ['Limited-Drop Urgency Reel', 'Dynamic Catalog Carousel Ad'],
      },
      {
        week: 4,
        theme: 'Retargeting & Scale Winners',
        cadence: '3 Reels · Winner Scaling',
        deliverables: ['Scale Top-CTR Creative by 25%', 'Month-End Archive Clearance Push'],
      },
    ],
    reelScripts: [
      {
        id: 'reel-1',
        title: 'Flat-Lay to Studio Runway',
        hook: `Wait until you see how this ${params.industryNiche} piece drapes on-model.`,
        body: `Designed for ${params.targetRegion} evenings—notice the tailored silhouette, breathable finish, and studio-grade color accuracy.`,
        cta: 'Tap the link in bio to shop the drop before sizes sell out.',
        visualDirection: '0-3s flat-lay cut → 3-12s 9:16 slow-motion studio turn → 12-15s brand CTA card.',
        beats: [
          {
            beatRange: '0–3s',
            visualCue: 'Flat-lay garment held on warm plaster surface; crisp snap-cut to on-model reveal.',
            voiceoverLine: `Wait until you see how this ${params.industryNiche} piece drapes on-model.`,
            captionOverlay: 'FLAT-LAY vs. REAL DRAPE',
            cameraNote: 'Overhead static → eye-level snap zoom',
          },
          {
            beatRange: '3–10s',
            visualCue: 'Slow-motion half-turn showcasing shoulder line, hem movement, and natural studio light.',
            voiceoverLine: `Designed for ${params.targetRegion} evenings—tailored silhouette, breathable finish, true-to-life color.`,
            captionOverlay: 'BUILT TO MOVE WITH YOU',
            cameraNote: '9:16 gimbal push-in, 60fps',
          },
          {
            beatRange: '10–13s',
            visualCue: 'Close-up detail framing on neckline, stitching, and accessory pairing.',
            voiceoverLine: 'Check the drape and finish up close before you choose your size.',
            captionOverlay: 'STUDIO-VERIFIED FIT',
            cameraNote: 'Macro 50mm rack focus',
          },
          {
            beatRange: '13–15s',
            visualCue: 'Clean full-length editorial lockup with subtle drop badge and CTA.',
            voiceoverLine: 'Tap the link in bio to shop the drop before sizes sell out.',
            captionOverlay: 'SHOP THE DROP →',
            cameraNote: 'Static hero end-card',
          },
        ],
      },
      {
        id: 'reel-2',
        title: 'Macro Texture & Craft Check',
        hook: 'Most brands hide their fabric. Look closely at this weave.',
        body: `From stitch precision to natural movement, this ${params.brandName} piece is built to stand out in ${params.targetRegion}.`,
        cta: 'Save this look or DM "ATELIER" for instant sizing.',
        visualDirection: 'Close-up fabric pan → full-length editorial pose in warm daylight.',
        beats: [
          {
            beatRange: '0–3s',
            visualCue: 'Extreme macro slide across fabric weave and trim detailing in directional daylight.',
            voiceoverLine: 'Most brands hide their fabric. Look closely at this weave.',
            captionOverlay: 'ZOOM IN ON THIS FABRIC',
            cameraNote: 'Macro lateral slider',
          },
          {
            beatRange: '3–10s',
            visualCue: 'Cut to full-body studio walk highlighting crease resistance and tailored structure.',
            voiceoverLine: `From stitch precision to natural movement, this ${params.brandName} piece is built to stand out in ${params.targetRegion}.`,
            captionOverlay: 'CRAFTED FOR EVERY ANGLE',
            cameraNote: 'Handheld slow track',
          },
          {
            beatRange: '10–13s',
            visualCue: 'Side-profile turn and pocket/sleeve construction highlight.',
            voiceoverLine: 'True editorial quality you can actually feel on first wear.',
            captionOverlay: 'NO COMPROMISE FINISH',
            cameraNote: 'Medium close-up pivot',
          },
          {
            beatRange: '13–15s',
            visualCue: 'Brand wordmark overlay with DM keyword prompt.',
            voiceoverLine: 'Save this look or DM "ATELIER" for instant sizing.',
            captionOverlay: 'DM "ATELIER" FOR SIZING',
            cameraNote: 'Clean end-card fade',
          },
        ],
      },
      {
        id: 'reel-3',
        title: '3-Second Wardrobe Upgrade',
        hook: `If you're dressing up in ${params.targetRegion} this weekend, watch this.`,
        body: `Pair this primary piece with clean tailored separates for effortless day-to-night polish.`,
        cta: 'Shop now—express shipping live.',
        visualDirection: 'Fast split-screen outfit reveal with synced beat captions.',
        beats: [
          {
            beatRange: '0–3s',
            visualCue: 'Rapid 3-frame split-screen teaser showing work, dinner, and festive styling.',
            voiceoverLine: `If you're dressing up in ${params.targetRegion} this weekend, watch this.`,
            captionOverlay: '1 PIECE · 3 LOOKS',
            cameraNote: 'Beat-synced jump cuts',
          },
          {
            beatRange: '3–10s',
            visualCue: 'Sequential look swaps keeping the hero garment anchored in frame.',
            voiceoverLine: 'Pair this primary piece with clean tailored separates for effortless day-to-night polish.',
            captionOverlay: 'DAY → DINNER → FESTIVE',
            cameraNote: 'Locked tripod match-cuts',
          },
          {
            beatRange: '10–13s',
            visualCue: 'Quick glance back over shoulder in final evening look.',
            voiceoverLine: 'One versatile silhouette that lowers your cost-per-wear immediately.',
            captionOverlay: 'EFFORTLESS VERSATILITY',
            cameraNote: 'Gentle pull-back reveal',
          },
          {
            beatRange: '13–15s',
            visualCue: 'Hero portrait with express shipping callout.',
            voiceoverLine: 'Shop now—express shipping live.',
            captionOverlay: 'EXPRESS SHIPPING LIVE',
            cameraNote: 'Static hero CTA card',
          },
        ],
      },
    ],
    promotionalAssets: [
      {
        id: 'promo-ad-photo',
        format: 'ad_photo',
        formatLabel: 'Ad Photo (4:5)',
        title: `Hero Studio Promo — ${params.industryNiche}`,
        whereToPost: 'Instagram Feed & Meta Advantage+ Ads',
        whenToPost: `Day 1 · 7:30 PM (${params.targetRegion} prime scroll window)`,
        howToPublish:
          'Upload 4:5 vertical portrait, tag product catalog item, set CTA button to "Shop Now", and enable dynamic text optimization.',
        hook: `See how ${params.industryNiche} actually drapes in real studio daylight.`,
        caption: `See how ${params.industryNiche} actually drapes in real studio daylight.\n\nCrafted for ${params.targetRegion} — clean tailoring, true-to-life color, and breathable all-day comfort.\n\nTap "Shop Now" or comment "LINK" to get direct sizing & express delivery details.`,
        hashtags: ['#ATELIERStudio', '#D2CFashion', '#EditorialLookbook', '#ShopTheDrop', '#StyleEdit'],
        cta: 'Shop Now — Express Dispatch Live',
        visualPrompt: `High-fashion commercial studio promotional photograph for ${params.industryNiche}, warm plaster architectural backdrop, editorial daylight, crisp garment texture, luxury D2C campaign aesthetic, 4:5 composition`,
        aspectRatio: '4:5',
      },
      {
        id: 'promo-story',
        format: 'story',
        formatLabel: 'Interactive Story (9:16)',
        title: 'Style Vote & DM Trigger Story',
        whereToPost: 'Instagram Stories & Facebook Stories',
        whenToPost: 'Day 2 · 1:00 PM (lunchtime high-reply window)',
        howToPublish:
          'Upload 9:16 vertical visual, place a Poll sticker in the lower third, and follow up via DM with voters within 2 hours.',
        hook: 'Which look wins for this weekend?',
        caption: 'Vote below and we will DM you the exact styling & price breakdown.',
        hashtags: ['#StylePoll', '#OutfitCheck', '#NewDrop'],
        cta: 'Vote in Poll or Reply "SIZE"',
        interactivePrompt: 'Poll Sticker: "How would you wear this?" → Option A: Day Brunch | Option B: Evening Festive  ·  Q&A Sticker: "Ask anything about fabric or fit"',
        visualPrompt: `Vertical 9:16 editorial Instagram Story fashion photo showcasing ${params.industryNiche} with clean negative space at bottom for interactive poll sticker, warm natural light`,
        aspectRatio: '9:16',
      },
      {
        id: 'promo-carousel',
        format: 'carousel',
        formatLabel: 'Multi-Slide Carousel (4:5)',
        title: '4-Slide Fabric, Fit & Styling Breakdown',
        whereToPost: 'Instagram Feed Carousel (Organic + Boosted)',
        whenToPost: 'Day 3 · 8:00 PM (peak save-rate evening slot)',
        howToPublish:
          'Upload 4 slides in 4:5 ratio. Keep Slide 1 bold with a clean hook title; Slide 4 must end with a Save/Shop CTA.',
        hook: `4 reasons ${params.targetRegion} buyers are saving this ${params.industryNiche} look`,
        caption: `Swipe through the full breakdown before ordering →\n1. Full silhouette & real drape\n2. Close-up weave & stitch finish\n3. 3 effortless ways to style it\n4. Fit & care guide\n\nSave this post for your next event or tap the link in bio.`,
        hashtags: ['#3WaysToStyle', '#WardrobeStaple', '#FabricFirst', '#Lookbook', '#FashionGuide'],
        cta: 'Save Post & Tap Link in Bio',
        slides: [
          'Slide 1: Hero full-length look ("Swipe for Real Fit & Fabric")',
          'Slide 2: Macro weave & stitch detail',
          'Slide 3: Day-to-evening styling pairings',
          'Slide 4: Size chart highlight + Limited Drop CTA',
        ],
        visualPrompt: `Clean 4:5 editorial fashion lookbook hero slide for ${params.industryNiche}, crisp studio lighting, neutral stone backdrop`,
        aspectRatio: '4:5',
      },
      {
        id: 'promo-before-after',
        format: 'before_after',
        formatLabel: 'Before / After Proof (1:1)',
        title: 'Flat-Lay vs. Real On-Model Drape',
        whereToPost: 'Instagram Feed & Meta Retargeting Ad Set',
        whenToPost: 'Day 5 · 7:00 PM',
        howToPublish:
          'Pair your flat-lay garment photo with your ATELIER on-model render side-by-side to eliminate fit uncertainty for retargeted visitors.',
        hook: 'Online flat-lay vs. how it actually looks on-model.',
        caption: `No guesswork before checkout.\nLeft: Original flat-lay garment.\nRight: True drape, proportions, and natural studio color on-model.\n\nOrder with confidence — express shipping live across ${params.targetRegion}.`,
        hashtags: ['#RealFit', '#BeforeAndAfter', '#TransparentFashion', '#ShopSmart'],
        cta: 'Order Your Size Today',
        visualPrompt: `Split editorial studio comparison showing flat-lay garment alongside full-length on-model wearing ${params.industryNiche}, cohesive warm gallery lighting`,
        aspectRatio: '1:1',
      },
      {
        id: 'promo-informative',
        format: 'informative',
        formatLabel: 'Informative Craft Post (4:5)',
        title: 'Fabric & Cost-Per-Wear Guide',
        whereToPost: 'Instagram Feed & Pinterest',
        whenToPost: 'Day 6 · 11:30 AM',
        howToPublish:
          'Publish macro texture photo with educational caption answering common fabric & wash-care questions.',
        hook: 'Why breathable weave & seam finishing justify every rupee.',
        caption: `Quick fabric & care checklist:\n• Breathable natural finish built for ${params.targetRegion} weather\n• Reinforced seams for repeat wear\n• Easy steam-and-wear maintenance\n\nQuestions on sizing? Drop a comment below.`,
        hashtags: ['#SlowFashion', '#QualityCraft', '#FabricDetails', '#SmartWardrobe'],
        cta: 'Comment "CARE" for full garment guide',
        visualPrompt: `Macro editorial close-up of luxury ${params.industryNiche} textile weave and tailoring detail in soft directional daylight`,
        aspectRatio: '4:5',
      },
    ],
    growthProjections: {
      targetReach: '45,000 – 75,000',
      estImpressions: '90,000 – 145,000',
      targetCtr: '1.6% – 2.4%',
      estCpc: '₹9 – ₹16 / click',
      estCpa: '₹320 – ₹580 / order',
      targetRoas: '3.0x – 4.2x',
      budgetSplit: '65% Prospecting Reels & Ad Photo · 25% Retargeting Before/After · 10% Story Boost',
    },
    metaAdsPlan: {
      objective: params.objective === 'awareness' ? 'OUTCOME_AWARENESS' : 'OUTCOME_SALES',
      dailyBudgetSuggestion: '₹600 – ₹1,200 / day (70% Prospecting, 30% Retargeting)',
      targetingSummary: `${params.targetRegion} (${params.countryCode}) · Ages 22–44 · Fashion & Boutique Shoppers`,
      primaryText: `Studio-crafted ${params.industryNiche} made for ${params.targetRegion}. See the real drape and texture before you order.`,
      headline: `${params.brandName} — New ${params.targetRegion} Drop`,
      placement: 'Advantage+ Placements (IG Reels, IG Feed, IG Stories, FB Feed)',
      ctaButton: params.objective === 'leads' ? 'Send Message' : 'Shop Now',
      howToSetup: '1. Push PAUSED draft to Meta Ads Manager · 2. Attach your generated Ad Photo + 15s Reel · 3. Let run 72 hours before judging ROAS.',
    },
  };
}

export const createMarketingCampaign = createServerFn({ method: 'POST' })
  .validator(
    (data: {
      accessToken: string;
      title: string;
      targetRegion: string;
      countryCode: string;
      language: string;
      industryNiche: string;
      objective: 'sales' | 'awareness' | 'leads' | 'launch';
      brandName?: string;
      brandTone?: string;
      priceRange?: string;
      competitors?: string;
      referenceUrl?: string;
      monthlyAdBudget?: string;
      salesChannel?: string;
      kpiTarget?: string;
      seasonalEvent?: string;
      selectedFormat?: 'full_pack' | 'ad_photo' | 'carousel' | 'story' | 'reels' | 'meta_ad';
      attachedAssetUrls?: string[];
      uploadedMedia?: UploadedCampaignMedia[];
    }) =>
      z
        .object({
          accessToken: z.string().min(1),
          title: z.string().min(2).max(120),
          targetRegion: z.string().min(2).max(80),
          countryCode: z.string().min(2).max(8).default('IN'),
          language: z.string().min(2).max(40).default('English'),
          industryNiche: z.string().min(2).max(100),
          objective: z.enum(['sales', 'awareness', 'leads', 'launch']),
          brandName: z.string().optional(),
          brandTone: z.string().optional(),
          priceRange: z.string().optional(),
          competitors: z.string().optional(),
          referenceUrl: z.string().max(500).optional(),
          monthlyAdBudget: z.string().optional(),
          salesChannel: z.string().optional(),
          kpiTarget: z.string().optional(),
          seasonalEvent: z.string().optional(),
          selectedFormat: z
            .enum(['full_pack', 'ad_photo', 'carousel', 'story', 'reels', 'meta_ad'])
            .optional(),
          attachedAssetUrls: z.array(z.string()).max(8).optional(),
          uploadedMedia: z
            .array(
              z.object({
                name: z.string().min(1).max(120),
                mimeType: z.string().min(1).max(80),
                url: z.string().min(1),
              })
            )
            .max(4)
            .optional(),
        })
        .parse(data)
  )
  .handler(async ({ data }) => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const rl = await checkDistributedRateLimit(`campaign_create:${verified.id}`, 10, 60 * 60 * 1000);
    if (!rl.allowed) {
      throw new Error(`Rate limit reached. Retry in ${rl.retryAfterSeconds}s.`);
    }

    const wallet = await getWalletSnapshotForUser(verified.id);
    if (!wallet.marketingAccess) {
      throw new Error(
        'ATELIER Marketing Team requires Studio Growth (₹999/mo) or Atelier Pro (₹1,799/mo).'
      );
    }
    if (wallet.campaignsUsedThisMonth >= wallet.campaignQuota && wallet.addonCredits < CAMPAIGN_CREDIT_COST) {
      throw new Error(
        `Monthly campaign quota (${wallet.campaignQuota}) reached. Buy Add-On credits to launch extra campaigns.`
      );
    }
    if (wallet.totalCredits < CAMPAIGN_CREDIT_COST) {
      throw new Error(`Insufficient credits (${CAMPAIGN_CREDIT_COST} Cr required).`);
    }

    const campaignId = crypto.randomUUID();
    const idemKey = `camp_create:${campaignId}`;

    const debit = await consumeWalletCreditsServer({
      userId: verified.id,
      credits: CAMPAIGN_CREDIT_COST,
      actionType: 'campaign_create',
      referenceId: campaignId,
      idempotencyKey: idemKey,
      reason: `ATELIER Marketing Team campaign: ${data.title}`,
    });
    if (!debit.ok) {
      throw new Error(debit.error || 'Could not reserve credits for campaign.');
    }

    try {
      const researchBrief = await conductRegionalMarketResearch({
        targetRegion: data.targetRegion,
        countryCode: data.countryCode,
        language: data.language,
        industryNiche: data.industryNiche,
        objective: data.objective,
        competitors: data.competitors,
        referenceUrl: data.referenceUrl,
      });

      const enterpriseBrief: CampaignBriefSnapshot = {
        brandName: data.brandName?.trim() || 'ATELIER Brand',
        brandTone: data.brandTone?.trim(),
        priceRange: data.priceRange?.trim(),
        competitors: data.competitors?.trim(),
        referenceUrl: data.referenceUrl?.trim(),
        monthlyAdBudget: data.monthlyAdBudget?.trim(),
        salesChannel: data.salesChannel?.trim(),
        kpiTarget: data.kpiTarget?.trim(),
        seasonalEvent: data.seasonalEvent?.trim(),
        selectedFormat: data.selectedFormat || 'full_pack',
        attachedAssetUrls: data.attachedAssetUrls || [],
        uploadedMedia: data.uploadedMedia || [],
      };

      const playbook = await synthesizePlaybook({
        title: data.title,
        targetRegion: data.targetRegion,
        countryCode: data.countryCode,
        language: data.language,
        industryNiche: data.industryNiche,
        objective: data.objective,
        brandName: enterpriseBrief.brandName || 'ATELIER Brand',
        brief: researchBrief,
        enterpriseBrief,
      });

      const record: CampaignRecord = {
        id: campaignId,
        userId: verified.id,
        title: data.title.trim(),
        targetRegion: data.targetRegion.trim(),
        countryCode: data.countryCode.trim().toUpperCase(),
        language: data.language.trim(),
        industryNiche: data.industryNiche.trim(),
        objective: data.objective,
        brandKitSnapshot: enterpriseBrief,
        researchBrief,
        playbook,
        chatTurnsUsed: 0,
        checkinsUsed: 0,
        creditsCharged: CAMPAIGN_CREDIT_COST,
        status: 'active',
        createdAt: new Date().toISOString(),
      };

      const cfg = getSupabaseServerConfig();
      if (cfg) {
        await supabaseRest('marketing_campaigns', {
          method: 'POST',
          body: JSON.stringify({
            id: record.id,
            user_id: record.userId,
            title: record.title,
            target_region: record.targetRegion,
            country_code: record.countryCode,
            language: record.language,
            industry_niche: record.industryNiche,
            objective: record.objective,
            brand_kit_snapshot: record.brandKitSnapshot,
            research_brief: record.researchBrief,
            playbook: record.playbook,
            chat_turns_used: 0,
            checkins_used: 0,
            credits_charged: CAMPAIGN_CREDIT_COST,
            status: 'active',
          }),
        });
      } else {
        getDevStores().campaigns.set(record.id, record);
      }

      return { campaign: record, totalCreditsAfter: debit.totalCreditsAfter };
    } catch (err) {
      await grantWalletCreditsServer({
        userId: verified.id,
        bucket: 'addon',
        credits: CAMPAIGN_CREDIT_COST,
        actionType: 'refund',
        referenceId: campaignId,
        idempotencyKey: `refund:${idemKey}`,
        reason: 'Automatic refund: campaign research/synthesis failed',
      }).catch(() => undefined);
      throw err;
    }
  });

export const listMyCampaigns = createServerFn({ method: 'POST' })
  .validator((data: { accessToken: string }) =>
    z.object({ accessToken: z.string().min(1) }).parse(data)
  )
  .handler(async ({ data }) => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const cfg = getSupabaseServerConfig();
    if (!cfg) {
      const stores = getDevStores();
      const campaigns = Array.from(stores.campaigns.values()).filter(
        (c) => c.userId === verified.id
      );
      const ownedIds = new Set(campaigns.map((c) => c.id));
      const messagesByCampaign = Object.fromEntries(
        Array.from(stores.messages.entries()).filter(([id]) => ownedIds.has(id))
      );
      const checkinsByCampaign = Object.fromEntries(
        Array.from(stores.checkins.entries()).filter(([id]) => ownedIds.has(id))
      );
      return {
        campaigns,
        messagesByCampaign,
        checkinsByCampaign,
      };
    }

    const res = await supabaseRest<
      Array<{
        id: string;
        user_id: string;
        title: string;
        target_region: string;
        country_code: string;
        language: string;
        industry_niche: string;
        objective: 'sales' | 'awareness' | 'leads' | 'launch';
        brand_kit_snapshot: CampaignBriefSnapshot;
        research_brief: MarketIntelligenceBrief;
        playbook: CampaignPlaybook;
        chat_turns_used: number;
        checkins_used: number;
        credits_charged: number;
        status: 'researching' | 'active' | 'completed' | 'archived';
        created_at: string;
      }>
    >(
      `marketing_campaigns?user_id=eq.${encodeURIComponent(verified.id)}&order=created_at.desc`
    );

    const campaigns: CampaignRecord[] = (Array.isArray(res.data) ? res.data : []).map((r) => ({
      id: r.id,
      userId: r.user_id,
      title: r.title,
      targetRegion: r.target_region,
      countryCode: r.country_code,
      language: r.language,
      industryNiche: r.industry_niche,
      objective: r.objective,
      brandKitSnapshot: r.brand_kit_snapshot || {},
      researchBrief: r.research_brief,
      playbook: r.playbook,
      chatTurnsUsed: r.chat_turns_used,
      checkinsUsed: r.checkins_used,
      creditsCharged: r.credits_charged,
      status: r.status,
      createdAt: r.created_at,
    }));

    const messagesByCampaign: Record<string, CampaignMessageRecord[]> = {};
    const checkinsByCampaign: Record<string, WeeklyCheckinRecord[]> = {};

    if (campaigns.length > 0) {
      const [msgsRes, checkinsRes] = await Promise.all([
        supabaseRest<
          Array<{
            id: string;
            campaign_id: string;
            role: 'user' | 'assistant' | 'system';
            content: string;
            created_at: string;
          }>
        >(
          `marketing_campaign_messages?user_id=eq.${encodeURIComponent(verified.id)}&order=created_at.asc`
        ),
        supabaseRest<
          Array<{
            id: string;
            campaign_id: string;
            week_number: number;
            metrics_snapshot: Record<string, number | string>;
            ai_diagnosis: string;
            next_week_actions: string[];
            created_at: string;
          }>
        >(
          `marketing_weekly_checkins?user_id=eq.${encodeURIComponent(verified.id)}&order=week_number.asc`
        ),
      ]);

      for (const m of Array.isArray(msgsRes.data) ? msgsRes.data : []) {
        if (!messagesByCampaign[m.campaign_id]) messagesByCampaign[m.campaign_id] = [];
        messagesByCampaign[m.campaign_id].push({
          id: m.id,
          campaignId: m.campaign_id,
          role: m.role,
          content: m.content,
          createdAt: m.created_at,
        });
      }

      for (const ci of Array.isArray(checkinsRes.data) ? checkinsRes.data : []) {
        if (!checkinsByCampaign[ci.campaign_id]) checkinsByCampaign[ci.campaign_id] = [];
        checkinsByCampaign[ci.campaign_id].push({
          id: ci.id,
          campaignId: ci.campaign_id,
          weekNumber: ci.week_number,
          metricsSnapshot: ci.metrics_snapshot || {},
          aiDiagnosis: ci.ai_diagnosis,
          nextWeekActions: ci.next_week_actions || [],
          createdAt: ci.created_at,
        });
      }
    }

    return {
      campaigns,
      messagesByCampaign,
      checkinsByCampaign,
    };
  });

export const sendCampaignPartnerMessage = createServerFn({ method: 'POST' })
  .validator(
    (data: { accessToken: string; campaignId: string; message: string }) =>
      z
        .object({
          accessToken: z.string().min(1),
          campaignId: z.string().min(1),
          message: z.string().min(1).max(1500),
        })
        .parse(data)
  )
  .handler(async ({ data }) => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const rlChat = await checkDistributedRateLimit(`campaign_chat:${verified.id}`, 40, 60 * 60 * 1000);
    if (!rlChat.allowed) {
      throw new Error(`Rate limit reached. Retry in ${rlChat.retryAfterSeconds}s.`);
    }

    const cfg = getSupabaseServerConfig();
    let campaign: CampaignRecord | undefined;

    if (!cfg) {
      campaign = getDevStores().campaigns.get(data.campaignId);
    } else {
      const res = await supabaseRest<Array<{ id: string; user_id: string; title: string; target_region: string; industry_niche: string; chat_turns_used: number }>>(
        `marketing_campaigns?id=eq.${encodeURIComponent(data.campaignId)}&user_id=eq.${encodeURIComponent(verified.id)}&limit=1`
      );
      const row = Array.isArray(res.data) ? res.data[0] : undefined;
      if (row) {
        campaign = {
          id: row.id,
          userId: row.user_id,
          title: row.title,
          targetRegion: row.target_region,
          countryCode: 'IN',
          language: 'English',
          industryNiche: row.industry_niche,
          objective: 'sales',
          brandKitSnapshot: {},
          researchBrief: {} as MarketIntelligenceBrief,
          playbook: {} as CampaignPlaybook,
          chatTurnsUsed: row.chat_turns_used,
          checkinsUsed: 0,
          creditsCharged: 5,
          status: 'active',
          createdAt: '',
        };
      }
    }

    if (!campaign || campaign.userId !== verified.id) {
      throw new Error('Campaign not found.');
    }
    if (campaign.chatTurnsUsed >= MAX_CAMPAIGN_CHAT_TURNS) {
      throw new Error(
        `Partner Chat limit (${MAX_CAMPAIGN_CHAT_TURNS} turns) reached for this campaign.`
      );
    }

    let replyText = `For "${campaign.title}" in ${campaign.targetRegion}, focus your next creative iteration on a 3-second garment-to-model hook in Reels, pair it with a clear regional offer, and test 2 headline variants in Meta Ads.`;

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (apiKey) {
      try {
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
                      text: `You are ATELIER Marketing Partner advising on campaign "${campaign.title}" (${campaign.industryNiche} in ${campaign.targetRegion}). Answer concisely and actionably:\n\nUser: ${data.message}`,
                    },
                  ],
                },
              ],
            }),
            signal: AbortSignal.timeout(10000),
          }
        );
        if (resp.ok) {
          const json = (await resp.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const txt = json.candidates?.[0]?.content?.parts?.[0]?.text;
          if (txt) replyText = txt.trim();
        }
      } catch {
        // Keep deterministic reply
      }
    }

    const nextTurns = campaign.chatTurnsUsed + 1;
    const now = new Date().toISOString();
    const userMsg: CampaignMessageRecord = {
      id: crypto.randomUUID(),
      campaignId: campaign.id,
      role: 'user',
      content: data.message.trim(),
      createdAt: now,
    };
    const aiMsg: CampaignMessageRecord = {
      id: crypto.randomUUID(),
      campaignId: campaign.id,
      role: 'assistant',
      content: replyText,
      createdAt: now,
    };

    if (!cfg) {
      const stores = getDevStores();
      campaign.chatTurnsUsed = nextTurns;
      stores.campaigns.set(campaign.id, campaign);
      const list = stores.messages.get(campaign.id) || [];
      list.push(userMsg, aiMsg);
      stores.messages.set(campaign.id, list);
    } else {
      await Promise.all([
        supabaseRest('marketing_campaign_messages', {
          method: 'POST',
          body: JSON.stringify([
            { id: userMsg.id, campaign_id: campaign.id, user_id: verified.id, role: 'user', content: userMsg.content },
            { id: aiMsg.id, campaign_id: campaign.id, user_id: verified.id, role: 'assistant', content: aiMsg.content },
          ]),
        }),
        supabaseRest(`marketing_campaigns?id=eq.${encodeURIComponent(campaign.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ chat_turns_used: nextTurns, updated_at: now }),
        }),
      ]);
    }

    return { reply: aiMsg, chatTurnsUsed: nextTurns, maxTurns: MAX_CAMPAIGN_CHAT_TURNS };
  });

export const runWeeklyGrowthCheckin = createServerFn({ method: 'POST' })
  .validator(
    (data: {
      accessToken: string;
      campaignId: string;
      reach?: number;
      ctrPercent?: number;
      spendInr?: number;
      conversions?: number;
    }) =>
      z
        .object({
          accessToken: z.string().min(1),
          campaignId: z.string().min(1),
          reach: z.number().nonnegative().optional(),
          ctrPercent: z.number().nonnegative().optional(),
          spendInr: z.number().nonnegative().optional(),
          conversions: z.number().nonnegative().optional(),
        })
        .parse(data)
  )
  .handler(async ({ data }) => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const rlCheckin = await checkDistributedRateLimit(`campaign_checkin:${verified.id}`, 15, 60 * 60 * 1000);
    if (!rlCheckin.allowed) {
      throw new Error(`Rate limit reached. Retry in ${rlCheckin.retryAfterSeconds}s.`);
    }

    const cfg = getSupabaseServerConfig();
    let checkinsUsed = 0;
    let targetRegion = 'your target region';
    let title = 'Campaign';

    if (!cfg) {
      const camp = getDevStores().campaigns.get(data.campaignId);
      if (!camp || camp.userId !== verified.id) throw new Error('Campaign not found.');
      checkinsUsed = camp.checkinsUsed;
      targetRegion = camp.targetRegion;
      title = camp.title;
    } else {
      const res = await supabaseRest<Array<{ id: string; user_id: string; title: string; target_region: string; checkins_used: number }>>(
        `marketing_campaigns?id=eq.${encodeURIComponent(data.campaignId)}&user_id=eq.${encodeURIComponent(verified.id)}&limit=1`
      );
      const row = Array.isArray(res.data) ? res.data[0] : undefined;
      if (!row) throw new Error('Campaign not found.');
      checkinsUsed = row.checkins_used;
      targetRegion = row.target_region;
      title = row.title;
    }

    if (checkinsUsed >= MAX_CAMPAIGN_WEEKLY_CHECKINS) {
      throw new Error(
        `All ${MAX_CAMPAIGN_WEEKLY_CHECKINS} Weekly Growth Check-ins have been used for this campaign.`
      );
    }

    const weekNumber = checkinsUsed + 1;
    const reach = Number(data.reach ?? 0);
    const ctr = Number(data.ctrPercent ?? 1.4);
    const spendInr = Number(data.spendInr ?? 0);
    const conversions = Number(data.conversions ?? 0);
    const estimatedClicks = Math.max(1, Math.round((reach * ctr) / 100));
    const cpc = spendInr > 0 ? Math.round(spendInr / estimatedClicks) : 0;
    const cpa = conversions > 0 && spendInr > 0 ? Math.round(spendInr / conversions) : 0;
    const verdict = ctr >= 1.8 && conversions > 0 ? 'SCALE' : ctr >= 1.2 ? 'KEEP & ITERATE' : 'KILL & SWAP HOOK';

    const diagnosis =
      verdict === 'SCALE'
        ? `Week ${weekNumber} [${verdict}] for "${title}": Strong thumb-stop (${ctr}% CTR, ~₹${cpc} CPC${cpa ? `, ₹${cpa} CPA` : ''}) in ${targetRegion}. Increase budget by 20–25% on your winning 9:16 Reel and duplicate into Advantage+ Shopping.`
        : verdict === 'KEEP & ITERATE'
          ? `Week ${weekNumber} [${verdict}] for "${title}": Solid baseline (${ctr}% CTR, ~₹${cpc} CPC${cpa ? `, ₹${cpa} CPA` : ''}) in ${targetRegion}. Keep the core body video, but swap in 2 fresh 0–3s visual hooks to push CTR past 1.8%.`
          : `Week ${weekNumber} [${verdict}] for "${title}": Low scroll-stop (${ctr}% CTR) in ${targetRegion}. Pause this opening hook immediately, lead with an on-model drape transformation in the first 1.5s, and localize on-screen text.`;

    const actions =
      verdict === 'SCALE'
        ? [
            'Increase daily budget by 20% on top-CTR Reel without resetting learning.',
            'Launch 7-day ViewContent/AddToCart retargeting carousel.',
            'Test 1 new price-anchor hook against your winner as a control.',
          ]
        : [
            'Replacement Hook A: "Flat-lay vs. real studio drape in 3 seconds."',
            'Replacement Hook B: "Before you spend ₹3,000+ online, zoom in on this weave."',
            'Exclude past 7-day purchasers from prospecting ad set to lower CPM.',
          ];

    const record: WeeklyCheckinRecord = {
      id: crypto.randomUUID(),
      campaignId: data.campaignId,
      weekNumber,
      metricsSnapshot: {
        reach: data.reach ?? 0,
        ctrPercent: ctr,
        spendInr: data.spendInr ?? 0,
        conversions: data.conversions ?? 0,
      },
      aiDiagnosis: diagnosis,
      nextWeekActions: actions,
      createdAt: new Date().toISOString(),
    };

    if (!cfg) {
      const stores = getDevStores();
      const camp = stores.campaigns.get(data.campaignId)!;
      camp.checkinsUsed = weekNumber;
      stores.campaigns.set(camp.id, camp);
      const list = stores.checkins.get(camp.id) || [];
      list.push(record);
      stores.checkins.set(camp.id, list);
    } else {
      await Promise.all([
        supabaseRest('marketing_weekly_checkins', {
          method: 'POST',
          body: JSON.stringify({
            id: record.id,
            campaign_id: record.campaignId,
            user_id: verified.id,
            week_number: record.weekNumber,
            metrics_snapshot: record.metricsSnapshot,
            ai_diagnosis: record.aiDiagnosis,
            next_week_actions: record.nextWeekActions,
          }),
        }),
        supabaseRest(`marketing_campaigns?id=eq.${encodeURIComponent(data.campaignId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ checkins_used: weekNumber, updated_at: record.createdAt }),
        }),
      ]);
    }

    return { checkin: record, checkinsUsed: weekNumber, maxCheckins: MAX_CAMPAIGN_WEEKLY_CHECKINS };
  });

export const saveCampaignWorkflowState = createServerFn({ method: 'POST' })
  .validator(
    (data: {
      accessToken: string;
      campaignId: string;
      approvedAngleIds?: string[];
      competitorNotes?: string;
      workflowStage?: number;
    }) =>
      z
        .object({
          accessToken: z.string().min(1),
          campaignId: z.string().min(1),
          approvedAngleIds: z.array(z.string()).max(12).optional(),
          competitorNotes: z.string().max(1000).optional(),
          workflowStage: z.number().int().min(1).max(5).optional(),
        })
        .parse(data)
  )
  .handler(async ({ data }) => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const cfg = getSupabaseServerConfig();
    if (!cfg) {
      const camp = getDevStores().campaigns.get(data.campaignId);
      if (!camp || camp.userId !== verified.id) throw new Error('Campaign not found.');
      camp.brandKitSnapshot = {
        ...(camp.brandKitSnapshot || {}),
        ...(data.approvedAngleIds !== undefined ? { approvedAngleIds: data.approvedAngleIds } : {}),
        ...(data.competitorNotes !== undefined ? { competitorNotes: data.competitorNotes } : {}),
        ...(data.workflowStage !== undefined ? { workflowStage: data.workflowStage } : {}),
      };
      getDevStores().campaigns.set(camp.id, camp);
      return { brandKitSnapshot: camp.brandKitSnapshot };
    }

    const res = await supabaseRest<Array<{ id: string; brand_kit_snapshot: CampaignBriefSnapshot }>>(
      `marketing_campaigns?id=eq.${encodeURIComponent(data.campaignId)}&user_id=eq.${encodeURIComponent(verified.id)}&limit=1`
    );
    const row = Array.isArray(res.data) ? res.data[0] : undefined;
    if (!row) throw new Error('Campaign not found.');

    const updatedSnapshot: CampaignBriefSnapshot = {
      ...(row.brand_kit_snapshot || {}),
      ...(data.approvedAngleIds !== undefined ? { approvedAngleIds: data.approvedAngleIds } : {}),
      ...(data.competitorNotes !== undefined ? { competitorNotes: data.competitorNotes } : {}),
      ...(data.workflowStage !== undefined ? { workflowStage: data.workflowStage } : {}),
    };

    await supabaseRest(`marketing_campaigns?id=eq.${encodeURIComponent(data.campaignId)}`, {
      method: 'PATCH',
      body: JSON.stringify({
        brand_kit_snapshot: updatedSnapshot,
        updated_at: new Date().toISOString(),
      }),
    });

    return { brandKitSnapshot: updatedSnapshot };
  });

export interface ParsedCampaignIntent {
  ready: boolean;
  title: string;
  productNiche: string;
  targetRegion: string;
  countryCode: string;
  language: string;
  objective: 'sales' | 'awareness' | 'leads' | 'launch';
  competitors: string;
  followUpQuestion: string;
  confirmationSummary: string;
}

export const parseCampaignIntent = createServerFn({ method: 'POST' })
  .validator((data: { accessToken: string; message: string }) =>
    z.object({ accessToken: z.string().min(1), message: z.string().min(2).max(1500) }).parse(data)
  )
  .handler(async ({ data }): Promise<ParsedCampaignIntent> => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const rlIntent = await checkDistributedRateLimit(`intent_parse:${verified.id}`, 30, 60 * 60 * 1000);
    if (!rlIntent.allowed) {
      throw new Error(`Rate limit reached. Retry in ${rlIntent.retryAfterSeconds}s.`);
    }

    const text = data.message.trim();
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (apiKey) {
      try {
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
                      text: `Extract structured campaign intent from this user message. Return ONLY valid JSON (no fences):
User message: "${text}"

Schema:
{
  "ready": true/false (true if we have at least product/collection AND a city/region/country, otherwise false),
  "title": "short 3-6 word campaign title",
  "productNiche": "extracted product or fashion category",
  "targetRegion": "extracted city/region/country or empty string if missing",
  "countryCode": "2-letter ISO code like IN, US, UK, AE (default IN if Indian city, US if US, etc.)",
  "language": "extracted language or English",
  "objective": "sales" | "launch" | "awareness" | "leads",
  "competitors": "comma-separated competitors if mentioned else empty string",
  "followUpQuestion": "if ready=false, ask naturally in 1 sentence what city/country/language or product they want to promote; if ready=true, empty string",
  "confirmationSummary": "1 concise sentence confirming product, region, language, and goal"
}`,
                    },
                  ],
                },
              ],
              generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
            }),
            signal: AbortSignal.timeout(10000),
          }
        );
        if (resp.ok) {
          const json = (await resp.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const raw = json.candidates?.[0]?.content?.parts?.[0]?.text;
          if (raw) {
            const parsed = JSON.parse(raw) as ParsedCampaignIntent;
            if (typeof parsed.ready === 'boolean' && parsed.productNiche) {
              return parsed;
            }
          }
        }
      } catch {
        // Fallback parser below
      }
    }

    const lower = text.toLowerCase();
    const objective: 'sales' | 'awareness' | 'leads' | 'launch' = lower.includes('launch')
      ? 'launch'
      : lower.includes('aware') || lower.includes('reach')
        ? 'awareness'
        : lower.includes('lead') || lower.includes('wholesale')
          ? 'leads'
          : 'sales';
    const hasRegion = /(mumbai|delhi|surat|ahmedabad|jaipur|bengaluru|india|london|dubai|uae|usa|new york|uk|global)/i.test(text);
    const regionMatch = text.match(/\bin\s+([A-Za-z\s,&]+?)(?:\s+in\s+|\s+for\s+|,|\.|$)/i);
    const targetRegion = regionMatch?.[1]?.trim() || (hasRegion ? 'India' : '');
    const countryCode = /london|uk/i.test(text)
      ? 'UK'
      : /dubai|uae/i.test(text)
        ? 'AE'
        : /new york|usa|us\b/i.test(text)
          ? 'US'
          : 'IN';
    const langMatch = text.match(/\b(gujarati|hindi|hinglish|marathi|tamil|arabic|french|english)\b/i);
    const language = langMatch?.[1] ? langMatch[1].charAt(0).toUpperCase() + langMatch[1].slice(1) : 'English';

    return {
      ready: Boolean(targetRegion),
      title: text.slice(0, 56),
      productNiche: text,
      targetRegion: targetRegion || 'Global',
      countryCode,
      language,
      objective,
      competitors: '',
      followUpQuestion: targetRegion
        ? ''
        : 'Which city or country, and which language should we target for this promotion?',
      confirmationSummary: `Ready to research & build promo assets for "${text.slice(0, 48)}" in ${targetRegion || 'Global'} (${countryCode}) · ${language}.`,
    };
  });

export interface CampaignIdeaRecommendation {
  id: string;
  label: string;
  detail: string;
  promptAddition: string;
}

export interface CampaignIdeaAnalysis {
  verdict: 'strong_go' | 'refine_recommended';
  headline: string;
  assistantMessage: string;
  recommendedFormat:
    | 'full_pack'
    | 'ad_photo'
    | 'carousel'
    | 'story'
    | 'reels'
    | 'meta_ad';
  recommendedAngles: CampaignIdeaRecommendation[];
  trendingSignals: {
    googleTrend: string;
    instagramTrend: string;
    viralHook: string;
    bestPostingWindow: string;
  };
  referenceSummary?: string;
  refinedBrief: string;
}

const analyzeIdeaInputSchema = z.object({
  accessToken: z.string().min(1),
  idea: z.string().trim().min(3).max(2000),
  targetRegion: z.string().trim().min(2).max(100).default('Global'),
  countryCode: z.string().trim().min(2).max(4).default('IN'),
  language: z.string().trim().min(2).max(40).default('English'),
  objective: z.enum(['sales', 'awareness', 'leads', 'launch']).default('sales'),
  selectedFormat: z
    .enum(['full_pack', 'ad_photo', 'carousel', 'story', 'reels', 'meta_ad'])
    .optional(),
  competitors: z.string().max(300).optional(),
  referenceUrl: z.string().max(500).optional(),
  previousMessages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(1500),
      })
    )
    .max(12)
    .optional(),
});

export const analyzeCampaignIdea = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof analyzeIdeaInputSchema>) => analyzeIdeaInputSchema.parse(data))
  .handler(async ({ data }): Promise<CampaignIdeaAnalysis> => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const rlAnalyze = await checkDistributedRateLimit(`idea_analyze:${verified.id}`, 30, 60 * 60 * 1000);
    if (!rlAnalyze.allowed) {
      throw new Error(`Rate limit reached. Retry in ${rlAnalyze.retryAfterSeconds}s.`);
    }

    const research = await conductRegionalMarketResearch({
      targetRegion: data.targetRegion,
      countryCode: data.countryCode,
      language: data.language,
      industryNiche: data.idea.slice(0, 140),
      objective: data.objective,
      competitors: data.competitors,
      referenceUrl: data.referenceUrl,
    });

    const topGoogle =
      research.trendSignals?.googleTrends?.[0] ||
      `${data.idea.slice(0, 32)} demand rising in ${data.targetRegion}`;
    const topIg =
      research.trendSignals?.instagramTrends?.[0] ||
      'Macro fabric close-up + movement Reel (9:16)';
    const topHook = research.hookWriteups?.[0]
      ? `"${research.hookWriteups[0].spokenHook}" (${research.hookWriteups[0].pattern})`
      : research.viralHooks?.[0] ||
        `"Stop scrolling — look at how this ${data.idea.slice(0, 28)} moves in natural light"`;
    const bestPostingWindow = '7:30 PM – 9:15 PM local time';

    const recommendedFormat: CampaignIdeaAnalysis['recommendedFormat'] =
      data.selectedFormat ||
      (data.objective === 'awareness' ? 'reels' : data.objective === 'leads' ? 'meta_ad' : 'full_pack');

    const defaultAngles: CampaignIdeaRecommendation[] = (research.hookWriteups || [])
      .slice(0, 3)
      .map((h, idx) => ({
        id: `angle-${idx + 1}`,
        label: h.pattern,
        detail: `${h.spokenHook} — ${h.psychologyTrigger}`,
        promptAddition: `Use "${h.pattern}" angle with hook: "${h.spokenHook}"`,
      }));

    if (defaultAngles.length === 0) {
      defaultAngles.push(
        {
          id: 'angle-1',
          label: 'Macro Texture + Real Drape',
          detail: 'Open with a 1.5s fabric close-up before revealing the full silhouette.',
          promptAddition: 'Lead with macro fabric texture close-up and natural daylight drape.',
        },
        {
          id: 'angle-2',
          label: 'Styling & Occasion Proof',
          detail: `Show 2 ways to style for ${data.targetRegion} buyers.`,
          promptAddition: `Highlight 2 versatile styling looks tailored for ${data.targetRegion}.`,
        }
      );
    }

    const historyText = (data.previousMessages || [])
      .slice(-6)
      .map((m) => `${m.role === 'user' ? 'User' : 'Strategist'}: ${m.content}`)
      .join('\n');

    const verdict: CampaignIdeaAnalysis['verdict'] =
      data.idea.trim().length >= 15 ? 'strong_go' : 'refine_recommended';

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (apiKey) {
      try {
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
                      text: `You are ATELIER's Senior Fashion Marketing Strategist. Analyze the user's idea against real scraped trend signals and give a clear go-ahead + specific recommendations (no generic fluff). Return ONLY valid JSON:

User Idea / Latest Input: "${data.idea}"
Region: ${data.targetRegion} (${data.countryCode}) · Language: ${data.language} · Goal: ${data.objective} · Format: ${recommendedFormat}
${historyText ? `Conversation So Far:\n${historyText}\n` : ''}
Scraped Trend Signals:
- Google Trend: ${topGoogle}
- Instagram Trend: ${topIg}
- Viral Hook: ${topHook}
- Top Scraped Ad Pattern: ${research.scrapedAds?.[0]?.openingAngle || 'Texture-first garment spotlight'}${research.referenceSummary ? `\n- Reference Link Context: ${research.referenceSummary}` : ''}

JSON Schema:
{
  "verdict": "strong_go" | "refine_recommended",
  "headline": "concise 6-10 word go-ahead verdict",
  "assistantMessage": "2-3 crisp sentences analyzing their idea against the scraped trends, recommending what will convert best, and inviting them to apply a suggestion or reply with tweaks",
  "refinedBrief": "1-2 sentence enhanced brief combining their idea with their latest chat refinements",
  "recommendedAngles": [
    { "id": "a1", "label": "short 3-4 word angle", "detail": "1 sentence why it wins right now", "promptAddition": "concise instruction to append to brief" }
  ]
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
            const parsed = JSON.parse(raw) as {
              verdict?: 'strong_go' | 'refine_recommended';
              headline?: string;
              assistantMessage?: string;
              refinedBrief?: string;
              recommendedAngles?: CampaignIdeaRecommendation[];
            };
            if (parsed.assistantMessage && parsed.headline) {
              return {
                verdict: parsed.verdict === 'refine_recommended' ? 'refine_recommended' : 'strong_go',
                headline: parsed.headline,
                assistantMessage: parsed.assistantMessage,
                recommendedFormat,
                recommendedAngles:
                  Array.isArray(parsed.recommendedAngles) && parsed.recommendedAngles.length > 0
                    ? parsed.recommendedAngles.slice(0, 4)
                    : defaultAngles,
                trendingSignals: {
                  googleTrend: topGoogle,
                  instagramTrend: topIg,
                  viralHook: topHook,
                  bestPostingWindow,
                },
                referenceSummary: research.referenceSummary,
                refinedBrief: parsed.refinedBrief?.trim() || data.idea,
              };
            }
          }
        }
      } catch {
        // Deterministic trend-grounded fallback below
      }
    }

    return {
      verdict,
      headline:
        verdict === 'strong_go'
          ? `Go-Ahead: Strong Trend Fit for ${data.targetRegion}`
          : `Refine Your Idea for Higher ${data.targetRegion} Conversion`,
      assistantMessage:
        verdict === 'strong_go'
          ? `Your idea aligns well with live ${data.targetRegion} demand (${topGoogle}). On Instagram right now, "${topIg}" is outperforming static catalog shots — I recommend leading with ${topHook} and posting around ${bestPostingWindow}. Pick a recommended angle below or reply in the chatbox to fine-tune before we create your content.`
          : `Good starting spark, though adding fabric/occasion detail will sharpen your ${data.targetRegion} hook. Live trends show "${topIg}" is converting best right now — pick an angle below or tell me your price point, occasion, or vibe in the chatbox before we generate.`,
      recommendedFormat,
      recommendedAngles: defaultAngles,
      trendingSignals: {
        googleTrend: topGoogle,
        instagramTrend: topIg,
        viralHook: topHook,
        bestPostingWindow,
      },
      referenceSummary: research.referenceSummary,
      refinedBrief: data.idea,
    };
  });

export const generateCampaignPromoVisual = createServerFn({ method: 'POST' })
  .validator(
    (data: {
      accessToken: string;
      campaignId: string;
      assetId: string;
      prompt: string;
      aspectRatio?: '1:1' | '4:5' | '9:16';
    }) =>
      z
        .object({
          accessToken: z.string().min(1),
          campaignId: z.string().min(1),
          assetId: z.string().min(1),
          prompt: z.string().min(4).max(1500),
          aspectRatio: z.enum(['1:1', '4:5', '9:16']).default('4:5'),
        })
        .parse(data)
  )
  .handler(async ({ data }) => {
    const verified = await verifySupabaseAccessToken(data.accessToken);
    if (!verified) throw new Error('Unauthorized: invalid or expired session.');

    const rlVisual = await checkDistributedRateLimit(`promo_visual:${verified.id}`, 20, 60 * 60 * 1000);
    if (!rlVisual.allowed) {
      throw new Error(`Rate limit reached. Retry in ${rlVisual.retryAfterSeconds}s.`);
    }

    const creditCost = CREDIT_COSTS.IMAGE_1K; // 1 Credit
    const renderId = crypto.randomUUID();
    const idemKey = `promo_visual:${data.campaignId}:${data.assetId}:${renderId}`;

    const debit = await consumeWalletCreditsServer({
      userId: verified.id,
      credits: creditCost,
      actionType: 'image_gen',
      referenceId: renderId,
      idempotencyKey: idemKey,
      reason: `Promo creative visual (${data.assetId})`,
    });
    if (!debit.ok) {
      throw new Error(debit.error || `Insufficient credits (${creditCost} Cr required).`);
    }

    let imageUrl = '';
    try {
      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (apiKey) {
        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: data.prompt }] }],
              generationConfig: {
                responseModalities: ['IMAGE'],
                imageConfig: { aspectRatio: data.aspectRatio },
              },
            }),
            signal: AbortSignal.timeout(30000),
          }
        );
        if (resp.ok) {
          const json = (await resp.json()) as {
            candidates?: Array<{
              content?: { parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }> };
            }>;
          };
          const inline = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
          if (inline?.data) {
            imageUrl = `data:${inline.mimeType || 'image/png'};base64,${inline.data}`;
          }
        }
      }
      if (!imageUrl) {
        throw new Error('Image generation returned empty output.');
      }
    } catch (err) {
      await grantWalletCreditsServer({
        userId: verified.id,
        bucket: 'addon',
        credits: creditCost,
        actionType: 'refund',
        referenceId: renderId,
        idempotencyKey: `refund:${idemKey}`,
        reason: 'Automatic refund: promo visual generation failed',
      }).catch(() => undefined);
      throw err;
    }

    // Persist generatedImageUrl on the matching promotionalAsset
    const cfg = getSupabaseServerConfig();
    if (!cfg) {
      const camp = getDevStores().campaigns.get(data.campaignId);
      if (camp && camp.userId === verified.id && camp.playbook.promotionalAssets) {
        camp.playbook.promotionalAssets = camp.playbook.promotionalAssets.map((a) =>
          a.id === data.assetId ? { ...a, generatedImageUrl: imageUrl } : a
        );
        getDevStores().campaigns.set(camp.id, camp);
      }
    } else {
      const res = await supabaseRest<Array<{ id: string; playbook: CampaignPlaybook }>>(
        `marketing_campaigns?id=eq.${encodeURIComponent(data.campaignId)}&user_id=eq.${encodeURIComponent(verified.id)}&limit=1`
      );
      const row = Array.isArray(res.data) ? res.data[0] : undefined;
      if (row?.playbook?.promotionalAssets) {
        const updatedPlaybook: CampaignPlaybook = {
          ...row.playbook,
          promotionalAssets: row.playbook.promotionalAssets.map((a) =>
            a.id === data.assetId ? { ...a, generatedImageUrl: imageUrl } : a
          ),
        };
        await supabaseRest(`marketing_campaigns?id=eq.${encodeURIComponent(data.campaignId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ playbook: updatedPlaybook, updated_at: new Date().toISOString() }),
        });
      }
    }

    return { imageUrl, totalCreditsAfter: debit.totalCreditsAfter };
  });
