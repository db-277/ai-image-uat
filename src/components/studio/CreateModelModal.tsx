import { useRef, useState } from 'react';
import { Loader2, Sparkles, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { AI_ENGINE_OPTIONS, GENDER_OPTIONS, type GenderOption } from '../../lib/ai-models';
import { tokenStorage } from '../../lib/api/client';
import { createModelServerFn } from '../../lib/server/generation';
import { useAuthStore } from '../../stores/useAuthStore';
import { SelectField } from '../ui/SelectField';

export interface StudioModelItem {
  id: string;
  name: string;
  gender: GenderOption;
  tag: string;
  avatar: string;
  build?: string;
}

const SKIN_TONES = [
  { id: 'Fair Porcelain', hex: '#F7E7DA' },
  { id: 'Warm Ivory', hex: '#F2D4BA' },
  { id: 'Golden Beige', hex: '#EAC096' },
  { id: 'Honey Sand', hex: '#D9A773' },
  { id: 'Warm Olive', hex: '#C29B6C' },
  { id: 'Caramel', hex: '#B57B45' },
  { id: 'Chestnut', hex: '#8F5830' },
  { id: 'Deep Umber', hex: '#633B22' },
  { id: 'Rich Espresso', hex: '#422618' },
];

const BUILD_OPTIONS = ['Any', 'Slim', 'Athletic', 'Average', 'Curvy', 'Petite', 'Tall / Broad'];

interface CreateModelModalProps {
  open: boolean;
  initialGender: GenderOption;
  creditBalance: number;
  onClose: () => void;
  onSaveModel: (model: StudioModelItem, creditsSpent: number) => void;
}

export function CreateModelModal({
  open,
  initialGender,
  creditBalance,
  onClose,
  onSaveModel,
}: CreateModelModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [mode, setMode] = useState<'generate' | 'upload'>('generate');
  const [aiModel, setAiModel] = useState(AI_ENGINE_OPTIONS[0].name);
  const [gender, setGender] = useState<GenderOption>(initialGender);
  const [skinTone, setSkinTone] = useState<string>('Any');
  const [heightInches, setHeightInches] = useState<number>(0); // 0 = Any
  const [ageYears, setAgeYears] = useState<number>(0); // 0 = Any
  const [build, setBuild] = useState<string>('Any');
  const [additionalDetails, setAdditionalDetails] = useState('');
  const [modelName, setModelName] = useState('');

  const [isGenerating, setIsGenerating] = useState(false);
  const [portraitUrl, setPortraitUrl] = useState<string | null>(null);
  const [creditsSpent, setCreditsSpent] = useState(0);

  if (!open) return null;

  const formattedHeight =
    heightInches === 0
      ? 'Any'
      : `${Math.floor(heightInches / 12)}'${heightInches % 12}"`;

  const formattedAge = ageYears === 0 ? 'Any' : `${ageYears} yrs`;

  const handleUploadPortrait = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const url = ev.target?.result as string;
      if (url) {
        setPortraitUrl(url);
        if (!modelName) {
          setModelName(file.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' '));
        }
        toast.success('Portrait uploaded.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGeneratePortrait = async () => {
    if (creditBalance < 5) {
      toast.error('Not enough credits (5 credits required).');
      return;
    }

    setIsGenerating(true);
    try {
      const authUser = useAuthStore.getState().user;
      const res = await createModelServerFn({
        data: {
          aiModel,
          gender,
          skinTone,
          height: formattedHeight,
          ageRange: formattedAge,
          build,
          additionalDetails,
          accessToken: tokenStorage.getAccessToken() || undefined,
          userId: authUser?.id,
          userEmail: authUser?.email,
        },
      });
      if (!res.configured || !res.previewImage) {
        toast.error(
          res.error || 'Configure GEMINI_API_KEY, FAL_KEY, or OPENAI_API_KEY in .env to generate live portraits.'
        );
        return;
      }
      setPortraitUrl(res.previewImage);
      setCreditsSpent((prev) => prev + 5);
      if (!modelName) {
        setModelName(`Custom ${gender.replace('Kids — ', '')} Model`);
      }
      toast.success(`Unique portrait generated via ${res.provider}.`);
    } catch {
      toast.error('Failed to generate model portrait.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = () => {
    if (!portraitUrl) return;
    const finalName = modelName.trim() || `Custom ${gender.replace('Kids — ', '')} Model`;
    onSaveModel(
      {
        id: `custom-${Date.now().toString(36)}`,
        name: finalName,
        gender,
        tag: `${gender}${build !== 'Any' ? ` · ${build}` : ''}`,
        avatar: portraitUrl,
        build,
      },
      creditsSpent
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl">
        {/* Top Bar (matching reference 2) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <h2 className="text-[18px] font-semibold text-zinc-900">Create a Model</h2>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[12px] text-zinc-500">
              {portraitUrl ? 'Portrait ready' : 'Generate a portrait first · 5 credits'}
            </span>
            <button
              type="button"
              disabled={!portraitUrl}
              onClick={handleSave}
              className="inline-flex h-9 items-center rounded-lg bg-zinc-900 px-4 text-[12px] font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-300"
            >
              Save as Model
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Create a Model"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 overflow-y-auto md:grid-cols-12">
          {/* Left Controls */}
          <div className="space-y-5 border-b border-zinc-200 p-6 md:col-span-5 md:border-b-0 md:border-r">
            {/* Generate / Upload Toggle */}
            <div className="grid grid-cols-2 rounded-xl bg-zinc-100 p-1">
              <button
                type="button"
                onClick={() => setMode('generate')}
                className={`h-8 rounded-lg text-[12px] font-medium transition-colors ${
                  mode === 'generate'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Generate
              </button>
              <button
                type="button"
                onClick={() => setMode('upload')}
                className={`h-8 rounded-lg text-[12px] font-medium transition-colors ${
                  mode === 'upload'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Upload
              </button>
            </div>

            {mode === 'generate' ? (
              <>
                {/* AI Engine Dropdown */}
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

                {/* Gender */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[12px] font-medium text-zinc-700">Gender</span>
                    <span className="text-[11px] text-zinc-400">{gender}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {GENDER_OPTIONS.map((g) => (
                      <button
                        key={g.value}
                        type="button"
                        onClick={() => setGender(g.value)}
                        className={`h-8 rounded-full border text-[12px] font-medium transition-colors ${
                          gender === g.value
                            ? 'border-zinc-900 bg-zinc-900 text-white'
                            : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Skin tone swatches */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[12px] font-medium text-zinc-700">Skin tone</span>
                    <button
                      type="button"
                      onClick={() => setSkinTone('Any')}
                      className="text-[11px] text-zinc-500 hover:text-zinc-900"
                    >
                      {skinTone}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {SKIN_TONES.map((tone) => (
                      <button
                        key={tone.id}
                        type="button"
                        title={tone.id}
                        onClick={() => setSkinTone(tone.id)}
                        style={{ backgroundColor: tone.hex }}
                        className={`h-6 w-6 rounded-full border transition-transform ${
                          skinTone === tone.id
                            ? 'scale-110 border-zinc-900 ring-2 ring-zinc-900/20'
                            : 'border-black/10 hover:scale-105'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Height slider */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[12px] font-medium text-zinc-700">Height</span>
                    <span className="text-[11px] text-zinc-500">{formattedHeight}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={76}
                    step={1}
                    value={heightInches}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setHeightInches(val > 0 && val < 48 ? 48 : val);
                    }}
                    className="w-full accent-emerald-600"
                  />
                </div>

                {/* Age range slider */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[12px] font-medium text-zinc-700">Age range</span>
                    <span className="text-[11px] text-zinc-500">{formattedAge}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={65}
                    step={1}
                    value={ageYears}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setAgeYears(val > 0 && val < 4 ? 4 : val);
                    }}
                    className="w-full accent-emerald-600"
                  />
                </div>

                {/* Build (Body shape & structure) */}
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-zinc-700">
                    Build (Body shape &amp; structure)
                  </label>
                  <SelectField
                    value={build}
                    onChange={(e) => setBuild(e.target.value)}
                  >
                    {BUILD_OPTIONS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </SelectField>
                </div>

                {/* Additional description */}
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-zinc-700">
                    Additional description
                  </label>
                  <textarea
                    rows={3}
                    value={additionalDetails}
                    onChange={(e) => setAdditionalDetails(e.target.value)}
                    placeholder="Hair, eyes, distinguishing details..."
                    className="w-full resize-none rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-[12px] text-zinc-900 outline-none focus:border-zinc-900 focus:bg-white"
                  />
                </div>

                {/* Model Name */}
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-zinc-700">
                    Model name (optional)
                  </label>
                  <input
                    type="text"
                    value={modelName}
                    onChange={(e) => setModelName(e.target.value)}
                    placeholder="e.g. Sofia Laurent"
                    className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-[13px] text-zinc-900 outline-none focus:border-zinc-900 focus:bg-white"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleGeneratePortrait}
                  disabled={isGenerating}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-[13px] font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Generating Portrait…
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Generate Portrait · 5 credits
                    </>
                  )}
                </button>
              </>
            ) : (
              <div className="space-y-4 py-6">
                <p className="text-[13px] text-zinc-600">
                  Upload a clean front-facing portrait to save as a reusable studio model.
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 py-10 text-[13px] font-medium text-zinc-700 hover:border-zinc-500"
                >
                  <Upload className="h-5 w-5 text-zinc-500" />
                  Choose Portrait Image
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleUploadPortrait(e.target.files?.[0])}
                />
              </div>
            )}
          </div>

          {/* Right Portrait Stage */}
          <div className="flex items-center justify-center bg-zinc-50 p-8 md:col-span-7">
            <div className="relative flex aspect-[3/4] w-full max-w-sm items-center justify-center overflow-hidden rounded-2xl border-2 border-emerald-500/70 bg-white shadow-sm">
              {portraitUrl ? (
                <img
                  src={portraitUrl}
                  alt={modelName || 'Generated model portrait'}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="text-center">
                  <div className="text-[13px] font-medium text-zinc-600">Portrait</div>
                  <div className="mt-1 font-mono text-[10px] tracking-[0.16em] text-zinc-400">
                    REQUIRED
                  </div>
                </div>
              )}

              {isGenerating && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/85 backdrop-blur-xs">
                  <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
                  <span className="mt-2 text-[12px] font-medium text-zinc-700">
                    Building prompt &amp; rendering via {aiModel}…
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
