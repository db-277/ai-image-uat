import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Globe2,
  Image as ImageIcon,
  Loader2,
  Lock,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Target,
  TrendingUp,
  Video,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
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
  listMyCampaigns,
  MAX_CAMPAIGN_CHAT_TURNS,
  MAX_CAMPAIGN_WEEKLY_CHECKINS,
  runWeeklyGrowthCheckin,
  saveCampaignWorkflowState,
  sendCampaignPartnerMessage,
  type CampaignMessageRecord,
  type CampaignRecord,
  type WeeklyCheckinRecord,
} from '../../lib/server/marketing-agent';
import { ReelGeneratorModal } from '../../components/studio/ReelGeneratorModal';
import { VIDEO_REEL_CREDIT_COST } from '../../lib/server/video-pipeline';
import { pushMetaAdDraft } from '../../lib/server/meta-publisher';

export const Route = createFileRoute('/app/campaigns')({ component: CampaignComposer });

type BoardStage = 1 | 2 | 3 | 4;

const BOARD_STAGES: Array<{ stage: BoardStage; label: string; short: string }> = [
  { stage: 1, label: '1. Ad Spy & Angles', short: 'Ad Spy' },
  { stage: 2, label: '2. Hooks & Scripts', short: 'Hooks & Scripts' },
  { stage: 3, label: '3. Launch & Meta Ads', short: 'Launch Plan' },
  { stage: 4, label: '4. Weekly Growth Audit', short: 'Growth Audit' },
];

const QUICK_PROMPTS = [
  'Launch my festive silk collection in Mumbai & Delhi NCR',
  'Drive D2C sales for tailored ethnic wear in Bengaluru',
  'Build brand awareness for our new resort linen capsule',
];

const REGION_CHIPS = [
  { label: 'Mumbai & Delhi NCR', code: 'IN' },
  { label: 'Bengaluru & South', code: 'IN' },
  { label: 'Pan-India', code: 'IN' },
  { label: 'London', code: 'UK' },
  { label: 'Dubai', code: 'AE' },
  { label: 'New York', code: 'US' },
];

const OBJECTIVE_CHIPS: Array<{ id: 'sales' | 'launch' | 'awareness' | 'leads'; label: string }> = [
  { id: 'sales', label: 'Get Sales' },
  { id: 'launch', label: 'Launch Drop' },
  { id: 'awareness', label: 'Brand Awareness' },
  { id: 'leads', label: 'Wholesale / Leads' },
];

const LANGUAGE_CHIPS = ['English', 'Hindi / Hinglish', 'Marathi', 'Arabic'];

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

  // SOLO-style conversational kickoff state (zero multi-page form)
  const [isKickoffOpen, setIsKickoffOpen] = useState(false);
  const [kickoffPrompt, setKickoffPrompt] = useState('');
  const [targetRegion, setTargetRegion] = useState('Mumbai & Delhi NCR');
  const [countryCode, setCountryCode] = useState('IN');
  const [language, setLanguage] = useState('English');
  const [objective, setObjective] = useState<'sales' | 'awareness' | 'leads' | 'launch'>('sales');
  const [competitors, setCompetitors] = useState('');
  const [attachedAssetUrls, setAttachedAssetUrls] = useState<string[]>([]);
  const [isStartingCampaign, setIsStartingCampaign] = useState(false);

  // Interactive Board state (persisted per campaign via saveCampaignWorkflowState)
  const [competitorNotesInput, setCompetitorNotesInput] = useState('');
  const [isSavingState, setIsSavingState] = useState(false);

  // Partner Chat state
  const [chatInput, setChatInput] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);

  // Weekly Growth Audit state
  const [reachInput, setReachInput] = useState(25000);
  const [ctrInput, setCtrInput] = useState(1.65);
  const [spendInput, setSpendInput] = useState(12500);
  const [conversionsInput, setConversionsInput] = useState(42);
  const [isRunningCheckin, setIsRunningCheckin] = useState(false);

  // Video Reel & Meta Ads state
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
        if (!supabase) return;
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) return;

        const [walletSnap, listRes] = await Promise.all([
          getMyWallet({ data: { accessToken: token } }),
          listMyCampaigns({ data: { accessToken: token } }),
        ]);
        if (!active) return;
        setWallet(walletSnap);
        updateCreditBalance(walletSnap.totalCredits);
        setCampaigns(listRes.campaigns);
        setMessagesByCampaign(listRes.messagesByCampaign || {});
        setCheckinsByCampaign(listRes.checkinsByCampaign || {});
        if (listRes.campaigns[0]) {
          setSelectedId(listRes.campaigns[0].id);
          const savedStage = listRes.campaigns[0].brandKitSnapshot?.workflowStage;
          if (savedStage && savedStage >= 1 && savedStage <= 4) {
            setActiveStage(savedStage as BoardStage);
          }
          setCompetitorNotesInput(listRes.campaigns[0].brandKitSnapshot?.competitorNotes || '');
        }
      } catch {
        // Safe preview fallback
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

  const getAccessToken = async () => {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token || null;
  };

  const handleStartCampaign = async () => {
    const cleanPrompt = kickoffPrompt.trim();
    if (cleanPrompt.length < 3) {
      toast.error('Tell your Marketing Partner what you want to promote first.');
      return;
    }
    const token = await getAccessToken();
    if (!token) {
      toast.error('Please sign in to launch a campaign.');
      return;
    }

    setIsStartingCampaign(true);
    try {
      const derivedTitle = cleanPrompt.slice(0, 72);
      const res = await createMarketingCampaign({
        data: {
          accessToken: token,
          title: derivedTitle,
          targetRegion,
          countryCode,
          language,
          industryNiche: cleanPrompt,
          objective,
          competitors: competitors.trim() || undefined,
          attachedAssetUrls,
        },
      });
      setCampaigns((prev) => [res.campaign, ...prev]);
      setSelectedId(res.campaign.id);
      setActiveStage(1);
      setIsKickoffOpen(false);
      setKickoffPrompt('');
      setCompetitors('');
      setAttachedAssetUrls([]);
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
      toast.success(`Ad Spy research ready (${CAMPAIGN_CREDIT_COST} Cr). Pick your winning angles.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to start marketing campaign.');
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
        data: {
          accessToken: token,
          campaignId: selectedCampaign.id,
          ...patch,
        },
      });
    } catch {
      // Optimistic state already updated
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
        data: {
          accessToken: token,
          campaignId: selectedCampaign.id,
          message: text,
        },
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

  const showKickoffView = isKickoffOpen || (!isLoading && !selectedCampaign);

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-16">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            ATELIER MARKETING PARTNER
          </p>
          <h1 className="mt-0.5 font-serif text-2xl font-normal tracking-tight text-zinc-900">
            Interactive Growth Studio
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          {wallet && (
            <span className="rounded-full border border-zinc-200 bg-white px-3 py-1 font-mono text-[11px] text-zinc-700">
              {wallet.campaignsUsedThisMonth} / {wallet.campaignQuota} campaigns
            </span>
          )}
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
              onClick={() => setIsKickoffOpen(true)}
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
                Upgrade to Studio Growth or Atelier Pro to unlock your AI Marketing Partner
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

      {/* SOLO-STYLE CONVERSATIONAL KICKOFF (NO MULTI-PAGE FORM) */}
      {showKickoffView ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 md:p-8">
          <div className="mx-auto max-w-3xl space-y-6">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-white">
                <Sparkles size={18} />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-zinc-900">
                  What are we growing today?
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Tell me your product or collection in one line, tap your target market chips, and I’ll run Ad Spy research for you to review before we write hooks &amp; scripts.
                </p>
              </div>
            </div>

            {/* Quick Prompt Starters */}
            <div className="flex flex-wrap gap-2">
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => setKickoffPrompt(qp)}
                  className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-[11px] text-zinc-700 transition hover:border-zinc-900 hover:bg-white"
                >
                  “{qp}”
                </button>
              ))}
            </div>

            {/* Conversational Goal Box */}
            <div>
              <textarea
                rows={3}
                value={kickoffPrompt}
                onChange={(e) => setKickoffPrompt(e.target.value)}
                placeholder="e.g., Launch our festive mulberry silk saree & blouse capsule for Diwali shoppers in Mumbai and Delhi..."
                className="w-full rounded-xl border border-zinc-300 px-4 py-3 text-sm focus:border-zinc-900 focus:outline-none"
              />
            </div>

            {/* Interactive Quick-Select Chips */}
            <div className="space-y-4 rounded-xl border border-zinc-100 bg-zinc-50 p-4">
              <div>
                <span className="mb-2 block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  1 · Goal
                </span>
                <div className="flex flex-wrap gap-2">
                  {OBJECTIVE_CHIPS.map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setObjective(chip.id)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                        objective === chip.id
                          ? 'bg-zinc-900 text-white'
                          : 'border border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-2 block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  2 · Target Market
                </span>
                <div className="flex flex-wrap gap-2">
                  {REGION_CHIPS.map((r) => {
                    const active = targetRegion === r.label && countryCode === r.code;
                    return (
                      <button
                        key={`${r.label}-${r.code}`}
                        type="button"
                        onClick={() => {
                          setTargetRegion(r.label);
                          setCountryCode(r.code);
                        }}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                          active
                            ? 'bg-zinc-900 text-white'
                            : 'border border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'
                        }`}
                      >
                        {r.label} ({r.code})
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="mb-2 block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  3 · Ad Language
                </span>
                <div className="flex flex-wrap gap-2">
                  {LANGUAGE_CHIPS.map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setLanguage(lang)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                        language === lang
                          ? 'bg-zinc-900 text-white'
                          : 'border border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1.5 block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  4 · Competitor Brand or Instagram Handle (optional)
                </span>
                <input
                  value={competitors}
                  onChange={(e) => setCompetitors(e.target.value)}
                  placeholder="e.g., @houseofmasaba, Fabindia, Raw Mango"
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>

            {/* Optional Studio Look Strip */}
            {historyItems.length > 0 && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-700">
                    <ImageIcon size={14} /> Attach Generated Looks from Studio ({attachedAssetUrls.length} selected)
                  </span>
                </div>
                <div className="flex gap-2.5 overflow-x-auto pb-1">
                  {historyItems.slice(0, 10).map((item) => {
                    const picked = attachedAssetUrls.includes(item.renderImage);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleAsset(item.renderImage)}
                        className={`relative w-20 shrink-0 overflow-hidden rounded-lg border text-left transition ${
                          picked ? 'border-zinc-900 ring-2 ring-zinc-900/20' : 'border-zinc-200'
                        }`}
                      >
                        <img
                          src={item.renderImage}
                          alt={item.title}
                          className="h-20 w-20 object-cover"
                        />
                        {picked && (
                          <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-zinc-900 text-white">
                            <Check size={11} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end">
              <button
                type="button"
                disabled={isStartingCampaign || !hasMarketingAccess}
                onClick={() => void handleStartCampaign()}
                className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-6 py-3 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50"
              >
                {isStartingCampaign ? (
                  <>
                    <Loader2 size={14} className="animate-spin" /> Researching {targetRegion} Ads...
                  </>
                ) : (
                  <>
                    Start Research &amp; Build Plan ({CAMPAIGN_CREDIT_COST} Cr) <ArrowRight size={14} />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : isLoading ? (
        <div className="flex items-center justify-center rounded-2xl border border-zinc-200 bg-white py-20 text-sm text-zinc-500">
          <Loader2 size={18} className="mr-2 animate-spin" /> Loading your Marketing Partner...
        </div>
      ) : !selectedCampaign ? null : (
        /* SOLO-STYLE SPLIT WORKSPACE: CONVERSATIONAL PARTNER (LEFT) + INTERACTIVE BOARD (RIGHT) */
        <div className="space-y-4">
          {/* Campaign Switcher + Interactive Stepper */}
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

                {/* Attached Studio Assets Strip */}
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

                {/* Contextual Partner Guidance + Chat Thread */}
                <div className="max-h-[420px] min-h-[280px] space-y-3 overflow-y-auto pr-1">
                  <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-xs leading-relaxed text-zinc-800">
                    <strong className="mb-1 block text-zinc-900">
                      {activeStage === 1 && 'Step 1 · Review Ad Spy Angles'}
                      {activeStage === 2 && 'Step 2 · Pick Your Hook & Script'}
                      {activeStage === 3 && 'Step 3 · Review Launch Plan & Meta Ad'}
                      {activeStage === 4 && 'Step 4 · Weekly Growth Check-in'}
                    </strong>
                    {activeStage === 1 &&
                      `I analyzed active patterns for ${selectedCampaign.targetRegion}. Select the 2–3 angles you like on the right board, or paste a competitor link, then click Approve Angles.`}
                    {activeStage === 2 &&
                      `Here are 3 swappable 0–3s hooks and shot-by-shot 15s scripts built for your approved angles. Ask me to rewrite any line, or click Make 15s Reel.`}
                    {activeStage === 3 &&
                      `Your 4-week schedule and Meta Ad copy are ready on the right. Push a PAUSED draft to Meta Ads when ready—nothing spends without your approval.`}
                    {activeStage === 4 &&
                      `Drop your first week's Reach, CTR, Spend, and Conversions on the right. I'll give you a Kill / Keep / Scale verdict and fresh replacement hooks.`}
                  </div>

                  {(messagesByCampaign[selectedCampaign.id] || []).length === 0 ? (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {[
                        'Make Hook 1 punchier',
                        'Adapt copy to Hinglish',
                        'Suggest ₹1,000/day budget split',
                      ].map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => void handleSendChat(chip)}
                          className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-[11px] text-zinc-700 hover:border-zinc-900"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  ) : (
                    (messagesByCampaign[selectedCampaign.id] || []).map((msg) => (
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
                    ))
                  )}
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
                  placeholder="Ask your Marketing Partner to tweak hooks, budget, or copy..."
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
                  title="Send message"
                >
                  {isSendingChat ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                </button>
              </div>
            </aside>

            {/* RIGHT PANE: LIVE INTERACTIVE CAMPAIGN BOARD */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-6 lg:col-span-7">
              {/* STAGE 1: AD SPY & ANGLE SELECTION */}
              {activeStage === 1 && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="flex items-center gap-1.5 text-base font-semibold text-zinc-900">
                        <Target size={16} /> Ad Spy &amp; Winning Angles
                      </h3>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {selectedCampaign.researchBrief?.regionSummary}
                      </p>
                    </div>
                    {selectedCampaign.researchBrief?.dataSourceSummary && (
                      <span className="rounded-full bg-zinc-100 px-2.5 py-1 font-mono text-[10px] text-zinc-600">
                        {selectedCampaign.researchBrief.dataSourceSummary}
                      </span>
                    )}
                  </div>

                  {/* Selectable Ad Angle Cards */}
                  <div className="grid gap-3 md:grid-cols-2">
                    {(selectedCampaign.researchBrief?.scrapedAds || []).map((ad) => {
                      const picked = approvedAngleIds.includes(ad.id);
                      return (
                        <button
                          key={ad.id}
                          type="button"
                          onClick={() => toggleAngleSelection(ad.id)}
                          className={`flex flex-col justify-between rounded-xl border p-4 text-left text-xs transition ${
                            picked
                              ? 'border-zinc-900 bg-zinc-50 ring-2 ring-zinc-900/10'
                              : 'border-zinc-200 hover:border-zinc-400'
                          }`}
                        >
                          <div className="space-y-1.5">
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
                            <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                              <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-800">
                                {ad.daysRunning}d active
                              </span>
                              <span className="rounded bg-zinc-100 px-2 py-0.5 text-zinc-600">
                                {ad.format}
                              </span>
                            </div>
                            <p className="text-zinc-800">{ad.openingAngle}</p>
                            <p className="text-zinc-500">{ad.whyItWorks}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Competitor Link / Reference Input */}
                  <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                    <label className="block text-xs font-semibold text-zinc-800">
                      Paste a competitor ad link or Instagram reference (optional)
                    </label>
                    <div className="mt-2 flex gap-2">
                      <input
                        value={competitorNotesInput}
                        onChange={(e) => setCompetitorNotesInput(e.target.value)}
                        placeholder="https://instagram.com/reel/... or notes on an ad you want modeled"
                        className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        disabled={isSavingState}
                        onClick={() => {
                          void persistWorkflowUpdate({ competitorNotes: competitorNotesInput });
                          toast.success('Reference saved to brief.');
                        }}
                        className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                      >
                        Save
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-zinc-100 pt-4">
                    <span className="text-xs text-zinc-500">
                      {approvedAngleIds.length} angle(s) selected for creative generation
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleAdvanceStage(2, 'Angles approved — Hook & Script Lab unlocked.')
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
                    >
                      Approve Angles &amp; Open Hooks <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}

              {/* STAGE 2: 1 CORE STORY × 3 SWAPPABLE HOOKS & SCRIPTS */}
              {activeStage === 2 && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-base font-semibold text-zinc-900">
                      Swappable 0–3s Hooks &amp; 15s Reel Scripts
                    </h3>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      Test 3 distinct opening hooks against one core 15s narrative to find your winning CTR fast.
                    </p>
                  </div>

                  {/* Swappable Hook Cards */}
                  <div className="grid gap-3 md:grid-cols-2">
                    {(selectedCampaign.researchBrief?.hookWriteups || []).map((hw) => (
                      <div key={hw.id} className="rounded-xl border border-zinc-200 p-4 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded bg-zinc-900 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                            {hw.pattern}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              copyText(`${hw.spokenHook} (${hw.onScreenText})`, `hw-${hw.id}`)
                            }
                            className="rounded border border-zinc-200 p-1 text-zinc-500 hover:text-zinc-900"
                            title="Copy hook"
                          >
                            {copiedKey === `hw-${hw.id}` ? <Check size={12} /> : <Copy size={12} />}
                          </button>
                        </div>
                        <p className="mt-2 font-medium italic text-zinc-900">{hw.spokenHook}</p>
                        <p className="mt-1 text-zinc-600">
                          <strong>Visual:</strong> {hw.visualHook}
                        </p>
                        <span className="mt-2 inline-block rounded bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
                          Caption: {hw.onScreenText}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Shot-by-Shot Scripts */}
                  <div className="space-y-3">
                    {(selectedCampaign.playbook?.reelScripts || []).map((script, idx) => {
                      const fullScript = `${script.hook} ${script.body} ${script.cta}`;
                      const beats = script.beats || [];
                      return (
                        <div key={script.id} className="rounded-xl border border-zinc-200 p-4 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <strong className="text-sm text-zinc-900">
                              Script 0{idx + 1}: {script.title}
                            </strong>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => copyText(fullScript, script.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[11px] text-zinc-700 hover:bg-zinc-50"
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

                          {beats.length > 0 ? (
                            <div className="mt-3 grid gap-2 sm:grid-cols-2">
                              {beats.map((b) => (
                                <div
                                  key={`${script.id}-${b.beatRange}`}
                                  className="rounded-lg bg-zinc-50 p-2.5"
                                >
                                  <span className="font-mono text-[10px] font-bold text-amber-800">
                                    {b.beatRange} · {b.captionOverlay}
                                  </span>
                                  <p className="mt-1 font-medium text-zinc-900">{b.voiceoverLine}</p>
                                  <p className="mt-0.5 text-[11px] text-zinc-500">{b.visualCue}</p>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="mt-2 text-zinc-700">{fullScript}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex justify-end border-t border-zinc-100 pt-4">
                    <button
                      type="button"
                      onClick={() =>
                        handleAdvanceStage(3, 'Creatives approved — Launch Plan ready.')
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
                    >
                      Approve Creatives &amp; Build Launch Plan <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}

              {/* STAGE 3: LAUNCH PLAN & META ADS */}
              {activeStage === 3 && (
                <div className="space-y-5">
                  <div>
                    <h3 className="flex items-center gap-1.5 text-base font-semibold text-zinc-900">
                      <Calendar size={16} /> 4-Week Launch &amp; Media Plan
                    </h3>
                    <p className="mt-1 text-xs text-zinc-600">
                      {selectedCampaign.playbook?.executiveSummary}
                    </p>
                  </div>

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

                  <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-5 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        <strong className="text-sm text-zinc-900">Meta Ads Draft (Safety: PAUSED)</strong>
                        <p className="text-zinc-700">
                          <strong>Headline:</strong> {selectedCampaign.playbook?.metaAdsPlan?.headline}
                        </p>
                        <p className="text-zinc-600">
                          <strong>Primary Text:</strong> {selectedCampaign.playbook?.metaAdsPlan?.primaryText}
                        </p>
                        <p className="font-mono text-[11px] text-zinc-500">
                          Pacing: {selectedCampaign.playbook?.metaAdsPlan?.dailyBudgetSuggestion}
                        </p>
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

                  <div className="flex justify-end border-t border-zinc-100 pt-4">
                    <button
                      type="button"
                      onClick={() => handleAdvanceStage(4)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-900 px-5 py-2.5 text-xs font-semibold text-zinc-900 hover:bg-zinc-900 hover:text-white"
                    >
                      Open Weekly Growth Check-in <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}

              {/* STAGE 4: WEEKLY GROWTH AUDIT (KILL / KEEP / SCALE) */}
              {activeStage === 4 && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="flex items-center gap-1.5 text-base font-semibold text-zinc-900">
                        <TrendingUp size={16} /> Weekly Growth Audit (Kill / Keep / Scale)
                      </h3>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        Enter your Meta / Instagram numbers to calculate CPC, CPA, and your next creative move.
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
                        No weekly audits logged yet. Run your first audit above once your ads have 3–7 days of data.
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
            </section>
          </div>
        </div>
      )}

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
