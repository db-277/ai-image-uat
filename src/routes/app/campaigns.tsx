import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Globe2,
  Image as ImageIcon,
  Loader2,
  Lock,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Video,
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
  CAMPAIGN_CREDIT_COST,
  createMarketingCampaign,
  generateCampaignPromoVisual,
  listMyCampaigns,
  MAX_CAMPAIGN_CHAT_TURNS,
  MAX_CAMPAIGN_WEEKLY_CHECKINS,
  parseCampaignIntent,
  runWeeklyGrowthCheckin,
  saveCampaignWorkflowState,
  sendCampaignPartnerMessage,
  type CampaignMessageRecord,
  type CampaignRecord,
  type ParsedCampaignIntent,
  type PromotionalAssetItem,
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

type BoardStage = 1 | 2 | 3 | 4 | 5;

const BOARD_STAGES: Array<{ stage: BoardStage; label: string }> = [
  { stage: 1, label: '1. Trends & Ad Spy' },
  { stage: 2, label: '2. Produce & Publish Kit' },
  { stage: 3, label: '3. Meta Ads & Growth Report' },
  { stage: 4, label: '4. Weekly Growth Audit' },
  { stage: 5, label: '5. Approval Inbox' },
];

const EXAMPLE_STARTERS = [
  'Launch my festive silk saree drop in Surat & Ahmedabad in Gujarati for sales',
  'Drive D2C orders for tailored kurtis in Delhi NCR, Hinglish copy, ₹50k/mo budget',
  'Promote our resort linen co-ord set in London & Dubai in English',
];

interface KickoffTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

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
  const [activeStage, setActiveStage] = useState<BoardStage>(1);
  const [messagesByCampaign, setMessagesByCampaign] = useState<Record<string, CampaignMessageRecord[]>>({});
  const [checkinsByCampaign, setCheckinsByCampaign] = useState<Record<string, WeeklyCheckinRecord[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [brandProfile, setBrandProfile] = useState<BrandProfileRecord | null>(null);
  const [isBrandModalOpen, setIsBrandModalOpen] = useState(false);
  const [approvals, setApprovals] = useState<ContentApprovalItem[]>([]);
  const [submittingApprovalId, setSubmittingApprovalId] = useState<string | null>(null);

  // Pure Conversational Kickoff State (zero forms, zero locked presets)
  const [isKickoffOpen, setIsKickoffOpen] = useState(false);
  const [kickoffInput, setKickoffInput] = useState('');
  const [kickoffTurns, setKickoffTurns] = useState<KickoffTurn[]>([]);
  const [parsedIntent, setParsedIntent] = useState<ParsedCampaignIntent | null>(null);
  const [isParsingIntent, setIsParsingIntent] = useState(false);
  const [isStartingCampaign, setIsStartingCampaign] = useState(false);
  const [showLookPicker, setShowLookPicker] = useState(false);
  const [attachedAssetUrls, setAttachedAssetUrls] = useState<string[]>([]);

  // Active Campaign Interactive State
  const [competitorNotesInput, setCompetitorNotesInput] = useState('');
  const [isSavingState, setIsSavingState] = useState(false);
  const [generatingAssetId, setGeneratingAssetId] = useState<string | null>(null);

  // Partner Chat State
  const [chatInput, setChatInput] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);

  // Weekly Growth Audit State
  const [reachInput, setReachInput] = useState(25000);
  const [ctrInput, setCtrInput] = useState(1.65);
  const [spendInput, setSpendInput] = useState(12500);
  const [conversionsInput, setConversionsInput] = useState(42);
  const [isRunningCheckin, setIsRunningCheckin] = useState(false);

  // Video Reel & Meta Ads State
  const [reelModalScript, setReelModalScript] = useState<string | null>(null);
  const [isPushingMetaAd, setIsPushingMetaAd] = useState(false);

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
          const savedStage = listRes.campaigns[0].brandKitSnapshot?.workflowStage;
          if (savedStage && savedStage >= 1 && savedStage <= 5) {
            setActiveStage(savedStage as BoardStage);
          }
          setCompetitorNotesInput(listRes.campaigns[0].brandKitSnapshot?.competitorNotes || '');
        }
      } catch (err) {
        if (active) {
          toast.error(
            err instanceof Error
              ? err.message
              : 'Could not sync Marketing Studio session with server.'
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

  const approvedAngleIds = useMemo(() => {
    if (!selectedCampaign) return [];
    const saved = selectedCampaign.brandKitSnapshot?.approvedAngleIds;
    if (saved && saved.length > 0) return saved;
    return (selectedCampaign.researchBrief?.scrapedAds || []).slice(0, 2).map((a) => a.id);
  }, [selectedCampaign]);

  const copyText = (text: string, key: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    toast.success('Copied to clipboard');
    window.setTimeout(() => setCopiedKey(null), 1500);
  };

  const toggleAsset = (url: string) => {
    setAttachedAssetUrls((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : prev.length < 6 ? [...prev, url] : prev
    );
  };

  const getAccessToken = async (): Promise<string | null> => {
    if (supabase) {
      const { data } = await supabase.auth.getSession();
      if (data.session?.access_token) return data.session.access_token;
      const { data: refreshed } = await supabase.auth.refreshSession();
      if (refreshed.session?.access_token) return refreshed.session.access_token;
    }
    return tokenStorage.getAccessToken() || null;
  };

  const handleKickoffSend = async () => {
    const text = kickoffInput.trim();
    if (!text) return;
    const token = await getAccessToken();
    if (!token) {
      toast.error('Session expired — please click Sign out in the sidebar and sign in again.');
      return;
    }

    const nextTurns: KickoffTurn[] = [
      ...kickoffTurns,
      { id: `u-${Date.now()}`, role: 'user', text },
    ];
    setKickoffTurns(nextTurns);
    setKickoffInput('');
    setIsParsingIntent(true);

    try {
      const combinedContext = nextTurns
        .filter((t) => t.role === 'user')
        .map((t) => t.text)
        .join('. ');
      const intent = await parseCampaignIntent({
        data: { accessToken: token, message: combinedContext },
      });
      setParsedIntent(intent);
      setKickoffTurns((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: intent.ready ? intent.confirmationSummary : intent.followUpQuestion,
        },
      ]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not understand brief.');
    } finally {
      setIsParsingIntent(false);
    }
  };

  const handleConfirmLaunchCampaign = async () => {
    if (!parsedIntent) return;
    const token = await getAccessToken();
    if (!token) return;

    setIsStartingCampaign(true);
    try {
      const res = await createMarketingCampaign({
        data: {
          accessToken: token,
          title: parsedIntent.title || parsedIntent.productNiche.slice(0, 64),
          targetRegion: parsedIntent.targetRegion || 'Global',
          countryCode: parsedIntent.countryCode || 'IN',
          language: parsedIntent.language || 'English',
          industryNiche: parsedIntent.productNiche,
          objective: parsedIntent.objective || 'sales',
          competitors: parsedIntent.competitors || undefined,
          attachedAssetUrls,
        },
      });
      setCampaigns((prev) => [res.campaign, ...prev]);
      setSelectedId(res.campaign.id);
      setActiveStage(1);
      setIsKickoffOpen(false);
      setKickoffTurns([]);
      setParsedIntent(null);
      setAttachedAssetUrls([]);
      setShowLookPicker(false);
      setCompetitorNotesInput('');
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
      toast.success(`Trends & Promotional Studio ready (${CAMPAIGN_CREDIT_COST} Cr).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to generate campaign.');
    } finally {
      setIsStartingCampaign(false);
    }
  };

  const persistWorkflowUpdate = async (patch: {
    approvedAngleIds?: string[];
    competitorNotes?: string;
    workflowStage?: BoardStage;
  }) => {
    if (!selectedCampaign) return;
    setCampaigns((prev) =>
      prev.map((c) =>
        c.id === selectedCampaign.id
          ? {
              ...c,
              brandKitSnapshot: {
                ...(c.brandKitSnapshot || {}),
                ...patch,
              },
            }
          : c
      )
    );
    const token = await getAccessToken();
    if (!token) return;
    setIsSavingState(true);
    try {
      await saveCampaignWorkflowState({
        data: { accessToken: token, campaignId: selectedCampaign.id, ...patch },
      });
    } catch {
      // Optimistic state preserved
    } finally {
      setIsSavingState(false);
    }
  };

  const toggleAngleSelection = (adId: string) => {
    const next = approvedAngleIds.includes(adId)
      ? approvedAngleIds.filter((id) => id !== adId)
      : [...approvedAngleIds, adId];
    void persistWorkflowUpdate({ approvedAngleIds: next });
  };

  const handleAdvanceStage = (nextStage: BoardStage, message?: string) => {
    setActiveStage(nextStage);
    void persistWorkflowUpdate({ workflowStage: nextStage });
    if (message) toast.success(message);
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
          mediaUrl: asset.generatedImageUrl || '',
        },
      });
      setApprovals((prev) => [created, ...prev]);
      toast.success('Sent to Approval Inbox (0 Cr).');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit for approval.');
    } finally {
      setSubmittingApprovalId(null);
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
      toast.success(`${asset.formatLabel} visual generated (1 Cr).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to generate visual.');
    } finally {
      setGeneratingAssetId(null);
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

  const handleSendChat = async (overrideMessage?: string) => {
    const text = (overrideMessage ?? chatInput).trim();
    if (!selectedCampaign || !text) return;
    const token = await getAccessToken();
    if (!token) return;

    if (!overrideMessage) setChatInput('');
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
      toast.error(err instanceof Error ? err.message : 'Failed to run growth audit.');
    } finally {
      setIsRunningCheckin(false);
    }
  };

  const handleDownloadGrowthReport = () => {
    if (!selectedCampaign) return;
    const gp = selectedCampaign.playbook?.growthProjections;
    const lines = [
      `# ATELIER GROWTH & PUBLISH REPORT — ${selectedCampaign.title}`,
      `Region: ${selectedCampaign.targetRegion} (${selectedCampaign.countryCode}) | Language: ${selectedCampaign.language} | Objective: ${selectedCampaign.objective}`,
      '',
      `## 1. End-to-End Funnel Projections`,
      `- Target Reach: ${gp?.targetReach || '45,000 – 75,000'}`,
      `- Est. Impressions: ${gp?.estImpressions || '90,000 – 145,000'}`,
      `- Target CTR: ${gp?.targetCtr || '1.6% – 2.4%'}`,
      `- Est. CPC / CPA: ${gp?.estCpc || '₹9–₹16'} / ${gp?.estCpa || '₹320–₹580'}`,
      `- Target ROAS: ${gp?.targetRoas || '3.0x – 4.2x'}`,
      `- Budget Split: ${gp?.budgetSplit || '65% Prospecting · 25% Retargeting · 10% Stories'}`,
      '',
      `## 2. Multi-Format Publish Kit`,
      ...(selectedCampaign.playbook?.promotionalAssets || []).map(
        (a) =>
          `### ${a.formatLabel}: ${a.title}\n- Where: ${a.whereToPost}\n- When: ${a.whenToPost}\n- How: ${a.howToPublish}\n- Hook: ${a.hook}\n- Caption:\n${a.caption}\n- Hashtags: ${a.hashtags.join(' ')}\n- CTA: ${a.cta}\n`
      ),
      `## 3. Meta Ads Setup`,
      `- Objective: ${selectedCampaign.playbook?.metaAdsPlan?.objective}`,
      `- Placement: ${selectedCampaign.playbook?.metaAdsPlan?.placement || 'Advantage+ Placements'}`,
      `- Budget: ${selectedCampaign.playbook?.metaAdsPlan?.dailyBudgetSuggestion}`,
      `- Headline: ${selectedCampaign.playbook?.metaAdsPlan?.headline}`,
      `- Primary Text: ${selectedCampaign.playbook?.metaAdsPlan?.primaryText}`,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedCampaign.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-growth-report.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Growth Report downloaded.');
  };

  const showKickoffView = isKickoffOpen || (!isLoading && !selectedCampaign);

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-16">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            ATELIER MARKETING PARTNER
          </p>
          <h1 className="mt-0.5 font-serif text-2xl font-normal tracking-tight text-zinc-900">
            Promotional Growth Studio
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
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
          {showKickoffView && selectedCampaign ? (
            <button
              type="button"
              onClick={() => setIsKickoffOpen(false)}
              className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              Back to Workspace
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setKickoffTurns([]);
                setParsedIntent(null);
                setIsKickoffOpen(true);
              }}
              disabled={!hasMarketingAccess}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50"
            >
              <Plus size={14} /> New Campaign ({CAMPAIGN_CREDIT_COST} Cr)
            </button>
          )}
        </div>
      </div>

      {/* Starter Studio Plan Gate */}
      {!hasMarketingAccess && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-start gap-3">
            <Lock size={18} className="mt-0.5 text-amber-700" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Upgrade to Studio Growth or Atelier Pro to unlock Promotional Studio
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

      {/* PURE CHAT KICKOFF (SOLO-STYLE, FREE TYPING, ZERO LOCKED PRESETS) */}
      {showKickoffView ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 md:p-10">
          <div className="mx-auto max-w-2xl space-y-6">
            <div className="text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-900 text-white">
                <Sparkles size={20} />
              </div>
              <h2 className="mt-3 font-serif text-2xl text-zinc-900">
                What are we promoting and where?
              </h2>
              <p className="mt-1 text-xs text-zinc-500">
                Describe your product, city or country, language, and goal in plain English—I’ll check Google, Instagram &amp; Meta trends and build your publish-ready Photos, Stories, Carousels, Reels &amp; Ads.
              </p>
            </div>

            {/* Optional Example Starters (pre-fills input only) */}
            {kickoffTurns.length === 0 && (
              <div className="flex flex-wrap justify-center gap-2">
                {EXAMPLE_STARTERS.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setKickoffInput(ex)}
                    className="rounded-full border border-zinc-200 bg-zinc-50 px-3.5 py-1.5 text-[11px] text-zinc-700 transition hover:border-zinc-900 hover:bg-white"
                  >
                    “{ex}”
                  </button>
                ))}
              </div>
            )}

            {/* Conversational Kickoff Thread */}
            {kickoffTurns.length > 0 && (
              <div className="space-y-3 rounded-xl border border-zinc-100 bg-zinc-50 p-4">
                {kickoffTurns.map((turn) => (
                  <div
                    key={turn.id}
                    className={`rounded-xl px-4 py-2.5 text-xs leading-relaxed ${
                      turn.role === 'user'
                        ? 'ml-12 bg-zinc-900 text-white'
                        : 'mr-12 border border-zinc-200 bg-white text-zinc-800'
                    }`}
                  >
                    {turn.text}
                  </div>
                ))}

                {parsedIntent?.ready && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs">
                    <div>
                      <strong className="text-zinc-900">
                        {parsedIntent.productNiche} · {parsedIntent.targetRegion} ({parsedIntent.countryCode}) · {parsedIntent.language}
                      </strong>
                      <p className="text-[11px] text-zinc-600">
                        Click Confirm to run global trend checks &amp; generate your promotional studio ({CAMPAIGN_CREDIT_COST} Cr).
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isStartingCampaign}
                      onClick={() => void handleConfirmLaunchCampaign()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                    >
                      {isStartingCampaign ? (
                        <>
                          <Loader2 size={13} className="animate-spin" /> Building Studio...
                        </>
                      ) : (
                        <>
                          Confirm &amp; Build Studio ({CAMPAIGN_CREDIT_COST} Cr) <ArrowRight size={13} />
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Optional Studio Look Picker Drawer */}
            {showLookPicker && historyItems.length > 0 && (
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                <div className="mb-2 flex items-center justify-between text-[11px] text-zinc-600">
                  <span>Select Studio looks to include ({attachedAssetUrls.length} selected)</span>
                  <button
                    type="button"
                    onClick={() => setShowLookPicker(false)}
                    className="font-medium text-zinc-900"
                  >
                    Done
                  </button>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {historyItems.slice(0, 10).map((item) => {
                    const picked = attachedAssetUrls.includes(item.renderImage);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleAsset(item.renderImage)}
                        className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border ${
                          picked ? 'border-zinc-900 ring-2 ring-zinc-900/20' : 'border-zinc-200'
                        }`}
                      >
                        <img
                          src={item.renderImage}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                        {picked && (
                          <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-zinc-900 text-white">
                            <Check size={10} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Single Clean Composer Bar */}
            <div className="flex items-center gap-2 rounded-2xl border border-zinc-300 bg-white p-2 shadow-sm focus-within:border-zinc-900">
              {historyItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowLookPicker((v) => !v)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                  title="Attach Studio Look"
                >
                  <ImageIcon size={14} />
                  {attachedAssetUrls.length > 0 ? `${attachedAssetUrls.length}` : 'Look'}
                </button>
              )}
              <input
                type="text"
                value={kickoffInput}
                onChange={(e) => setKickoffInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleKickoffSend();
                }}
                disabled={isParsingIntent || !hasMarketingAccess}
                placeholder="Type any product, city/country, language, and goal..."
                className="flex-1 bg-transparent px-2 py-2 text-sm focus:outline-none"
              />
              <button
                type="button"
                disabled={isParsingIntent || !kickoffInput.trim() || !hasMarketingAccess}
                onClick={() => void handleKickoffSend()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                {isParsingIntent ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                Send
              </button>
            </div>
          </div>
        </div>
      ) : isLoading ? (
        <div className="flex items-center justify-center rounded-2xl border border-zinc-200 bg-white py-20 text-sm text-zinc-500">
          <Loader2 size={18} className="mr-2 animate-spin" /> Loading Promotional Growth Studio...
        </div>
      ) : !selectedCampaign ? null : (
        /* ACTIVE CAMPAIGN SPLIT-SCREEN WORKSPACE */
        <div className="space-y-4">
          {/* Campaign Switcher + Stage Stepper */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto">
              {campaigns.map((camp) => {
                const active = camp.id === selectedCampaign.id;
                return (
                  <button
                    key={camp.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(camp.id);
                      const savedStage = camp.brandKitSnapshot?.workflowStage;
                      setActiveStage(
                        savedStage && savedStage >= 1 && savedStage <= 4
                          ? (savedStage as BoardStage)
                          : 1
                      );
                      setCompetitorNotesInput(camp.brandKitSnapshot?.competitorNotes || '');
                    }}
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

            <div className="flex flex-wrap gap-1.5 rounded-xl border border-zinc-200 bg-white p-1">
              {BOARD_STAGES.map((st) => {
                const active = activeStage === st.stage;
                const pendingApprovals = approvals.filter((a) => a.status === 'pending').length;
                return (
                  <button
                    key={st.stage}
                    type="button"
                    onClick={() => setActiveStage(st.stage)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      active ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:bg-zinc-50'
                    }`}
                  >
                    {st.label}
                    {st.stage === 5 && pendingApprovals > 0 ? ` (${pendingApprovals})` : ''}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            {/* LEFT PANE: CONVERSATIONAL MARKETING PARTNER */}
            <aside className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-white">
                      <Sparkles size={15} />
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold text-zinc-900">Marketing Partner</h2>
                      <p className="text-[11px] text-zinc-500">
                        <Globe2 size={11} className="mr-1 inline" />
                        {selectedCampaign.targetRegion} ({selectedCampaign.countryCode}) · {selectedCampaign.language}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-[10px] text-zinc-500">
                    {selectedCampaign.chatTurnsUsed}/{MAX_CAMPAIGN_CHAT_TURNS} turns
                  </span>
                </div>

                {(selectedCampaign.brandKitSnapshot?.attachedAssetUrls || []).length > 0 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {(selectedCampaign.brandKitSnapshot?.attachedAssetUrls || []).map((url) => (
                      <img
                        key={url}
                        src={url}
                        alt="Studio look"
                        className="h-14 w-14 shrink-0 rounded-lg border border-zinc-200 object-cover"
                      />
                    ))}
                  </div>
                )}

                <div className="max-h-[440px] min-h-[280px] space-y-3 overflow-y-auto pr-1">
                  <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-xs leading-relaxed text-zinc-800">
                    <strong className="mb-1 block text-zinc-900">
                      {activeStage === 1 && 'Step 1 · Trends & Ad Spy'}
                      {activeStage === 2 && 'Step 2 · Produce & Publish Kit'}
                      {activeStage === 3 && 'Step 3 · Meta Ads & Growth Report'}
                      {activeStage === 4 && 'Step 4 · Weekly Growth Audit'}
                    </strong>
                    {activeStage === 1 &&
                      `I checked Google, Instagram & Meta trends for ${selectedCampaign.targetRegion}. Select the winning angles you like on the right, then click Open Publish Kit.`}
                    {activeStage === 2 &&
                      `Your publish-ready Photos, Stories, Carousels, Before/After, Informative Posts, and 15s Reels are ready—each with exact Where, When, How, Captions, Hashtags, and CTAs.`}
                    {activeStage === 3 &&
                      `Review your Meta Ads setup, end-to-end funnel projections, and download your full Growth Report.`}
                    {activeStage === 4 &&
                      `Log your weekly Reach, CTR, Spend, and Conversions to get a Kill / Keep / Scale verdict and replacement hooks.`}
                  </div>

                  {(messagesByCampaign[selectedCampaign.id] || []).map((msg) => (
                    <div
                      key={msg.id}
                      className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        msg.role === 'user'
                          ? 'ml-8 bg-zinc-900 text-white'
                          : 'mr-6 border border-zinc-200 bg-white text-zinc-800'
                      }`}
                    >
                      {msg.content}
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex gap-2 border-t border-zinc-100 pt-3">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleSendChat();
                  }}
                  disabled={
                    isSendingChat || selectedCampaign.chatTurnsUsed >= MAX_CAMPAIGN_CHAT_TURNS
                  }
                  placeholder="Ask to rewrite a caption, translate hashtags, or adjust budget..."
                  className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-xs focus:border-zinc-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleSendChat()}
                  disabled={
                    isSendingChat ||
                    !chatInput.trim() ||
                    selectedCampaign.chatTurnsUsed >= MAX_CAMPAIGN_CHAT_TURNS
                  }
                  className="inline-flex items-center justify-center rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {isSendingChat ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                </button>
              </div>
            </aside>

            {/* RIGHT PANE: LIVE PROMOTIONAL STUDIO & PUBLISH KIT */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-6 lg:col-span-7">
              {/* STAGE 1: GLOBAL TRENDS & AD SPY */}
              {activeStage === 1 && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-1.5 text-base font-semibold text-zinc-900">
                      <Target size={16} /> Global Trends &amp; Competitor Ad Spy
                    </h3>
                    {selectedCampaign.researchBrief?.dataSourceSummary && (
                      <span className="rounded-full bg-zinc-100 px-2.5 py-1 font-mono text-[10px] text-zinc-600">
                        {selectedCampaign.researchBrief.dataSourceSummary}
                      </span>
                    )}
                  </div>

                  {/* Google / IG / Meta Trend Signals */}
                  {selectedCampaign.researchBrief?.trendSignals && (
                    <div className="grid gap-3 md:grid-cols-3">
                      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-xs">
                        <strong className="font-mono text-[10px] uppercase text-zinc-500">
                          Google Trends
                        </strong>
                        <ul className="mt-1.5 space-y-1 text-zinc-700">
                          {(selectedCampaign.researchBrief.trendSignals.googleTrends || []).map((t) => (
                            <li key={t}>• {t}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-xs">
                        <strong className="font-mono text-[10px] uppercase text-zinc-500">
                          Instagram Trends
                        </strong>
                        <ul className="mt-1.5 space-y-1 text-zinc-700">
                          {(selectedCampaign.researchBrief.trendSignals.instagramTrends || []).map((t) => (
                            <li key={t}>• {t}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-xs">
                        <strong className="font-mono text-[10px] uppercase text-zinc-500">
                          Meta Ad Trends
                        </strong>
                        <ul className="mt-1.5 space-y-1 text-zinc-700">
                          {(selectedCampaign.researchBrief.trendSignals.metaAdTrends || []).map((t) => (
                            <li key={t}>• {t}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  {/* Curated Country Fashion & Holiday Calendar (0 Cr, verifiable source + date) */}
                  <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs">
                    <div className="mb-2.5 flex items-center justify-between">
                      <strong className="font-mono text-[10px] uppercase tracking-wider text-zinc-600">
                        Curated Regional Calendar ({selectedCampaign.countryCode}) · Buyer: {brandProfile?.buyerType || 'brand'}
                      </strong>
                      <span className="font-mono text-[10px] text-emerald-700">0 Cr · Verified Dates</span>
                    </div>
                    <div className="grid gap-2.5 md:grid-cols-2">
                      {getCuratedTrendIdeas({
                        countryCode: selectedCampaign.countryCode,
                        buyerType: brandProfile?.buyerType || 'brand',
                        industryNiche: selectedCampaign.industryNiche,
                      }).map((idea) => (
                        <div key={idea.id} className="rounded-lg border border-zinc-200 bg-white p-3">
                          <div className="flex items-center justify-between gap-2">
                            <strong className="text-zinc-900">{idea.title}</strong>
                            <span className="rounded bg-amber-50 px-2 py-0.5 font-mono text-[10px] text-amber-800">
                              {idea.eventDate}
                            </span>
                          </div>
                          <p className="mt-1 text-zinc-600">{idea.reason}</p>
                          <p className="mt-1 font-mono text-[10px] text-zinc-400">
                            Source: {idea.source}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Selectable Winning Angles */}
                  <div className="grid gap-3 md:grid-cols-2">
                    {(selectedCampaign.researchBrief?.scrapedAds || []).map((ad) => {
                      const picked = approvedAngleIds.includes(ad.id);
                      return (
                        <button
                          key={ad.id}
                          type="button"
                          onClick={() => toggleAngleSelection(ad.id)}
                          className={`rounded-xl border p-4 text-left text-xs transition ${
                            picked
                              ? 'border-zinc-900 bg-zinc-50 ring-2 ring-zinc-900/10'
                              : 'border-zinc-200 hover:border-zinc-400'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <strong className="text-sm text-zinc-900">{ad.brandName}</strong>
                            <span
                              className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                picked ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-600'
                              }`}
                            >
                              {picked ? 'Selected ✓' : 'Select'}
                            </span>
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-1.5 font-mono text-[10px]">
                            <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-800">
                              {ad.daysRunning}d active
                            </span>
                            <span className="rounded bg-zinc-100 px-2 py-0.5 text-zinc-600">
                              {ad.format}
                            </span>
                          </div>
                          <p className="mt-2 text-zinc-800">{ad.openingAngle}</p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Competitor Reference Input */}
                  <div className="flex gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                    <input
                      value={competitorNotesInput}
                      onChange={(e) => setCompetitorNotesInput(e.target.value)}
                      placeholder="Paste competitor ad link or Instagram reel URL (optional)"
                      className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      disabled={isSavingState}
                      onClick={() => {
                        void persistWorkflowUpdate({ competitorNotes: competitorNotesInput });
                        toast.success('Saved to brief.');
                      }}
                      className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700"
                    >
                      Save
                    </button>
                  </div>

                  <div className="flex justify-end border-t border-zinc-100 pt-4">
                    <button
                      type="button"
                      onClick={() =>
                        handleAdvanceStage(2, 'Angles approved — Produce & Publish Kit unlocked.')
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
                    >
                      Approve Angles &amp; Open Publish Kit <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}

              {/* STAGE 2: PRODUCE & PUBLISH KIT (PHOTO, STORY, CAROUSEL, BEFORE/AFTER, INFORMATIVE, REEL) */}
              {activeStage === 2 && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-base font-semibold text-zinc-900">
                      Multi-Format Promotional Studio &amp; Publish Kit
                    </h3>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      Generate visuals or 15s Reels, and copy exact Where, When, How, Captions, Hashtags &amp; CTAs.
                    </p>
                  </div>

                  {/* Multi-Format Cards */}
                  <div className="space-y-4">
                    {(selectedCampaign.playbook?.promotionalAssets || []).map((asset) => {
                      const fullKit = `WHERE: ${asset.whereToPost}\nWHEN: ${asset.whenToPost}\nHOW: ${asset.howToPublish}\n\nCAPTION:\n${asset.caption}\n\nHASHTAGS:\n${asset.hashtags.join(' ')}\n\nCTA: ${asset.cta}`;
                      const isGenerating = generatingAssetId === asset.id;
                      return (
                        <div
                          key={asset.id}
                          className="rounded-xl border border-zinc-200 p-4 text-xs"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="rounded bg-zinc-900 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                                  {asset.formatLabel}
                                </span>
                                {(() => {
                                  const match = approvals.find(
                                    (a) => a.campaignId === selectedCampaign.id && a.assetId === asset.id
                                  );
                                  if (!match) return null;
                                  return (
                                    <span
                                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                                        match.status === 'approved'
                                          ? 'bg-emerald-50 text-emerald-700'
                                          : match.status === 'rejected'
                                            ? 'bg-rose-50 text-rose-700'
                                            : 'bg-amber-50 text-amber-800'
                                      }`}
                                    >
                                      {match.status === 'approved' ? 'Approved ✓' : match.status}
                                    </span>
                                  );
                                })()}
                              </div>
                              <h4 className="mt-1.5 text-sm font-semibold text-zinc-900">
                                {asset.title}
                              </h4>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => copyText(fullKit, asset.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50"
                              >
                                {copiedKey === asset.id ? <Check size={12} /> : <Copy size={12} />}
                                Copy Publish Kit
                              </button>
                              <button
                                type="button"
                                disabled={submittingApprovalId === asset.id}
                                onClick={() => void handleSendToApproval(asset)}
                                className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
                              >
                                <ShieldCheck size={12} />
                                {submittingApprovalId === asset.id ? 'Sending...' : 'Send to Approval'}
                              </button>
                              <button
                                type="button"
                                disabled={isGenerating}
                                onClick={() => void handleGeneratePromoVisual(asset)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                              >
                                {isGenerating ? (
                                  <Loader2 size={12} className="animate-spin" />
                                ) : (
                                  <ImageIcon size={12} />
                                )}
                                {asset.generatedImageUrl ? 'Regenerate (1 Cr)' : 'Generate Visual (1 Cr)'}
                              </button>
                            </div>
                          </div>

                          <div className="mt-3 grid gap-4 md:grid-cols-12">
                            {asset.generatedImageUrl && (
                              <div className="md:col-span-4">
                                <img
                                  src={asset.generatedImageUrl}
                                  alt={asset.title}
                                  className="w-full rounded-lg border border-zinc-200 object-cover"
                                />
                                <a
                                  href={asset.generatedImageUrl}
                                  download={`${asset.id}.png`}
                                  className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-zinc-700 hover:text-zinc-900"
                                >
                                  <Download size={12} /> Download Asset
                                </a>
                              </div>
                            )}

                            <div className={`space-y-2 ${asset.generatedImageUrl ? 'md:col-span-8' : 'md:col-span-12'}`}>
                              <div className="grid gap-2 rounded-lg bg-zinc-50 p-3 sm:grid-cols-2">
                                <div>
                                  <strong className="text-zinc-500">WHERE:</strong>{' '}
                                  <span className="text-zinc-900">{asset.whereToPost}</span>
                                </div>
                                <div>
                                  <strong className="text-zinc-500">WHEN:</strong>{' '}
                                  <span className="text-zinc-900">{asset.whenToPost}</span>
                                </div>
                                <div className="sm:col-span-2">
                                  <strong className="text-zinc-500">HOW TO UPLOAD:</strong>{' '}
                                  <span className="text-zinc-800">{asset.howToPublish}</span>
                                </div>
                              </div>

                              {asset.interactivePrompt && (
                                <p className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-950">
                                  <strong>Interactive Sticker:</strong> {asset.interactivePrompt}
                                </p>
                              )}

                              {asset.slides && asset.slides.length > 0 && (
                                <ul className="space-y-1 rounded-lg border border-zinc-100 p-2.5 text-zinc-700">
                                  {asset.slides.map((s) => (
                                    <li key={s}>• {s}</li>
                                  ))}
                                </ul>
                              )}

                              <div className="rounded-lg border border-zinc-100 p-3">
                                <strong className="block text-[10px] font-mono uppercase text-zinc-400">
                                  Caption &amp; Hook
                                </strong>
                                <p className="mt-1 whitespace-pre-line text-zinc-800">{asset.caption}</p>
                                <p className="mt-2 font-mono text-[11px] text-blue-700">
                                  {asset.hashtags.join(' ')}
                                </p>
                                <p className="mt-1.5 font-semibold text-amber-800">
                                  CTA: {asset.cta}
                                </p>
                                {(brandProfile?.aiDisclosureEnabled ?? true) && (
                                  <p className="mt-1.5 font-mono text-[10px] text-zinc-500">
                                    Disclosure: {DEFAULT_AI_DISCLOSURE_LABEL}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* 15s Reel Scripts */}
                  <div className="space-y-3 border-t border-zinc-100 pt-4">
                    <h4 className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                      Reels &amp; Short Video Scripts (9:16)
                    </h4>
                    {(selectedCampaign.playbook?.reelScripts || []).map((script, idx) => {
                      const fullScript = `${script.hook} ${script.body} ${script.cta}`;
                      return (
                        <div key={script.id} className="rounded-xl border border-zinc-200 p-4 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <strong className="text-sm text-zinc-900">
                              Reel 0{idx + 1}: {script.title}
                            </strong>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => copyText(fullScript, script.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[11px] text-zinc-700"
                              >
                                {copiedKey === script.id ? <Check size={12} /> : <Copy size={12} />} Copy
                              </button>
                              <button
                                type="button"
                                onClick={() => setReelModalScript(fullScript)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-zinc-800"
                              >
                                <Video size={12} /> Make 15s Reel ({VIDEO_REEL_CREDIT_COST} Cr)
                              </button>
                            </div>
                          </div>
                          <p className="mt-2 text-zinc-700">
                            <strong>0–3s Hook:</strong> {script.hook}
                          </p>
                          <p className="mt-1 text-zinc-600">{script.body}</p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex justify-end border-t border-zinc-100 pt-4">
                    <button
                      type="button"
                      onClick={() => handleAdvanceStage(3)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
                    >
                      Open Meta Ads &amp; Growth Report <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}

              {/* STAGE 3: META ADS SETUP & END-TO-END GROWTH REPORT */}
              {activeStage === 3 && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="flex items-center gap-1.5 text-base font-semibold text-zinc-900">
                      <Calendar size={16} /> Meta Ads Setup &amp; Growth Report
                    </h3>
                    <button
                      type="button"
                      onClick={handleDownloadGrowthReport}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
                    >
                      <FileText size={13} /> Export Growth Report
                    </button>
                  </div>

                  {/* End-to-End Funnel Projections */}
                  {selectedCampaign.playbook?.growthProjections && (
                    <div className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs sm:grid-cols-3">
                      <div>
                        <span className="text-zinc-500">Target Reach</span>
                        <strong className="mt-0.5 block text-sm text-zinc-900">
                          {selectedCampaign.playbook.growthProjections.targetReach}
                        </strong>
                      </div>
                      <div>
                        <span className="text-zinc-500">Target CTR</span>
                        <strong className="mt-0.5 block text-sm text-zinc-900">
                          {selectedCampaign.playbook.growthProjections.targetCtr}
                        </strong>
                      </div>
                      <div>
                        <span className="text-zinc-500">Target ROAS</span>
                        <strong className="mt-0.5 block text-sm text-emerald-700">
                          {selectedCampaign.playbook.growthProjections.targetRoas}
                        </strong>
                      </div>
                      <div>
                        <span className="text-zinc-500">Est. CPC</span>
                        <strong className="mt-0.5 block text-zinc-900">
                          {selectedCampaign.playbook.growthProjections.estCpc}
                        </strong>
                      </div>
                      <div>
                        <span className="text-zinc-500">Est. CPA</span>
                        <strong className="mt-0.5 block text-zinc-900">
                          {selectedCampaign.playbook.growthProjections.estCpa}
                        </strong>
                      </div>
                      <div>
                        <span className="text-zinc-500">Budget Split</span>
                        <strong className="mt-0.5 block text-[11px] text-zinc-800">
                          {selectedCampaign.playbook.growthProjections.budgetSplit}
                        </strong>
                      </div>
                    </div>
                  )}

                  {/* Meta Ads Operational Setup */}
                  <div className="rounded-xl border border-zinc-200 p-5 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        <strong className="text-sm text-zinc-900">
                          Meta Ads Manager Execution (PAUSED Safety)
                        </strong>
                        <p className="text-zinc-700">
                          <strong>Placement:</strong>{' '}
                          {selectedCampaign.playbook?.metaAdsPlan?.placement || 'Advantage+ Placements'}
                        </p>
                        <p className="text-zinc-700">
                          <strong>Audience:</strong> {selectedCampaign.playbook?.metaAdsPlan?.targetingSummary}
                        </p>
                        <p className="text-zinc-700">
                          <strong>Headline:</strong> {selectedCampaign.playbook?.metaAdsPlan?.headline} ·{' '}
                          <strong>CTA:</strong> {selectedCampaign.playbook?.metaAdsPlan?.ctaButton || 'Shop Now'}
                        </p>
                        <p className="text-zinc-600">
                          <strong>Primary Text:</strong> {selectedCampaign.playbook?.metaAdsPlan?.primaryText}
                        </p>
                        {selectedCampaign.playbook?.metaAdsPlan?.howToSetup && (
                          <p className="text-zinc-500">
                            <strong>Setup Steps:</strong> {selectedCampaign.playbook.metaAdsPlan.howToSetup}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={isPushingMetaAd}
                        onClick={() => void handlePushMetaAdDraft()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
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

                  {/* 4-Week Schedule */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(selectedCampaign.playbook?.contentCalendar || []).map((wk) => (
                      <div key={wk.week} className="rounded-xl border border-zinc-200 p-4 text-xs">
                        <div className="flex items-center justify-between">
                          <strong className="text-zinc-900">
                            Week {wk.week}: {wk.theme}
                          </strong>
                          <span className="font-mono text-[10px] text-zinc-500">{wk.cadence}</span>
                        </div>
                        <ul className="mt-2 space-y-1 text-zinc-600">
                          {wk.deliverables.map((d) => (
                            <li key={d}>• {d}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* STAGE 4: WEEKLY GROWTH AUDIT */}
              {activeStage === 4 && (
                <div className="space-y-5">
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
                    {(checkinsByCampaign[selectedCampaign.id] || []).length === 0 ? (
                      <div className="rounded-xl border border-dashed border-zinc-200 p-8 text-center text-xs text-zinc-400">
                        No weekly audits logged yet.
                      </div>
                    ) : (
                      (checkinsByCampaign[selectedCampaign.id] || []).map((ci) => (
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
                      ))
                    )}
                  </div>
                </div>
              )}
              {/* STAGE 5: APPROVAL INBOX & COMPLIANCE GATE */}
              {activeStage === 5 && (
                <ApprovalInboxPanel
                  items={approvals}
                  onUpdated={(updated) =>
                    setApprovals((prev) => prev.map((a) => (a.id === updated.id ? updated : a)))
                  }
                  onGoToLaunch={() => handleAdvanceStage(3)}
                />
              )}
            </section>
          </div>
        </div>
      )}

      <BrandProfileModal
        key={isBrandModalOpen ? 'open' : 'closed'}
        open={isBrandModalOpen}
        onClose={() => setIsBrandModalOpen(false)}
        initialProfile={brandProfile}
        onSaved={(saved) => setBrandProfile(saved)}
      />

      {/* Agency Video Reel Modal (18 Cr) */}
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
