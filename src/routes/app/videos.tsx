import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Film,
  Layers,
  Loader2,
  Music,
  Pause,
  Play,
  Plus,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Volume2,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../stores/useAuthStore';
import {
  filterCreationsForUser,
  syncUserCreationsFromServer,
  useCatalogHistoryStore,
} from '../../stores/useCatalogHistoryStore';
import {
  createVideoReelJob,
  listMyVideoReelJobs,
  VIDEO_REEL_CREDIT_COST,
  type ReelEditorConfig,
  type ReelSceneItem,
  type VideoRenderJob,
} from '../../lib/server/video-pipeline';
import {
  generateProductMotionVideoServerFn,
  pollProductMotionVideoServerFn,
  type MotionAspectRatio,
  type MotionDurationSec,
  type MotionPresetId,
} from '../../lib/server/video-motion';

const MOTION_PRESET_OPTIONS: Array<{
  id: MotionPresetId;
  label: string;
  provider: string;
  credits5s: number;
  credits10s: number;
}> = [
  { id: 'turntable_360', label: '360° Product Orbit', provider: 'Luma Ray 2', credits5s: 8, credits10s: 15 },
  { id: 'editorial_walk', label: 'On-Model Runway Walk', provider: 'Kling Pro', credits5s: 10, credits10s: 18 },
  { id: 'dolly_zoom', label: 'Slow Dolly Reveal', provider: 'Runway Gen-4 Turbo', credits5s: 6, credits10s: 11 },
  { id: 'fabric_breeze', label: 'Fabric Breeze & Drape', provider: 'Kling Pro', credits5s: 10, credits10s: 18 },
  { id: 'macro_sparkle', label: 'Macro Light Sweep', provider: 'Luma Ray 2', credits5s: 8, credits10s: 15 },
];

export const Route = createFileRoute('/app/videos')({ component: VideoStudio });

type EditorTab = 'scenes' | 'audio' | 'captions' | 'filters';

const VOICE_OPTIONS = [
  { id: 'default', label: 'Aria — Luxury Editorial (English)' },
  { id: '21m00Tcm4TlvDq8ikWAM', label: 'Rachel — Warm Conversational' },
  { id: 'AZnzlk1XvdvUeBnXmlld', label: 'Domi — High-Energy Reels Hook' },
];

const MUSIC_TRACKS: Array<{ id: ReelEditorConfig['musicTrack']; label: string }> = [
  { id: 'minimal_luxury', label: 'Minimal Luxury Synth' },
  { id: 'runway_beat', label: 'Runway Editorial Beat' },
  { id: 'lofi_chic', label: 'Lo-Fi Studio Chic' },
  { id: 'none', label: 'No Background Music' },
];

const FILTER_PRESETS: Array<{
  id: ReelEditorConfig['filterPreset'];
  label: string;
  cssFilter: string;
}> = [
  { id: 'none', label: 'Original', cssFilter: 'none' },
  { id: 'editorial_warm', label: 'Editorial Warm', cssFilter: 'sepia(0.18) saturate(1.15) contrast(1.04)' },
  { id: 'milan_crisp', label: 'Milan Crisp', cssFilter: 'contrast(1.12) saturate(1.05) brightness(1.03)' },
  { id: 'noir', label: 'Noir Contrast', cssFilter: 'grayscale(1) contrast(1.22)' },
  { id: 'golden_hour', label: 'Golden Hour', cssFilter: 'sepia(0.28) brightness(1.06) saturate(1.25)' },
];

const DEFAULT_FALLBACK_IMG =
  'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=900&q=85';

export function VideoStudio() {
  const userId = useAuthStore((s) => s.user?.id);
  const updateCreditBalance = useAuthStore((s) => s.updateCreditBalance);
  const rawHistoryItems = useCatalogHistoryStore((s) => s.items);
  const historyItems = useMemo(
    () => filterCreationsForUser(rawHistoryItems, userId).filter((i) => Boolean(i.renderImage)),
    [rawHistoryItems, userId]
  );

  // Editor state
  const [activeTab, setActiveTab] = useState<EditorTab>('scenes');
  const [scenes, setScenes] = useState<ReelSceneItem[]>([
    { id: 'scene-1', imageUrl: DEFAULT_FALLBACK_IMG, durationSec: 5, transition: 'zoomIn' },
    { id: 'scene-2', imageUrl: DEFAULT_FALLBACK_IMG, durationSec: 5, transition: 'fade' },
    { id: 'scene-3', imageUrl: DEFAULT_FALLBACK_IMG, durationSec: 5, transition: 'slideLeft' },
  ]);
  const [selectedSceneIdx, setSelectedSceneIdx] = useState(0);
  const [hasCustomizedScenes, setHasCustomizedScenes] = useState(false);

  const [voiceId, setVoiceId] = useState('default');
  const [voiceoverVolume, setVoiceoverVolume] = useState(90);
  const [musicTrack, setMusicTrack] = useState<ReelEditorConfig['musicTrack']>('minimal_luxury');
  const [musicVolume, setMusicVolume] = useState(35);

  const [captionsEnabled, setCaptionsEnabled] = useState(true);
  const [captionStyle, setCaptionStyle] = useState<ReelEditorConfig['captionStyle']>('bold_pill');
  const [captionPosition, setCaptionPosition] =
    useState<ReelEditorConfig['captionPosition']>('bottom');
  const [script, setScript] = useState(
    'Wait until you see how this garment drapes in motion. Tailored silhouette, true-to-life studio color — tap to shop the drop.'
  );

  const [filterPreset, setFilterPreset] = useState<ReelEditorConfig['filterPreset']>('editorial_warm');
  const [ctaText, setCtaText] = useState('Shop the Drop →');

  // Stage playback simulation
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [playheadSec, setPlayheadSec] = useState(0);

  // Render jobs
  const [isGenerating, setIsGenerating] = useState(false);
  const [jobs, setJobs] = useState<VideoRenderJob[]>([]);
  const [activeRenderedJob, setActiveRenderedJob] = useState<VideoRenderJob | null>(null);
  const [isLoadingJobs, setIsLoadingJobs] = useState(true);

  // Real AI Motion Video (fal.ai routing)
  const [motionPresetId, setMotionPresetId] = useState<MotionPresetId>('turntable_360');
  const [motionAspectRatio, setMotionAspectRatio] = useState<MotionAspectRatio>('9:16');
  const [motionDurationSec, setMotionDurationSec] = useState<MotionDurationSec>(5);
  const [motionDirection, setMotionDirection] = useState('');
  const [isSubmittingMotion, setIsSubmittingMotion] = useState(false);
  const [lastMotionJob, setLastMotionJob] = useState<{
    jobId: string;
    requestId: string | null;
    statusUrl: string | null;
    responseUrl: string | null;
    status: string;
    videoUrl: string | null;
    provider: string;
    aspectRatio: string;
    durationSec: number;
  } | null>(null);

  const totalDurationSec = useMemo(
    () => scenes.reduce((sum, s) => sum + s.durationSec, 0),
    [scenes]
  );

  useEffect(() => {
    void syncUserCreationsFromServer();
  }, [userId]);

  useEffect(() => {
    if (!hasCustomizedScenes && historyItems.length > 0) {
      setScenes((prev) =>
        prev.map((sc, idx) => ({
          ...sc,
          imageUrl: historyItems[idx % historyItems.length].renderImage,
        }))
      );
    }
  }, [hasCustomizedScenes, historyItems]);

  useEffect(() => {
    let active = true;
    async function loadJobs() {
      setIsLoadingJobs(true);
      try {
        if (!supabase) return;
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) return;
        const res = await listMyVideoReelJobs({ data: { accessToken: token } });
        if (!active) return;
        setJobs(res.jobs);
        if (res.jobs[0]) setActiveRenderedJob(res.jobs[0]);
      } catch {
        // Safe preview fallback
      } finally {
        if (active) setIsLoadingJobs(false);
      }
    }
    void loadJobs();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isPlayingPreview) return;
    const timer = window.setInterval(() => {
      setPlayheadSec((prev) => {
        const next = prev + 0.25;
        return next >= totalDurationSec ? 0 : next;
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, [isPlayingPreview, totalDurationSec]);

  // Determine which scene is active at playheadSec
  const activeStageSceneIndex = useMemo(() => {
    if (!isPlayingPreview) return Math.min(selectedSceneIdx, scenes.length - 1);
    let acc = 0;
    for (let i = 0; i < scenes.length; i++) {
      acc += scenes[i].durationSec;
      if (playheadSec < acc) return i;
    }
    return 0;
  }, [isPlayingPreview, playheadSec, scenes, selectedSceneIdx]);

  const activeStageScene = scenes[activeStageSceneIndex] || scenes[0];
  const activeFilterCss =
    FILTER_PRESETS.find((f) => f.id === filterPreset)?.cssFilter || 'none';

  const handleAssignImageToScene = (imageUrl: string) => {
    setHasCustomizedScenes(true);
    setScenes((prev) =>
      prev.map((sc, idx) => (idx === selectedSceneIdx ? { ...sc, imageUrl } : sc))
    );
  };

  const handleAddScene = () => {
    if (scenes.length >= 4) {
      toast.error('Maximum 4 scenes per 15–20s Reel.');
      return;
    }
    setHasCustomizedScenes(true);
    const fallbackUrl =
      historyItems[scenes.length % Math.max(1, historyItems.length)]?.renderImage ||
      DEFAULT_FALLBACK_IMG;
    const nextIdx = scenes.length;
    setScenes((prev) => [
      ...prev,
      {
        id: `scene-${Date.now().toString(36)}`,
        imageUrl: fallbackUrl,
        durationSec: 5,
        transition: 'fade',
      },
    ]);
    setSelectedSceneIdx(nextIdx);
  };

  const handleRemoveScene = (idx: number) => {
    if (scenes.length <= 1) {
      toast.error('At least 1 scene is required.');
      return;
    }
    setHasCustomizedScenes(true);
    setScenes((prev) => prev.filter((_, i) => i !== idx));
    setSelectedSceneIdx(0);
  };

  const handleGenerateReel = async () => {
    if (!script.trim() || !scenes[0]?.imageUrl) {
      toast.error('Provide at least 1 scene and a voiceover script.');
      return;
    }
    if (!supabase) {
      toast.error('Please sign in to export a video reel.');
      return;
    }
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      toast.error('Session expired. Please sign in again.');
      return;
    }

    setIsGenerating(true);
    try {
      const editorConfig: ReelEditorConfig = {
        scenes,
        filterPreset,
        musicTrack,
        voiceoverVolume,
        musicVolume,
        captionsEnabled,
        captionStyle,
        captionPosition,
        ctaText: ctaText.trim(),
      };

      const res = await createVideoReelJob({
        data: {
          accessToken: token,
          sourceImageUrl: scenes[0].imageUrl,
          script: script.trim(),
          voiceId,
          editorConfig,
        },
      });
      setJobs((prev) => [res.job, ...prev]);
      setActiveRenderedJob(res.job);
      if (typeof res.totalCreditsAfter === 'number') {
        updateCreditBalance(res.totalCreditsAfter);
      }
      if (res.job.status === 'failed') {
        toast.error(
          `Render failed (${res.job.errorMessage}). ${VIDEO_REEL_CREDIT_COST} Cr automatically refunded.`
        );
      } else {
        toast.success(`9:16 Reel exported! (${VIDEO_REEL_CREDIT_COST} Cr)`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to export video reel.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateMotionClip = async () => {
    const sourceUrl = activeStageScene?.imageUrl;
    if (!sourceUrl) {
      toast.error('Select a scene image first.');
      return;
    }
    if (!supabase) {
      toast.error('Please sign in to generate AI motion video.');
      return;
    }
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      toast.error('Session expired. Please sign in again.');
      return;
    }
    setIsSubmittingMotion(true);
    try {
      const res = await generateProductMotionVideoServerFn({
        data: {
          accessToken: token,
          sourceImageUrl: sourceUrl,
          presetId: motionPresetId,
          aspectRatio: motionAspectRatio,
          durationSec: motionDurationSec,
          customDirection: motionDirection.trim(),
        },
      });
      if (!res.ok) {
        toast.error(res.error || 'Could not queue AI motion video.');
        return;
      }
      if (typeof res.totalCreditsAfter === 'number') {
        updateCreditBalance(res.totalCreditsAfter);
      }
      setLastMotionJob({
        jobId: res.jobId,
        requestId: res.requestId,
        statusUrl: res.statusUrl,
        responseUrl: res.responseUrl,
        status: 'IN_QUEUE',
        videoUrl: null,
        provider: res.pricing.providerLabel,
        aspectRatio: res.aspectRatio,
        durationSec: res.durationSec,
      });
      toast.success(
        `AI Motion clip queued via ${res.pricing.providerLabel} (${res.durationSec}s, ${res.aspectRatio}).`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to queue AI motion video.');
    } finally {
      setIsSubmittingMotion(false);
    }
  };

  // Poll active fal.ai motion job until COMPLETED or FAILED
  const motionStatusUrl = lastMotionJob?.statusUrl ?? null;
  const motionResponseUrl = lastMotionJob?.responseUrl ?? null;
  const motionVideoUrl = lastMotionJob?.videoUrl ?? null;
  const motionStatus = lastMotionJob?.status ?? null;

  useEffect(() => {
    if (!motionStatusUrl || motionVideoUrl || motionStatus === 'FAILED') {
      return;
    }
    let cancelled = false;
    let attempts = 0;

    const timer = window.setInterval(() => {
      attempts += 1;
      if (attempts > 40 || cancelled) {
        window.clearInterval(timer);
        return;
      }
      void (async () => {
        if (!supabase) return;
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token || cancelled) return;

        const poll = await pollProductMotionVideoServerFn({
          data: {
            accessToken: token,
            statusUrl: motionStatusUrl,
            responseUrl: motionResponseUrl || undefined,
          },
        });
        if (cancelled) return;
        if (!poll.ok) {
          setLastMotionJob((prev) => (prev ? { ...prev, status: 'FAILED' } : prev));
          window.clearInterval(timer);
          return;
        }
        if (poll.status === 'COMPLETED' && poll.videoUrl) {
          setLastMotionJob((prev) =>
            prev ? { ...prev, status: 'COMPLETED', videoUrl: poll.videoUrl } : prev
          );
          toast.success('AI Motion video ready! Preview & download below.');
          window.clearInterval(timer);
        } else {
          setLastMotionJob((prev) => (prev ? { ...prev, status: poll.status } : prev));
        }
      })();
    }, 4000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [motionStatusUrl, motionResponseUrl, motionVideoUrl, motionStatus]);

  // Current caption snippet for live stage preview
  const words = script.trim().split(/\s+/).filter(Boolean);
  const wordWindowStart = isPlayingPreview
    ? Math.floor((playheadSec / Math.max(1, totalDurationSec)) * Math.max(1, words.length - 5))
    : 0;
  const liveCaptionSnippet = words.slice(wordWindowStart, wordWindowStart + 6).join(' ');

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      {/* Studio Top Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            STUDIO / INSTAGRAM-GRADE REELS EDITOR
          </p>
          <h1 className="mt-1 font-serif text-3xl font-normal tracking-tight text-zinc-900">
            Video &amp; Reels Studio
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Multi-scene timeline, transitions, color grades, ElevenLabs voiceover mix &amp; animated captions ({VIDEO_REEL_CREDIT_COST} Cr / Export).
          </p>
        </div>

        <button
          type="button"
          disabled={isGenerating}
          onClick={() => void handleGenerateReel()}
          className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50"
        >
          {isGenerating ? (
            <>
              <Loader2 size={14} className="animate-spin" /> Rendering {totalDurationSec}s Reel...
            </>
          ) : (
            <>
              <Sparkles size={14} /> Export 9:16 Reel ({VIDEO_REEL_CREDIT_COST} Cr)
            </>
          )}
        </button>
      </div>

      {/* Real AI Motion Product Videography (fal.ai) */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
              AI PRODUCT MOTION · FAL.AI GATEWAY
            </p>
            <h2 className="mt-1 text-base font-semibold text-zinc-900">
              Image-to-Video Motion Generator
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Turns the active scene image into real motion video routed to Luma Ray 2, Kling Pro, or Runway Gen-4 Turbo.
            </p>
          </div>
          {(() => {
            const activeMeta =
              MOTION_PRESET_OPTIONS.find((p) => p.id === motionPresetId) || MOTION_PRESET_OPTIONS[0];
            const credits = motionDurationSec === 10 ? activeMeta.credits10s : activeMeta.credits5s;
            return (
              <button
                type="button"
                disabled={isSubmittingMotion}
                onClick={() => void handleGenerateMotionClip()}
                className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50"
              >
                {isSubmittingMotion ? (
                  <>
                    <Loader2 size={14} className="animate-spin" /> Queuing…
                  </>
                ) : (
                  <>
                    <Film size={14} /> Generate Motion ({credits} Cr)
                  </>
                )}
              </button>
            );
          })()}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-zinc-600">
              Motion Preset
            </label>
            <select
              value={motionPresetId}
              onChange={(e) => setMotionPresetId(e.target.value as MotionPresetId)}
              className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs text-zinc-900 outline-none focus:border-zinc-900"
            >
              {MOTION_PRESET_OPTIONS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({p.provider})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-zinc-600">
              Aspect Ratio
            </label>
            <select
              value={motionAspectRatio}
              onChange={(e) => setMotionAspectRatio(e.target.value as MotionAspectRatio)}
              className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs text-zinc-900 outline-none focus:border-zinc-900"
            >
              <option value="9:16">9:16 (Reels / Shorts)</option>
              <option value="4:5">4:5 (Instagram / Meta Feed)</option>
              <option value="1:1">1:1 (Marketplace PDP)</option>
              <option value="16:9">16:9 (Website Banner / YouTube)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-zinc-600">
              Duration
            </label>
            <select
              value={motionDurationSec}
              onChange={(e) => setMotionDurationSec(Number(e.target.value) as MotionDurationSec)}
              className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs text-zinc-900 outline-none focus:border-zinc-900"
            >
              <option value={5}>5 seconds</option>
              <option value={10}>10 seconds</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-zinc-600">
              Optional Camera Note
            </label>
            <input
              type="text"
              value={motionDirection}
              onChange={(e) => setMotionDirection(e.target.value)}
              placeholder="e.g., slow smooth tilt up"
              className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs text-zinc-900 outline-none focus:border-zinc-900"
            />
          </div>
        </div>

        {lastMotionJob && (
          <div className="mt-3 space-y-2.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-[11px] text-zinc-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <strong>{lastMotionJob.jobId}</strong> · {lastMotionJob.provider} ({lastMotionJob.durationSec}s · {lastMotionJob.aspectRatio})
                {lastMotionJob.requestId ? ` · ID: ${lastMotionJob.requestId}` : ''}
              </div>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-semibold uppercase ${
                  lastMotionJob.status === 'COMPLETED'
                    ? 'bg-emerald-100 text-emerald-800'
                    : lastMotionJob.status === 'FAILED'
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-amber-100 text-amber-800'
                }`}
              >
                {lastMotionJob.status}
              </span>
            </div>
            {lastMotionJob.videoUrl && (
              <div className="space-y-2">
                <video
                  src={lastMotionJob.videoUrl}
                  controls
                  playsInline
                  className="max-h-72 w-full rounded-lg border border-zinc-200 bg-black object-contain"
                />
                <a
                  href={lastMotionJob.videoUrl}
                  download={`atelier-motion-${lastMotionJob.jobId}.mp4`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-zinc-800"
                >
                  <Download size={12} /> Download MP4
                </a>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3-Pane Instagram-Style Editor Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* LEFT PANE: Tool Tabs & Inspector */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-5">
          {/* Instagram Editor Tool Tabs */}
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-zinc-100 p-1 text-xs">
            {(
              [
                ['scenes', 'Scenes', Layers],
                ['audio', 'Audio', Music],
                ['captions', 'Captions', Type],
                ['filters', 'Filters', Sliders],
              ] as Array<[EditorTab, string, typeof Layers]>
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-medium transition ${
                  activeTab === key
                    ? 'bg-white text-zinc-900 shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                <Icon size={13} /> {label}
              </button>
            ))}
          </div>

          {/* TAB 1: SCENES & GENERATION HISTORY */}
          {activeTab === 'scenes' && (
            <div className="mt-5 space-y-4">
              <div className="flex items-center justify-between">
                <strong className="text-xs uppercase tracking-wider text-zinc-500">
                  Editing Scene {selectedSceneIdx + 1} of {scenes.length}
                </strong>
                <button
                  type="button"
                  onClick={handleAddScene}
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-300 px-2.5 py-1 text-[11px] font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  <Plus size={12} /> Add Scene
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600">
                    Duration (sec)
                  </label>
                  <select
                    value={activeStageScene?.durationSec ?? 5}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setScenes((prev) =>
                        prev.map((sc, i) =>
                          i === selectedSceneIdx ? { ...sc, durationSec: val } : sc
                        )
                      );
                    }}
                    className="mt-1 w-full rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value={3}>3 seconds</option>
                    <option value={5}>5 seconds</option>
                    <option value={7}>7 seconds</option>
                    <option value={10}>10 seconds</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-600">
                    Motion / Transition
                  </label>
                  <select
                    value={activeStageScene?.transition ?? 'zoomIn'}
                    onChange={(e) => {
                      const val = e.target.value as ReelSceneItem['transition'];
                      setScenes((prev) =>
                        prev.map((sc, i) =>
                          i === selectedSceneIdx ? { ...sc, transition: val } : sc
                        )
                      );
                    }}
                    className="mt-1 w-full rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value="zoomIn">Slow Zoom In</option>
                    <option value="fade">Crossfade</option>
                    <option value="slideLeft">Pan / Slide Left</option>
                    <option value="cut">Hard Cut</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-medium text-zinc-600">
                    Pick Look from Image Generation History ({historyItems.length})
                  </label>
                  {scenes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveScene(selectedSceneIdx)}
                      className="inline-flex items-center gap-1 text-[11px] text-rose-600 hover:underline"
                    >
                      <Trash2 size={11} /> Remove Scene
                    </button>
                  )}
                </div>

                {historyItems.length > 0 ? (
                  <div className="mt-2 grid max-h-48 grid-cols-4 gap-2 overflow-y-auto pr-1">
                    {historyItems.slice(0, 16).map((item) => {
                      const isAssigned = activeStageScene?.imageUrl === item.renderImage;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleAssignImageToScene(item.renderImage)}
                          className={`overflow-hidden rounded-lg border text-left transition ${
                            isAssigned
                              ? 'border-zinc-900 ring-2 ring-zinc-900/20'
                              : 'border-zinc-200 hover:border-zinc-400'
                          }`}
                          title={item.title}
                        >
                          <img
                            src={item.renderImage}
                            alt={item.title}
                            className="h-16 w-full object-cover"
                          />
                          <div className="truncate px-1 py-0.5 text-[9px] text-zinc-700">
                            {item.title}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-2 rounded-lg bg-zinc-50 p-3 text-[11px] text-zinc-500">
                    Generate shoots in Creation Engine to pick them here, or paste an image URL below.
                  </p>
                )}

                <input
                  value={activeStageScene?.imageUrl || ''}
                  onChange={(e) => handleAssignImageToScene(e.target.value)}
                  placeholder="https://... custom scene image URL"
                  className="mt-2 w-full rounded-lg border border-zinc-300 px-3 py-1.5 text-xs"
                />
              </div>
            </div>
          )}

          {/* TAB 2: AUDIO MIXER */}
          {activeTab === 'audio' && (
            <div className="mt-5 space-y-4">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-700">
                  <Volume2 size={13} /> ElevenLabs Voiceover Talent
                </label>
                <select
                  value={voiceId}
                  onChange={(e) => setVoiceId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                >
                  {VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-zinc-700">Voiceover Volume</span>
                  <span className="text-zinc-500">{voiceoverVolume}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={voiceoverVolume}
                  onChange={(e) => setVoiceoverVolume(Number(e.target.value))}
                  className="mt-1 w-full accent-zinc-900"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-700">
                  <Music size={13} /> Background Music Track
                </label>
                <select
                  value={musicTrack}
                  onChange={(e) => setMusicTrack(e.target.value as ReelEditorConfig['musicTrack'])}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                >
                  {MUSIC_TRACKS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-zinc-700">Music Volume</span>
                  <span className="text-zinc-500">{musicVolume}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={musicVolume}
                  onChange={(e) => setMusicVolume(Number(e.target.value))}
                  className="mt-1 w-full accent-zinc-900"
                />
              </div>
            </div>
          )}

          {/* TAB 3: CAPTIONS & SCRIPT */}
          {activeTab === 'captions' && (
            <div className="mt-5 space-y-4">
              <div className="flex items-center justify-between rounded-lg border border-zinc-200 px-3 py-2">
                <span className="text-xs font-medium text-zinc-800">Burn-in Auto Captions</span>
                <input
                  type="checkbox"
                  checked={captionsEnabled}
                  onChange={(e) => setCaptionsEnabled(e.target.checked)}
                  className="h-4 w-4 accent-zinc-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600">
                    Caption Style
                  </label>
                  <select
                    value={captionStyle}
                    onChange={(e) =>
                      setCaptionStyle(e.target.value as ReelEditorConfig['captionStyle'])
                    }
                    className="mt-1 w-full rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value="bold_pill">Bold Pill (IG Viral)</option>
                    <option value="classic_serif">Classic Editorial Serif</option>
                    <option value="minimal_outline">Minimal Clean Sans</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-600">
                    Position
                  </label>
                  <select
                    value={captionPosition}
                    onChange={(e) =>
                      setCaptionPosition(e.target.value as ReelEditorConfig['captionPosition'])
                    }
                    className="mt-1 w-full rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value="bottom">Bottom Safe Zone</option>
                    <option value="center">Center Focus</option>
                    <option value="top">Top Header</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700">
                  Voiceover &amp; Caption Script
                </label>
                <textarea
                  rows={5}
                  value={script}
                  onChange={(e) => setScript(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                />
              </div>
            </div>
          )}

          {/* TAB 4: FILTERS & CTA */}
          {activeTab === 'filters' && (
            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700">
                  Color Grade Filter
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {FILTER_PRESETS.map((fp) => (
                    <button
                      key={fp.id}
                      type="button"
                      onClick={() => setFilterPreset(fp.id)}
                      className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                        filterPreset === fp.id
                          ? 'border-zinc-900 bg-zinc-900 text-white'
                          : 'border-zinc-200 text-zinc-700 hover:border-zinc-400'
                      }`}
                    >
                      {fp.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700">
                  End-Card Brand CTA Pill
                </label>
                <input
                  value={ctaText}
                  onChange={(e) => setCtaText(e.target.value)}
                  placeholder="Shop the Drop →"
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                />
              </div>
            </div>
          )}
        </div>

        {/* CENTER PANE: 9:16 LIVE INSTAGRAM REEL STAGE + MULTI-TRACK TIMELINE */}
        <div className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-4">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
            <span className="text-xs font-semibold text-zinc-900">9:16 Live Stage</span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-zinc-500">
                {playheadSec.toFixed(1)}s / {totalDurationSec}s
              </span>
              <button
                type="button"
                onClick={() => setIsPlayingPreview((p) => !p)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-zinc-900 text-white"
                aria-label={isPlayingPreview ? 'Pause preview' : 'Play preview'}
              >
                {isPlayingPreview ? <Pause size={12} /> : <Play size={12} />}
              </button>
            </div>
          </div>

          {/* 9:16 Phone Canvas */}
          <div className="my-4 flex justify-center">
            <div
              className="relative overflow-hidden rounded-2xl bg-black shadow-lg"
              style={{ width: '240px', height: '426px' }}
            >
              <img
                src={activeStageScene?.imageUrl || DEFAULT_FALLBACK_IMG}
                alt="Reel stage preview"
                className="h-full w-full object-cover transition-all duration-300"
                style={{ filter: activeFilterCss }}
              />

              {/* Top IG Reels HUD */}
              <div className="absolute inset-x-3 top-3 flex items-center justify-between text-[10px] font-semibold text-white drop-shadow">
                <span>ATELIER Reels</span>
                <span className="rounded bg-black/50 px-1.5 py-0.5">
                  Scene {activeStageSceneIndex + 1}/{scenes.length}
                </span>
              </div>

              {/* Live Caption Overlay */}
              {captionsEnabled && liveCaptionSnippet && (
                <div
                  className={`absolute inset-x-4 text-center ${
                    captionPosition === 'top'
                      ? 'top-12'
                      : captionPosition === 'center'
                        ? 'top-1/2 -translate-y-1/2'
                        : 'bottom-14'
                  }`}
                >
                  <span
                    className={`inline-block rounded-lg px-2.5 py-1 text-xs leading-snug ${
                      captionStyle === 'bold_pill'
                        ? 'bg-white font-bold text-zinc-900 shadow'
                        : captionStyle === 'classic_serif'
                          ? 'bg-black/65 font-serif text-white'
                          : 'font-semibold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]'
                    }`}
                  >
                    {liveCaptionSnippet}
                  </span>
                </div>
              )}

              {/* Brand CTA Pill */}
              {ctaText && (
                <div className="absolute inset-x-4 bottom-4 flex justify-center">
                  <span className="rounded-full bg-zinc-900/90 px-3 py-1 text-[10px] font-semibold text-white ring-1 ring-white/30">
                    {ctaText}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Multi-Track Instagram Timeline */}
          <div className="space-y-1.5 rounded-xl bg-zinc-50 p-3 text-[10px]">
            <div className="flex items-center gap-1.5">
              <span className="w-14 shrink-0 font-semibold text-zinc-500">CLIPS</span>
              <div className="flex flex-1 gap-1">
                {scenes.map((sc, idx) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      setIsPlayingPreview(false);
                      setSelectedSceneIdx(idx);
                    }}
                    style={{ flex: sc.durationSec }}
                    className={`truncate rounded px-2 py-1.5 font-medium transition ${
                      selectedSceneIdx === idx
                        ? 'bg-zinc-900 text-white'
                        : 'bg-zinc-200 text-zinc-800 hover:bg-zinc-300'
                    }`}
                  >
                    S{idx + 1} · {sc.durationSec}s
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="w-14 shrink-0 font-semibold text-zinc-500">AUDIO</span>
              <div className="flex-1 truncate rounded bg-amber-100 px-2 py-1 font-medium text-amber-900">
                VO ({voiceoverVolume}%) + {MUSIC_TRACKS.find((m) => m.id === musicTrack)?.label} ({musicVolume}%)
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="w-14 shrink-0 font-semibold text-zinc-500">TEXT</span>
              <div className="flex-1 truncate rounded bg-sky-100 px-2 py-1 font-medium text-sky-900">
                {captionsEnabled ? `Captions (${captionStyle}) · CTA: ${ctaText}` : 'Captions Off'}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT PANE: EXPORTED MP4 & RENDER HISTORY */}
        <div className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-3">
          <div>
            <h2 className="border-b border-zinc-100 pb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Exported MP4 &amp; History
            </h2>

            {activeRenderedJob?.outputMp4Url ? (
              <div className="mt-4 space-y-2">
                <video
                  key={activeRenderedJob.id}
                  src={activeRenderedJob.outputMp4Url}
                  controls
                  className="max-h-56 w-full rounded-xl border border-zinc-200 bg-black"
                />
                <div className="flex items-center justify-between text-[11px] text-zinc-600">
                  <span>{activeRenderedJob.durationSec}s · 9:16</span>
                  <a
                    href={activeRenderedJob.outputMp4Url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-zinc-900 underline"
                  >
                    <Download size={12} /> Download
                  </a>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-xl bg-zinc-50 p-6 text-center text-xs text-zinc-400">
                <Film size={24} className="mx-auto mb-2 text-zinc-300" />
                Click <strong>Export 9:16 Reel</strong> to render your edited MP4.
              </div>
            )}
          </div>

          <div className="mt-5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Recent Renders ({jobs.length})
            </h3>
            {isLoadingJobs ? (
              <p className="mt-2 text-xs text-zinc-400">Loading...</p>
            ) : jobs.length === 0 ? (
              <p className="mt-2 text-xs text-zinc-400">No exports yet.</p>
            ) : (
              <div className="mt-2 max-h-48 space-y-2 overflow-y-auto">
                {jobs.map((job) => (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => setActiveRenderedJob(job)}
                    className={`w-full rounded-lg border p-2.5 text-left text-[11px] transition ${
                      activeRenderedJob?.id === job.id
                        ? 'border-zinc-900 bg-zinc-50'
                        : 'border-zinc-200 hover:border-zinc-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 font-semibold">
                        {job.status === 'ready' ? (
                          <CheckCircle2 size={12} className="text-emerald-600" />
                        ) : job.status === 'failed' ? (
                          <XCircle size={12} className="text-rose-600" />
                        ) : (
                          <Loader2 size={12} className="animate-spin text-amber-600" />
                        )}
                        {job.status.toUpperCase()}
                      </span>
                      <span className="text-zinc-400">{job.creditsCharged} Cr</span>
                    </div>
                    <p className="mt-1 line-clamp-1 text-zinc-600">{job.script}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
