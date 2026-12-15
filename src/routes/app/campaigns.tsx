import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Globe2,
  Image as ImageIcon,
  Loader2,
  Lock,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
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

type WorkspacePhase = 1 | 2 | 3 | 4 | 5;
type IntakeStage = 1 | 2 | 3 | 4;

const WORKSPACE_PHASES: Array<{ phase: WorkspacePhase; code: string; title: string; subtitle: string }> = [
  { phase: 1, code: '01', title: 'Ad Spy Feed', subtitle: 'Active ads & market thesis' },
  { phase: 2, code: '02', title: 'Hook Writeup Lab', subtitle: 'Scroll-stopping patterns' },
  { phase: 3, code: '03', title: 'Script Writing', subtitle: 'Shot-by-shot 15s scripts' },
  { phase: 4, code: '04', title: 'Media Plan & Advisory', subtitle: 'Roadmap, Meta & strategist' },
  { phase: 5, code: '05', title: 'Attribution Review', subtitle: 'Weekly KPI & growth audit' },
];

const INTAKE_STAGES: Array<{ stage: IntakeStage; code: string; label: string }> = [
  { stage: 1, code: '01', label: 'Brand & Positioning' },
  { stage: 2, code: '02', label: 'Market & Competition' },
  { stage: 3, code: '03', label: 'Objectives & Budget' },
  { stage: 4, code: '04', label: 'Assets & Authorization' },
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
  const [activePhase, setActivePhase] = useState<WorkspacePhase>(1);
  const [messagesByCampaign, setMessagesByCampaign] = useState<Record<string, CampaignMessageRecord[]>>({});
  const [checkinsByCampaign, setCheckinsByCampaign] = useState<Record<string, WeeklyCheckinRecord[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Full-page Enterprise Brief Intake Wizard state
  const [isBriefMode, setIsBriefMode] = useState(false);
  const [intakeStage, setIntakeStage] = useState<IntakeStage>(1);
  const [isSubmittingBrief, setIsSubmittingBrief] = useState(false);

  // Stage 1: Brand & Positioning
  const [title, setTitle] = useState('');
  const [brandName, setBrandName] = useState('');
  const [industryNiche, setIndustryNiche] = useState('Contemporary Ethnic & Tailored Apparel');
  const [priceRange, setPriceRange] = useState('₹2,500 – ₹6,500 AOV');
  const [brandTone, setBrandTone] = useState('Luxury Editorial');

  // Stage 2: Market & Competition
  const [targetRegion, setTargetRegion] = useState('Mumbai & Delhi NCR');
  const [countryCode, setCountryCode] = useState('IN');
  const [language, setLanguage] = useState('English');
  const [competitors, setCompetitors] = useState('');
  const [seasonalEvent, setSeasonalEvent] = useState('Q4 Festive & Wedding Season');

  // Stage 3: Objectives & Budget
  const [objective, setObjective] = useState<'sales' | 'awareness' | 'leads' | 'launch'>('sales');
  const [monthlyAdBudget, setMonthlyAdBudget] = useState('₹50,000 – ₹1,00,000 / month');
  const [salesChannel, setSalesChannel] = useState('D2C Storefront (Shopify / Web)');
  const [kpiTarget, setKpiTarget] = useState('3.2x Blended ROAS');

  // Stage 4: Creative Asset Allocation
  const [attachedAssetUrls, setAttachedAssetUrls] = useState<string[]>([]);

  // Advisory Desk state
  const [chatInput, setChatInput] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);

  // Attribution Review state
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

  const toggleAsset = (url: string) => {
    setAttachedAssetUrls((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : prev.length < 6 ? [...prev, url] : prev
    );
  };

  const handleOpenIntake = () => {
    setIntakeStage(1);
    setIsBriefMode(true);
  };

  const handleSubmitBrief = async () => {
    if (!title.trim() || !targetRegion.trim() || !industryNiche.trim()) {
      toast.error('Please complete the required Brand, Region, and Category fields.');
      return;
    }
    if (!supabase) {
      toast.error('Please sign in to submit a campaign brief.');
      return;
    }
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      toast.error('Session expired. Please sign in again.');
      return;
    }

    setIsSubmittingBrief(true);
    try {
      const res = await createMarketingCampaign({
        data: {
          accessToken: token,
          title: title.trim(),
          targetRegion: targetRegion.trim(),
          countryCode: countryCode.trim().toUpperCase(),
          language: language.trim(),
          industryNiche: industryNiche.trim(),
          objective,
          brandName: brandName.trim() || undefined,
          brandTone,
          priceRange: priceRange.trim(),
          competitors: competitors.trim(),
          monthlyAdBudget: monthlyAdBudget.trim(),
          salesChannel,
          kpiTarget: kpiTarget.trim(),
          seasonalEvent: seasonalEvent.trim(),
          attachedAssetUrls,
        },
      });
      setCampaigns((prev) => [res.campaign, ...prev]);
      setSelectedId(res.campaign.id);
      setActivePhase(1);
      setIsBriefMode(false);
      setTitle('');
      setAttachedAssetUrls([]);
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
      toast.success(`Strategic brief compiled (${CAMPAIGN_CREDIT_COST} Cr allocated).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to compile campaign strategy.');
    } finally {
      setIsSubmittingBrief(false);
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
      toast.error(err instanceof Error ? err.message : 'Failed to send advisory message.');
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
      toast.success(`Week ${res.checkin.weekNumber} attribution review recorded.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to record review.');
    } finally {
      setIsRunningCheckin(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-16">
      {/* Executive Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            ATELIER MARKETING TEAM · CAMPAIGN ARCHITECTURE
          </p>
          <h1 className="mt-1 font-serif text-3xl font-normal tracking-tight text-zinc-900">
            Marketing Campaigns
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Structured agency briefs, regional competitive intelligence, media planning, and weekly attribution reviews.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {wallet && (
            <span className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 font-mono text-[11px] text-zinc-700">
              Allocation: {wallet.campaignsUsedThisMonth} / {wallet.campaignQuota}
            </span>
          )}
          {!isBriefMode ? (
            <button
              type="button"
              onClick={handleOpenIntake}
              disabled={!hasMarketingAccess}
              className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50"
            >
              <Plus size={14} /> New Campaign Brief ({CAMPAIGN_CREDIT_COST} Cr)
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsBriefMode(false)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <ArrowLeft size={14} /> Exit Brief Intake
            </button>
          )}
        </div>
      </div>

      {/* Starter Studio Plan Gate */}
      {!hasMarketingAccess && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 p-5">
          <div className="flex items-start gap-3">
            <Lock size={18} className="mt-0.5 text-amber-700" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Enterprise Campaign Management requires Studio Growth or Atelier Pro
              </h2>
              <p className="mt-0.5 text-xs text-zinc-600">
                Your Starter Studio tier is scoped to Image Generation only (0 Campaigns). Upgrade to allocate 10–25 structured campaigns per month.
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

      {/* DEDICATED FULL-PAGE 4-STAGE ENTERPRISE BRIEF INTAKE */}
      {isBriefMode ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 md:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 pb-5">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-amber-700">
                CAMPAIGN BRIEF INTAKE
              </span>
              <h2 className="mt-1 font-serif text-2xl text-zinc-900">
                Define Strategic Parameters
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {INTAKE_STAGES.map((st) => (
                <button
                  key={st.stage}
                  type="button"
                  onClick={() => setIntakeStage(st.stage)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium transition ${
                    intakeStage === st.stage
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : intakeStage > st.stage
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-500'
                  }`}
                >
                  <span className="mr-1.5 font-mono text-[10px]">{st.code}</span>
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {/* Stage 1: Brand & Positioning */}
          {intakeStage === 1 && (
            <div className="grid gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-zinc-800">
                  Campaign Title *
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., AW26 Bridal Silk Capsule — West & North India Rollout"
                  className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-800">Brand Name</label>
                <input
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="ATELIER House"
                  className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-800">
                  Product Category / Niche *
                </label>
                <input
                  required
                  value={industryNiche}
                  onChange={(e) => setIndustryNiche(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-800">
                  Price Tier / Average Order Value
                </label>
                <input
                  value={priceRange}
                  onChange={(e) => setPriceRange(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-800">
                  Brand Voice &amp; Positioning
                </label>
                <select
                  value={brandTone}
                  onChange={(e) => setBrandTone(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-xs"
                >
                  <option>Luxury Editorial</option>
                  <option>Contemporary Minimalist</option>
                  <option>Heritage Craftsmanship</option>
                  <option>Youth / Streetwear Forward</option>
                  <option>Accessible Everyday D2C</option>
                </select>
              </div>
            </div>
          )}

          {/* Stage 2: Market & Competition */}
          {intakeStage === 2 && (
            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-zinc-800">
                  Primary Target Region / Cities *
                </label>
                <input
                  required
                  value={targetRegion}
                  onChange={(e) => setTargetRegion(e.target.value)}
                  placeholder="Mumbai, Delhi NCR, Pune, Ahmedabad"
                  className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-800">Country Code</label>
                  <input
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    placeholder="IN"
                    className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-xs uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-800">Language</label>
                  <input
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    placeholder="English"
                    className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-xs"
                  />
                </div>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-zinc-800">
                  Benchmark Competitors (comma-separated)
                </label>
                <input
                  value={competitors}
                  onChange={(e) => setCompetitors(e.target.value)}
                  placeholder="e.g., Fabindia, House of Masaba, Raw Mango, Nykaa Fashion"
                  className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-xs"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-zinc-800">
                  Seasonal / Retail Calendar Context
                </label>
                <input
                  value={seasonalEvent}
                  onChange={(e) => setSeasonalEvent(e.target.value)}
                  placeholder="e.g., Diwali, Wedding Season, End-of-Season Sale"
                  className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-xs"
                />
              </div>
            </div>
          )}

          {/* Stage 3: Commercial Objectives & Budget */}
          {intakeStage === 3 && (
            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-zinc-800">
                  Primary Commercial Objective
                </label>
                <select
                  value={objective}
                  onChange={(e) =>
                    setObjective(e.target.value as 'sales' | 'awareness' | 'leads' | 'launch')
                  }
                  className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-xs"
                >
                  <option value="sales">Direct Revenue &amp; Conversion Optimization</option>
                  <option value="launch">Collection Launch &amp; Demand Generation</option>
                  <option value="awareness">Upper-Funnel Brand Awareness &amp; Reach</option>
                  <option value="leads">Wholesale, B2B &amp; Private Client Leads</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-800">
                  Planned Monthly Paid Media Budget
                </label>
                <input
                  value={monthlyAdBudget}
                  onChange={(e) => setMonthlyAdBudget(e.target.value)}
                  placeholder="₹50,000 – ₹1,00,000 / month"
                  className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-800">
                  Primary Conversion Channel
                </label>
                <select
                  value={salesChannel}
                  onChange={(e) => setSalesChannel(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-xs"
                >
                  <option>D2C Storefront (Shopify / Web)</option>
                  <option>Instagram Shop &amp; Direct Messages</option>
                  <option>Marketplace (Myntra / Ajio / Amazon)</option>
                  <option>Omnichannel (Online + Flagship Retail)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-800">
                  Target Performance KPI
                </label>
                <input
                  value={kpiTarget}
                  onChange={(e) => setKpiTarget(e.target.value)}
                  placeholder="e.g., 3.2x ROAS, ₹450 CPA, or 1.8% CTR"
                  className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-xs"
                />
              </div>
            </div>
          )}

          {/* Stage 4: Creative Asset Allocation & Brief Authorization */}
          {intakeStage === 4 && (
            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
                    <ImageIcon size={14} /> Attach Studio Assets from Generation History (optional, up to 6)
                  </label>
                  <span className="text-[11px] text-zinc-500">
                    {attachedAssetUrls.length} selected
                  </span>
                </div>
                {historyItems.length > 0 ? (
                  <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
                    {historyItems.slice(0, 12).map((item) => {
                      const picked = attachedAssetUrls.includes(item.renderImage);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleAsset(item.renderImage)}
                          className={`overflow-hidden rounded-lg border text-left transition ${
                            picked
                              ? 'border-zinc-900 ring-2 ring-zinc-900/20'
                              : 'border-zinc-200 hover:border-zinc-400'
                          }`}
                        >
                          <img
                            src={item.renderImage}
                            alt={item.title}
                            className="h-20 w-full object-cover"
                          />
                          <div className="truncate px-1.5 py-1 text-[9px] text-zinc-700">
                            {item.title}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-2 rounded-lg bg-zinc-50 p-3 text-xs text-zinc-500">
                    No generated looks in history yet. You can still submit this strategic brief and attach assets later.
                  </p>
                )}
              </div>

              {/* Executive Review Matrix */}
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-5">
                <h3 className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                  <ClipboardList size={13} /> Brief Authorization Summary
                </h3>
                <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <dt className="text-zinc-500">Campaign</dt>
                    <dd className="font-semibold text-zinc-900">{title || 'Untitled Brief'}</dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">Region &amp; Language</dt>
                    <dd className="font-semibold text-zinc-900">
                      {targetRegion} ({countryCode}) · {language}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">Media Budget</dt>
                    <dd className="font-semibold text-zinc-900">{monthlyAdBudget}</dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">Target KPI</dt>
                    <dd className="font-semibold text-zinc-900">{kpiTarget}</dd>
                  </div>
                </dl>
              </div>
            </div>
          )}

          {/* Intake Navigation Footer */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-5">
            <button
              type="button"
              disabled={intakeStage === 1}
              onClick={() => setIntakeStage((s) => Math.max(1, s - 1) as IntakeStage)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-4 py-2 text-xs font-medium text-zinc-700 disabled:opacity-40"
            >
              <ArrowLeft size={14} /> Previous Stage
            </button>

            {intakeStage < 4 ? (
              <button
                type="button"
                onClick={() => {
                  if (intakeStage === 1 && !title.trim()) {
                    toast.error('Enter a Campaign Title before continuing.');
                    return;
                  }
                  setIntakeStage((s) => Math.min(4, s + 1) as IntakeStage);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
              >
                Continue to Stage 0{intakeStage + 1} <ArrowRight size={14} />
              </button>
            ) : (
              <button
                type="button"
                disabled={isSubmittingBrief}
                onClick={() => void handleSubmitBrief()}
                className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-6 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                {isSubmittingBrief ? (
                  <>
                    <Loader2 size={14} className="animate-spin" /> Compiling Market Research &amp; Strategy...
                  </>
                ) : (
                  <>
                    <ShieldCheck size={14} /> Authorize &amp; Generate Strategy ({CAMPAIGN_CREDIT_COST} Cr)
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      ) : isLoading ? (
        <div className="flex items-center justify-center rounded-2xl border border-zinc-200 bg-white py-20 text-sm text-zinc-500">
          <Loader2 size={18} className="mr-2 animate-spin" /> Loading campaign architecture...
        </div>
      ) : !selectedCampaign ? (
        /* Enterprise Empty State */
        <div className="rounded-2xl border border-zinc-200 bg-white p-10">
          <div className="mx-auto max-w-2xl text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-900 text-white">
              <Briefcase size={22} />
            </div>
            <h2 className="mt-4 font-serif text-2xl text-zinc-900">
              Enterprise Campaign Architecture
            </h2>
            <p className="mt-2 text-sm text-zinc-500">
              Every campaign begins with a structured 4-stage brief covering brand positioning, competitive benchmarks, media budget, KPI targets, and studio creative allocation.
            </p>
            {hasMarketingAccess && (
              <button
                type="button"
                onClick={handleOpenIntake}
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-6 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
              >
                <Plus size={14} /> Create Campaign Brief ({CAMPAIGN_CREDIT_COST} Cr)
              </button>
            )}
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {WORKSPACE_PHASES.map((wp) => (
              <div key={wp.phase} className="rounded-xl border border-zinc-100 bg-zinc-50 p-4">
                <span className="font-mono text-[10px] font-semibold text-amber-700">
                  PHASE {wp.code}
                </span>
                <h3 className="mt-1 text-sm font-semibold text-zinc-900">{wp.title}</h3>
                <p className="mt-0.5 text-xs text-zinc-500">{wp.subtitle}</p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Active Enterprise Campaign Strategy Workspace */
        <div className="space-y-5">
          {/* Campaign Portfolio Selector */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {campaigns.map((camp) => {
              const active = camp.id === selectedCampaign.id;
              return (
                <button
                  key={camp.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(camp.id);
                    setActivePhase(1);
                  }}
                  className={`shrink-0 rounded-lg border px-3.5 py-2 text-xs font-medium transition ${
                    active
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'
                  }`}
                >
                  {camp.title} <span className="ml-1 font-mono text-[10px] opacity-70">{camp.countryCode}</span>
                </button>
              );
            })}
          </div>

          {/* 5-Phase Executive Stepper */}
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-zinc-200 bg-white p-2 lg:grid-cols-5">
            {WORKSPACE_PHASES.map((wp) => {
              const isActive = activePhase === wp.phase;
              return (
                <button
                  key={wp.phase}
                  type="button"
                  onClick={() => setActivePhase(wp.phase)}
                  className={`flex items-center gap-3 rounded-lg px-3.5 py-3 text-left transition ${
                    isActive ? 'bg-zinc-900 text-white' : 'text-zinc-700 hover:bg-zinc-50'
                  }`}
                >
                  <span
                    className={`font-mono text-[11px] font-bold ${
                      isActive ? 'text-amber-400' : 'text-zinc-400'
                    }`}
                  >
                    {wp.code}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{wp.title}</div>
                    <div
                      className={`truncate text-[11px] ${
                        isActive ? 'text-zinc-300' : 'text-zinc-400'
                      }`}
                    >
                      {wp.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Phase Canvas */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 md:p-8">
            <div className="mb-6 flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-4">
              <div>
                <h2 className="text-xl font-semibold text-zinc-900">{selectedCampaign.title}</h2>
                <p className="mt-1 text-xs text-zinc-500">
                  <Globe2 size={12} className="mr-1 inline" />
                  {selectedCampaign.targetRegion} ({selectedCampaign.countryCode}) ·{' '}
                  {selectedCampaign.language} · Objective:{' '}
                  <strong className="text-zinc-700">{selectedCampaign.objective.toUpperCase()}</strong>
                  {selectedCampaign.brandKitSnapshot?.kpiTarget
                    ? ` · KPI: ${selectedCampaign.brandKitSnapshot.kpiTarget}`
                    : ''}
                </p>
              </div>
              <span className="rounded-md bg-emerald-50 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase text-emerald-700">
                Active Brief
              </span>
            </div>

            {/* PHASE 01: AD SPY FEED & MARKET THESIS */}
            {activePhase === 1 && (
              <div className="space-y-6">
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                      <Target size={13} /> Regional Market Thesis
                    </h3>
                    {selectedCampaign.researchBrief?.dataSourceSummary && (
                      <span className="rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 font-mono text-[10px] text-zinc-600">
                        Source: {selectedCampaign.researchBrief.dataSourceSummary}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-800">
                    {selectedCampaign.researchBrief.regionSummary}
                  </p>
                  <p className="mt-3 text-xs text-zinc-600">
                    <strong>Primary Audience Profile:</strong>{' '}
                    {selectedCampaign.researchBrief.targetAudienceSnapshot}
                  </p>
                </div>

                {/* Scraped Active Ads / Ad Spy Feed */}
                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                      Ad Spy Feed · Winning Active Creatives
                    </h3>
                    <span className="text-[11px] text-zinc-500">
                      {(selectedCampaign.researchBrief?.scrapedAds || []).length} creatives analyzed
                    </span>
                  </div>
                  {(selectedCampaign.researchBrief?.scrapedAds || []).length === 0 ? (
                    <div className="rounded-xl border border-dashed border-zinc-200 p-6 text-center text-xs text-zinc-500">
                      No ad spy creatives stored for this legacy brief. Launch a new brief to pull live Meta Ad Library &amp; Gemini-grounded creative intelligence.
                    </div>
                  ) : (
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                      {(selectedCampaign.researchBrief?.scrapedAds || []).map((ad) => (
                        <div
                          key={ad.id}
                          className="flex flex-col justify-between rounded-xl border border-zinc-200 p-4 text-xs"
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <strong className="block text-sm text-zinc-900">
                                  {ad.brandName}
                                </strong>
                                <span className="text-[11px] text-zinc-500">{ad.platform}</span>
                              </div>
                              <span
                                className={`shrink-0 rounded px-2 py-0.5 font-mono text-[9px] font-semibold uppercase ${
                                  ad.source === 'meta_ad_library'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : ad.source === 'google_grounded'
                                      ? 'bg-blue-50 text-blue-700'
                                      : 'bg-zinc-100 text-zinc-600'
                                }`}
                              >
                                {ad.source === 'meta_ad_library'
                                  ? 'Meta Live'
                                  : ad.source === 'google_grounded'
                                    ? 'Grounded'
                                    : 'Benchmark'}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                              <span className="rounded bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                                {ad.daysRunning}d active
                              </span>
                              <span className="rounded bg-zinc-100 px-2 py-0.5 text-zinc-700">
                                {ad.format}
                              </span>
                            </div>
                            <p className="text-zinc-800">
                              <span className="font-semibold">Opening Angle:</span>{' '}
                              {ad.openingAngle}
                            </p>
                            <p className="text-zinc-600">
                              <span className="font-semibold">Why It Works:</span> {ad.whyItWorks}
                            </p>
                          </div>
                          <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-2.5">
                            <span className="font-mono text-[10px] text-zinc-500">
                              CTA: <strong className="text-zinc-800">{ad.cta}</strong>
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                copyText(
                                  `${ad.brandName} (${ad.format}): ${ad.openingAngle} — CTA: ${ad.cta}`,
                                  `ad-${ad.id}`
                                )
                              }
                              className="rounded border border-zinc-200 p-1 text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
                              title="Copy ad teardown"
                            >
                              {copiedKey === `ad-${ad.id}` ? <Check size={12} /> : <Copy size={12} />}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-zinc-200 p-4">
                    <h4 className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                      High-Converting Formats
                    </h4>
                    <ul className="mt-2 space-y-1.5 text-xs text-zinc-700">
                      {(selectedCampaign.researchBrief?.trendingFormats || []).map((f) => (
                        <li key={f}>• {f}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-zinc-200 p-4">
                    <h4 className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                      Competitive &amp; Seasonal Positioning
                    </h4>
                    <ul className="mt-2 space-y-1.5 text-xs text-zinc-700">
                      {(selectedCampaign.researchBrief?.competitorAngles || []).map((c) => (
                        <li key={c}>• {c}</li>
                      ))}
                      {(selectedCampaign.researchBrief?.seasonalOpportunities || []).map((s) => (
                        <li key={s} className="text-amber-800">★ {s}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {/* PHASE 02: HOOK WRITEUP LAB */}
            {activePhase === 2 && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900">
                    Structured Hook Writeup Lab
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    Scroll-stopping 0–3s visual, spoken, and caption frameworks derived from active winning ads in {selectedCampaign.targetRegion}.
                  </p>
                </div>

                {(selectedCampaign.researchBrief?.hookWriteups || []).length > 0 ? (
                  <div className="grid gap-4 md:grid-cols-2">
                    {(selectedCampaign.researchBrief?.hookWriteups || []).map((hw) => {
                      const fullHook = `Pattern: ${hw.pattern}\nVisual: ${hw.visualHook}\nSpoken: ${hw.spokenHook}\nOn-Screen Text: ${hw.onScreenText}`;
                      return (
                        <div
                          key={hw.id}
                          className="flex flex-col justify-between rounded-xl border border-zinc-200 p-5 text-xs"
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <span className="rounded bg-zinc-900 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                                {hw.pattern}
                              </span>
                              <span className="rounded bg-amber-50 px-2 py-0.5 font-mono text-[10px] text-amber-800">
                                {hw.psychologyTrigger}
                              </span>
                            </div>
                            <p className="text-zinc-800">
                              <strong className="text-zinc-900">Visual Hook:</strong>{' '}
                              {hw.visualHook}
                            </p>
                            <p className="rounded-lg bg-zinc-50 p-3 font-medium italic text-zinc-900">
                              {hw.spokenHook}
                            </p>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                              <span>
                                <strong className="text-zinc-600">On-Screen Text:</strong>{' '}
                                <span className="font-mono font-bold text-zinc-900">
                                  {hw.onScreenText}
                                </span>
                              </span>
                              <span className="font-mono text-[10px] text-zinc-400">
                                Ref: {hw.sourceAdRef}
                              </span>
                            </div>
                          </div>
                          <div className="mt-4 flex justify-end border-t border-zinc-100 pt-3">
                            <button
                              type="button"
                              onClick={() => copyText(fullHook, `hw-${hw.id}`)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50"
                            >
                              {copiedKey === `hw-${hw.id}` ? (
                                <>
                                  <Check size={12} /> Copied Hook
                                </>
                              ) : (
                                <>
                                  <Copy size={12} /> Copy Hook Writeup
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {(selectedCampaign.researchBrief?.viralHooks || []).map((hook, idx) => (
                      <div
                        key={hook}
                        className="flex items-start justify-between gap-3 rounded-xl border border-zinc-200 p-4"
                      >
                        <p className="text-xs leading-relaxed text-zinc-800">{hook}</p>
                        <button
                          type="button"
                          onClick={() => copyText(hook, `hook-${idx}`)}
                          className="shrink-0 rounded-md border border-zinc-200 p-1.5 text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
                          title="Copy hook"
                        >
                          {copiedKey === `hook-${idx}` ? <Check size={13} /> : <Copy size={13} />}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* PHASE 03: SCRIPT WRITING */}
            {activePhase === 3 && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-1.5 text-sm font-semibold text-zinc-900">
                      <Video size={15} /> Shot-by-Shot 15s Production Scripts (9:16)
                    </h3>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      Beat-timed voiceover, visual cues, caption overlays, and camera notes ready for production or direct AI Reel rendering.
                    </p>
                  </div>
                </div>

                <div className="space-y-5">
                  {(selectedCampaign.playbook?.reelScripts || []).map((script, idx) => {
                    const beats = script.beats || [];
                    const fullScript =
                      beats.length > 0
                        ? `${script.title}\n` +
                          beats
                            .map(
                              (b) =>
                                `[${b.beatRange}] VO: ${b.voiceoverLine} | Visual: ${b.visualCue} | Text: ${b.captionOverlay}`
                            )
                            .join('\n')
                        : `${script.hook} ${script.body} ${script.cta}`;

                    return (
                      <div
                        key={script.id}
                        className="overflow-hidden rounded-xl border border-zinc-200"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 bg-zinc-50 px-5 py-3.5">
                          <div>
                            <span className="font-mono text-[10px] uppercase tracking-wider text-amber-700">
                              SCRIPT 0{idx + 1} · 15S 9:16
                            </span>
                            <h4 className="text-sm font-semibold text-zinc-900">{script.title}</h4>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => copyText(fullScript, script.id)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50"
                            >
                              {copiedKey === script.id ? <Check size={13} /> : <Copy size={13} />}
                              Copy Script
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setReelModalScript(`${script.hook} ${script.body} ${script.cta}`)
                              }
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-[11px] font-semibold text-white hover:bg-zinc-800"
                            >
                              <Video size={12} /> Produce 15s Reel ({VIDEO_REEL_CREDIT_COST} Cr)
                            </button>
                          </div>
                        </div>

                        {beats.length > 0 ? (
                          <div className="overflow-x-auto">
                            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                              <thead>
                                <tr className="border-b border-zinc-100 text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                                  <th className="px-4 py-2.5">Beat</th>
                                  <th className="px-4 py-2.5">Visual Cue &amp; Camera</th>
                                  <th className="px-4 py-2.5">Voiceover Line</th>
                                  <th className="px-4 py-2.5">On-Screen Caption</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-zinc-100">
                                {beats.map((b) => (
                                  <tr key={`${script.id}-${b.beatRange}`} className="align-top">
                                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] font-bold text-amber-800">
                                      {b.beatRange}
                                    </td>
                                    <td className="px-4 py-3 text-zinc-700">
                                      <div>{b.visualCue}</div>
                                      <div className="mt-1 font-mono text-[10px] text-zinc-400">
                                        {b.cameraNote}
                                      </div>
                                    </td>
                                    <td className="px-4 py-3 font-medium text-zinc-900">
                                      {b.voiceoverLine}
                                    </td>
                                    <td className="px-4 py-3">
                                      <span className="inline-block rounded bg-zinc-900 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                                        {b.captionOverlay}
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div className="space-y-2 p-5 text-xs">
                            <p className="text-zinc-700">
                              <span className="font-semibold">0–3s Hook:</span> {script.hook}
                            </p>
                            <p className="text-zinc-600">
                              <span className="font-semibold">Narrative:</span> {script.body}
                            </p>
                            <p className="text-amber-800">
                              <span className="font-semibold">CTA:</span> {script.cta}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* PHASE 04: MEDIA PLAN & ADVISORY */}
            {activePhase === 4 && (
              <div className="space-y-6">
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-5">
                  <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                    Executive Direction
                  </h3>
                  <p className="mt-1.5 text-sm text-zinc-800">
                    {selectedCampaign.playbook.executiveSummary}
                  </p>
                </div>

                <div>
                  <h3 className="mb-3 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                    <Calendar size={13} /> 4-Week Execution Roadmap
                  </h3>
                  <div className="grid gap-3 md:grid-cols-2">
                    {selectedCampaign.playbook.contentCalendar.map((wk) => (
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

                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-zinc-50 p-5">
                  <div className="space-y-1 text-xs">
                    <strong className="text-sm text-zinc-900">Media Buying Architecture</strong>
                    <p className="text-zinc-600">
                      Recommended pacing:{' '}
                      <strong>{selectedCampaign.playbook.metaAdsPlan.dailyBudgetSuggestion}</strong> ·{' '}
                      {selectedCampaign.playbook.metaAdsPlan.targetingSummary}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      Campaigns are pushed to Meta Ads Manager strictly in <strong>PAUSED</strong> status for financial approval.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isPushingMetaAd}
                    onClick={() => void handlePushMetaAdDraft()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-900 bg-white px-4 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-900 hover:text-white disabled:opacity-50"
                  >
                    {isPushingMetaAd ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <ArrowUpRight size={13} />
                    )}
                    Push PAUSED Draft to Meta Ads
                  </button>
                </div>

                <div className="grid gap-6 border-t border-zinc-100 pt-6 lg:grid-cols-12">
                  <div className="space-y-4 lg:col-span-8">
                    <div className="flex items-center justify-between">
                      <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                        Dedicated Strategist Channel
                      </h3>
                      <span className="font-mono text-[11px] text-zinc-600">
                        {selectedCampaign.chatTurnsUsed} / {MAX_CAMPAIGN_CHAT_TURNS} turns allocated
                      </span>
                    </div>
                    <div className="min-h-[240px] max-h-96 space-y-3 overflow-y-auto rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                      {(messagesByCampaign[selectedCampaign.id] || []).length === 0 ? (
                        <div className="py-14 text-center text-xs text-zinc-400">
                          <MessageSquare size={24} className="mx-auto mb-2 text-zinc-300" />
                          Consult your strategist on creative direction, pricing strategy, media pacing, or regional localization.
                        </div>
                      ) : (
                        (messagesByCampaign[selectedCampaign.id] || []).map((msg) => (
                          <div
                            key={msg.id}
                            className={`rounded-xl px-4 py-3 text-xs leading-relaxed ${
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
                        placeholder="Submit strategic inquiry..."
                        className="flex-1 rounded-lg border border-zinc-300 px-3.5 py-2.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSendChat()}
                        disabled={
                          isSendingChat ||
                          !chatInput.trim() ||
                          selectedCampaign.chatTurnsUsed >= MAX_CAMPAIGN_CHAT_TURNS
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        {isSendingChat ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Send size={14} />
                        )}
                        Submit
                      </button>
                    </div>
                  </div>

                  <aside className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs lg:col-span-4">
                    <h4 className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                      Active Brief Context
                    </h4>
                    <div>
                      <span className="text-zinc-500">Brand / Tone:</span>{' '}
                      <strong className="text-zinc-900">
                        {selectedCampaign.brandKitSnapshot?.brandName || 'ATELIER'} ·{' '}
                        {selectedCampaign.brandKitSnapshot?.brandTone || 'Editorial'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-zinc-500">Price / AOV:</span>{' '}
                      <strong className="text-zinc-900">
                        {selectedCampaign.brandKitSnapshot?.priceRange || 'Not specified'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-zinc-500">Media Budget:</span>{' '}
                      <strong className="text-zinc-900">
                        {selectedCampaign.brandKitSnapshot?.monthlyAdBudget || 'Not specified'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-zinc-500">KPI Target:</span>{' '}
                      <strong className="text-zinc-900">
                        {selectedCampaign.brandKitSnapshot?.kpiTarget || '3.0x ROAS'}
                      </strong>
                    </div>
                    {selectedCampaign.brandKitSnapshot?.competitors && (
                      <div>
                        <span className="text-zinc-500">Benchmarks:</span>{' '}
                        <strong className="text-zinc-900">
                          {selectedCampaign.brandKitSnapshot.competitors}
                        </strong>
                      </div>
                    )}
                  </aside>
                </div>
              </div>
            )}

            {/* PHASE 05: ATTRIBUTION & GROWTH REVIEW */}
            {activePhase === 5 && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-900">
                      Weekly Attribution &amp; Performance Audit
                    </h3>
                    <p className="text-xs text-zinc-500">
                      Submit verified performance data from Meta Ads Manager or Instagram Insights.
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-zinc-600">
                    {selectedCampaign.checkinsUsed} / {MAX_CAMPAIGN_WEEKLY_CHECKINS} reviews logged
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
                    <label className="block text-[11px] font-medium text-zinc-600">Media Spend (₹)</label>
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
                        <TrendingUp size={14} />
                      )}
                      Audit Week {Math.min(4, selectedCampaign.checkinsUsed + 1)}
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {(checkinsByCampaign[selectedCampaign.id] || []).length === 0 ? (
                    <div className="rounded-xl border border-dashed border-zinc-200 p-8 text-center text-xs text-zinc-400">
                      No attribution reviews logged yet.
                    </div>
                  ) : (
                    (checkinsByCampaign[selectedCampaign.id] || []).map((ci) => (
                      <div key={ci.id} className="rounded-xl border border-zinc-200 p-5 text-xs">
                        <div className="flex items-center justify-between">
                          <strong className="flex items-center gap-1.5 text-sm text-zinc-900">
                            <CheckCircle2 size={16} className="text-emerald-600" />
                            Week {ci.weekNumber} Executive Diagnosis
                          </strong>
                          <span className="font-mono text-[10px] text-zinc-400">
                            {new Date(ci.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-zinc-700">{ci.aiDiagnosis}</p>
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
