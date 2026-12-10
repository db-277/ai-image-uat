import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Globe2,
  Loader2,
  Lock,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  TrendingUp,
  Video,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../stores/useAuthStore';
import { getMyWallet, type WalletSnapshot } from '../../lib/server/wallet';
import {
  CAMPAIGN_CREDIT_COST,
  createMarketingCampaign,
  listMyCampaigns,
  MAX_CAMPAIGN_CHAT_TURNS,
  MAX_CAMPAIGN_WEEKLY_CHECKINS,
  runWeeklyGrowthCheckin,
  sendCampaignPartnerMessage,
  type CampaignMessageRecord,
  type CampaignRecord,
  type WeeklyCheckinRecord,
} from '../../lib/server/marketing-agent';
import { ReelGeneratorModal } from '../../components/studio/ReelGeneratorModal';
import { VIDEO_REEL_CREDIT_COST } from '../../lib/server/video-pipeline';
import { pushMetaAdDraft } from '../../lib/server/meta-publisher';

export const Route = createFileRoute('/app/campaigns')({ component: CampaignComposer });

export interface CampaignStory {
  id: string;
  title: string;
  collection: string;
  status: 'Ready' | 'In review' | 'Processing';
  deliverablesCount: number;
  dueDate: string;
}

type WorkspaceTab = 'intelligence' | 'playbook' | 'chat' | 'checkins';

export function CampaignComposer() {
  const navigate = useNavigate();
  const updateCreditBalance = useAuthStore((s) => s.updateCreditBalance);

  const [wallet, setWallet] = useState<WalletSnapshot | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('intelligence');
  const [messagesByCampaign, setMessagesByCampaign] = useState<Record<string, CampaignMessageRecord[]>>({});
  const [checkinsByCampaign, setCheckinsByCampaign] = useState<Record<string, WeeklyCheckinRecord[]>>({});
  const [isLoading, setIsLoading] = useState(true);

  // Create modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [targetRegion, setTargetRegion] = useState('Mumbai & Delhi NCR');
  const [countryCode, setCountryCode] = useState('IN');
  const [language, setLanguage] = useState('English');
  const [industryNiche, setIndustryNiche] = useState('Contemporary Ethnic & Western Wear');
  const [objective, setObjective] = useState<'sales' | 'awareness' | 'leads' | 'launch'>('sales');
  const [brandName, setBrandName] = useState('');

  // Chat state
  const [chatInput, setChatInput] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);

  // Check-in state
  const [reachInput, setReachInput] = useState(12000);
  const [ctrInput, setCtrInput] = useState(1.6);
  const [spendInput, setSpendInput] = useState(2500);
  const [conversionsInput, setConversionsInput] = useState(24);
  const [isRunningCheckin, setIsRunningCheckin] = useState(false);

  // Video Reel modal state
  const [reelModalScript, setReelModalScript] = useState<string | null>(null);
  const [isPushingMetaAd, setIsPushingMetaAd] = useState(false);

  const handlePushMetaAdDraft = async () => {
    if (!selectedCampaign || !supabase) return;
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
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
        }
      } catch {
        // Safe fallback for unauthenticated preview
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

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Please enter a campaign title.');
      return;
    }
    if (!supabase) {
      toast.error('Please sign in to launch a campaign.');
      return;
    }
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      toast.error('Session expired. Please sign in again.');
      return;
    }

    setIsCreating(true);
    try {
      const res = await createMarketingCampaign({
        data: {
          accessToken: token,
          title: title.trim(),
          targetRegion: targetRegion.trim(),
          countryCode: countryCode.trim(),
          language: language.trim(),
          industryNiche: industryNiche.trim(),
          objective,
          brandName: brandName.trim() || undefined,
        },
      });
      setCampaigns((prev) => [res.campaign, ...prev]);
      setSelectedId(res.campaign.id);
      setActiveTab('intelligence');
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
      setShowCreateModal(false);
      setTitle('');
      toast.success(`Campaign launched! ${CAMPAIGN_CREDIT_COST} Credits deducted.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create campaign.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleSendChat = async () => {
    if (!selectedCampaign || !chatInput.trim() || !supabase) return;
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;

    const text = chatInput.trim();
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
    if (!selectedCampaign || !supabase) return;
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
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
      toast.success(`Week ${res.checkin.weekNumber} Growth Check-in completed.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to run check-in.');
    } finally {
      setIsRunningCheckin(false);
    }
  };

  const hasMarketingAccess = wallet ? wallet.marketingAccess : true;

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            GROWTH / ATELIER MARKETING TEAM
          </p>
          <h1 className="mt-1 font-serif text-3xl font-normal tracking-tight text-zinc-900">
            ATELIER Marketing Team
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Region-researched campaign playbooks, viral Reel scripts, 20-turn Partner Chat &amp; 4 Weekly Growth Check-ins ({CAMPAIGN_CREDIT_COST} Cr / Campaign).
          </p>
        </div>

        <div className="flex items-center gap-3">
          {wallet && (
            <span className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700">
              Quota: {wallet.campaignsUsedThisMonth} / {wallet.campaignQuota} campaigns
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            disabled={!hasMarketingAccess}
            className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50"
          >
            <Plus size={14} /> New Campaign ({CAMPAIGN_CREDIT_COST} Cr)
          </button>
        </div>
      </div>

      {/* Starter Plan Upgrade Gate */}
      {!hasMarketingAccess && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 p-5">
          <div className="flex items-start gap-3">
            <Lock size={18} className="mt-0.5 text-amber-700" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Upgrade to Studio Growth (₹999/mo) or Atelier Pro (₹1,799/mo)
              </h2>
              <p className="mt-0.5 text-xs text-zinc-600">
                Your Starter Studio plan includes Image Generation only (0 Marketing Campaigns). Unlock up to 10–25 regional campaigns/month.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void navigate({ to: '/app/billing' })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white"
          >
            Upgrade Plan <ArrowUpRight size={14} />
          </button>
        </div>
      )}

      {/* Main Content */}
      {isLoading ? (
        <div className="flex items-center justify-center rounded-xl border border-zinc-200 bg-white py-16 text-sm text-zinc-500">
          <Loader2 size={18} className="mr-2 animate-spin" /> Loading Marketing Team workspace...
        </div>
      ) : campaigns.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-12 text-center">
          <Globe2 size={32} className="mx-auto text-zinc-400" />
          <h2 className="mt-3 text-base font-semibold text-zinc-900">
            No Regional Campaigns Yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-zinc-500">
            Launch your first analytical campaign (5 Credits). ATELIER researches your target region, extracts viral Reel hooks, builds a 30-day calendar, and guides you across 4 weekly growth check-ins.
          </p>
          {hasMarketingAccess && (
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white"
            >
              <Sparkles size={14} /> Launch First Campaign (5 Cr)
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Campaign Sidebar */}
          <div className="space-y-2 lg:col-span-4">
            {campaigns.map((camp) => {
              const isSelected = camp.id === selectedCampaign?.id;
              return (
                <button
                  key={camp.id}
                  type="button"
                  onClick={() => setSelectedId(camp.id)}
                  className={`w-full rounded-xl border p-4 text-left transition ${
                    isSelected
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : 'border-zinc-200 bg-white text-zinc-900 hover:border-zinc-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{camp.title}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase ${
                        isSelected ? 'bg-white/15 text-white' : 'bg-zinc-100 text-zinc-600'
                      }`}
                    >
                      {camp.countryCode}
                    </span>
                  </div>
                  <p className={`mt-1 truncate text-xs ${isSelected ? 'text-zinc-300' : 'text-zinc-500'}`}>
                    {camp.targetRegion} · {camp.industryNiche}
                  </p>
                  <div className={`mt-2 flex items-center gap-3 text-[11px] ${isSelected ? 'text-zinc-300' : 'text-zinc-400'}`}>
                    <span>Chat {camp.chatTurnsUsed}/{MAX_CAMPAIGN_CHAT_TURNS}</span>
                    <span>Check-ins {camp.checkinsUsed}/{MAX_CAMPAIGN_WEEKLY_CHECKINS}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Campaign Workspace */}
          {selectedCampaign && (
            <div className="rounded-xl border border-zinc-200 bg-white p-6 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4">
                <div>
                  <h2 className="text-lg font-semibold text-zinc-900">{selectedCampaign.title}</h2>
                  <p className="text-xs text-zinc-500">
                    {selectedCampaign.targetRegion} ({selectedCampaign.countryCode}) · {selectedCampaign.language} · Objective: {selectedCampaign.objective.toUpperCase()}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1 rounded-lg bg-zinc-100 p-1 text-xs">
                  {(
                    [
                      ['intelligence', 'Market Intel'],
                      ['playbook', 'Playbook & Scripts'],
                      ['chat', `Partner Chat (${selectedCampaign.chatTurnsUsed}/${MAX_CAMPAIGN_CHAT_TURNS})`],
                      ['checkins', `Check-ins (${selectedCampaign.checkinsUsed}/${MAX_CAMPAIGN_WEEKLY_CHECKINS})`],
                    ] as Array<[WorkspaceTab, string]>
                  ).map(([tabKey, label]) => (
                    <button
                      key={tabKey}
                      type="button"
                      onClick={() => setActiveTab(tabKey)}
                      className={`rounded-md px-2.5 py-1 font-medium transition ${
                        activeTab === tabKey
                          ? 'bg-white text-zinc-900 shadow-xs'
                          : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Tab 1: Market Intelligence */}
              {activeTab === 'intelligence' && (
                <div className="mt-5 space-y-5 text-sm">
                  <div className="rounded-lg bg-zinc-50 p-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      Regional Demand Summary
                    </h3>
                    <p className="mt-1.5 text-zinc-800">{selectedCampaign.researchBrief.regionSummary}</p>
                    <p className="mt-2 text-xs text-zinc-500">
                      Audience: {selectedCampaign.researchBrief.targetAudienceSnapshot}
                    </p>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-lg border border-zinc-200 p-4">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                        Viral Hooks for {selectedCampaign.targetRegion}
                      </h4>
                      <ul className="mt-2 space-y-1.5 text-xs text-zinc-700">
                        {selectedCampaign.researchBrief.viralHooks.map((h) => (
                          <li key={h}>• {h}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-lg border border-zinc-200 p-4">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                        Trending Formats &amp; Seasonality
                      </h4>
                      <ul className="mt-2 space-y-1.5 text-xs text-zinc-700">
                        {selectedCampaign.researchBrief.trendingFormats.map((f) => (
                          <li key={f}>• {f}</li>
                        ))}
                        {selectedCampaign.researchBrief.seasonalOpportunities.map((s) => (
                          <li key={s} className="text-amber-700">★ {s}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 2: Playbook & Scripts */}
              {activeTab === 'playbook' && (
                <div className="mt-5 space-y-6">
                  <div className="rounded-lg bg-zinc-50 p-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      Executive Strategy
                    </h3>
                    <p className="mt-1 text-sm text-zinc-800">
                      {selectedCampaign.playbook.executiveSummary}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-3 text-xs">
                      <span className="text-zinc-600">
                        Meta Ads: <strong>{selectedCampaign.playbook.metaAdsPlan.dailyBudgetSuggestion}</strong>
                      </span>
                      <button
                        type="button"
                        disabled={isPushingMetaAd}
                        onClick={() => void handlePushMetaAdDraft()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 font-medium text-white disabled:opacity-50"
                      >
                        {isPushingMetaAd ? <Loader2 size={13} className="animate-spin" /> : <ArrowUpRight size={13} />}
                        Push PAUSED Draft to Meta Ads
                      </button>
                    </div>
                  </div>

                  <div>
                    <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      <Video size={14} /> 15-Second Reel Scripts
                    </h3>
                    <div className="grid gap-3 md:grid-cols-3">
                      {selectedCampaign.playbook.reelScripts.map((script) => (
                        <div key={script.id} className="rounded-lg border border-zinc-200 p-3.5 text-xs">
                          <strong className="block text-sm text-zinc-900">{script.title}</strong>
                          <p className="mt-2 text-zinc-700">
                            <span className="font-semibold">Hook (0–3s):</span> {script.hook}
                          </p>
                          <p className="mt-1 text-zinc-600">
                            <span className="font-semibold">Body:</span> {script.body}
                          </p>
                          <p className="mt-1 text-amber-700">
                            <span className="font-semibold">CTA:</span> {script.cta}
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              setReelModalScript(`${script.hook} ${script.body} ${script.cta}`)
                            }
                            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-900 px-2.5 py-1.5 text-[11px] font-medium text-zinc-900 hover:bg-zinc-900 hover:text-white"
                          >
                            <Video size={12} /> Generate 15s Reel ({VIDEO_REEL_CREDIT_COST} Cr)
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      <Calendar size={14} /> 30-Day Execution Calendar
                    </h3>
                    <div className="grid gap-3 md:grid-cols-2">
                      {selectedCampaign.playbook.contentCalendar.map((wk) => (
                        <div key={wk.week} className="rounded-lg border border-zinc-200 p-3 text-xs">
                          <div className="flex items-center justify-between">
                            <strong>Week {wk.week}: {wk.theme}</strong>
                            <span className="text-zinc-500">{wk.cadence}</span>
                          </div>
                          <ul className="mt-1.5 space-y-1 text-zinc-600">
                            {wk.deliverables.map((d) => (
                              <li key={d}>• {d}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 3: Partner Chat (20 turns max) */}
              {activeTab === 'chat' && (
                <div className="mt-5 flex flex-col space-y-4">
                  <div className="max-h-80 space-y-3 overflow-y-auto rounded-lg bg-zinc-50 p-4">
                    {(messagesByCampaign[selectedCampaign.id] || []).length === 0 ? (
                      <div className="py-8 text-center text-xs text-zinc-500">
                        <MessageSquare size={22} className="mx-auto mb-2 text-zinc-400" />
                        Ask your ATELIER Marketing Partner to refine ad copy, pricing offers, or regional hooks ({MAX_CAMPAIGN_CHAT_TURNS - selectedCampaign.chatTurnsUsed} turns remaining).
                      </div>
                    ) : (
                      (messagesByCampaign[selectedCampaign.id] || []).map((msg) => (
                        <div
                          key={msg.id}
                          className={`rounded-lg p-3 text-xs ${
                            msg.role === 'user'
                              ? 'ml-10 bg-zinc-900 text-white'
                              : 'mr-10 border border-zinc-200 bg-white text-zinc-800'
                          }`}
                        >
                          {msg.content}
                        </div>
                      ))
                    )}
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void handleSendChat();
                      }}
                      disabled={
                        isSendingChat ||
                        selectedCampaign.chatTurnsUsed >= MAX_CAMPAIGN_CHAT_TURNS
                      }
                      placeholder={
                        selectedCampaign.chatTurnsUsed >= MAX_CAMPAIGN_CHAT_TURNS
                          ? '20-turn limit reached for this campaign'
                          : 'Ask your marketing partner...'
                      }
                      className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSendChat()}
                      disabled={
                        isSendingChat ||
                        !chatInput.trim() ||
                        selectedCampaign.chatTurnsUsed >= MAX_CAMPAIGN_CHAT_TURNS
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
                    >
                      {isSendingChat ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                      Send
                    </button>
                  </div>
                </div>
              )}

              {/* Tab 4: Weekly Check-ins (4 max) */}
              {activeTab === 'checkins' && (
                <div className="mt-5 space-y-5">
                  <div className="grid gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4 md:grid-cols-5">
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-600">Reach</label>
                      <input
                        type="number"
                        value={reachInput}
                        onChange={(e) => setReachInput(Number(e.target.value))}
                        className="mt-1 w-full rounded border border-zinc-300 bg-white px-2 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-600">CTR (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={ctrInput}
                        onChange={(e) => setCtrInput(Number(e.target.value))}
                        className="mt-1 w-full rounded border border-zinc-300 bg-white px-2 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-600">Spend (₹)</label>
                      <input
                        type="number"
                        value={spendInput}
                        onChange={(e) => setSpendInput(Number(e.target.value))}
                        className="mt-1 w-full rounded border border-zinc-300 bg-white px-2 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-600">Orders</label>
                      <input
                        type="number"
                        value={conversionsInput}
                        onChange={(e) => setConversionsInput(Number(e.target.value))}
                        className="mt-1 w-full rounded border border-zinc-300 bg-white px-2 py-1.5 text-xs"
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
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-medium text-white disabled:opacity-50"
                      >
                        {isRunningCheckin ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <TrendingUp size={14} />
                        )}
                        Run Week {Math.min(4, selectedCampaign.checkinsUsed + 1)}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {(checkinsByCampaign[selectedCampaign.id] || []).map((ci) => (
                      <div key={ci.id} className="rounded-lg border border-zinc-200 p-4 text-xs">
                        <div className="flex items-center justify-between">
                          <strong className="flex items-center gap-1.5 text-sm text-zinc-900">
                            <CheckCircle2 size={15} className="text-emerald-600" />
                            Week {ci.weekNumber} Diagnosis
                          </strong>
                          <span className="text-zinc-400">
                            {new Date(ci.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="mt-2 text-zinc-700">{ci.aiDiagnosis}</p>
                        <ul className="mt-2 space-y-1 text-zinc-600">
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
        </div>
      )}

      {/* Create Campaign Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setShowCreateModal(false)}
        >
          <form
            onSubmit={(e) => void handleCreateCampaign(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div>
                <h2 className="text-lg font-semibold text-zinc-900">
                  Launch ATELIER Marketing Campaign
                </h2>
                <p className="text-xs text-zinc-500">
                  Researches regional demand &amp; builds your 30-day playbook ({CAMPAIGN_CREDIT_COST} Credits).
                </p>
              </div>
              <button type="button" onClick={() => setShowCreateModal(false)}>
                <X size={18} className="text-zinc-500" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-zinc-700">Campaign Title</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Festive Silk Capsule — Mumbai Launch"
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700">Target Region / City</label>
                <input
                  required
                  value={targetRegion}
                  onChange={(e) => setTargetRegion(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700">Country Code</label>
                <input
                  required
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700">Primary Language</label>
                <input
                  required
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700">Objective</label>
                <select
                  value={objective}
                  onChange={(e) =>
                    setObjective(e.target.value as 'sales' | 'awareness' | 'leads' | 'launch')
                  }
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                >
                  <option value="sales">Direct Sales / Conversions</option>
                  <option value="launch">New Collection Launch</option>
                  <option value="awareness">Brand Awareness &amp; Reach</option>
                  <option value="leads">Wholesale / DM Leads</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-zinc-700">Fashion Niche</label>
                <input
                  required
                  value={industryNiche}
                  onChange={(e) => setIndustryNiche(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-zinc-700">Brand Name (optional)</label>
                <input
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="ATELIER Studio"
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg border border-zinc-200 px-4 py-2 text-xs font-medium text-zinc-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreating}
                className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
              >
                {isCreating ? (
                  <>
                    <Loader2 size={14} className="animate-spin" /> Researching Region...
                  </>
                ) : (
                  <>
                    Launch Campaign ({CAMPAIGN_CREDIT_COST} Cr)
                  </>
                )}
              </button>
            </div>
          </form>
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
