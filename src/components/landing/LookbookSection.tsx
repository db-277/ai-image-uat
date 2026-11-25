import React, { useState } from 'react';
import { ArrowUpRight, Camera, Sparkles, X, Check } from 'lucide-react';
import { Link } from '@tanstack/react-router';

export interface LookbookItem {
  id: string;
  category: string;
  tag: string;
  title: string;
  model: string;
  location: string;
  engine: string;
  renderTime: string;
  credits: number;
  flatlayUrl: string;
  renderUrl: string;
  promptSnippet: string;
}

export const LOOKBOOK_ITEMS: LookbookItem[] = [
  {
    id: 'look-saree',
    category: 'Indian Ethnic',
    tag: 'BANARASI SILK · AW/26',
    title: 'Emerald Kanjivaram Zari Saree',
    model: 'Mira K. (Mumbai)',
    location: 'Palatial Sunlit Courtyard',
    engine: 'Google Gemini 2.1 (Ultra Realism)',
    renderTime: '1.2s',
    credits: 2,
    flatlayUrl: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=800&q=90',
    renderUrl: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=1400&q=95',
    promptSnippet: 'Soft morning raking light, authentic gold zari weave reflectance, natural pleating drape.',
  },
  {
    id: 'look-lehenga',
    category: 'Indian Ethnic',
    tag: 'BRIDAL COUTURE · 08 IMAGES',
    title: 'Crimson Velvet Floral Embroidered Lehenga',
    model: 'Ananya S. (Jaipur)',
    location: 'Amber Fort Architectural Arch',
    engine: 'Seedream 5.5 (Speed & Draping)',
    renderTime: '0.9s',
    credits: 4,
    flatlayUrl: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=800&q=90',
    renderUrl: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=1400&q=95',
    promptSnippet: 'Heavy flare volumetric simulation, hand-embroidery thread texture, golden hour warmth.',
  },
  {
    id: 'look-menswear',
    category: 'Western Couture',
    tag: 'SARTORIAL · BESPOKE',
    title: 'Double-Breasted Italian Wool Overcoat',
    model: 'Julian V. (Milan)',
    location: 'Brutalist Concrete Gallery',
    engine: 'Google Gemini 2.1 (Ultra Realism)',
    renderTime: '1.3s',
    credits: 2,
    flatlayUrl: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=800&q=90',
    renderUrl: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1400&q=95',
    promptSnippet: 'Razor-sharp lapel roll, structured shoulder drape, high-contrast architectural lighting.',
  },
  {
    id: 'look-gown',
    category: 'Western Couture',
    tag: 'EVENINGWEAR · RED CARPET',
    title: 'Sculptural Duchesse Satin Runway Gown',
    model: 'Elena R. (Paris)',
    location: 'Chiaroscuro Daylight Studio',
    engine: 'Fal Creative (Specular Reflection)',
    renderTime: '1.5s',
    credits: 4,
    flatlayUrl: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=800&q=90',
    renderUrl: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1400&q=95',
    promptSnippet: 'Liquid sheen gradient, architectural train flow, hour-glass couture seam fidelity.',
  },
  {
    id: 'look-kurti',
    category: 'Indian Ethnic',
    tag: 'CASUAL LUXURY · SS/26',
    title: 'Raw Chanderi Silk Kurti Ensemble',
    model: 'Devi R. (Bengaluru)',
    location: 'Minimal Modern Daylight Loft',
    engine: 'GPT Image 2.5 (Commercial)',
    renderTime: '1.4s',
    credits: 2,
    flatlayUrl: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=800&q=90',
    renderUrl: 'https://images.unsplash.com/photo-1566737236500-c8ac43014a67?auto=format&fit=crop&w=1400&q=95',
    promptSnippet: 'Nordic diffuse window illumination, clean linen transparency, relaxed elegance.',
  },
  {
    id: 'look-streetwear',
    category: 'Western Couture',
    tag: 'AVANT-GARDE · 04 LOOKS',
    title: 'Heavyweight Selvedge Trench & Pleated Cargo',
    model: 'Kenji T. (Tokyo)',
    location: 'Shibuya Neon Night Studio',
    engine: 'Seedream 5.5 (Speed & Draping)',
    renderTime: '0.8s',
    credits: 2,
    flatlayUrl: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=90',
    renderUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1400&q=95',
    promptSnippet: '14oz ring-spun denim crease mapping, cinematic rim lighting, structured posture.',
  },
];

export const LookbookSection: React.FC = () => {
  const [filter, setFilter] = useState<'All' | 'Indian Ethnic' | 'Western Couture'>('All');
  const [activeItem, setActiveItem] = useState<LookbookItem | null>(null);

  const filtered = filter === 'All'
    ? LOOKBOOK_ITEMS
    : LOOKBOOK_ITEMS.filter((i) => i.category === filter);

  return (
    <section className="py-20 border-t border-white/10 bg-[#0e0e11] text-white" id="lookbook">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-emerald-400 uppercase tracking-widest mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              01 // Interactive Editorial Lookbook
            </div>
            <h2 className="text-3xl sm:text-5xl font-display font-light text-white tracking-tight">
              Campaigns created in <em className="text-emerald-400 not-italic">seconds.</em>
            </h2>
            <p className="mt-3 text-slate-400 text-sm max-w-xl">
              Inspect how flat-lay garment cuts are draped with photorealistic physics across ethnic couture and Western tailoring.
            </p>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-2 bg-white/5 p-1 rounded-full border border-white/10 self-start md:self-auto">
            {(['All', 'Indian Ethnic', 'Western Couture'] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => setFilter(cat)}
                className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${
                  filter === cat
                    ? 'bg-emerald-400 text-black font-semibold shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Lookbook Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item) => (
            <div
              key={item.id}
              onClick={() => setActiveItem(item)}
              className="group cursor-pointer rounded-2xl border border-white/10 bg-white/[0.02] hover:bg-white/[0.05] hover:border-emerald-400/40 transition-all overflow-hidden flex flex-col justify-between"
            >
              <div className="relative aspect-[3/4] overflow-hidden bg-black/60">
                <img
                  src={item.renderUrl}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />

                {/* Flatlay inset pill */}
                <div className="absolute bottom-3 left-3 flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-black/70 backdrop-blur-md border border-white/10">
                  <img
                    src={item.flatlayUrl}
                    alt="Source"
                    className="w-6 h-6 rounded object-cover border border-white/20"
                  />
                  <span className="text-[10px] font-mono font-medium text-slate-300">
                    Source Flat-Lay
                  </span>
                </div>

                {/* Open inspection button */}
                <div className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/70 backdrop-blur-md border border-white/10 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity">
                  <ArrowUpRight size={15} />
                </div>
              </div>

              <div className="p-5">
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 uppercase mb-1">
                  <span>{item.tag}</span>
                  <span className="text-emerald-400 font-semibold">{item.renderTime}</span>
                </div>
                <h3 className="text-base font-semibold text-white group-hover:text-emerald-400 transition-colors">
                  {item.title}
                </h3>
                <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
                  <span>{item.model}</span>
                  <span className="font-mono text-[11px] text-slate-500">{item.engine.split(' ')[0]}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Detail Lightbox / Drawer Modal */}
      {activeItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in"
          onClick={() => setActiveItem(null)}
        >
          <div
            className="w-full max-w-4xl rounded-2xl border border-white/15 bg-[#121215] p-6 shadow-2xl relative grid grid-cols-1 md:grid-cols-2 gap-6"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setActiveItem(null)}
              className="absolute right-4 top-4 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors z-10"
            >
              <X size={18} />
            </button>

            {/* Visual Viewport */}
            <div className="rounded-xl overflow-hidden border border-white/10 relative aspect-[3/4]">
              <img
                src={activeItem.renderUrl}
                alt={activeItem.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-3 left-3 right-3 p-3 rounded-lg bg-black/80 backdrop-blur-md border border-white/15 flex items-center gap-3">
                <img
                  src={activeItem.flatlayUrl}
                  alt="Flat-Lay Source"
                  className="w-12 h-12 rounded object-cover border border-white/20 shrink-0"
                />
                <div className="text-xs">
                  <div className="font-mono text-[10px] uppercase text-emerald-400 font-bold">
                    Source Flat-Lay Input
                  </div>
                  <div className="text-slate-300 font-medium">Fabric & print preserved 1:1</div>
                </div>
              </div>
            </div>

            {/* Spec & Art Direction Details */}
            <div className="flex flex-col justify-between py-2">
              <div>
                <span className="text-[10px] font-mono text-emerald-400 uppercase tracking-widest font-bold">
                  {activeItem.tag}
                </span>
                <h3 className="text-2xl font-display font-medium text-white mt-1">
                  {activeItem.title}
                </h3>

                <div className="mt-6 space-y-3 text-xs">
                  <div className="p-3 rounded-lg border border-white/10 bg-white/[0.02]">
                    <span className="text-[10px] font-mono uppercase text-slate-400 block mb-1">
                      Art Direction Prompt
                    </span>
                    <p className="text-slate-200 italic font-serif">
                      "{activeItem.promptSnippet}"
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-2.5 rounded border border-white/10 bg-white/[0.02]">
                      <span className="text-[10px] font-mono uppercase text-slate-400 block">AI Engine</span>
                      <strong className="text-white text-xs">{activeItem.engine}</strong>
                    </div>
                    <div className="p-2.5 rounded border border-white/10 bg-white/[0.02]">
                      <span className="text-[10px] font-mono uppercase text-slate-400 block">Location</span>
                      <strong className="text-white text-xs">{activeItem.location}</strong>
                    </div>
                    <div className="p-2.5 rounded border border-white/10 bg-white/[0.02]">
                      <span className="text-[10px] font-mono uppercase text-slate-400 block">Model Identity</span>
                      <strong className="text-white text-xs">{activeItem.model}</strong>
                    </div>
                    <div className="p-2.5 rounded border border-white/10 bg-white/[0.02]">
                      <span className="text-[10px] font-mono uppercase text-slate-400 block">Render Latency</span>
                      <strong className="text-emerald-400 font-mono text-xs">{activeItem.renderTime}</strong>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-white/10 flex items-center justify-between gap-4">
                <div className="text-xs font-mono">
                  <span className="text-slate-400">Credit cost: </span>
                  <span className="text-white font-bold">{activeItem.credits} Cr</span>
                </div>
                <Link
                  to="/app/photoshoot"
                  className="px-5 py-2.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-black text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors"
                >
                  <Camera size={14} /> Open in Studio
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
