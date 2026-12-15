import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Globe2,
  Loader2,
  Lock,
  Megaphone,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Target,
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

type FlowStep = 1 | 2 | 3 | 4;

const FLOW_STEPS: Array<{ step: FlowStep; title: string; subtitle: string }> = [
  { step: 1, title: 'Market Research', subtitle: 'Audience & viral hooks' },
  { step: 2, title: 'Plan & Scripts', subtitle: '30-day calendar & reels' },
  { step: 3, title: 'Partner Chat', subtitle: 'Refine copy & offers' },
  { step: 4, title: 'Weekly Growth', subtitle: 'Review & scale results' },
];

const QUICK_REGIONS = [
  { label: 'Mumbai & Delhi NCR', country: 'IN' },
  { label: 'Bangalore & Hyderabad', country: 'IN' },
  { label: 'Pan-India Tier 1 & 2', country: 'IN' },
  { label: 'Dubai / UAE', country: 'AE' },
  { label: 'London / UK', country: 'GB' },
];

const OBJECTIVE_CARDS: Array<{
  id: 'sales' | 'launch' | 'awareness' | 'leads';
  title: string;
  desc: string;
}> = [
  { id: 'sales', title: 'Boost Sales', desc: 'Convert viewers into orders' },
  { id: 'launch', title: 'Launch a Drop', desc: 'Build hype for new pieces' },
  { id: 'awareness', title: 'Grow Reach', desc: 'More views & followers' },
  { id: 'leads', title: 'Get DM Leads', desc: 'Wholesale & WhatsApp inquiries' },
];

const QUICK_CHAT_PROMPTS = [
  'Write 3 short Instagram captions with hashtags for Week 1',
  'Rewrite Reel #1 hook to sound punchier for Gen-Z buyers',
  'Suggest a festival bundle offer that protects my margin',
];

export function CampaignComposer() {
  const navigate = useNavigate();
  const updateCreditBalance = useAuthStore((s) => s.updateCreditBalance);

  const [wallet, setWallet] = useState<WalletSnapshot | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState<FlowStep>(1);
  const [messagesByCampaign, setMessagesByCampaign] = useState<Record<string, CampaignMessageRecord[]>>({});
  const [checkinsByCampaign, setCheckinsByCampaign] = useState<Record<string, WeeklyCheckinRecord[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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

  // Video Reel & Meta Ads state
  const [reelModalScript, setReelModalScript] = useState<string | null>(null);
  const [isPushingMetaAd, setIsPushingMetaAd] = useState(false);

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

  const copyText = (text: string, key: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    toast.success('Copied to clipboard');
    window.setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Please give your campaign a short name.');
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
      setCurrentStep(1);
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
      toast.success(`Campaign ready! ${CAMPAIGN_CREDIT_COST} Credits used.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create campaign.');
    } finally {
      setIsCreating(false);
    }
  };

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

  const handleSendChat = async (presetText?: string) => {
    if (!selectedCampaign || !supabase) return;
    const text = (presetText ?? chatInput).trim();
    if (!text) return;

    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;

    if (!presetText) setChatInput('');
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
      toast.success(`Week ${res.checkin.weekNumber} review saved.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to run review.');
    } finally {
      setIsRunningCheckin(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-16">
      {/* Clean Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            ATELIER MARKETING TEAM
          </p>
          <h1 className="mt-1 font-serif text-3xl font-normal tracking-tight text-zinc-900">
            Marketing Campaigns
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            A simple 4-step workflow from market research to 15s Reels, ad drafts &amp; weekly growth reviews.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {wallet && (
            <span className="rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700">
              {wallet.campaignsUsedThisMonth} / {wallet.campaignQuota} campaigns used
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            disabled={!hasMarketingAccess}
            className="inline-flex items-center gap-2 rounded-full bg-zinc-900 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50"
          >
            <Plus size={14} /> New Campaign ({CAMPAIGN_CREDIT_COST} Cr)
          </button>
        </div>
      </div>

      {/* Upgrade Banner for Basic Starter Plan */}
      {!hasMarketingAccess && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <div className="flex items-start gap-3">
            <Lock size={18} className="mt-0.5 text-amber-700" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Unlock Marketing Campaigns with Studio Growth or Atelier Pro
              </h2>
              <p className="mt-0.5 text-xs text-zinc-600">
                Starter Studio includes image generation only. Upgrade to launch up to 10–25 campaigns every month.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void navigate({ to: '/app/billing' })}
            className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-4 py-2 text-xs font-semibold text-white"
          >
            Upgrade Plan <ArrowUpRight size={14} />
          </button>
        </div>
      )}

      {/* Campaign Switcher Bar (when user has campaigns) */}
      {campaigns.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {campaigns.map((camp) => {
            const active = camp.id === selectedCampaign?.id;
            return (
              <button
                key={camp.id}
                type="button"
                onClick={() => {
                  setSelectedId(camp.id);
                  setCurrentStep(1);
                }}
                className={`shrink-0 rounded-full border px-4 py-2 text-xs font-medium transition ${
                  active
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'
                }`}
              >
                {camp.title} <span className="ml-1 opacity-70">({camp.countryCode})</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Loading / Empty State / Guided 4-Step Workspace */}
      {isLoading ? (
        <div className="flex items-center justify-center rounded-2xl border border-zinc-200 bg-white py-20 text-sm text-zinc-500">
          <Loader2 size={18} className="mr-2 animate-spin" /> Loading your campaigns...
        </div>
      ) : !selectedCampaign ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-10">
          <div className="mx-auto max-w-xl text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-900 text-white">
              <Megaphone size={22} />
            </div>
            <h2 className="mt-4 font-serif text-2xl text-zinc-900">
              Launch your first campaign in 10 seconds
            </h2>
            <p className="mt-2 text-sm text-zinc-500">
              Tell us what you sell and where your customers live. We handle the research, scripts, content calendar, and weekly check-ins.
            </p>
            {hasMarketingAccess && (
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-zinc-900 px-6 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
              >
                <Sparkles size={14} /> Start My First Campaign ({CAMPAIGN_CREDIT_COST} Cr)
              </button>
            )}
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FLOW_STEPS.map((fs) => (
              <div key={fs.step} className="rounded-xl border border-zinc-100 bg-zinc-50 p-4">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-700">
                  Step {fs.step}
                </span>
                <h3 className="mt-1 text-sm font-semibold text-zinc-900">{fs.title}</h3>
                <p className="mt-0.5 text-xs text-zinc-500">{fs.subtitle}</p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* 4-Step Visual Progress Stepper */}
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-zinc-200 bg-white p-2 lg:grid-cols-4">
            {FLOW_STEPS.map((fs) => {
              const isActive = currentStep === fs.step;
              const isDone = currentStep > fs.step;
              return (
                <button
                  key={fs.step}
                  type="button"
                  onClick={() => setCurrentStep(fs.step)}
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-3 text-left transition ${
                    isActive
                      ? 'bg-zinc-900 text-white'
                      : 'text-zinc-700 hover:bg-zinc-50'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      isActive
                        ? 'bg-white text-zinc-900'
                        : isDone
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-zinc-100 text-zinc-500'
                    }`}
                  >
                    {isDone ? <Check size={14} /> : fs.step}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{fs.title}</div>
                    <div
                      className={`truncate text-[11px] ${
                        isActive ? 'text-zinc-300' : 'text-zinc-400'
                      }`}
                    >
                      {fs.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Step Canvas */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 md:p-8">
            {/* Campaign Context Strip */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-4">
              <div>
                <h2 className="text-xl font-semibold text-zinc-900">{selectedCampaign.title}</h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  <Globe2 size={12} className="mr-1 inline" />
                  {selectedCampaign.targetRegion} · {selectedCampaign.language} · Goal:{' '}
                  <strong className="text-zinc-700">{selectedCampaign.objective.toUpperCase()}</strong>
                </p>
              </div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-700">
                Active Strategy
              </span>
            </div>

            {/* STEP 1: MARKET RESEARCH */}
            {currentStep === 1 && (
              <div className="space-y-6">
                <div className="rounded-xl bg-zinc-50 p-5">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    <Target size={14} /> What&apos;s Happening in {selectedCampaign.targetRegion}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-800">
                    {selectedCampaign.researchBrief.regionSummary}
                  </p>
                  <p className="mt-3 text-xs text-zinc-600">
                    <strong>Best audience to target:</strong>{' '}
                    {selectedCampaign.researchBrief.targetAudienceSnapshot}
                  </p>
                </div>

                <div>
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    Copy-Paste Viral Hooks for Your Next Posts
                  </h3>
                  <div className="grid gap-3 md:grid-cols-2">
                    {selectedCampaign.researchBrief.viralHooks.map((hook, idx) => (
                      <div
                        key={hook}
                        className="flex items-start justify-between gap-3 rounded-xl border border-zinc-200 p-4"
                      >
                        <p className="text-sm text-zinc-800">{hook}</p>
                        <button
                          type="button"
                          onClick={() => copyText(hook, `hook-${idx}`)}
                          className="shrink-0 rounded-lg border border-zinc-200 p-1.5 text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
                          title="Copy hook"
                        >
                          {copiedKey === `hook-${idx}` ? <Check size={14} /> : <Copy size={14} />}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-zinc-200 p-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      Formats Working Right Now
                    </h4>
                    <ul className="mt-2 space-y-1.5 text-xs text-zinc-700">
                      {selectedCampaign.researchBrief.trendingFormats.map((f) => (
                        <li key={f}>• {f}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-zinc-200 p-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      Upcoming Moments to Sell
                    </h4>
                    <ul className="mt-2 space-y-1.5 text-xs text-zinc-700">
                      {selectedCampaign.researchBrief.seasonalOpportunities.map((s) => (
                        <li key={s}>★ {s}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="flex justify-end border-t border-zinc-100 pt-5">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(2)}
                    className="inline-flex items-center gap-2 rounded-full bg-zinc-900 px-6 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
                  >
                    Next: See Content Plan &amp; Scripts <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: PLAN & REEL SCRIPTS */}
            {currentStep === 2 && (
              <div className="space-y-6">
                <div>
                  <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    <Video size={14} /> Ready-to-Shoot 15s Reel Scripts
                  </h3>
                  <div className="grid gap-4 md:grid-cols-3">
                    {selectedCampaign.playbook.reelScripts.map((script) => {
                      const fullScript = `${script.hook} ${script.body} ${script.cta}`;
                      return (
                        <div
                          key={script.id}
                          className="flex flex-col justify-between rounded-xl border border-zinc-200 p-4"
                        >
                          <div className="space-y-2 text-xs">
                            <strong className="block text-sm text-zinc-900">{script.title}</strong>
                            <p className="text-zinc-700">
                              <span className="font-semibold text-zinc-900">Opening (0–3s):</span>{' '}
                              {script.hook}
                            </p>
                            <p className="text-zinc-600">
                              <span className="font-semibold text-zinc-800">Middle:</span>{' '}
                              {script.body}
                            </p>
                            <p className="text-amber-700">
                              <span className="font-semibold">Call to action:</span> {script.cta}
                            </p>
                          </div>

                          <div className="mt-4 flex gap-2">
                            <button
                              type="button"
                              onClick={() => copyText(fullScript, script.id)}
                              className="inline-flex items-center justify-center rounded-lg border border-zinc-200 px-2.5 py-2 text-xs text-zinc-600 hover:bg-zinc-50"
                              title="Copy script"
                            >
                              {copiedKey === script.id ? <Check size={13} /> : <Copy size={13} />}
                            </button>
                            <button
                              type="button"
                              onClick={() => setReelModalScript(fullScript)}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-[11px] font-semibold text-white hover:bg-zinc-800"
                            >
                              <Video size={12} /> Create Reel ({VIDEO_REEL_CREDIT_COST} Cr)
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    <Calendar size={14} /> Your Simple 4-Week Posting Roadmap
                  </h3>
                  <div className="grid gap-3 md:grid-cols-2">
                    {selectedCampaign.playbook.contentCalendar.map((wk) => (
                      <div key={wk.week} className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-4 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-sm text-zinc-900">
                            Week {wk.week}: {wk.theme}
                          </strong>
                          <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-medium text-zinc-600">
                            {wk.cadence}
                          </span>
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

                {/* Safe PAUSED Meta Ad Card */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-zinc-50 p-5">
                  <div className="space-y-1 text-xs">
                    <strong className="text-sm text-zinc-900">Ready to run Meta Ads?</strong>
                    <p className="text-zinc-600">
                      Recommended budget: <strong>{selectedCampaign.playbook.metaAdsPlan.dailyBudgetSuggestion}</strong>
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      Saved as <strong>PAUSED</strong> in Ads Manager — nothing spends money until you approve it.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isPushingMetaAd}
                    onClick={() => void handlePushMetaAdDraft()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-zinc-900 bg-white px-5 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-900 hover:text-white disabled:opacity-50"
                  >
                    {isPushingMetaAd ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <ArrowUpRight size={13} />
                    )}
                    Save PAUSED Ad Draft
                  </button>
                </div>

                <div className="flex items-center justify-between border-t border-zinc-100 pt-5">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(1)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900"
                  >
                    <ArrowLeft size={14} /> Back to Research
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(3)}
                    className="inline-flex items-center gap-2 rounded-full bg-zinc-900 px-6 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
                  >
                    Next: Ask Your Strategist <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: PARTNER CHAT */}
            {currentStep === 3 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-zinc-600">
                    Need caption tweaks, pricing ideas, or regional angles? Ask below.
                  </p>
                  <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-700">
                    {MAX_CAMPAIGN_CHAT_TURNS - selectedCampaign.chatTurnsUsed} messages left
                  </span>
                </div>

                {/* Quick-prompt starter chips */}
                <div className="flex flex-wrap gap-2">
                  {QUICK_CHAT_PROMPTS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      disabled={
                        isSendingChat ||
                        selectedCampaign.chatTurnsUsed >= MAX_CAMPAIGN_CHAT_TURNS
                      }
                      onClick={() => void handleSendChat(chip)}
                      className="rounded-full border border-zinc-200 bg-zinc-50 px-3.5 py-1.5 text-xs text-zinc-700 transition hover:border-zinc-400 hover:bg-white disabled:opacity-50"
                    >
                      + {chip}
                    </button>
                  ))}
                </div>

                <div className="min-h-[220px] max-h-80 space-y-3 overflow-y-auto rounded-xl bg-zinc-50 p-4">
                  {(messagesByCampaign[selectedCampaign.id] || []).length === 0 ? (
                    <div className="py-12 text-center text-xs text-zinc-400">
                      <MessageSquare size={24} className="mx-auto mb-2 text-zinc-300" />
                      Pick a quick prompt above or type your own question.
                    </div>
                  ) : (
                    (messagesByCampaign[selectedCampaign.id] || []).map((msg) => (
                      <div
                        key={msg.id}
                        className={`rounded-xl px-4 py-3 text-xs leading-relaxed ${
                          msg.role === 'user'
                            ? 'ml-12 bg-zinc-900 text-white'
                            : 'mr-12 border border-zinc-200 bg-white text-zinc-800'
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
                    placeholder="Ask anything about this campaign..."
                    className="flex-1 rounded-full border border-zinc-300 px-4 py-2.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSendChat()}
                    disabled={
                      isSendingChat ||
                      !chatInput.trim() ||
                      selectedCampaign.chatTurnsUsed >= MAX_CAMPAIGN_CHAT_TURNS
                    }
                    className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    {isSendingChat ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Send size={14} />
                    )}
                    Send
                  </button>
                </div>

                <div className="flex items-center justify-between border-t border-zinc-100 pt-5">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(2)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900"
                  >
                    <ArrowLeft size={14} /> Back to Plan &amp; Scripts
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(4)}
                    className="inline-flex items-center gap-2 rounded-full bg-zinc-900 px-6 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
                  >
                    Next: Weekly Growth Review <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: WEEKLY GROWTH REVIEW */}
            {currentStep === 4 && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-900">
                      Enter this week&apos;s numbers for instant next-week advice
                    </h3>
                    <p className="text-xs text-zinc-500">
                      Copy your latest metrics from Instagram Insights or Meta Ads Manager.
                    </p>
                  </div>
                  <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-700">
                    {selectedCampaign.checkinsUsed} / {MAX_CAMPAIGN_WEEKLY_CHECKINS} reviews done
                  </span>
                </div>

                <div className="grid gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 sm:grid-cols-2 lg:grid-cols-5">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600">
                      People Reached
                    </label>
                    <input
                      type="number"
                      value={reachInput}
                      onChange={(e) => setReachInput(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600">
                      Click Rate (CTR %)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={ctrInput}
                      onChange={(e) => setCtrInput(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600">
                      Ad Spend (₹)
                    </label>
                    <input
                      type="number"
                      value={spendInput}
                      onChange={(e) => setSpendInput(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600">
                      Orders / Leads
                    </label>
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
                        <TrendingUp size={14} />
                      )}
                      Review Week {Math.min(4, selectedCampaign.checkinsUsed + 1)}
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {(checkinsByCampaign[selectedCampaign.id] || []).length === 0 ? (
                    <div className="rounded-xl border border-dashed border-zinc-200 p-8 text-center text-xs text-zinc-400">
                      Your weekly diagnoses and action checklists will appear here after your first review.
                    </div>
                  ) : (
                    (checkinsByCampaign[selectedCampaign.id] || []).map((ci) => (
                      <div key={ci.id} className="rounded-xl border border-zinc-200 p-5 text-xs">
                        <div className="flex items-center justify-between">
                          <strong className="flex items-center gap-1.5 text-sm text-zinc-900">
                            <CheckCircle2 size={16} className="text-emerald-600" />
                            Week {ci.weekNumber} Growth Review
                          </strong>
                          <span className="text-zinc-400">
                            {new Date(ci.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-zinc-700">{ci.aiDiagnosis}</p>
                        <div className="mt-3 rounded-lg bg-zinc-50 p-3">
                          <strong className="block text-[11px] uppercase tracking-wider text-zinc-500">
                            Do this next week
                          </strong>
                          <ul className="mt-1.5 space-y-1 text-zinc-700">
                            {ci.nextWeekActions.map((a) => (
                              <li key={a}>✓ {a}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-zinc-100 pt-5">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(3)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900"
                  >
                    <ArrowLeft size={14} /> Back to Partner Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(2)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 px-5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
                  >
                    Return to Scripts &amp; Reels
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Clean Guided Quick-Launch Campaign Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setShowCreateModal(false)}
        >
          <form
            onSubmit={(e) => void handleCreateCampaign(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg space-y-5 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-zinc-100 pb-3">
              <div>
                <h2 className="text-lg font-semibold text-zinc-900">
                  Launch ATELIER Marketing Campaign
                </h2>
                <p className="text-xs text-zinc-500">
                  Takes ~10 seconds · Uses {CAMPAIGN_CREDIT_COST} Credits (auto-refunded if anything fails).
                </p>
              </div>
              <button type="button" onClick={() => setShowCreateModal(false)}>
                <X size={18} className="text-zinc-500" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700">
                1. What are you launching?
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Festive Silk Capsule — Mumbai Launch"
                className="mt-1.5 w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700">
                2. Pick your main goal
              </label>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                {OBJECTIVE_CARDS.map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setObjective(card.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      objective === card.id
                        ? 'border-zinc-900 bg-zinc-900 text-white'
                        : 'border-zinc-200 hover:border-zinc-400'
                    }`}
                  >
                    <div className="text-xs font-semibold">{card.title}</div>
                    <div
                      className={`text-[11px] ${
                        objective === card.id ? 'text-zinc-300' : 'text-zinc-500'
                      }`}
                    >
                      {card.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700">
                3. Where are your customers?
              </label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {QUICK_REGIONS.map((reg) => {
                  const selected = targetRegion === reg.label;
                  return (
                    <button
                      key={reg.label}
                      type="button"
                      onClick={() => {
                        setTargetRegion(reg.label);
                        setCountryCode(reg.country);
                      }}
                      className={`rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                        selected
                          ? 'border-zinc-900 bg-zinc-900 text-white'
                          : 'border-zinc-200 text-zinc-700 hover:border-zinc-400'
                      }`}
                    >
                      {reg.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-medium text-zinc-600">
                  Category / Style
                </label>
                <input
                  required
                  value={industryNiche}
                  onChange={(e) => setIndustryNiche(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-600">
                  Language
                </label>
                <input
                  required
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-zinc-600">
                Brand Name (optional)
              </label>
              <input
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="ATELIER Studio"
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-full border border-zinc-200 px-4 py-2 text-xs font-medium text-zinc-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreating}
                className="inline-flex items-center gap-2 rounded-full bg-zinc-900 px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {isCreating ? (
                  <>
                    <Loader2 size={14} className="animate-spin" /> Building Your Plan...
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
