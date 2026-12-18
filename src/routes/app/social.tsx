import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import {
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Globe2,
  Image as ImageIcon,
  Instagram,
  Link2,
  Loader2,
  Megaphone,
  MessageSquare,
  Plus,
  Search,
  Send,
  Sparkles,
  TrendingUp,
  Upload,
  Users,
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
import {
  chatWithSocialAgent,
  generateSocialPostKit,
  generateSocialVisual,
  listMyMonitors,
  saveMarketMonitor,
  SOCIAL_KIT_CREDIT_COST,
  SOCIAL_VISUAL_CREDIT_COST,
  type SocialChatMessage,
  type SocialPostCard,
} from '../../lib/server/social-agent';
import type { MarketSocialSignals } from '../../lib/server/social-trends';

export const Route = createFileRoute('/app/social')({ component: SocialAgentStudio });

type SocialFormat = 'full_pack' | 'ad_photo' | 'carousel' | 'story' | 'reels';

interface AttachedMedia {
  name: string;
  mimeType: string;
  url: string;
}

interface ChatThreadItem {
  id: string;
  title: string;
  messages: SocialChatMessage[];
  signals: MarketSocialSignals | null;
  quickReplies: string[];
  cards: SocialPostCard[];
  approvedCardIds?: string[];
}

interface ScheduledMonitor {
  id: string;
  label: string;
  query: string;
  cadence: 'Weekly';
  lastCheckedAt: string;
}

const STARTER_PROMPTS = [
  'Launch my emerald silk saree drop in Surat for Diwali weddings',
  'Promote our linen co-ord set to London & Dubai buyers in English',
  'Grow wholesale kurti enquiries in Delhi NCR with 15s Reels',
];

const THREADS_STORAGE_KEY = 'atelier_social_threads_v1';
const MONITORS_STORAGE_KEY = 'atelier_market_monitors_v1';

export function SocialAgentStudio() {
  const userId = useAuthStore((s) => s.user?.id);
  const updateCreditBalance = useAuthStore((s) => s.updateCreditBalance);
  const rawHistory = useCatalogHistoryStore((s) => s.items);
  const historyItems = filterCreationsForUser(rawHistory, userId);

  const [threads, setThreads] = useState<ChatThreadItem[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const saved = window.localStorage.getItem(THREADS_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as ChatThreadItem[]) : [];
    } catch {
      return [];
    }
  });
  const [monitors, setMonitors] = useState<ScheduledMonitor[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const saved = window.localStorage.getItem(MONITORS_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as ScheduledMonitor[]) : [];
    } catch {
      return [];
    }
  });
  const [activeThreadId, setActiveThreadId] = useState<string | null>(threads[0]?.id ?? null);
  const [selectedFormat, setSelectedFormat] = useState<SocialFormat>('full_pack');
  const [input, setInput] = useState('');
  const [referenceUrl, setReferenceUrl] = useState('');
  const [attachedMedia, setAttachedMedia] = useState<AttachedMedia[]>([]);
  const [showAttachDrawer, setShowAttachDrawer] = useState(false);
  const [showIntelligenceDetails, setShowIntelligenceDetails] = useState(false);
  const [isChatting, setIsChatting] = useState(false);
  const [isGeneratingKit, setIsGeneratingKit] = useState(false);
  const [generatingCardId, setGeneratingCardId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    void syncUserCreationsFromServer();
    void withTokenRetry((token) => listMyMonitors({ data: { accessToken: token } }))
      .then((serverMonitors) => {
        if (serverMonitors.length > 0) {
          setMonitors(
            serverMonitors.map((m) => ({
              id: m.id,
              label: m.label,
              query: m.query,
              cadence: 'Weekly',
              lastCheckedAt: m.lastRunAt ? new Date(m.lastRunAt).toLocaleDateString() : 'Active',
            }))
          );
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(THREADS_STORAGE_KEY, JSON.stringify(threads.slice(0, 12)));
      window.localStorage.setItem(MONITORS_STORAGE_KEY, JSON.stringify(monitors.slice(0, 8)));
    } catch {
      // Ignore storage quota errors
    }
  }, [threads, monitors]);

  const activeThread = threads.find((t) => t.id === activeThreadId) || null;

  const getAccessToken = async (forceRefresh = false): Promise<string | null> => {
    if (supabase) {
      if (!forceRefresh) {
        const { data } = await supabase.auth.getSession();
        const expMs = (data.session?.expires_at ?? 0) * 1000;
        if (data.session?.access_token && (!expMs || expMs > Date.now() + 60_000)) {
          return data.session.access_token;
        }
      }
      const { data: refreshed } = await supabase.auth.refreshSession();
      if (refreshed.session?.access_token) return refreshed.session.access_token;
    }
    return tokenStorage.getAccessToken() || null;
  };

  const withTokenRetry = async <T,>(fn: (token: string) => Promise<T>): Promise<T> => {
    const token = await getAccessToken();
    if (!token) throw new Error('Please sign in to chat with your Social Media Agent.');
    try {
      return await fn(token);
    } catch (err) {
      if (err instanceof Error && /unauthorized/i.test(err.message)) {
        const fresh = await getAccessToken(true);
        if (fresh && fresh !== token) return await fn(fresh);
      }
      throw err;
    }
  };

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = 4 - attachedMedia.length;
    if (remaining <= 0) {
      toast.error('Maximum 4 media files per chat.');
      return;
    }
    const next: AttachedMedia[] = [];
    for (const file of Array.from(files).slice(0, remaining)) {
      if (file.size > 12 * 1024 * 1024) {
        toast.error(`${file.name} exceeds 12 MB.`);
        continue;
      }
      const url = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result || ''));
        r.onerror = () => reject(new Error('Read failed'));
        r.readAsDataURL(file);
      });
      if (url) next.push({ name: file.name, mimeType: file.type || 'image/png', url });
    }
    if (next.length > 0) {
      setAttachedMedia((prev) => [...prev, ...next].slice(0, 4));
      toast.success(`Attached ${next.length} file${next.length > 1 ? 's' : ''}`);
    }
  };

  const toggleHistoryLook = (url: string, title: string) => {
    setAttachedMedia((prev) => {
      if (prev.some((m) => m.url === url)) return prev.filter((m) => m.url !== url);
      if (prev.length >= 4) return prev;
      return [...prev, { name: title, mimeType: 'image/png', url }];
    });
  };

  const upsertThread = (threadId: string, updater: (t: ChatThreadItem) => ChatThreadItem) => {
    setThreads((prev) => prev.map((t) => (t.id === threadId ? updater(t) : t)));
  };

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || isChatting) return;

    const targetId = activeThread?.id || `chat-${Date.now()}`;
    const existingMessages = activeThread?.messages || [];
    const nextMessages: SocialChatMessage[] = [...existingMessages, { role: 'user', content: text }];

    if (!activeThread) {
      const created: ChatThreadItem = {
        id: targetId,
        title: text.slice(0, 46),
        messages: nextMessages,
        signals: null,
        quickReplies: [],
        cards: [],
      };
      setThreads((prev) => [created, ...prev]);
      setActiveThreadId(targetId);
    } else {
      upsertThread(targetId, (t) => ({ ...t, messages: nextMessages }));
    }
    if (!overrideText) setInput('');

    setIsChatting(true);
    try {
      const firstImage = attachedMedia.find((m) => m.mimeType.startsWith('image/'))?.url;
      const res = await withTokenRetry((token) =>
        chatWithSocialAgent({
          data: {
            accessToken: token,
            threadId: targetId,
            messages: nextMessages,
            referenceUrl: referenceUrl.trim() || undefined,
            hasMediaAttached: attachedMedia.length > 0,
            imageDataUrl: firstImage && firstImage.startsWith('data:image/') ? firstImage : undefined,
          },
        })
      );
      upsertThread(targetId, (t) => ({
        ...t,
        messages: [...nextMessages, { role: 'assistant', content: res.reply }],
        signals: res.signals,
        quickReplies: res.quickReplies,
      }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not reach Social Agent.');
    } finally {
      setIsChatting(false);
    }
  };

  const handleGenerateKit = async () => {
    if (!activeThread || activeThread.messages.length === 0 || isGeneratingKit) return;
    setIsGeneratingKit(true);
    const idemKey = `kit-${activeThread.id}-${activeThread.messages.length}-${selectedFormat}`;
    try {
      const res = await withTokenRetry((token) =>
        generateSocialPostKit({
          data: {
            accessToken: token,
            idempotencyKey: idemKey,
            messages: activeThread.messages,
            referenceUrl: referenceUrl.trim() || undefined,
            selectedFormat,
          },
        })
      );
      upsertThread(activeThread.id, (t) => ({
        ...t,
        signals: res.signals,
        cards: res.cards,
        messages: [
          ...t.messages,
          {
            role: 'assistant',
            content: `Ready! Generated ${res.cards.length} ready-to-post social asset${res.cards.length > 1 ? 's' : ''} below based on your strategy.`,
          },
        ],
      }));
      if (typeof res.totalCreditsAfter === 'number') updateCreditBalance(res.totalCreditsAfter);
      toast.success('Social kit ready!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to generate kit.');
    } finally {
      setIsGeneratingKit(false);
    }
  };

  const handleGenerateVisual = async (card: SocialPostCard) => {
    if (!activeThread) return;
    setGeneratingCardId(card.id);
    try {
      const res = await withTokenRetry((token) =>
        generateSocialVisual({ data: { accessToken: token, prompt: card.visualPrompt } })
      );
      upsertThread(activeThread.id, (t) => ({
        ...t,
        cards: t.cards.map((c) => (c.id === card.id ? { ...c, generatedImageUrl: res.imageUrl } : c)),
      }));
      if (typeof res.totalCreditsAfter === 'number') updateCreditBalance(res.totalCreditsAfter);
      toast.success('Visual rendered!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Visual generation failed.');
    } finally {
      setGeneratingCardId(null);
    }
  };

  const copyText = (text: string, key: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    toast.success('Copied to clipboard');
    window.setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleScheduleMonitor = async () => {
    if (!activeThread?.signals) return;
    const label = `${activeThread.title.slice(0, 28)} · ${activeThread.signals.region}`;
    if (monitors.some((m) => m.label === label)) {
      toast.info('Already monitoring this market weekly.');
      return;
    }
    const query = activeThread.messages.find((m) => m.role === 'user')?.content || activeThread.title;
    try {
      const saved = await withTokenRetry((token) =>
        saveMarketMonitor({
          data: {
            accessToken: token,
            label,
            query,
            region: activeThread.signals!.region,
            countryCode: activeThread.signals!.countryCode,
          },
        })
      );
      setMonitors((prev) => [
        {
          id: saved.id,
          label: saved.label,
          query: saved.query,
          cadence: 'Weekly',
          lastCheckedAt: new Date().toLocaleDateString(),
        },
        ...prev,
      ]);
      toast.success(`Scheduled weekly monitoring for ${activeThread.signals.region}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save monitor.');
    }
  };

  const handleToggleApprove = (cardId: string) => {
    if (!activeThread) return;
    upsertThread(activeThread.id, (t) => {
      const current = t.approvedCardIds || [];
      const exists = current.includes(cardId);
      return {
        ...t,
        approvedCardIds: exists ? current.filter((id) => id !== cardId) : [...current, cardId],
      };
    });
    toast.success('Action status updated');
  };

  const primaryImage = attachedMedia.find((m) => m.mimeType.startsWith('image/'))?.url || '';
  const primaryVideo = attachedMedia.find((m) => m.mimeType.startsWith('video/'))?.url || '';

  return (
    <div className="mx-auto flex h-[calc(100vh-5.5rem)] max-w-6xl gap-4">
      {/* Compact Thread History Sidebar */}
      <aside className="hidden w-56 shrink-0 flex-col rounded-2xl border border-zinc-200 bg-white p-3 md:flex">
        <button
          type="button"
          onClick={() => setActiveThreadId(null)}
          className="mb-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
        >
          <Plus size={14} /> New Social Chat
        </button>
        <div className="flex-1 space-y-1 overflow-y-auto">
          {threads.length === 0 ? (
            <p className="px-2 py-4 text-[11px] text-zinc-400">Your social strategy chats appear here.</p>
          ) : (
            threads.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveThreadId(t.id)}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                  t.id === activeThread?.id
                    ? 'bg-zinc-100 font-semibold text-zinc-900'
                    : 'text-zinc-600 hover:bg-zinc-50'
                }`}
              >
                <MessageSquare size={12} className="shrink-0" />
                <span className="truncate">{t.title}</span>
              </button>
            ))
          )}
        </div>

        {/* Scheduled Monitoring List */}
        <div className="mt-3 border-t border-zinc-100 pt-3">
          <p className="mb-1.5 flex items-center gap-1 px-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            <Clock size={10} /> Scheduled Monitors
          </p>
          {monitors.length === 0 ? (
            <p className="px-1 text-[11px] text-zinc-400">Schedule a market watch from any chat.</p>
          ) : (
            <div className="space-y-1">
              {monitors.map((mon) => (
                <button
                  key={mon.id}
                  type="button"
                  onClick={() => {
                    setActiveThreadId(null);
                    void handleSend(`Run fresh weekly monitor check: ${mon.query}`);
                  }}
                  className="flex w-full items-center justify-between gap-1 rounded-lg px-2 py-1.5 text-left text-[11px] text-zinc-700 hover:bg-zinc-50"
                  title="Run fresh check now"
                >
                  <span className="truncate">{mon.label}</span>
                  <span className="shrink-0 rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-medium text-emerald-700">
                    {mon.cadence}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* Main Muse / Grok Conversational Workspace */}
      <section className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 px-5 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-zinc-900 text-white">
              <Sparkles size={15} />
            </span>
            <div>
              <h1 className="text-sm font-semibold text-zinc-900">Market Engine AI Agent</h1>
              <p className="text-[11px] text-zinc-500">
                Autonomous research, trend &amp; competitor intelligence · Chat free (0 Cr) · Kit ({SOCIAL_KIT_CREDIT_COST} Cr)
              </p>
            </div>
          </div>

          <select
            aria-label="Output format"
            value={selectedFormat}
            onChange={(e) => setSelectedFormat(e.target.value as SocialFormat)}
            className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-800"
          >
            <option value="full_pack">Full Instagram Pack</option>
            <option value="ad_photo">Instagram Post (4:5)</option>
            <option value="carousel">Carousel (4:5)</option>
            <option value="story">Instagram Story (9:16)</option>
            <option value="reels">15s Reel (9:16)</option>
          </select>
        </div>

        {/* Chat Stream */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
          {!activeThread ? (
            <div className="mx-auto flex max-w-xl flex-col items-center py-10 text-center">
              <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-zinc-900 text-white">
                <TrendingUp size={20} />
              </span>
              <h2 className="text-xl font-semibold text-zinc-900">What are we promoting on social?</h2>
              <p className="mt-1.5 text-xs text-zinc-500">
                Share your garment idea, city, or reference link. I’ll analyze live viral trends, guide your growth hook, and build ready-to-post Instagram assets.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void handleSend(prompt)}
                    className="rounded-full border border-zinc-200 bg-zinc-50 px-3.5 py-1.5 text-xs text-zinc-700 transition hover:border-zinc-900 hover:bg-white"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {activeThread.messages.map((msg, idx) => (
                <div
                  key={`${msg.role}-${idx}`}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-zinc-900 text-white'
                        : 'border border-zinc-200 bg-zinc-50 text-zinc-800'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}

              {/* Compact Market Engine Summary + Optional 6-Pillar Breakdown */}
              {activeThread.signals && (
                <div className="space-y-2.5 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3.5 text-[11px]">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-zinc-900">
                    <button
                      type="button"
                      onClick={() => setShowIntelligenceDetails((v) => !v)}
                      className="flex items-center gap-1.5 text-left hover:underline"
                    >
                      <TrendingUp size={13} />
                      Market Engine · {activeThread.signals.region} ({activeThread.signals.countryCode}) ·{' '}
                      <span className="font-normal text-zinc-500">
                        {showIntelligenceDetails ? 'Hide 6-pillar breakdown' : 'View 6-pillar breakdown'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleScheduleMonitor()}
                      className="inline-flex items-center gap-1 rounded-full border border-zinc-300 bg-white px-2.5 py-0.5 text-[10px] font-medium text-zinc-800 hover:border-zinc-900"
                    >
                      <Clock size={10} /> Schedule Weekly Monitor
                    </button>
                  </div>
                  <p className="text-[10px] text-zinc-500">
                    Evidence: {activeThread.signals.sourceSummary}
                  </p>

                  {showIntelligenceDetails && (
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      <div className="rounded-lg bg-white p-2.5 text-zinc-700">
                        <strong className="mb-0.5 flex items-center gap-1 text-zinc-900">
                          <Globe2 size={11} /> Market Research
                        </strong>
                        {activeThread.signals.pillars.marketResearch}
                      </div>
                      <div className="rounded-lg bg-white p-2.5 text-zinc-700">
                        <strong className="mb-0.5 flex items-center gap-1 text-zinc-900">
                          <TrendingUp size={11} /> Trend Intelligence
                        </strong>
                        {activeThread.signals.pillars.trendIntelligence}
                      </div>
                      <div className="rounded-lg bg-white p-2.5 text-zinc-700">
                        <strong className="mb-0.5 flex items-center gap-1 text-zinc-900">
                          <Search size={11} /> Competitor Analysis
                        </strong>
                        {activeThread.signals.pillars.competitorAnalysis}
                      </div>
                      <div className="rounded-lg bg-white p-2.5 text-zinc-700">
                        <strong className="mb-0.5 flex items-center gap-1 text-zinc-900">
                          <Users size={11} /> Consumer Intelligence
                        </strong>
                        {activeThread.signals.pillars.consumerIntelligence}
                      </div>
                      <div className="rounded-lg bg-white p-2.5 text-zinc-700">
                        <strong className="mb-0.5 flex items-center gap-1 text-zinc-900">
                          <Megaphone size={11} /> Marketing Strategy
                        </strong>
                        {activeThread.signals.pillars.marketingStrategy}
                      </div>
                      <div className="rounded-lg bg-white p-2.5 text-zinc-700">
                        <strong className="mb-0.5 flex items-center gap-1 text-zinc-900">
                          <BarChart3 size={11} /> Business Analytics
                        </strong>
                        {activeThread.signals.pillars.businessAnalytics}
                      </div>
                    </div>
                  )}

                  {activeThread.quickReplies.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {activeThread.quickReplies.map((qr) => (
                        <button
                          key={qr}
                          type="button"
                          onClick={() => void handleSend(qr)}
                          className="rounded-full border border-zinc-300 bg-white px-3 py-1 text-[11px] font-medium text-zinc-800 hover:border-zinc-900"
                        >
                          {qr}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Ready-to-Post Output Cards */}
              {activeThread.cards.length > 0 && (
                <div className="space-y-4 pt-2">
                  {activeThread.cards.map((card) => {
                    const previewSrc = card.generatedImageUrl || primaryImage;
                    const fullCopy = `${card.caption}\n\n${card.hashtags.join(' ')}\n\n${card.cta}`;
                    return (
                      <div
                        key={card.id}
                        className="grid gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm md:grid-cols-12"
                      >
                        <div className="space-y-2 md:col-span-5">
                          <div className="overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100">
                            {previewSrc ? (
                              <img
                                src={previewSrc}
                                alt={card.title}
                                className="aspect-[4/5] w-full object-cover"
                              />
                            ) : primaryVideo ? (
                              <video
                                src={primaryVideo}
                                controls
                                playsInline
                                className="aspect-[4/5] w-full bg-black object-cover"
                              />
                            ) : (
                              <div className="flex aspect-[4/5] items-center justify-center p-4 text-center text-[11px] text-zinc-400">
                                Attach media or click Generate Visual ({SOCIAL_VISUAL_CREDIT_COST} Cr)
                              </div>
                            )}
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={generatingCardId === card.id}
                              onClick={() => void handleGenerateVisual(card)}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                            >
                              {generatingCardId === card.id ? (
                                <Loader2 size={12} className="animate-spin" />
                              ) : (
                                <ImageIcon size={12} />
                              )}
                              Generate Visual ({SOCIAL_VISUAL_CREDIT_COST} Cr)
                            </button>
                            {previewSrc && (
                              <a
                                href={previewSrc}
                                download={`${card.id}.png`}
                                className="inline-flex items-center justify-center rounded-lg border border-zinc-300 px-2.5 py-1.5 text-zinc-700 hover:bg-zinc-50"
                                title="Download"
                              >
                                <Download size={13} />
                              </a>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col justify-between space-y-3 text-xs md:col-span-7">
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-800">
                                <Instagram size={11} /> {card.formatLabel}
                              </span>
                              <span className="text-[11px] text-zinc-500">{card.whenToPost}</span>
                            </div>
                            <h4 className="text-sm font-semibold text-zinc-900">{card.title}</h4>
                            <p className="text-zinc-700">
                              <strong>Hook:</strong> {card.hook}
                            </p>
                            {card.scriptOrSlides && (
                              <ul className="space-y-1 rounded-lg bg-zinc-50 p-2.5 text-[11px] text-zinc-700">
                                {card.scriptOrSlides.map((line) => (
                                  <li key={line}>• {line}</li>
                                ))}
                              </ul>
                            )}
                            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 whitespace-pre-line text-zinc-800">
                              {card.caption}
                              <p className="mt-2 font-medium text-blue-700">{card.hashtags.join(' ')}</p>
                            </div>
                            <p className="text-[11px] text-zinc-500">
                              <strong>Where:</strong> {card.whereToPost} · <strong>CTA:</strong> {card.cta}
                            </p>
                          </div>

                          <div className="flex flex-wrap justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleApprove(card.id)}
                              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                (activeThread.approvedCardIds || []).includes(card.id)
                                  ? 'bg-emerald-700 text-white'
                                  : 'border border-zinc-300 text-zinc-800 hover:bg-zinc-50'
                              }`}
                            >
                              <CheckCircle2 size={13} />
                              {(activeThread.approvedCardIds || []).includes(card.id)
                                ? 'Approved Action'
                                : 'Approve Action'}
                            </button>
                            <button
                              type="button"
                              onClick={() => copyText(fullCopy, card.id)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
                            >
                              {copiedKey === card.id ? <Check size={13} /> : <Copy size={13} />}
                              Copy Caption &amp; Hashtags
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* Optional Attachment Drawer */}
        {showAttachDrawer && (
          <div className="space-y-2.5 border-t border-zinc-100 bg-zinc-50 px-5 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 font-medium text-zinc-800 hover:bg-zinc-100">
                <Upload size={13} /> Upload Image / Video
                <input
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp,video/mp4,video/quicktime,video/webm"
                  onChange={(e) => {
                    void handleUploadFiles(e.target.files);
                    e.currentTarget.value = '';
                  }}
                  className="sr-only"
                />
              </label>
              <div className="flex flex-1 items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5">
                <Link2 size={13} className="text-zinc-400" />
                <input
                  type="url"
                  value={referenceUrl}
                  onChange={(e) => setReferenceUrl(e.target.value)}
                  placeholder="Optional reference URL (e.g., https://instagram.com/brand)"
                  className="w-full bg-transparent text-xs focus:outline-none"
                />
              </div>
            </div>
            {historyItems.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <span className="shrink-0 text-[11px] text-zinc-500">Studio Looks:</span>
                {historyItems.slice(0, 8).map((item) => {
                  const picked = attachedMedia.some((m) => m.url === item.renderImage);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleHistoryLook(item.renderImage, item.title)}
                      className={`h-10 w-10 shrink-0 overflow-hidden rounded-lg border ${
                        picked ? 'border-zinc-900 ring-2 ring-zinc-900/20' : 'border-zinc-200'
                      }`}
                    >
                      <img src={item.renderImage} alt={item.title} className="h-full w-full object-cover" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Attached Media Chips */}
        {attachedMedia.length > 0 && (
          <div className="flex flex-wrap gap-2 border-t border-zinc-100 px-5 py-2">
            {attachedMedia.map((m, idx) => (
              <span
                key={`${m.name}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] text-zinc-800"
              >
                {m.name}
                <button
                  type="button"
                  onClick={() => setAttachedMedia((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label={`Remove ${m.name}`}
                >
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Bottom Muse/Grok Prompt Composer */}
        <div className="flex flex-wrap items-center gap-2 border-t border-zinc-100 px-4 py-3">
          <button
            type="button"
            onClick={() => setShowAttachDrawer((v) => !v)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-200 text-zinc-700 hover:bg-zinc-50"
            title="Attach media or reference link"
          >
            <Plus size={16} />
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder="Share your idea, ask for viral hooks, or refine your audience..."
            className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs focus:border-zinc-900 focus:bg-white focus:outline-none"
          />
          <button
            type="button"
            disabled={isChatting || !input.trim()}
            onClick={() => void handleSend()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {isChatting ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
            Send (0 Cr)
          </button>
          {activeThread && activeThread.messages.length > 0 && (
            <button
              type="button"
              disabled={isGeneratingKit || isChatting}
              onClick={() => void handleGenerateKit()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {isGeneratingKit ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
              Generate Kit ({SOCIAL_KIT_CREDIT_COST} Cr)
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
