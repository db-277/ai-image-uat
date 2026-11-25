import React, { useState } from 'react';
import { Cpu, Zap, ShieldCheck, Sparkles, Check, ArrowRight } from 'lucide-react';
import { Link } from '@tanstack/react-router';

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
    highlight: 'Photorealistic embroidery zari reflections, fabric weight gravity, skin undertone fidelity.',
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
    highlight: 'Specialized in multi-layered lehengas, twirl flare physics, and natural hair movement.',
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
    <section className="py-20 border-t border-white/10 bg-[#09090b] text-white" id="engines">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* Section Heading */}
        <div className="max-w-3xl mb-12">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-emerald-400 uppercase tracking-widest mb-2">
            <Cpu size={14} />
            02 // Multi-Engine Intelligence Lab
          </div>
          <h2 className="text-3xl sm:text-5xl font-display font-light text-white tracking-tight">
            The right AI model for <em className="text-emerald-400 not-italic">every fabric.</em>
          </h2>
          <p className="mt-3 text-slate-400 text-sm">
            Different fabrics require different neural physics. Switch between world-class generation models with unified credit pricing.
          </p>
        </div>

        {/* Engine Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {AI_ENGINES.map((engine) => {
            const isSelected = selectedEngine.id === engine.id;
            return (
              <div
                key={engine.id}
                onClick={() => setSelectedEngine(engine)}
                className={`p-6 rounded-2xl border cursor-pointer transition-all flex flex-col justify-between ${
                  isSelected
                    ? 'border-emerald-400 bg-emerald-400/[0.04] shadow-[0_0_25px_rgba(52,211,153,0.15)] ring-1 ring-emerald-400'
                    : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.04] hover:border-white/20'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span
                      className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                        engine.tier === 'BEST_QUALITY'
                          ? 'bg-emerald-400/20 text-emerald-400 border border-emerald-400/30'
                          : engine.tier === 'BALANCED'
                          ? 'bg-blue-400/20 text-blue-400 border border-blue-400/30'
                          : 'bg-amber-400/20 text-amber-400 border border-amber-400/30'
                      }`}
                    >
                      {engine.tier.replace('_', ' ')}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                      {engine.latency}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-white">{engine.name}</h3>
                  <p className="text-[11px] text-slate-500 font-mono mt-0.5">{engine.provider}</p>
                  <p className="text-xs text-slate-300 mt-3 leading-relaxed">{engine.tagline}</p>
                </div>

                <div className="mt-6 pt-4 border-t border-white/10 space-y-2 text-xs">
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="text-slate-400">Garment Fidelity</span>
                    <span className="text-emerald-400 font-bold">{engine.fidelityScore}%</span>
                  </div>
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="text-slate-400">4K Resolution</span>
                    <span className="text-white font-bold">4 Credits</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Engine Deep Dive Banner */}
        <div className="mt-8 p-6 rounded-2xl border border-white/15 bg-[#121215] flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-400/10 text-emerald-400 flex items-center justify-center shrink-0">
              <Sparkles size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-base font-semibold text-white">{selectedEngine.name}</h4>
                <span className="text-[10px] font-mono text-slate-400">({selectedEngine.provider})</span>
              </div>
              <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
                {selectedEngine.highlight}
              </p>
            </div>
          </div>

          <Link
            to="/app/photoshoot"
            className="shrink-0 px-5 py-2.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-black text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-colors"
          >
            Direct in Studio <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    </section>
  );
};
