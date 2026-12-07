import React, { useState } from 'react';
import { ChevronDown, Search, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export interface FaqItem {
  id: string;
  category: 'Fidelity' | 'Licensing' | 'Workflow' | 'Integration';
  question: string;
  answer: string;
  highlight?: string;
}

export const FAQ_DATA: FaqItem[] = [
  {
    id: 'faq-fidelity',
    category: 'Fidelity',
    question: 'Does ATELIER alter intricate embroidery, lace trim, or micro-prints?',
    answer:
      'Never. ATELIER utilizes an isolated dual-stream reference pipeline that locks the raw garment texture, thread weave, and pattern geometry. Unlike generic diffusion models that hallucinate or melt fabric details, our prompt engine strictly enforces zero pattern transfer between garment zones (e.g. suit lapel to trousers, or lace trim to silk body).',
    highlight: 'Strict Weave & Color Isolation Lock',
  },
  {
    id: 'faq-licensing',
    category: 'Licensing',
    question: 'Are generated model images legally cleared for global commercial campaigns?',
    answer:
      'Yes, 100%. Every digital persona in our casting roster is either completely synthetic or signed under worldwide perpetual commercial AI likeness releases. You receive full commercial exploitation rights across billboards, print catalogs, social media, and digital storefronts with zero recurring talent royalties.',
    highlight: 'Full Commercial Exploitation Rights',
  },
  {
    id: 'faq-pantone',
    category: 'Fidelity',
    question: 'How do you guarantee color accuracy against physical dye swatches?',
    answer:
      'E-commerce returns often stem from color drift. ATELIER enforces strict color constancy calibrated to Delta-E < 1.4 under sRGB and Display P3 profiles. The garment color is treated as an immutable ground truth and is never modified to fit the background or atmospheric lighting.',
    highlight: 'Delta-E < 1.4 Color Constancy',
  },
  {
    id: 'faq-inputs',
    category: 'Workflow',
    question: 'What quality of garment photos do I need to provide?',
    answer:
      'You do not need an expensive ghost mannequin or studio photography. Clean smartphone photos taken on a flat table, hanger, or mannequin work immediately. Our neural pre-processor automatically segments the apparel, normalizes lighting, and removes background artifacts.',
    highlight: 'Smartphone Flat-Lays Supported',
  },
  {
    id: 'faq-angles',
    category: 'Workflow',
    question: 'Can I generate consistent multi-angle views (front, 45°, back, macro) of the same garment?',
    answer:
      'Yes. In the Photoshoot Studio, you can toggle multiple framing angles (Full Body, Editorial 3/4, Close-up Fabric Zoom, and Back Drape) while locking the exact model face identity, skin undertones, and lighting mood across the entire lookbook series.',
    highlight: '360° Multi-Angle Consistency',
  },
  {
    id: 'faq-api',
    category: 'Integration',
    question: 'Can we connect ATELIER to Shopify, ERPs, or custom catalog pipelines?',
    answer:
      'Yes. Enterprise accounts have access to our high-throughput REST API and webhooks. You can queue hundreds of raw SKU images via automated scripts and receive production-ready 4K WebP/PNG assets directly delivered into your Cloudflare R2, AWS S3, or Supabase storage buckets.',
    highlight: 'Automated REST API & Webhooks',
  },
  {
    id: 'faq-resolution',
    category: 'Workflow',
    question: 'What resolutions and file formats are exported for production?',
    answer:
      'Renders export in 1K (optimized eCommerce WebP/JPEG), 2K Ultra (Retina displays), and 4K Ultra High-Resolution (suitable for large-format print lookbooks and billboards) with client-side batch ZIP downloads via fflate.',
    highlight: 'Up to 4K Ultra Uncompressed Export',
  },
  {
    id: 'faq-models',
    category: 'Licensing',
    question: 'Can we train or customize proprietary avatars exclusive to our brand?',
    answer:
      'Yes. Through our Avatar Customizer and Brand Persona Engine, enterprise labels can direct exclusive virtual models with customized demographics, bone structure, age, and expressions that remain proprietary to your brand alone.',
    highlight: 'Exclusive Proprietary Brand Personas',
  },
];

export const FaqSection: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState<'All' | 'Fidelity' | 'Licensing' | 'Workflow' | 'Integration'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>('faq-fidelity');

  const filtered = FAQ_DATA.filter((item) => {
    const matchesCategory = activeCategory === 'All' || item.category === activeCategory;
    const matchesSearch =
      item.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.answer.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <section className="py-24 border-t border-zinc-200/70 bg-white text-zinc-950 relative" id="faq">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 relative z-10">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-zinc-500 block mb-2">
            Frequently Asked Questions
          </span>
          <h2 className="text-3xl sm:text-5xl font-serif font-light tracking-tight text-zinc-950">
            Answers for <em className="italic text-zinc-600">directors & buyers.</em>
          </h2>
          <p className="mt-3 text-sm text-zinc-600">
            Everything you need to know about garment weave preservation, commercial rights, color consistency, and production scale.
          </p>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-8">
          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center justify-center gap-1 p-1 rounded-2xl sm:rounded-full bg-zinc-100 border border-zinc-200/80 max-w-full">
            {(['All', 'Fidelity', 'Licensing', 'Workflow', 'Integration'] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                  activeCategory === cat
                    ? 'bg-zinc-950 text-white shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              placeholder="Search questions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAF9F6] border border-zinc-200 rounded-full text-zinc-950 placeholder-zinc-400 focus:outline-none focus:border-zinc-950 transition-colors"
            />
          </div>
        </div>

        {/* FAQ Accordion List inside Soft Rounded Container */}
        <div className="p-3 sm:p-5 rounded-3xl bg-[#F7F6F3] border border-zinc-200/80 space-y-2.5">
          {filtered.length === 0 ? (
            <div className="p-12 text-center rounded-2xl bg-white border border-zinc-200 text-zinc-500 font-mono text-xs">
              No matching questions found for "{searchQuery}". Contact our studio directors for custom enterprise inquiries.
            </div>
          ) : (
            filtered.map((item) => {
              const isOpen = openId === item.id;
              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border transition-all overflow-hidden bg-white ${
                    isOpen
                      ? 'border-zinc-950/30 shadow-sm'
                      : 'border-zinc-200/70 hover:border-zinc-300'
                  }`}
                >
                  <button
                    onClick={() => setOpenId(isOpen ? null : item.id)}
                    className="w-full py-4 px-5 flex items-center justify-between text-left gap-4 cursor-pointer focus:outline-none"
                    aria-expanded={isOpen}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-1.5 h-1.5 rounded-full bg-zinc-950 shrink-0" />
                      <span className="text-sm sm:text-base font-medium text-zinc-950 tracking-tight">
                        {item.question}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {item.highlight && (
                        <span className="hidden md:inline-block text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-700 border border-zinc-200">
                          {item.highlight}
                        </span>
                      )}
                      <ChevronDown
                        size={16}
                        className={`text-zinc-500 transition-transform duration-300 ${isOpen ? 'rotate-180 text-zinc-950' : ''}`}
                      />
                    </div>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                      >
                        <div className="px-5 pb-5 pt-1 text-sm leading-relaxed text-zinc-600 border-t border-zinc-100 mt-1 font-normal">
                          {item.answer}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })
          )}
        </div>

        {/* Support Callout */}
        <div className="mt-8 p-6 rounded-2xl border border-zinc-950/15 bg-white flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-950 shrink-0">
              <CheckCircle2 size={18} />
            </div>
            <div>
              <div className="text-sm font-semibold text-zinc-950">Have bespoke enterprise requirements?</div>
              <div className="text-xs text-zinc-600">Custom model fine-tuning, on-premise deployments, or catalog SLAs over 10,000 SKUs.</div>
            </div>
          </div>
          <a
            href="mailto:directors@atelier.fashion"
            className="px-5 py-2.5 rounded-full text-xs font-medium bg-zinc-950 text-white hover:bg-zinc-800 transition-colors shrink-0"
          >
            Speak With Visual Directors →
          </a>
        </div>
      </div>
    </section>
  );
};
