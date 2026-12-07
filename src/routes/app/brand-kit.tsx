import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Check, Sparkles, Upload } from 'lucide-react';
import { useAuthStore } from '../../stores/useAuthStore';
import { SelectField } from '../../components/ui/SelectField';
import { GENDER_OPTIONS, type GenderOption } from '../../lib/ai-models';
import { STUDIO_ENVIRONMENTS } from '../../lib/environments';
import {
  LIGHTING_STYLE_OPTIONS,
  readBrandTwin,
  saveBrandTwin,
  syncBrandTwinFromCloud,
} from '../../lib/brand-twin';

export const Route = createFileRoute('/app/brand-kit')({ component: BrandKit });

const SIGNATURE_MODELS = [
  'Elena Vance',
  'Ananya Rao',
  'Sofia Lindqvist',
  'Zara Chen',
  'Marcus Sterling',
  'Arjun Kapoor',
  'Sienna Vance',
  'Aarav Mehta',
];

function BrandKit() {
  const userBrand = useAuthStore((s) => s.user?.brandName);
  const stored = readBrandTwin();

  const [name, setName] = useState(stored.name || userBrand || 'ATELIER Studio');
  const [tone, setTone] = useState(stored.tone);
  const [colors, setColors] = useState(stored.colors);
  const [twinEnabled, setTwinEnabled] = useState(stored.twinEnabled);
  const [signatureGender, setSignatureGender] = useState<GenderOption>(stored.signatureGender);
  const [signatureModelName, setSignatureModelName] = useState(stored.signatureModelName);
  const [signatureBackdrop, setSignatureBackdrop] = useState(stored.signatureBackdrop);
  const [lightingStyle, setLightingStyle] = useState(stored.lightingStyle);

  useEffect(() => {
    void syncBrandTwinFromCloud().then((cloud) => {
      if (!cloud) return;
      setName(cloud.name);
      setTone(cloud.tone);
      setColors(cloud.colors);
      setTwinEnabled(cloud.twinEnabled);
      setSignatureGender(cloud.signatureGender);
      setSignatureModelName(cloud.signatureModelName);
      setSignatureBackdrop(cloud.signatureBackdrop);
      setLightingStyle(cloud.lightingStyle);
    });
  }, []);

  const handleSave = () => {
    saveBrandTwin({
      name,
      tone,
      colors,
      twinEnabled,
      signatureGender,
      signatureModelName,
      signatureBackdrop,
      lightingStyle,
    });
    toast.success('Brand kit & House Brand Twin saved.');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            BRAND IDENTITY
          </p>
          <h1 className="mt-1 font-serif text-3xl font-normal tracking-tight text-zinc-900">
            Brand Kit & Palette
          </h1>
          <p className="mt-1.5 text-[14px] text-zinc-500">
            Keep your studio’s visual tone and color palette consistent across campaigns.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-zinc-900 px-5 text-[13px] font-semibold text-white transition-colors hover:bg-zinc-800"
        >
          <Check className="h-4 w-4" />
          Save changes
        </button>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Core Details */}
        <section className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-6">
          <div>
            <h2 className="text-[15px] font-semibold text-zinc-900">Core Details</h2>
            <p className="mt-0.5 text-[12px] text-zinc-500">
              Applied to exports, lookbooks, and workspace headers.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-zinc-700">
                Workspace name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-[13px] text-zinc-900 outline-none transition-colors focus:border-zinc-900 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-zinc-700">
                Visual direction tone
              </label>
              <textarea
                rows={3}
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full resize-none rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-[13px] text-zinc-900 outline-none transition-colors focus:border-zinc-900 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-zinc-700">
                Brand mark
              </label>
              <button
                type="button"
                onClick={() => toast.info('Brand mark upload selected.')}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 py-3.5 text-[12px] font-medium text-zinc-600 transition-colors hover:border-zinc-500 hover:text-zinc-900"
              >
                <Upload className="h-4 w-4 text-zinc-500" />
                Upload SVG or PNG mark
              </button>
            </div>
          </div>
        </section>

        {/* Color Palette */}
        <section className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-6">
          <div>
            <h2 className="text-[15px] font-semibold text-zinc-900">Color Palette</h2>
            <p className="mt-0.5 text-[12px] text-zinc-500">
              Hex swatches referenced by campaign backgrounds and lighting.
            </p>
          </div>

          <div className="space-y-3">
            {colors.map((color, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-2.5"
              >
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => {
                      const next = [...colors];
                      next[idx] = e.target.value.toUpperCase();
                      setColors(next);
                    }}
                    className="h-8 w-8 cursor-pointer rounded-lg border border-zinc-200 bg-transparent p-0"
                  />
                  <span className="text-[13px] font-medium text-zinc-800">
                    Swatch 0{idx + 1}
                  </span>
                </div>
                <input
                  type="text"
                  value={color}
                  onChange={(e) => {
                    const next = [...colors];
                    next[idx] = e.target.value.toUpperCase();
                    setColors(next);
                  }}
                  className="w-24 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-right font-mono text-[12px] text-zinc-800 outline-none focus:border-zinc-900"
                />
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* House Brand Twin */}
      <section className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-[15px] font-semibold text-zinc-900">
                House Brand Twin (Signature Studio Lock)
              </h2>
              <p className="mt-0.5 text-[12px] text-zinc-500">
                Lock your brand’s signature casting model, backdrop, and lighting direction so every
                collection drop looks shot in the same studio.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setTwinEnabled((v) => !v)}
            className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-colors ${
              twinEnabled
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${twinEnabled ? 'bg-emerald-600' : 'bg-zinc-400'}`}
            />
            {twinEnabled ? 'Brand Twin Active' : 'Enable Brand Twin'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-zinc-700">
              Signature Segment
            </label>
            <SelectField
              value={signatureGender}
              onChange={(e) => setSignatureGender(e.target.value as GenderOption)}
            >
              {GENDER_OPTIONS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </SelectField>
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-zinc-700">
              Signature House Model
            </label>
            <SelectField
              value={signatureModelName}
              onChange={(e) => setSignatureModelName(e.target.value)}
            >
              {SIGNATURE_MODELS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </SelectField>
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-zinc-700">
              Locked Studio Backdrop
            </label>
            <SelectField
              value={signatureBackdrop}
              onChange={(e) => setSignatureBackdrop(e.target.value)}
            >
              {STUDIO_ENVIRONMENTS.map((env) => (
                <option key={env.id} value={env.name}>
                  {env.name}
                </option>
              ))}
            </SelectField>
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-zinc-700">
              Lighting LUT &amp; Mood
            </label>
            <SelectField
              value={lightingStyle}
              onChange={(e) => setLightingStyle(e.target.value)}
            >
              {LIGHTING_STYLE_OPTIONS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </SelectField>
          </div>
        </div>
      </section>
    </div>
  );
}
