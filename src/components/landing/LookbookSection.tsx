import React, { useState } from 'react';
import { Camera, X } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { PerspectiveCarousel } from '../ui/atelier-motion';
import { creativeAssetUrl } from '../../lib/creatives-cdn';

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
    id: 'lb-camel-coat',
    category: 'Womenswear',
    tag: 'OUTERWEAR · AW/26',
    title: 'Oversized Camel Cashmere Wrap Coat',
    model: 'Camille D. (Paris)',
    location: 'Sunlit European Limestone Street',
    engine: 'Google Gemini 2.1 (Ultra Realism)',
    renderTime: '1.1s',
    credits: 2,
    flatlayUrl: creativeAssetUrl('/creatives/lb-camel-coat.jpg'),
    renderUrl: creativeAssetUrl('/creatives/lb-camel-coat.jpg'),
    promptSnippet: '85mm street editorial motion, camel cashmere wrap coat over ivory ribbed knit.',
  },
  {
    id: 'lb-linen-suit',
    category: 'Menswear',
    tag: 'TAILORING · SS/26',
    title: 'Slate-Gray Double-Breasted Linen Suit',
    model: 'Matteo B. (Milan)',
    location: 'Mediterranean Stone Courtyard',
    engine: 'Google Gemini 2.1 (Ultra Realism)',
    renderTime: '1.2s',
    credits: 2,
    flatlayUrl: creativeAssetUrl('/creatives/lb-linen-suit.jpg'),
    renderUrl: creativeAssetUrl('/creatives/lb-linen-suit.jpg'),
    promptSnippet: 'Relaxed slate linen tailoring over crisp white tee, natural courtyard daylight.',
  },
  {
    id: 'lb-kids-girl',
    category: 'Kidswear',
    tag: 'KIDS STUDIO · SS/26',
    title: 'Cropped Denim Jacket & Ribbed Knit Dress',
    model: 'Mia V. (London)',
    location: 'Minimalist Daylight Studio',
    engine: 'Seedream 5.5 (Speed & Draping)',
    renderTime: '0.9s',
    credits: 2,
    flatlayUrl: creativeAssetUrl('/creatives/lb-kids-girl.jpg'),
    renderUrl: creativeAssetUrl('/creatives/lb-kids-girl.jpg'),
    promptSnippet: 'Light-wash cropped denim over cream ribbed knit dress, clean studio daylight.',
  },
  {
    id: 'lb-ivory-blouse',
    category: 'Womenswear',
    tag: 'CONTEMPORARY · GALLERY',
    title: 'Ivory Silk Asymmetric Blouse & Wool Trousers',
    model: 'Nadia K. (Berlin)',
    location: 'Minimalist Modern Art Gallery',
    engine: 'Fal Creative (Specular Reflection)',
    renderTime: '1.4s',
    credits: 4,
    flatlayUrl: creativeAssetUrl('/creatives/lb-ivory-blouse.jpg'),
    renderUrl: creativeAssetUrl('/creatives/lb-ivory-blouse.jpg'),
    promptSnippet: 'Asymmetric ivory silk sheen tucked into wide-leg black wool trousers, window light.',
  },
  {
    id: 'lb-denim-overshirt',
    category: 'Menswear',
    tag: 'DENIM · STUDIO',
    title: 'Raw Indigo Selvedge Denim Overshirt',
    model: 'Devon R. (New York)',
    location: 'Industrial Concrete Loft',
    engine: 'GPT Image 2.5 (Commercial)',
    renderTime: '1.0s',
    credits: 2,
    flatlayUrl: creativeAssetUrl('/creatives/lb-denim-overshirt.jpg'),
    renderUrl: creativeAssetUrl('/creatives/lb-denim-overshirt.jpg'),
    promptSnippet: 'Boxy raw indigo denim overshirt over heavyweight cream tee, crisp loft light.',
  },
  {
    id: 'lb-kids-boy',
    category: 'Kidswear',
    tag: 'KIDS STUDIO · AW/26',
    title: 'Tailored Beige Linen Overshirt & Chinos',
    model: 'Leo T. (Amsterdam)',
    location: 'Minimalist Concrete Studio',
    engine: 'Seedream 5.5 (Speed & Draping)',
    renderTime: '0.9s',
    credits: 2,
    flatlayUrl: creativeAssetUrl('/creatives/lb-kids-boy.jpg'),
    renderUrl: creativeAssetUrl('/creatives/lb-kids-boy.jpg'),
    promptSnippet: 'Relaxed beige linen overshirt over white tee and navy chinos, soft studio light.',
  },
];

export const LookbookSection: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [activeItem, setActiveItem] = useState<LookbookItem | null>(null);

  const filtered = LOOKBOOK_ITEMS;
  const safeIndex = activeIndex >= filtered.length ? 0 : activeIndex;

  return (
    <section className="py-24 bg-white text-zinc-950" id="lookbook">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* Clean Editorial Header */}
        <div className="mb-10">
          <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-zinc-500 block mb-2">
            Curated Lookbook
          </span>
          <h2 className="text-3xl sm:text-5xl font-serif font-light tracking-tight text-zinc-950">
            Editorial <em className="italic text-zinc-600">campaigns,</em> created in seconds.
          </h2>
        </div>

        {/* 3D Perspective Carousel */}
        <div className="mb-10 rounded-3xl border border-zinc-200/80 bg-[#FAF9F6] p-4 sm:p-6">
          <PerspectiveCarousel
            slides={filtered.map((item) => ({
              id: item.id,
              title: item.title,
              subtitle: item.model,
              tag: item.tag,
              image: item.renderUrl,
              meta: `${item.engine.split(' ')[0]} · ${item.renderTime} · ${item.credits} Credits`,
            }))}
            activeIndex={safeIndex}
            onSelectIndex={setActiveIndex}
            onInspectSlide={(slide) => {
              const found = filtered.find((f) => f.id === slide.id);
              if (found) setActiveItem(found);
            }}
          />
        </div>

        {/* Pure-Visual Portrait Strip (Zero Text Clutter at Rest) */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
          {filtered.map((item, idx) => {
            const isSelected = idx === safeIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`group relative aspect-[3/4] rounded-xl overflow-hidden transition-all text-left ${
                  isSelected
                    ? 'ring-2 ring-zinc-950 ring-offset-2 ring-offset-white shadow-lg'
                    : 'opacity-80 hover:opacity-100'
                }`}
              >
                <img
                  src={item.renderUrl}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <span className="absolute bottom-2.5 left-2.5 right-2.5 text-[11px] font-medium text-white truncate opacity-0 group-hover:opacity-100 transition-opacity">
                  {item.title}
                </span>
              </button>
            );
          })}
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
