import { useState } from 'react';
import { Film, Loader2, Sparkles, Volume2, X } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../stores/useAuthStore';
import {
  createVideoReelJob,
  VIDEO_REEL_CREDIT_COST,
  type VideoRenderJob,
} from '../../lib/server/video-pipeline';

interface ReelGeneratorModalProps {
  open: boolean;
  onClose: () => void;
  campaignId?: string;
  initialScript?: string;
  initialImageUrl?: string;
  onJobCreated?: (job: VideoRenderJob) => void;
}

const VOICE_OPTIONS = [
  { id: 'default', label: 'Aria — Luxury Editorial (English)' },
  { id: '21m00Tcm4TlvDq8ikWAM', label: 'Rachel — Warm Conversational' },
  { id: 'AZnzlk1XvdvUeBnXmlld', label: 'Domi — High-Energy Reels Hook' },
];

export function ReelGeneratorModal({
  open,
  onClose,
  campaignId,
  initialScript = '',
  initialImageUrl = 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=900&q=85',
  onJobCreated,
}: ReelGeneratorModalProps) {
  const updateCreditBalance = useAuthStore((s) => s.updateCreditBalance);
  const [sourceImageUrl, setSourceImageUrl] = useState(initialImageUrl);
  const [script, setScript] = useState(initialScript);
  const [voiceId, setVoiceId] = useState('default');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [renderedJob, setRenderedJob] = useState<VideoRenderJob | null>(null);

  if (!open) return null;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!script.trim()) {
      toast.error('Please enter a voiceover script for the 15s Reel.');
      return;
    }
    if (!supabase) {
      toast.error('Please sign in to generate a video reel.');
      return;
    }
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      toast.error('Session expired. Please sign in again.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createVideoReelJob({
        data: {
          accessToken: token,
          campaignId,
          sourceImageUrl: sourceImageUrl.trim(),
          script: script.trim(),
          voiceId,
        },
      });
      setRenderedJob(res.job);
      if (typeof res.totalCreditsAfter === 'number') {
        updateCreditBalance(res.totalCreditsAfter);
      }
      onJobCreated?.(res.job);

      if (res.job.status === 'failed') {
        toast.error(
          `Render failed (${res.job.errorMessage}). ${VIDEO_REEL_CREDIT_COST} Cr automatically refunded.`
        );
      } else {
        toast.success(`15s Agency Reel ready! (${VIDEO_REEL_CREDIT_COST} Cr)`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to generate video reel.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
          <div className="flex items-center gap-2">
            <Film size={18} className="text-amber-600" />
            <div>
              <h2 className="text-base font-semibold text-zinc-900">
                Agency Video Reel Studio (9:16 · 15s)
              </h2>
              <p className="text-xs text-zinc-500">
                AI motion + ElevenLabs voiceover + captions + brand CTA ({VIDEO_REEL_CREDIT_COST} Credits)
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose}>
            <X size={18} className="text-zinc-500" />
          </button>
        </div>

        {renderedJob && renderedJob.outputMp4Url ? (
          <div className="space-y-4">
            <video
              src={renderedJob.outputMp4Url}
              controls
              className="mx-auto max-h-72 rounded-xl border border-zinc-200 bg-black"
            />
            <div className="flex items-center justify-between text-xs text-zinc-600">
              <span>Status: {renderedJob.status.toUpperCase()}</span>
              <a
                href={renderedJob.outputMp4Url}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-zinc-900 underline"
              >
                Download MP4
              </a>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-lg bg-zinc-900 py-2 text-xs font-medium text-white"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleGenerate(e)} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700">
                Source Studio Image URL
              </label>
              <input
                required
                value={sourceImageUrl}
                onChange={(e) => setSourceImageUrl(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-700">
                <Volume2 size={13} /> Voiceover Talent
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
              <label className="block text-xs font-medium text-zinc-700">
                15s Voiceover &amp; Caption Script
              </label>
              <textarea
                required
                rows={4}
                value={script}
                onChange={(e) => setScript(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-zinc-200 px-4 py-2 text-xs font-medium text-zinc-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={14} className="animate-spin" /> Rendering Reel...
                  </>
                ) : (
                  <>
                    <Sparkles size={14} /> Generate 15s Reel ({VIDEO_REEL_CREDIT_COST} Cr)
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
