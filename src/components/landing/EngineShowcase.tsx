import React, { useState } from 'react';
import { SpotlightCard, FadeInView } from '../ui/atelier-motion';

interface AiEngineCard {
  id: string;
  name: string;
  provider: string;
  tier: 'BEST_QUALITY' | 'BALANCED' | 'FAST';
  tagline: string;
  latency: string;
  rates: { resolution: string; credits: number }[];
  fidelityScore: number;
  highlight: string;
}

export const AI_ENGINES: AiEngineCard[] = [
  {
    id: 'gemini-2-1',
    name: 'Google Gemini 2.1',
    provider: 'DeepMind / Vertex AI',
    tier: 'BEST_QUALITY',
    tagline: 'Ultra Realism · Raw Micro-Texture & Print Physics',
    latency: '~30s',
    rates: [
      { resolution: '1K', credits: 1 },
      { resolution: '2K', credits: 2 },
      { resolution: '4K', credits: 4 },
    ],
    fidelityScore: 99.4,
    highlight: 'Photorealistic wool weave, silk sheen, and delicate lace or knitwear texture fidelity.',
  },
  {
    id: 'seedream-5-5',
    name: 'Seedream 5.5',
    provider: 'Seedance High-Speed Vision',
    tier: 'BALANCED',
    tagline: 'Dynamic Motion & Volumetric Fabric Flare',
    latency: '~20s',
    rates: [
      { resolution: '1K', credits: 1 },
      { resolution: '2K', credits: 2 },
      { resolution: '4K', credits: 4 },
    ],
    fidelityScore: 98.1,
    highlight: 'Specialized in multi-layer outerwear drape, denim creases, and natural editorial movement.',
  },
  {
    id: 'gpt-image-2-5',
    name: 'GPT Image 2.5',
    provider: 'OpenAI Enterprise',
    tier: 'FAST',
    tagline: 'High-Volume Commercial Catalog Standardization',
    latency: '~15s',
    rates: [
      { resolution: '1K', credits: 1 },
      { resolution: '2K', credits: 2 },
      { resolution: '4K', credits: 4 },
    ],
    fidelityScore: 97.2,
    highlight: 'Pure neutral white and studio grey backgrounds, consistent multi-angle lighting.',
  },
  {
    id: 'fal-creative',
    name: 'Fal Creative Engine',
    provider: 'Fal.ai Lightning Edge',
    tier: 'BALANCED',
    tagline: 'Editorial Lighting & High-Contrast Art Direction',
    latency: '~18s',
    rates: [
      { resolution: '1K', credits: 1 },
      { resolution: '2K', credits: 2 },
      { resolution: '4K', credits: 4 },
    ],
    fidelityScore: 97.9,
    highlight: 'Golden hour window gobos, architectural shadows, night neon streetwear aesthetics.',
  },
];

export const EngineShowcase: React.FC = () => {
  const [selectedEngine, setSelectedEngine] = useState<AiEngineCard>(AI_ENGINES[0]);

  return (
    <section className="py-24 border-t border-zinc-200/70 bg-[#FAF9F6] text-zinc-950" id="engines">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* Section Heading */}
        <FadeInView className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-zinc-500 block mb-2">
              AI Fashion Engines
            </span>
            <h2 className="text-3xl sm:text-5xl font-serif font-light text-zinc-950 tracking-tight">
              The right model for <em className="italic text-zinc-600">every fabric.</em>
            </h2>
          </div>
          <p className="text-zinc-600 text-sm max-w-md leading-relaxed">
            Different fabrics require different neural physics. Switch between specialized generation models with unified credit pricing.
          </p>
        </FadeInView>

        {/* Clean 2x2 Editorial Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-5">
          {AI_ENGINES.map((engine) => {
            const isSelected = selectedEngine.id === engine.id;
            return (
              <SpotlightCard
                key={engine.id}
                onClick={() => setSelectedEngine(engine)}
                spotlightColor="rgba(184, 134, 11, 0.08)"
                className={`lg:col-span-3 p-6 sm:p-7 rounded-2xl border cursor-pointer transition-all flex flex-col justify-between bg-white ${
                  isSelected
                    ? 'border-zinc-950 shadow-[0_12px_36px_rgba(0,0,0,0.08)] ring-1 ring-zinc-950'
                    : 'border-zinc-200/90 hover:border-zinc-400'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span
                      className={`text-[10px] font-mono font-semibold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                        engine.tier === 'BEST_QUALITY'
                          ? 'bg-zinc-950 text-white'
                          : 'bg-zinc-100 text-zinc-700 border border-zinc-200'
                      }`}
                    >
                      {engine.tier.replace('_', ' ')}
                    </span>
                    <span className="text-xs font-mono text-zinc-500 tabular-nums">
                      {engine.latency}
                    </span>
                  </div>

                  <h3 className="text-xl font-serif text-zinc-950">{engine.name}</h3>
                  <p className="text-xs text-zinc-500 font-mono mt-0.5">{engine.provider}</p>
                  <p className="text-xs text-zinc-600 mt-3 leading-relaxed">{engine.tagline}</p>
                </div>

                <div className="mt-6 pt-4 border-t border-zinc-100 space-y-2 text-xs">
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="text-zinc-500">Garment Fidelity</span>
                    <span className="text-zinc-950 font-bold">{engine.fidelityScore}%</span>
                  </div>
                  <div className="w-full h-1 rounded-full bg-zinc-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-zinc-950 transition-all duration-700"
                      style={{ width: `${engine.fidelityScore}%` }}
                    />
                  </div>
                </div>
              </SpotlightCard>
            );
          })}
        </div>
      </div>
    </section>
  );
};
