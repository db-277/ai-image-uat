import React, { useState } from 'react';
import { HelpCircle, ChevronDown, Sparkles, Shield, Cpu, RefreshCw, Search, CheckCircle2 } from 'lucide-react';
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
    question: 'Does ATELIER alter intricate embroidery, gold zari, or micro-prints?',
    answer:
      'Never. ATELIER utilizes an isolated dual-stream reference pipeline that locks the raw garment texture, thread weave, and pattern geometry. Unlike generic diffusion models that hallucinate or melt fabric details, our prompt engine strictly enforces zero pattern transfer between garment zones (e.g. saree pallu to body fabric, or suit lapel to trousers).',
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
    <section className="py-24 border-t border-white/[0.08] bg-[#0a0a0e] text-[#f4f4f7] relative" id="faq">
      {/* Background ambient lighting */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-[#d4af37]/5 blur-3xl rounded-full pointer-events-none" />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 relative z-10">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-[10px] font-mono tracking-widest uppercase text-[#d4af37] mb-3">
            <HelpCircle size={13} />
            <span>05 // Enterprise Fashion & Technical FAQs</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-light tracking-tight text-white">
            Answers for <em>directors, buyers & engineers.</em>
          </h2>
          <p className="mt-3 text-sm text-zinc-400">
            Everything you need to know about garment weave preservation, commercial rights, color consistency, and production scale.
          </p>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-8">
          {/* Category Filter Pills */}
          <div className="flex items-center gap-1.5 p-1 rounded-full bg-white/[0.03] border border-white/[0.08] overflow-x-auto max-w-full">
            {(['All', 'Fidelity', 'Licensing', 'Workflow', 'Integration'] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-mono transition-all ${
                  activeCategory === cat
                    ? 'bg-[#d4af37] text-black font-semibold shadow-md'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              placeholder="Search questions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white/[0.03] border border-white/[0.08] rounded-full text-white placeholder-zinc-500 focus:outline-none focus:border-[#d4af37] transition-colors"
            />
          </div>
        </div>

        {/* FAQ Accordion List */}
        <div className="space-y-3">
          {filtered.length === 0 ? (
            <div className="p-12 text-center rounded-2xl bg-white/[0.02] border border-white/[0.08] text-zinc-500 font-mono text-xs">
              No matching questions found for "{searchQuery}". Contact our studio directors for custom enterprise inquiries.
            </div>
          ) : (
            filtered.map((item) => {
              const isOpen = openId === item.id;
              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border transition-all overflow-hidden ${
                    isOpen
                      ? 'border-[#d4af37]/40 bg-white/[0.03] shadow-[0_4px_24px_rgba(0,0,0,0.5)]'
                      : 'border-white/[0.06] bg-white/[0.015] hover:border-white/[0.12] hover:bg-white/[0.025]'
                  }`}
                >
                  <button
                    onClick={() => setOpenId(isOpen ? null : item.id)}
                    className="w-full py-5 px-6 flex items-center justify-between text-left gap-4 cursor-pointer focus:outline-none"
                    aria-expanded={isOpen}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#d4af37]" />
                      <span className="text-base font-medium text-white tracking-tight">
                        {item.question}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {item.highlight && (
                        <span className="hidden md:inline-block text-[9px] font-mono px-2 py-0.5 rounded-full bg-[#d4af37]/15 text-[#e5c992] border border-[#d4af37]/30">
                          {item.highlight}
                        </span>
                      )}
                      <ChevronDown
                        size={16}
                        className={`text-zinc-400 transition-transform duration-300 ${isOpen ? 'rotate-180 text-[#d4af37]' : ''}`}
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
                        <div className="px-6 pb-6 pt-1 text-sm leading-relaxed text-zinc-300 border-t border-white/[0.05] mt-1 font-normal">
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
        <div className="mt-12 p-6 rounded-2xl bg-gradient-to-r from-white/[0.03] to-white/[0.01] border border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-full bg-[#d4af37]/15 border border-[#d4af37]/30 flex items-center justify-center text-[#d4af37] shrink-0">
              <CheckCircle2 size={18} />
            </div>
            <div>
              <div className="text-sm font-semibold text-white">Have bespoke enterprise requirements?</div>
              <div className="text-xs text-zinc-400">Custom model fine-tuning, on-premise deployments, or catalog SLAs over 10,000 SKUs.</div>
            </div>
          </div>
          <a
            href="mailto:directors@atelier.fashion"
            className="px-4 py-2 rounded-full text-xs font-mono font-semibold bg-white text-black hover:bg-[#e5c992] transition-colors shrink-0"
          >
            Speak With Visual Directors →
          </a>
        </div>
      </div>
    </section>
  );
};
