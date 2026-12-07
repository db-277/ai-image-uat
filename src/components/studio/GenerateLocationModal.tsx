import { useState } from 'react';
import { Check, Loader2, MapPin, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import { AI_ENGINE_OPTIONS } from '../../lib/ai-models';
import { tokenStorage } from '../../lib/api/client';
import { generateLocationServerFn } from '../../lib/server/generation';
import { useAuthStore } from '../../stores/useAuthStore';
import { SelectField } from '../ui/SelectField';

interface GenerateLocationModalProps {
  open: boolean;
  creditBalance: number;
  onClose: () => void;
  onSaveLocation: (locationName: string, creditsSpent: number) => void;
}

export function GenerateLocationModal({
  open,
  creditBalance,
  onClose,
  onSaveLocation,
}: GenerateLocationModalProps) {
  const [aiModel, setAiModel] = useState(AI_ENGINE_OPTIONS[0].name);
  const [resolution, setResolution] = useState<'1K' | '2K' | '4K'>('2K');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [description, setDescription] = useState('sunlit limestone courtyard with soft shadows');

  const [isGenerating, setIsGenerating] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [creditsSpent, setCreditsSpent] = useState(0);

  if (!open) return null;

  const handleGenerate = async () => {
    if (!description.trim() || description.trim().length < 3) {
      toast.error('Please enter a location description.');
      return;
    }
    if (creditBalance < 5) {
      toast.error('Not enough credits (5 credits required).');
      return;
    }

    setIsGenerating(true);
    try {
      const authUser = useAuthStore.getState().user;
      const res = await generateLocationServerFn({
        data: {
          aiModel,
          resolution,
          aspectRatio,
          description,
          accessToken: tokenStorage.getAccessToken() || undefined,
          userId: authUser?.id,
          userEmail: authUser?.email,
        },
      });
      if (!res.configured || !res.previewImage) {
        toast.error(
          res.error || 'Configure GEMINI_API_KEY, FAL_KEY, or OPENAI_API_KEY in .env to generate live locations.'
        );
        return;
      }
      setPreviewUrl(res.previewImage);
      setCreditsSpent((prev) => prev + 5);
      toast.success(`Location generated via ${res.provider}.`);
    } catch {
      toast.error('Failed to generate location.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = () => {
    const cleanName = description.trim();
    if (!cleanName) return;
    onSaveLocation(cleanName.charAt(0).toUpperCase() + cleanName.slice(1), creditsSpent);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
      <div className="grid max-h-[90vh] w-full max-w-4xl grid-cols-1 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl md:grid-cols-12">
        {/* Left Configuration Panel (matching reference 3) */}
        <div className="flex flex-col justify-between border-b border-zinc-200 p-6 md:col-span-5 md:border-b-0 md:border-r">
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-semibold text-zinc-900">Generate Location</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Generate Location"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-zinc-700">
                AI Model
              </label>
              <SelectField
                value={aiModel}
                onChange={(e) => setAiModel(e.target.value)}
              >
                {AI_ENGINE_OPTIONS.map((eng) => (
                  <option key={eng.id} value={eng.name}>
                    {eng.name} ({eng.provider})
                  </option>
                ))}
              </SelectField>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-zinc-700">
                  Resolution
                </label>
                <SelectField
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as '1K' | '2K' | '4K')}
                >
                  <option value="1K">1K</option>
                  <option value="2K">2K</option>
                  <option value="4K">4K</option>
                </SelectField>
              </div>
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-zinc-700">
                  Aspect ratio
                </label>
                <SelectField
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value)}
                >
                  <option value="16:9">16:9</option>
                  <option value="3:4">3:4</option>
                  <option value="4:5">4:5</option>
                  <option value="1:1">1:1</option>
                </SelectField>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-zinc-700">
                Location Description
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="sunlit limestone courtyard with soft shadows"
                className="w-full resize-none rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-[13px] text-zinc-900 outline-none focus:border-zinc-900 focus:bg-white"
              />
            </div>

            <p className="text-[12px] text-zinc-500">
              Generate and click{' '}
              <span className="inline-flex items-center gap-1 rounded bg-zinc-100 px-1.5 py-0.5 font-medium text-zinc-800">
                <MapPin className="h-3 w-3" /> Save as Location
              </span>{' '}
              to add it to Studio Backdrop.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating}
            className="mt-6 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-[13px] font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Generate · 5 credits
              </>
            )}
          </button>
        </div>

        {/* Right Preview Area */}
        <div className="flex flex-col items-center justify-center bg-zinc-50 p-8 md:col-span-7">
          {previewUrl ? (
            <div className="w-full space-y-4">
              <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
                <img
                  src={previewUrl}
                  alt={description}
                  className="max-h-[380px] w-full object-cover"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSave}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-4 text-[12px] font-semibold text-white hover:bg-zinc-800"
                >
                  <Check className="h-3.5 w-3.5" />
                  Save as Location
                </button>
              </div>
            </div>
          ) : (
            <div className="text-center">
              <p className="text-[15px] font-medium text-zinc-700">
                {isGenerating ? 'Rendering custom location…' : 'You have no image generations yet'}
              </p>
              {isGenerating && (
                <Loader2 className="mx-auto mt-3 h-6 w-6 animate-spin text-emerald-600" />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
