import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Film,
  Globe2,
  Image as ImageIcon,
  Instagram,
  Loader2,
  Lock,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { tokenStorage } from '../../lib/api/client';
import { useAuthStore } from '../../stores/useAuthStore';
import {
  filterCreationsForUser,
  syncUserCreationsFromServer,
  useCatalogHistoryStore,
} from '../../stores/useCatalogHistoryStore';
import { getMyWallet, type WalletSnapshot } from '../../lib/server/wallet';
import {
  analyzeCampaignIdea,
  CAMPAIGN_CREDIT_COST,
  createMarketingCampaign,
  generateCampaignPromoVisual,
  listMyCampaigns,
  MAX_CAMPAIGN_CHAT_TURNS,
  MAX_CAMPAIGN_WEEKLY_CHECKINS,
  runWeeklyGrowthCheckin,
  sendCampaignPartnerMessage,
  type CampaignIdeaAnalysis,
  type CampaignIdeaRecommendation,
  type CampaignMessageRecord,
  type CampaignRecord,
  type PromotionalAssetItem,
  type UploadedCampaignMedia,
  type WeeklyCheckinRecord,
} from '../../lib/server/marketing-agent';
import { ReelGeneratorModal } from '../../components/studio/ReelGeneratorModal';
import { BrandProfileModal } from '../../components/studio/BrandProfileModal';
import { ApprovalInboxPanel } from '../../components/studio/ApprovalInboxPanel';
import { VIDEO_REEL_CREDIT_COST } from '../../lib/server/video-pipeline';
import { pushMetaAdDraft } from '../../lib/server/meta-publisher';
import { getMyBrandProfile, type BrandProfileRecord } from '../../lib/server/marketing/brand';
import { getCuratedTrendIdeas } from '../../lib/server/marketing/trends-calendar';
import { DEFAULT_AI_DISCLOSURE_LABEL } from '../../lib/server/marketing/safety';
import {
  listMyApprovals,
  submitDraftToApprovalInbox,
  type ContentApprovalItem,
} from '../../lib/server/marketing/approvals';

export const Route = createFileRoute('/app/campaigns')({ component: CampaignComposer });

type StudioFilter =
  | 'all'
  | 'ad_photo'
  | 'carousel'
  | 'story'
  | 'before_after'
  | 'informative'
  | 'reels'
  | 'meta_ad'
  | 'approvals'
  | 'audit';

type CampaignFormatChoice =
  | 'full_pack'
  | 'ad_photo'
  | 'carousel'
  | 'story'
  | 'reels'
  | 'meta_ad';

const FORMAT_OPTIONS: ReadonlyArray<{ id: CampaignFormatChoice; label: string }> = [
  { id: 'full_pack', label: 'Full Instagram & Meta Pack (All Formats)' },
  { id: 'ad_photo', label: 'Instagram Post (4:5)' },
  { id: 'carousel', label: 'Multi-Slide Carousel (4:5)' },
  { id: 'story', label: 'Instagram Story (9:16)' },
  { id: 'reels', label: '15s Reel (9:16)' },
  { id: 'meta_ad', label: 'Meta Paid Ad (Instagram + Facebook)' },
];

export function CampaignComposer() {
  const navigate = useNavigate();
  const userId = useAuthStore((s) => s.user?.id);
  const updateCreditBalance = useAuthStore((s) => s.updateCreditBalance);
  const rawHistoryItems = useCatalogHistoryStore((s) => s.items);
  const historyItems = useMemo(
    () => filterCreationsForUser(rawHistoryItems, userId).filter((i) => Boolean(i.renderImage)),
    [rawHistoryItems, userId]
  );

  const [wallet, setWallet] = useState<WalletSnapshot | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<StudioFilter>('all');
  const [messagesByCampaign, setMessagesByCampaign] = useState<Record<string, CampaignMessageRecord[]>>({});
  const [checkinsByCampaign, setCheckinsByCampaign] = useState<Record<string, WeeklyCheckinRecord[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Brand Profile & Approvals
  const [brandProfile, setBrandProfile] = useState<BrandProfileRecord | null>(null);
  const [isBrandModalOpen, setIsBrandModalOpen] = useState(false);
  const [approvals, setApprovals] = useState<ContentApprovalItem[]>([]);
  const [submittingApprovalId, setSubmittingApprovalId] = useState<string | null>(null);

  // Step 1: Clean Garment-to-Instagram Creator State
  const [isCreating, setIsCreating] = useState(false);
  const [attachedAssetUrls, setAttachedAssetUrls] = useState<string[]>([]);
  const [uploadedMedia, setUploadedMedia] = useState<UploadedCampaignMedia[]>([]);
  const [selectedFormat, setSelectedFormat] = useState<CampaignFormatChoice>('full_pack');
  const [productBrief, setProductBrief] = useState('');
  const [targetRegion, setTargetRegion] = useState('Mumbai & Delhi NCR');
  const [countryCode, setCountryCode] = useState('IN');
  const [language, setLanguage] = useState('English');
  const [objective, setObjective] = useState<'sales' | 'launch' | 'awareness' | 'leads'>('sales');
  const [referenceUrl, setReferenceUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Pre-Creation Trend Analysis & Interactive Chatbox (0 Cr)
  const [ideaAnalysis, setIdeaAnalysis] = useState<CampaignIdeaAnalysis | null>(null);
  const [isAnalyzingIdea, setIsAnalyzingIdea] = useState(false);
  const [ideaChatMessages, setIdeaChatMessages] = useState<
    Array<{ role: 'user' | 'assistant'; content: string }>
  >([]);
  const [ideaChatInput, setIdeaChatInput] = useState('');

  // Visual / Reel / Meta / Chat / Audit state
  const [generatingAssetId, setGeneratingAssetId] = useState<string | null>(null);
  const [reelModalScript, setReelModalScript] = useState<string | null>(null);
  const [isPushingMetaAd, setIsPushingMetaAd] = useState(false);
  const [showTrendsDrawer, setShowTrendsDrawer] = useState(true);
  const [chatInput, setChatInput] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);

  // Weekly Audit inputs
  const [reachInput, setReachInput] = useState(25000);
  const [ctrInput, setCtrInput] = useState(1.65);
  const [spendInput, setSpendInput] = useState(12500);
  const [conversionsInput, setConversionsInput] = useState(42);
  const [isRunningCheckin, setIsRunningCheckin] = useState(false);

  const getAccessToken = async (forceRefresh = false): Promise<string | null> => {
    if (supabase) {
      if (!forceRefresh) {
        const { data } = await supabase.auth.getSession();
        const expiresAtMs = (data.session?.expires_at ?? 0) * 1000;
        if (data.session?.access_token && (!expiresAtMs || expiresAtMs > Date.now() + 60_000)) {
          return data.session.access_token;
        }
      }
      const { data: refreshed } = await supabase.auth.refreshSession();
      if (refreshed.session?.access_token) return refreshed.session.access_token;
    }
    return tokenStorage.getAccessToken() || null;
  };

  useEffect(() => {
    void syncUserCreationsFromServer();
  }, [userId]);

  useEffect(() => {
    let active = true;
    async function load() {
      setIsLoading(true);
      try {
        const token = await getAccessToken();
        if (!token) return;

        const [walletSnap, listRes, brandRes, approvalsRes] = await Promise.all([
          getMyWallet({ data: { accessToken: token } }),
          listMyCampaigns({ data: { accessToken: token } }),
          getMyBrandProfile({ data: { accessToken: token } }).catch(() => null),
          listMyApprovals({ data: { accessToken: token } }).catch(() => []),
        ]);
        if (!active) return;
        setWallet(walletSnap);
        updateCreditBalance(walletSnap.totalCredits);
        setCampaigns(listRes.campaigns);
        if (brandRes) setBrandProfile(brandRes);
        setApprovals(approvalsRes || []);
        setMessagesByCampaign(listRes.messagesByCampaign || {});
        setCheckinsByCampaign(listRes.checkinsByCampaign || {});
        if (listRes.campaigns[0]) {
          setSelectedId(listRes.campaigns[0].id);
        }
      } catch (err) {
        if (active) {
          toast.error(
            err instanceof Error ? err.message : 'Could not load Instagram Studio session.'
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [updateCreditBalance]);

  const selectedCampaign = campaigns.find((c) => c.id === selectedId) || campaigns[0] || null;
  const hasMarketingAccess = wallet ? wallet.marketingAccess : true;
  const showCreator = isCreating || (!isLoading && !selectedCampaign);

  const primaryUploadedImage = selectedCampaign?.brandKitSnapshot?.uploadedMedia?.find((m) =>
    m.mimeType.startsWith('image/')
  )?.url;
  const primaryUploadedVideo = selectedCampaign?.brandKitSnapshot?.uploadedMedia?.find((m) =>
    m.mimeType.startsWith('video/')
  );
  const primaryGarmentPreview =
    selectedCampaign?.brandKitSnapshot?.attachedAssetUrls?.[0] ||
    primaryUploadedImage ||
    '';

  const copyText = (text: string, key: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    toast.success('Copied to clipboard');
    window.setTimeout(() => setCopiedKey(null), 1500);
  };

  const toggleAsset = (url: string) => {
    setAttachedAssetUrls((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : prev.length < 4 ? [...prev, url] : prev
    );
  };

  const handleMediaUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = 4 - uploadedMedia.length;
    if (remaining <= 0) {
      toast.error('You can upload up to 4 images or videos per campaign.');
      return;
    }

    const chosen = Array.from(files).slice(0, remaining);
    const nextItems: UploadedCampaignMedia[] = [];

    for (const file of chosen) {
      if (file.size > 12 * 1024 * 1024) {
        toast.error(`${file.name} exceeds 12 MB limit.`);
        continue;
      }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });
      if (dataUrl) {
        nextItems.push({
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          url: dataUrl,
        });
      }
    }

    if (nextItems.length > 0) {
      setUploadedMedia((prev) => [...prev, ...nextItems].slice(0, 4));
      toast.success(`Added ${nextItems.length} media file${nextItems.length > 1 ? 's' : ''}`);
    }
  };

  const removeUploadedMedia = (index: number) => {
    setUploadedMedia((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleAnalyzeIdea = async (customFollowUp?: string) => {
    const baseIdea = productBrief.trim();
    const followUp = customFollowUp?.trim() || '';
    const combinedIdea = followUp
      ? baseIdea
        ? `${baseIdea}. Refinement: ${followUp}`
        : followUp
      : baseIdea;

    if (combinedIdea.length < 3) {
      toast.error('Share your garment or campaign idea first so we can analyze market trends.');
      return;
    }

    const token = await getAccessToken();
    if (!token) {
      toast.error('Session expired — please Sign out in the sidebar and sign in again.');
      return;
    }

    const userTurnText = followUp || baseIdea;
    const nextHistory = [...ideaChatMessages, { role: 'user' as const, content: userTurnText }];
    setIdeaChatMessages(nextHistory);
    if (followUp) {
      setIdeaChatInput('');
      setProductBrief(combinedIdea);
    }

    setIsAnalyzingIdea(true);
    try {
      const invokeAnalyze = (activeToken: string) =>
        analyzeCampaignIdea({
          data: {
            accessToken: activeToken,
            idea: combinedIdea,
            targetRegion: targetRegion.trim() || 'Global',
            countryCode: countryCode.trim().toUpperCase() || 'IN',
            language: language.trim() || 'English',
            objective,
            selectedFormat,
            referenceUrl: referenceUrl.trim() || undefined,
            previousMessages: nextHistory,
          },
        });

      let analysis: CampaignIdeaAnalysis;
      try {
        analysis = await invokeAnalyze(token);
      } catch (firstErr) {
        if (firstErr instanceof Error && /unauthorized/i.test(firstErr.message)) {
          const freshToken = await getAccessToken(true);
          if (freshToken && freshToken !== token) {
            analysis = await invokeAnalyze(freshToken);
          } else {
            throw new Error('Session expired — please Sign out in the sidebar and sign in again.');
          }
        } else {
          throw firstErr;
        }
      }

      setIdeaAnalysis(analysis);
      setIdeaChatMessages((prev) => [
        ...prev,
        { role: 'assistant', content: analysis.assistantMessage },
      ]);
      if (analysis.refinedBrief && !followUp) {
        setProductBrief(analysis.refinedBrief);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to analyze idea right now.');
    } finally {
      setIsAnalyzingIdea(false);
    }
  };

  const applyRecommendedAngle = (angle: CampaignIdeaRecommendation) => {
    setProductBrief((prev) => {
      const clean = prev.trim();
      if (clean.includes(angle.promptAddition)) return clean;
      return clean ? `${clean}. ${angle.promptAddition}` : angle.promptAddition;
    });
    setIdeaChatMessages((prev) => [
      ...prev,
      { role: 'user', content: `Applied recommendation: ${angle.label}` },
      {
        role: 'assistant',
        content: `Added "${angle.label}" to your brief. Reply below with any more tweaks, or click "Proceed & Create Content (${CAMPAIGN_CREDIT_COST} Cr)" whenever you're ready.`,
      },
    ]);
    toast.success(`Applied "${angle.label}" to your brief`);
  };

  const handleGenerateCampaign = async () => {
    const cleanBrief = productBrief.trim();
    if (cleanBrief.length < 3) {
      toast.error('Describe your garment or collection before generating.');
      return;
    }
    const token = await getAccessToken();
    if (!token) {
      toast.error('Session expired — please Sign out in the sidebar and sign in again.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createMarketingCampaign({
        data: {
          accessToken: token,
          title: cleanBrief.slice(0, 68),
          targetRegion: targetRegion.trim() || 'Global',
          countryCode: countryCode.trim().toUpperCase() || 'IN',
          language: language.trim() || 'English',
          industryNiche: cleanBrief,
          objective,
          brandName: brandProfile?.brandName,
          brandTone: brandProfile?.tone,
          referenceUrl: referenceUrl.trim() || undefined,
          selectedFormat,
          attachedAssetUrls,
          uploadedMedia: uploadedMedia.length > 0 ? uploadedMedia : undefined,
        },
      });
      setCampaigns((prev) => [res.campaign, ...prev]);
      setSelectedId(res.campaign.id);
      setActiveFilter(selectedFormat === 'full_pack' ? 'all' : selectedFormat);
      setIsCreating(false);
      setProductBrief('');
      setReferenceUrl('');
      setUploadedMedia([]);
      setIdeaAnalysis(null);
      setIdeaChatMessages([]);
      setIdeaChatInput('');
      if (typeof res.totalCreditsAfter === 'number') {
        updateCreditBalance(res.totalCreditsAfter);
        setWallet((w) =>
          w
            ? {
                ...w,
                totalCredits: res.totalCreditsAfter!,
                campaignsUsedThisMonth: w.campaignsUsedThisMonth + 1,
              }
            : w
        );
      }
      toast.success(`Instagram Promotional Kit ready (${CAMPAIGN_CREDIT_COST} Cr).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create Instagram kit.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGeneratePromoVisual = async (asset: PromotionalAssetItem) => {
    if (!selectedCampaign) return;
    const token = await getAccessToken();
    if (!token) return;
    setGeneratingAssetId(asset.id);
    try {
      const res = await generateCampaignPromoVisual({
        data: {
          accessToken: token,
          campaignId: selectedCampaign.id,
          assetId: asset.id,
          prompt: asset.visualPrompt,
          aspectRatio: asset.aspectRatio,
        },
      });
      setCampaigns((prev) =>
        prev.map((c) => {
          if (c.id !== selectedCampaign.id) return c;
          return {
            ...c,
            playbook: {
              ...c.playbook,
              promotionalAssets: (c.playbook.promotionalAssets || []).map((a) =>
                a.id === asset.id ? { ...a, generatedImageUrl: res.imageUrl } : a
              ),
            },
          };
        })
      );
      if (typeof res.totalCreditsAfter === 'number') {
        updateCreditBalance(res.totalCreditsAfter);
      }
      toast.success(`Fresh scene generated for ${asset.formatLabel} (1 Cr).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to generate visual.');
    } finally {
      setGeneratingAssetId(null);
    }
  };

  const handleSendToApproval = async (asset: PromotionalAssetItem) => {
    if (!selectedCampaign) return;
    const token = await getAccessToken();
    if (!token) return;
    setSubmittingApprovalId(asset.id);
    try {
      const created = await submitDraftToApprovalInbox({
        data: {
          accessToken: token,
          campaignId: selectedCampaign.id,
          assetId: asset.id,
          formatLabel: asset.formatLabel,
          title: asset.title,
          caption: asset.caption,
          hashtags: asset.hashtags,
          cta: asset.cta,
          mediaUrl: asset.generatedImageUrl || primaryGarmentPreview,
        },
      });
      setApprovals((prev) => [created, ...prev]);
      toast.success('Sent to Approval Inbox (0 Cr).');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send to approval.');
    } finally {
      setSubmittingApprovalId(null);
    }
  };

  const handlePushMetaAdDraft = async () => {
    if (!selectedCampaign) return;
    const token = await getAccessToken();
    if (!token) return;
    setIsPushingMetaAd(true);
    try {
      const res = await pushMetaAdDraft({
        data: {
          accessToken: token,
          campaignId: selectedCampaign.id,
          campaignName: selectedCampaign.title,
          objective: selectedCampaign.playbook.metaAdsPlan.objective,
          primaryText: selectedCampaign.playbook.metaAdsPlan.primaryText,
          headline: selectedCampaign.playbook.metaAdsPlan.headline,
        },
      });
      toast.success(res.safetyNote);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Connect Meta in Settings first.');
    } finally {
      setIsPushingMetaAd(false);
    }
  };

  const handleSendChat = async () => {
    const text = chatInput.trim();
    if (!selectedCampaign || !text) return;
    const token = await getAccessToken();
    if (!token) return;
    setChatInput('');
    setIsSendingChat(true);

    const optimisticUser: CampaignMessageRecord = {
      id: `opt-${Date.now()}`,
      campaignId: selectedCampaign.id,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };
    setMessagesByCampaign((prev) => ({
      ...prev,
      [selectedCampaign.id]: [...(prev[selectedCampaign.id] || []), optimisticUser],
    }));

    try {
      const res = await sendCampaignPartnerMessage({
        data: { accessToken: token, campaignId: selectedCampaign.id, message: text },
      });
      setMessagesByCampaign((prev) => ({
        ...prev,
        [selectedCampaign.id]: [...(prev[selectedCampaign.id] || []), res.reply],
      }));
      setCampaigns((prev) =>
        prev.map((c) =>
          c.id === selectedCampaign.id ? { ...c, chatTurnsUsed: res.chatTurnsUsed } : c
        )
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleRunCheckin = async () => {
    if (!selectedCampaign) return;
    const token = await getAccessToken();
    if (!token) return;
    setIsRunningCheckin(true);
    try {
      const res = await runWeeklyGrowthCheckin({
        data: {
          accessToken: token,
          campaignId: selectedCampaign.id,
          reach: reachInput,
          ctrPercent: ctrInput,
          spendInr: spendInput,
          conversions: conversionsInput,
        },
      });
      setCheckinsByCampaign((prev) => ({
        ...prev,
        [selectedCampaign.id]: [...(prev[selectedCampaign.id] || []), res.checkin],
      }));
      setCampaigns((prev) =>
        prev.map((c) =>
          c.id === selectedCampaign.id ? { ...c, checkinsUsed: res.checkinsUsed } : c
        )
      );
      toast.success(`Week ${res.checkin.weekNumber} growth verdict ready.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to run audit.');
    } finally {
      setIsRunningCheckin(false);
    }
  };

  const visibleAssets = useMemo(() => {
    const all = selectedCampaign?.playbook?.promotionalAssets || [];
    if (
      activeFilter === 'ad_photo' ||
      activeFilter === 'carousel' ||
      activeFilter === 'story' ||
      activeFilter === 'before_after' ||
      activeFilter === 'informative'
    ) {
      return all.filter((a) => a.format === activeFilter);
    }
    return all;
  }, [selectedCampaign, activeFilter]);

  const pendingApprovalsCount = approvals.filter((a) => a.status === 'pending').length;

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            ATELIER INSTAGRAM &amp; META STUDIO
          </p>
          <h1 className="mt-0.5 font-serif text-2xl font-normal tracking-tight text-zinc-900">
            Garment to Ready-to-Post Content
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {wallet && (
            <span className="rounded-full border border-zinc-200 bg-white px-3 py-1 font-mono text-[11px] text-zinc-700">
              {wallet.campaignsUsedThisMonth} / {wallet.campaignQuota} campaigns
            </span>
          )}
          <button
            type="button"
            onClick={() => setIsBrandModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            <ShieldCheck size={14} /> Brand Profile
          </button>
          {showCreator && selectedCampaign ? (
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              Back to Studio
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsCreating(true)}
              disabled={!hasMarketingAccess}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              <Plus size={14} /> Create Content ({CAMPAIGN_CREDIT_COST} Cr)
            </button>
          )}
        </div>
      </div>

      {/* Starter Studio Gate */}
      {!hasMarketingAccess && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-start gap-3">
            <Lock size={18} className="mt-0.5 text-amber-700" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Upgrade to Studio Growth or Atelier Pro to unlock Instagram &amp; Meta Studio
              </h2>
              <p className="mt-0.5 text-xs text-zinc-600">
                Starter Studio includes Image Generation only (0 Campaigns).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void navigate({ to: '/app/billing' })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white"
          >
            View Plans <ArrowUpRight size={14} />
          </button>
        </div>
      )}

      {/* STEP 1: PICK GARMENT & DEFINE WHAT CONTENT YOU WANT */}
      {showCreator ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 md:p-8">
          <div className="mx-auto max-w-3xl space-y-6">
            <div>
              <h2 className="font-serif text-xl text-zinc-900">
                Step 1 · Pick Your Garment &amp; Define Your Content
              </h2>
              <p className="mt-1 text-xs text-zinc-500">
                Choose a generated look from your Studio, pick the Instagram &amp; Ad formats you need, and describe your style &amp; target market. We’ll run accurate market research and build ready-to-post previews.
              </p>
            </div>

            {/* Garment Photo Picker (Optional) */}
            <div>
              <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
                <ImageIcon size={14} /> Pick from Creation History (optional)
              </label>
              {historyItems.length > 0 ? (
                <div className="flex gap-3 overflow-x-auto pb-1">
                  {historyItems.slice(0, 10).map((item) => {
                    const picked = attachedAssetUrls.includes(item.renderImage);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleAsset(item.renderImage)}
                        className={`relative w-24 shrink-0 overflow-hidden rounded-xl border text-left transition ${
                          picked
                            ? 'border-zinc-900 ring-2 ring-zinc-900/20'
                            : 'border-zinc-200 hover:border-zinc-400'
                        }`}
                      >
                        <img
                          src={item.renderImage}
                          alt={item.title}
                          className="h-24 w-24 object-cover"
                        />
                        <div className="truncate px-1.5 py-1 text-[10px] text-zinc-700">
                          {item.title}
                        </div>
                        {picked && (
                          <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-zinc-900 text-white">
                            <Check size={11} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-zinc-200 p-4 text-xs text-zinc-500">
                  No looks in Creation History yet—upload your own images/videos below or simply describe your garment to generate content.
                </p>
              )}
            </div>

            {/* Optional Local Image / Video Upload */}
            <div>
              <label
                htmlFor="campaign-media-upload"
                className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-zinc-800"
              >
                <Upload size={14} /> Upload Your Own Images or Videos (optional · up to 4)
              </label>
              <label
                htmlFor="campaign-media-upload"
                className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-zinc-300 bg-zinc-50/70 px-4 py-4 text-center transition hover:border-zinc-500 hover:bg-zinc-50"
              >
                <div className="flex items-center gap-2 text-xs font-medium text-zinc-800">
                  <Upload size={14} />
                  <span>Choose images or videos (PNG, JPG, WEBP, MP4, MOV, WEBM)</span>
                </div>
                <span className="mt-1 text-[11px] text-zinc-500">
                  Not compulsory—you can run the marketing engine with uploaded media, Creation History looks, or text brief alone.
                </span>
                <input
                  id="campaign-media-upload"
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp,video/mp4,video/quicktime,video/webm"
                  onChange={(e) => {
                    void handleMediaUpload(e.target.files);
                    e.currentTarget.value = '';
                  }}
                  className="sr-only"
                />
              </label>
              {uploadedMedia.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-3">
                  {uploadedMedia.map((media, idx) => {
                    const isVideo = media.mimeType.startsWith('video/');
                    return (
                      <div
                        key={`${media.name}-${idx}`}
                        className="relative w-28 overflow-hidden rounded-xl border border-zinc-200 bg-white"
                      >
                        {isVideo ? (
                          <div className="relative flex h-24 w-28 items-center justify-center bg-zinc-900 text-white">
                            <video
                              src={media.url}
                              muted
                              playsInline
                              className="h-24 w-28 object-cover opacity-85"
                            />
                            <span className="absolute bottom-1 left-1 inline-flex items-center gap-1 rounded bg-black/75 px-1.5 py-0.5 text-[9px] text-white">
                              <Film size={10} /> Video
                            </span>
                          </div>
                        ) : (
                          <img
                            src={media.url}
                            alt={media.name}
                            className="h-24 w-28 object-cover"
                          />
                        )}
                        <div className="truncate px-2 py-1 text-[10px] text-zinc-700">
                          {media.name}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeUploadedMedia(idx)}
                          aria-label={`Remove ${media.name}`}
                          className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-white hover:bg-black"
                        >
                          <X size={11} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* What Format to Create (Dropdown) */}
            <div>
              <label
                htmlFor="campaign-format-select"
                className="mb-2 block text-xs font-semibold text-zinc-800"
              >
                What do you want to create?
              </label>
              <select
                id="campaign-format-select"
                value={selectedFormat}
                onChange={(e) => setSelectedFormat(e.target.value as CampaignFormatChoice)}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
              >
                {FORMAT_OPTIONS.map((fmt) => (
                  <option key={fmt.id} value={fmt.id}>
                    {fmt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Free-Text Content & Market Inputs (No Locked Presets) */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-800">
                  Describe the garment, style vibe &amp; what kind of content you need *
                </label>
                <textarea
                  rows={3}
                  value={productBrief}
                  onChange={(e) => setProductBrief(e.target.value)}
                  placeholder="e.g., Festive mulberry silk saree in emerald green — want luxury wedding styling posts, fabric close-up carousel, and a Diwali offer ad"
                  className="mt-1.5 w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm focus:border-zinc-900 focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-zinc-800">
                    Target City / Region
                  </label>
                  <input
                    value={targetRegion}
                    onChange={(e) => setTargetRegion(e.target.value)}
                    placeholder="e.g., Surat, Mumbai, London, Dubai"
                    className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-800">Country</label>
                  <input
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    placeholder="IN / UK / US"
                    className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-800">Language</label>
                  <input
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    placeholder="English, Gujarati..."
                    className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-zinc-800">Goal</label>
                  <select
                    value={objective}
                    onChange={(e) =>
                      setObjective(e.target.value as 'sales' | 'launch' | 'awareness' | 'leads')
                    }
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="sales">Get Direct Sales / Orders</option>
                    <option value="launch">New Collection Launch</option>
                    <option value="awareness">Reach &amp; Brand Awareness</option>
                    <option value="leads">Wholesale / Bulk Enquiries</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="campaign-reference-url" className="block text-xs font-semibold text-zinc-800">
                    Reference Link / URL (optional)
                  </label>
                  <input
                    id="campaign-reference-url"
                    type="url"
                    value={referenceUrl}
                    onChange={(e) => setReferenceUrl(e.target.value)}
                    placeholder="e.g., https://instagram.com/brand or https://example.com/lookbook"
                    className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
              <p className="text-[11px] text-zinc-500">
                Step 1: Analyze your idea against live scraped trends for free (0 Cr), refine via chat, then proceed to creation.
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={isAnalyzingIdea || isSubmitting || !hasMarketingAccess}
                  onClick={() => void handleAnalyzeIdea()}
                  className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                >
                  {isAnalyzingIdea ? (
                    <>
                      <Loader2 size={14} className="animate-spin" /> Analyzing Trends &amp; Viral Hooks...
                    </>
                  ) : (
                    <>
                      <TrendingUp size={14} /> {ideaAnalysis ? 'Re-Analyze Idea (0 Cr)' : 'Analyze Idea & Trends (0 Cr)'}
                    </>
                  )}
                </button>
                {!ideaAnalysis && (
                  <button
                    type="button"
                    disabled={isSubmitting || isAnalyzingIdea || !hasMarketingAccess}
                    onClick={() => void handleGenerateCampaign()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 size={13} className="animate-spin" /> Creating...
                      </>
                    ) : (
                      <>
                        <Sparkles size={13} /> Skip &amp; Create ({CAMPAIGN_CREDIT_COST} Cr)
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Interactive Pre-Creation Trend Analysis & Strategy Chatbox */}
            {ideaAnalysis && (
              <div className="space-y-4 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        ideaAnalysis.verdict === 'strong_go'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {ideaAnalysis.verdict === 'strong_go' ? 'Go Ahead · Strong Trend Fit' : 'Refine Recommended'}
                    </span>
                    <h4 className="text-sm font-semibold text-zinc-900">{ideaAnalysis.headline}</h4>
                  </div>
                  <span className="text-[11px] text-zinc-500">Free Consultation (0 Cr)</span>
                </div>

                {/* Live Scraped Trend Snapshot */}
                {ideaAnalysis.referenceSummary && (
                  <div className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[11px] text-zinc-700">
                    <strong className="text-zinc-900">Reference Link Inspected:</strong>{' '}
                    {ideaAnalysis.referenceSummary}
                  </div>
                )}
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-xl border border-zinc-200 bg-white p-2.5 text-[11px]">
                    <span className="font-semibold text-zinc-900">Google Trend</span>
                    <p className="mt-0.5 text-zinc-600">{ideaAnalysis.trendingSignals.googleTrend}</p>
                  </div>
                  <div className="rounded-xl border border-zinc-200 bg-white p-2.5 text-[11px]">
                    <span className="font-semibold text-zinc-900">Instagram Trend</span>
                    <p className="mt-0.5 text-zinc-600">{ideaAnalysis.trendingSignals.instagramTrend}</p>
                  </div>
                  <div className="rounded-xl border border-zinc-200 bg-white p-2.5 text-[11px]">
                    <span className="font-semibold text-zinc-900">Viral Hook</span>
                    <p className="mt-0.5 text-zinc-600">{ideaAnalysis.trendingSignals.viralHook}</p>
                  </div>
                  <div className="rounded-xl border border-zinc-200 bg-white p-2.5 text-[11px]">
                    <span className="font-semibold text-zinc-900">Best Window</span>
                    <p className="mt-0.5 text-zinc-600">{ideaAnalysis.trendingSignals.bestPostingWindow}</p>
                  </div>
                </div>

                {/* Consultation Chat Thread */}
                <div className="max-h-56 space-y-2.5 overflow-y-auto rounded-xl border border-zinc-200 bg-white p-3.5 text-xs">
                  {ideaChatMessages.map((msg, idx) => (
                    <div
                      key={`${msg.role}-${idx}`}
                      className={`rounded-xl px-3 py-2 ${
                        msg.role === 'user'
                          ? 'ml-8 bg-zinc-900 text-white'
                          : 'mr-8 bg-zinc-100 text-zinc-800'
                      }`}
                    >
                      <span className="mb-0.5 block font-mono text-[9px] uppercase opacity-70">
                        {msg.role === 'user' ? 'You' : 'ATELIER Trend Strategist'}
                      </span>
                      <p className="leading-relaxed">{msg.content}</p>
                    </div>
                  ))}
                </div>

                {/* Clickable Trend Recommendations */}
                <div>
                  <span className="mb-2 block text-[11px] font-semibold text-zinc-700">
                    Recommended Angles from Viral Trends (click to apply to your brief):
                  </span>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {ideaAnalysis.recommendedAngles.map((angle) => (
                      <button
                        key={angle.id}
                        type="button"
                        onClick={() => applyRecommendedAngle(angle)}
                        className="rounded-xl border border-zinc-200 bg-white p-3 text-left transition hover:border-zinc-900"
                      >
                        <div className="flex items-center justify-between gap-1 text-xs font-semibold text-zinc-900">
                          <span>{angle.label}</span>
                          <span className="text-[10px] font-medium text-emerald-700">+ Apply</span>
                        </div>
                        <p className="mt-1 text-[11px] text-zinc-600">{angle.detail}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom Reply / Refinement Chatbox + Proceed to Creation */}
                <div className="flex flex-col gap-3 border-t border-zinc-200 pt-3 sm:flex-row sm:items-center">
                  <div className="flex flex-1 gap-2">
                    <input
                      type="text"
                      value={ideaChatInput}
                      onChange={(e) => setIdeaChatInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          if (ideaChatInput.trim()) void handleAnalyzeIdea(ideaChatInput);
                        }
                      }}
                      placeholder="Reply with custom changes, e.g. focus on bridal buyers or hinge on 15s Reel..."
                      className="flex-1 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs focus:border-zinc-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isAnalyzingIdea || !ideaChatInput.trim()}
                      onClick={() => void handleAnalyzeIdea(ideaChatInput)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 disabled:opacity-50"
                    >
                      <Send size={13} /> Refine (0 Cr)
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={isSubmitting || isAnalyzingIdea || !hasMarketingAccess}
                    onClick={() => void handleGenerateCampaign()}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 size={14} className="animate-spin" /> Building Content Kit...
                      </>
                    ) : (
                      <>
                        <Sparkles size={14} /> Proceed &amp; Create Content ({CAMPAIGN_CREDIT_COST} Cr)
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : isLoading ? (
        <div className="flex items-center justify-center rounded-2xl border border-zinc-200 bg-white py-20 text-sm text-zinc-500">
          <Loader2 size={18} className="mr-2 animate-spin" /> Loading your Instagram Studio...
        </div>
      ) : !selectedCampaign ? null : (
        /* STEP 2 & 3: ACCURATE MARKET RESEARCH STRIP + VISUAL READY-TO-POST PREVIEWS */
        <div className="space-y-5">
          {/* Campaign Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto">
              {campaigns.map((camp) => {
                const active = camp.id === selectedCampaign.id;
                return (
                  <button
                    key={camp.id}
                    type="button"
                    onClick={() => setSelectedId(camp.id)}
                    className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-zinc-900 bg-zinc-900 text-white'
                        : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'
                    }`}
                  >
                    {camp.title}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowTrendsDrawer((v) => !v)}
              className="text-xs font-medium text-zinc-600 underline hover:text-zinc-900"
            >
              {showTrendsDrawer ? 'Hide Market Research' : 'Show Market Research'}
            </button>
          </div>

          {/* STEP 2: COMPACT ACCURATE MARKET RESEARCH STRIP */}
          {showTrendsDrawer && (
            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900">
                  <Globe2 size={15} />
                  Market Research Backing Your Posts · {selectedCampaign.targetRegion} ({selectedCampaign.countryCode}) · {selectedCampaign.language}
                </div>
                {selectedCampaign.researchBrief?.dataSourceSummary && (
                  <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-mono text-[10px] text-zinc-600">
                    {selectedCampaign.researchBrief.dataSourceSummary}
                  </span>
                )}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-zinc-600">
                {selectedCampaign.researchBrief?.regionSummary}
              </p>

              <div className="mt-3 grid gap-3 md:grid-cols-3 text-xs">
                <div className="rounded-xl bg-zinc-50 p-3">
                  <strong className="font-mono text-[10px] uppercase text-zinc-500">
                    Instagram Trends
                  </strong>
                  <ul className="mt-1 space-y-1 text-zinc-700">
                    {(selectedCampaign.researchBrief?.trendSignals?.instagramTrends || []).slice(0, 2).map((t) => (
                      <li key={t}>• {t}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-zinc-50 p-3">
                  <strong className="font-mono text-[10px] uppercase text-zinc-500">
                    Google Search Demand
                  </strong>
                  <ul className="mt-1 space-y-1 text-zinc-700">
                    {(selectedCampaign.researchBrief?.trendSignals?.googleTrends || []).slice(0, 2).map((t) => (
                      <li key={t}>• {t}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-zinc-50 p-3">
                  <strong className="font-mono text-[10px] uppercase text-zinc-500">
                    Upcoming Regional Window
                  </strong>
                  {getCuratedTrendIdeas({
                    countryCode: selectedCampaign.countryCode,
                    buyerType: brandProfile?.buyerType || 'brand',
                    industryNiche: selectedCampaign.industryNiche,
                  })
                    .slice(0, 1)
                    .map((ev) => (
                      <div key={ev.id} className="mt-1 text-zinc-700">
                        <strong>{ev.title}</strong> ({ev.eventDate})
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: FORMAT FILTER PILLS */}
          <div className="flex flex-wrap gap-1.5 rounded-xl border border-zinc-200 bg-white p-1.5">
            {(
              [
                ['all', 'All Formats'],
                ['ad_photo', 'IG Post (4:5)'],
                ['carousel', 'Carousel'],
                ['story', 'Story (9:16)'],
                ['before_after', 'Before / After'],
                ['reels', '15s Reels'],
                ['meta_ad', 'Meta Ads'],
                [
                  'approvals',
                  `Approvals${pendingApprovalsCount > 0 ? ` (${pendingApprovalsCount})` : ''}`,
                ],
                ['audit', 'Growth Audit'],
              ] as Array<[StudioFilter, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveFilter(id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  activeFilter === id
                    ? 'bg-zinc-900 text-white'
                    : 'text-zinc-600 hover:bg-zinc-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* VISUAL READY-TO-POST CARDS (MOCKUP LEFT · COPY & PUBLISH RIGHT) */}
          {activeFilter !== 'approvals' && activeFilter !== 'audit' && (
            <div className="space-y-5">
              {activeFilter !== 'reels' &&
                activeFilter !== 'meta_ad' &&
                visibleAssets.map((asset) => {
                  const previewImage = asset.generatedImageUrl || primaryGarmentPreview;
                  const isGenerating = generatingAssetId === asset.id;
                  const fullCopy = `${asset.caption}\n\n${asset.hashtags.join(' ')}\n\n${asset.cta}`;
                  const approvalMatch = approvals.find(
                    (a) => a.campaignId === selectedCampaign.id && a.assetId === asset.id
                  );

                  return (
                    <div
                      key={asset.id}
                      className="grid gap-6 rounded-2xl border border-zinc-200 bg-white p-5 md:grid-cols-12"
                    >
                      {/* LEFT: REALISTIC INSTAGRAM VISUAL MOCKUP */}
                      <div className="space-y-3 md:col-span-5">
                        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50 shadow-sm">
                          {/* Mock Instagram Header */}
                          <div className="flex items-center justify-between border-b border-zinc-100 bg-white px-3.5 py-2.5 text-xs">
                            <div className="flex items-center gap-2">
                              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-zinc-900 text-[10px] font-bold text-white">
                                {(brandProfile?.brandName || 'A').slice(0, 1).toUpperCase()}
                              </span>
                              <span className="font-semibold text-zinc-900">
                                {brandProfile?.instagramHandle || brandProfile?.brandName || 'atelier.studio'}
                              </span>
                            </div>
                            <span className="rounded bg-zinc-100 px-2 py-0.5 font-mono text-[10px] text-zinc-600">
                              {asset.formatLabel}
                            </span>
                          </div>

                          {/* Visual Frame */}
                          <div className="relative bg-zinc-100">
                            {previewImage ? (
                              <img
                                src={previewImage}
                                alt={asset.title}
                                className={`w-full object-cover ${
                                  asset.format === 'story' ? 'aspect-[9/14]' : 'aspect-[4/5]'
                                }`}
                              />
                            ) : primaryUploadedVideo ? (
                              <video
                                src={primaryUploadedVideo.url}
                                controls
                                playsInline
                                className={`w-full bg-black object-cover ${
                                  asset.format === 'story' ? 'aspect-[9/14]' : 'aspect-[4/5]'
                                }`}
                              />
                            ) : (
                              <div className="flex aspect-[4/5] items-center justify-center p-6 text-center text-xs text-zinc-400">
                                Click “Generate Fresh Scene (1 Cr)” below to render this visual.
                              </div>
                            )}

                            {/* Interactive Story Poll Overlay Preview */}
                            {asset.format === 'story' && asset.interactivePrompt && (
                              <div className="absolute inset-x-4 bottom-4 rounded-xl bg-white/95 p-3 text-center text-[11px] shadow-md backdrop-blur">
                                <strong className="block text-zinc-900">Interactive Sticker</strong>
                                <span className="text-zinc-600">{asset.interactivePrompt}</span>
                              </div>
                            )}

                            {/* Carousel Slide Pill */}
                            {asset.format === 'carousel' && asset.slides && (
                              <span className="absolute right-3 top-3 rounded-full bg-black/75 px-2.5 py-0.5 font-mono text-[10px] text-white">
                                1 / {asset.slides.length}
                              </span>
                            )}
                          </div>

                          {/* Mock Instagram Footer */}
                          <div className="bg-white px-3.5 py-2.5 text-[11px] text-zinc-600">
                            <div className="flex items-center justify-between font-medium text-zinc-900">
                              <span className="flex items-center gap-1">
                                <Instagram size={12} /> {asset.cta}
                              </span>
                              {approvalMatch && (
                                <span
                                  className={`rounded-full px-2 py-0.5 font-mono text-[9px] uppercase ${
                                    approvalMatch.status === 'approved'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-amber-50 text-amber-800'
                                  }`}
                                >
                                  {approvalMatch.status === 'approved' ? 'Approved ✓' : approvalMatch.status}
                                </span>
                              )}
                            </div>
                            {(brandProfile?.aiDisclosureEnabled ?? true) && (
                              <p className="mt-1 font-mono text-[9px] text-zinc-400">
                                {DEFAULT_AI_DISCLOSURE_LABEL}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Visual Action Buttons */}
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={isGenerating}
                            onClick={() => void handleGeneratePromoVisual(asset)}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                          >
                            {isGenerating ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <ImageIcon size={13} />
                            )}
                            {asset.generatedImageUrl ? 'Regenerate Scene (1 Cr)' : 'Generate Fresh Scene (1 Cr)'}
                          </button>
                          {previewImage && (
                            <a
                              href={previewImage}
                              download={`${asset.id}.png`}
                              className="inline-flex items-center justify-center rounded-lg border border-zinc-300 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                              title="Download visual"
                            >
                              <Download size={14} />
                            </a>
                          )}
                        </div>
                      </div>

                      {/* RIGHT: READY-TO-POST PUBLISH DETAILS */}
                      <div className="flex flex-col justify-between space-y-4 text-xs md:col-span-7">
                        <div className="space-y-3">
                          <div>
                            <h3 className="text-base font-semibold text-zinc-900">{asset.title}</h3>
                            <p className="mt-1 text-zinc-500">
                              <Calendar size={12} className="mr-1 inline" />
                              <strong>Where:</strong> {asset.whereToPost} · <strong>When:</strong> {asset.whenToPost}
                            </p>
                          </div>

                          <div className="rounded-xl bg-zinc-50 p-3 text-zinc-700">
                            <strong className="text-zinc-900">How to Post:</strong> {asset.howToPublish}
                          </div>

                          {asset.slides && asset.slides.length > 0 && (
                            <div className="rounded-xl border border-zinc-100 p-3">
                              <strong className="font-mono text-[10px] uppercase text-zinc-400">
                                Carousel Slide Plan
                              </strong>
                              <ul className="mt-1.5 space-y-1 text-zinc-700">
                                {asset.slides.map((s) => (
                                  <li key={s}>• {s}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          <div className="rounded-xl border border-zinc-200 p-3.5">
                            <strong className="font-mono text-[10px] uppercase text-zinc-400">
                              Ready-to-Post Caption
                            </strong>
                            <p className="mt-1.5 whitespace-pre-line text-zinc-800">{asset.caption}</p>
                            <p className="mt-2.5 font-mono text-[11px] text-blue-700">
                              {asset.hashtags.join(' ')}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 border-t border-zinc-100 pt-3">
                          <button
                            type="button"
                            onClick={() => copyText(fullCopy, asset.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
                          >
                            {copiedKey === asset.id ? <Check size={13} /> : <Copy size={13} />}
                            Copy Caption &amp; Hashtags
                          </button>
                          <button
                            type="button"
                            disabled={submittingApprovalId === asset.id}
                            onClick={() => void handleSendToApproval(asset)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                          >
                            <ShieldCheck size={13} />
                            {submittingApprovalId === asset.id ? 'Saving...' : 'Send to Approval (0 Cr)'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

              {/* 15s REELS SECTION */}
              {(activeFilter === 'all' || activeFilter === 'reels') && (
                <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5">
                  <h3 className="flex items-center gap-1.5 text-base font-semibold text-zinc-900">
                    <Video size={16} /> 15s Instagram Reels Scripts &amp; Video Studio
                  </h3>
                  <div className="grid gap-4 md:grid-cols-3">
                    {(selectedCampaign.playbook?.reelScripts || []).map((script, idx) => {
                      const fullScript = `${script.hook} ${script.body} ${script.cta}`;
                      return (
                        <div
                          key={script.id}
                          className="flex flex-col justify-between rounded-xl border border-zinc-200 p-4 text-xs"
                        >
                          <div className="space-y-2">
                            <strong className="block text-sm text-zinc-900">
                              Reel 0{idx + 1}: {script.title}
                            </strong>
                            <p className="text-zinc-800">
                              <strong>0–3s Hook:</strong> {script.hook}
                            </p>
                            <p className="text-zinc-600">{script.body}</p>
                            <p className="font-medium text-amber-800">CTA: {script.cta}</p>
                          </div>
                          <div className="mt-4 flex gap-2">
                            <button
                              type="button"
                              onClick={() => copyText(fullScript, script.id)}
                              className="rounded-lg border border-zinc-200 px-2.5 py-2 text-zinc-600 hover:bg-zinc-50"
                              title="Copy script"
                            >
                              {copiedKey === script.id ? <Check size={13} /> : <Copy size={13} />}
                            </button>
                            <button
                              type="button"
                              onClick={() => setReelModalScript(fullScript)}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-[11px] font-semibold text-white hover:bg-zinc-800"
                            >
                              <Video size={12} /> Render 15s Reel ({VIDEO_REEL_CREDIT_COST} Cr)
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* META PAID ADS SECTION */}
              {(activeFilter === 'all' || activeFilter === 'meta_ad') && (
                <div className="rounded-2xl border border-zinc-200 bg-white p-5 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <h3 className="text-base font-semibold text-zinc-900">
                        Meta Paid Ad Draft (Instagram + Facebook · Starts PAUSED)
                      </h3>
                      <p className="text-zinc-700">
                        <strong>Headline:</strong> {selectedCampaign.playbook?.metaAdsPlan?.headline} ·{' '}
                        <strong>Budget:</strong> {selectedCampaign.playbook?.metaAdsPlan?.dailyBudgetSuggestion}
                      </p>
                      <p className="text-zinc-600">
                        <strong>Primary Text:</strong> {selectedCampaign.playbook?.metaAdsPlan?.primaryText}
                      </p>
                      <p className="text-zinc-500">
                        <strong>Targeting:</strong> {selectedCampaign.playbook?.metaAdsPlan?.targetingSummary}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isPushingMetaAd}
                      onClick={() => void handlePushMetaAdDraft()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                    >
                      {isPushingMetaAd ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <ArrowUpRight size={13} />
                      )}
                      Push PAUSED Draft to Meta
                    </button>
                  </div>
                </div>
              )}

              {/* QUICK ASK STRATEGIST BAR */}
              <div className="rounded-2xl border border-zinc-200 bg-white p-4">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <strong className="text-zinc-900">Need a tweak? Ask your Marketing Partner (0 Cr)</strong>
                  <span className="font-mono text-[10px] text-zinc-400">
                    {selectedCampaign.chatTurnsUsed}/{MAX_CAMPAIGN_CHAT_TURNS} turns
                  </span>
                </div>
                {(messagesByCampaign[selectedCampaign.id] || []).slice(-4).map((msg) => (
                  <div
                    key={msg.id}
                    className={`mb-2 rounded-xl px-3.5 py-2 text-xs ${
                      msg.role === 'user'
                        ? 'ml-12 bg-zinc-900 text-white'
                        : 'mr-12 border border-zinc-100 bg-zinc-50 text-zinc-800'
                    }`}
                  >
                    {msg.content}
                  </div>
                ))}
                <div className="flex gap-2">
                  <input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleSendChat();
                    }}
                    placeholder="e.g., Rewrite the Instagram Post caption in Gujarati or add a festive offer..."
                    className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    disabled={isSendingChat || !chatInput.trim()}
                    onClick={() => void handleSendChat()}
                    className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    {isSendingChat ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                    Ask
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* APPROVAL INBOX */}
          {activeFilter === 'approvals' && (
            <div className="rounded-2xl border border-zinc-200 bg-white p-6">
              <ApprovalInboxPanel
                items={approvals}
                onUpdated={(updated) =>
                  setApprovals((prev) => prev.map((a) => (a.id === updated.id ? updated : a)))
                }
                onGoToLaunch={() => setActiveFilter('meta_ad')}
              />
            </div>
          )}

          {/* WEEKLY GROWTH AUDIT */}
          {activeFilter === 'audit' && (
            <div className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-base font-semibold text-zinc-900">
                    <TrendingUp size={16} /> Weekly Growth Audit (Kill / Keep / Scale)
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    Enter Reach, CTR %, Spend (₹), and Conversions to calculate CPC, CPA &amp; next hooks.
                  </p>
                </div>
                <span className="font-mono text-[11px] text-zinc-500">
                  {selectedCampaign.checkinsUsed} / {MAX_CAMPAIGN_WEEKLY_CHECKINS} audits
                </span>
              </div>

              <div className="grid gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 sm:grid-cols-2 lg:grid-cols-5">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600">Reach</label>
                  <input
                    type="number"
                    value={reachInput}
                    onChange={(e) => setReachInput(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600">CTR (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={ctrInput}
                    onChange={(e) => setCtrInput(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600">Spend (₹)</label>
                  <input
                    type="number"
                    value={spendInput}
                    onChange={(e) => setSpendInput(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600">Conversions</label>
                  <input
                    type="number"
                    value={conversionsInput}
                    onChange={(e) => setConversionsInput(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => void handleRunCheckin()}
                    disabled={
                      isRunningCheckin ||
                      selectedCampaign.checkinsUsed >= MAX_CAMPAIGN_WEEKLY_CHECKINS
                    }
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    {isRunningCheckin ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <MessageSquare size={14} />
                    )}
                    Run Audit
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {(checkinsByCampaign[selectedCampaign.id] || []).map((ci) => (
                  <div key={ci.id} className="rounded-xl border border-zinc-200 p-5 text-xs">
                    <div className="flex items-center justify-between">
                      <strong className="flex items-center gap-1.5 text-sm text-zinc-900">
                        <CheckCircle2 size={16} className="text-emerald-600" />
                        Week {ci.weekNumber} Verdict
                      </strong>
                      <span className="font-mono text-[10px] text-zinc-400">
                        {new Date(ci.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-zinc-800">{ci.aiDiagnosis}</p>
                    <ul className="mt-3 space-y-1 rounded-lg bg-zinc-50 p-3 text-zinc-700">
                      {ci.nextWeekActions.map((a) => (
                        <li key={a}>→ {a}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <BrandProfileModal
        key={isBrandModalOpen ? 'open' : 'closed'}
        open={isBrandModalOpen}
        onClose={() => setIsBrandModalOpen(false)}
        initialProfile={brandProfile}
        onSaved={(saved) => setBrandProfile(saved)}
      />

      <ReelGeneratorModal
        key={reelModalScript || 'closed'}
        open={reelModalScript !== null}
        onClose={() => setReelModalScript(null)}
        campaignId={selectedCampaign?.id}
        initialScript={reelModalScript || ''}
      />
    </div>
  );
}
