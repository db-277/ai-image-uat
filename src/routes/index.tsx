import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowDown, ArrowUpRight, Check, CirclePlay, Sparkles, Layers, ShieldCheck, Compass, Sliders, Zap } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useState } from 'react'
import { PublicNav } from '../components/public-nav'
import { StudioTimezones } from '../components/landing/StudioTimezones'
import { BeforeAfterSlider } from '../components/landing/BeforeAfterSlider'
import { LookbookSection } from '../components/landing/LookbookSection'
import { EngineShowcase } from '../components/landing/EngineShowcase'
import { DemographicsGrid } from '../components/landing/DemographicsGrid'
import { RoiCalculator } from '../components/landing/RoiCalculator'
import { JournalSection } from '../components/landing/JournalSection'
import { FaqSection } from '../components/landing/FaqSection'

export const Route = createFileRoute('/')({ component: Home })

interface HeroPreset {
  id: string
  label: string
  badge: string
  category: string
  beforeImage: string
  afterImage: string
  beforeLabel: string
  afterLabel: string
  modelTag: string
  engineTag: string
  specs: string
}

const HERO_PRESETS: HeroPreset[] = [
  {
    id: 'saree',
    label: 'Banarasi Zari Saree',
    badge: 'ROYAL ETHNIC',
    category: 'INDIAN ROYAL HAUTE COUTURE',
    beforeImage: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=1200&q=90',
    afterImage: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=1600&q=95',
    beforeLabel: 'RAW 100% SILK ZARI FLAT-LAY',
    afterLabel: 'NEURAL 4K STUDIO DRAPE',
    modelTag: 'Mira K. · Mumbai Heritage Palace',
    engineTag: 'Gemini 2.1 Ultra · 99.8% Zari Lock',
    specs: '600 GSM Silk · Gold Thread Reflectance · Natural Pallu Fall',
  },
  {
    id: 'menswear',
    label: 'Italian Wool Overcoat',
    badge: 'MENSWEAR BESPOKE',
    category: 'MILANESE SARTORIAL BESPOKE',
    beforeImage: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1200&q=90',
    afterImage: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1600&q=95',
    beforeLabel: 'VIRGIN WOOL HOUNDSTOOTH TEXTILE',
    afterLabel: 'STUDIO DIRECTED RENDER',
    modelTag: 'Julian V. · Architectural Concrete Loft',
    engineTag: 'Seedream 5.5 · Volumetric Lapel Physics',
    specs: 'Heavy Drape Structure · Micro-Twill Weave · Sharp Peak Lapels',
  },
  {
    id: 'eveningwear',
    label: 'Duchesse Satin Gown',
    badge: 'PARISIAN COUTURE',
    category: 'PARISIAN HAUTE COUTURE',
    beforeImage: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1200&q=90',
    afterImage: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1600&q=95',
    beforeLabel: 'SILK DUCHESSE FLAT CUT',
    afterLabel: 'RUNWAY EDITORIAL RENDER',
    modelTag: 'Elena R. · Chiaroscuro Daylight Studio',
    engineTag: 'Fal Creative · High-Key Specular Gleam',
    specs: 'Liquid Sheen Gradient · Fluid Train Flow · Architectural Seam',
  },
  {
    id: 'streetwear',
    label: 'Tokyo Selvedge Denim',
    badge: 'AVANT-GARDE',
    category: 'CONTEMPORARY AVANT-GARDE',
    beforeImage: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=1200&q=90',
    afterImage: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1600&q=95',
    beforeLabel: '14OZ RAW SELVEDGE FLAT-LAY',
    afterLabel: 'EDITORIAL CAMPAIGN 4K',
    modelTag: 'Kenji T. · Brutalist Studio Daylight',
    engineTag: 'GPT Image 2.5 · Denim Crease Mapping',
    specs: 'Heavy Ring-Spun Texture · Natural Wash Fade · Oversized Fit',
  },
]

function Home() {
  const [activePreset, setActivePreset] = useState<HeroPreset>(HERO_PRESETS[0])

  return (
    <div className="site-shell min-h-screen bg-[#08080a] text-[#f4f4f7]">
      {/* 1. Global Studio Timezone Ticker */}
      <StudioTimezones />

      {/* 2. Top Navigation */}
      <PublicNav />

      {/* 3. Hero Section with Interactive Multi-Preset Before/After Split-Compare Slider */}
      <section className="hero-section">
        <motion.div
          className="hero-copy"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="eyebrow flex items-center gap-2">
            <span className="eyebrow-line" />
            <span>AI VISUAL PRODUCTION STUDIO · MULTI-DEMOGRAPHIC</span>
          </div>

          <h1>
            Where Fabric Weave<br />
            Meets <em>Neural Direction.</em>
          </h1>

          <p className="hero-intro">
            From single flat-lay cutouts to complete high-fashion campaigns. Direct hyper-realistic drapes
            across royal Indian ethnicwear, bespoke Italian tailoring, and modern avant-garde silhouettes
            with zero physical photoshoots and absolute fabric fidelity.
          </p>

          {/* Interactive Preset Selector Pills */}
          <div className="mt-7 flex flex-wrap gap-2">
            {HERO_PRESETS.map((preset) => {
              const active = activePreset.id === preset.id
              return (
                <button
                  key={preset.id}
                  onClick={() => setActivePreset(preset)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-mono transition-all flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#d4af37] text-black font-semibold shadow-[0_0_18px_rgba(212,175,55,0.4)]'
                      : 'bg-white/[0.04] text-zinc-400 hover:text-white border border-white/[0.08] hover:border-white/20'
                  }`}
                >
                  <span className={`text-[9px] uppercase font-bold tracking-wider ${active ? 'text-black/80' : 'text-[#d4af37]'}`}>
                    {preset.badge}
                  </span>
                  <span>{preset.label}</span>
                </button>
              )
            })}
          </div>

          {/* CTAs */}
          <div className="hero-actions">
            <Link to="/signup" className="button button-dark group">
              <span>Launch Studio [ 4K ]</span>
              <ArrowUpRight size={16} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
            <a href="#lookbook" className="text-link">
              <CirclePlay size={18} />
              <span>Explore Lookbook</span>
            </a>
          </div>

          {/* Telemetry Footnote */}
          <div className="hero-footnote">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2 text-zinc-300 font-mono text-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="font-semibold text-[#e5c992]">{activePreset.modelTag}</span>
                <span className="text-zinc-600">·</span>
                <span className="text-zinc-400">{activePreset.engineTag}</span>
              </div>
              <div className="text-[11px] text-zinc-500 font-mono">
                {activePreset.specs}
              </div>
            </div>
          </div>
        </motion.div>

        {/* Hero Interactive Split-Compare Canvas */}
        <motion.div
          className="hero-art relative"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.9, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* Ambient Glow behind canvas */}
          <div className="absolute -inset-4 bg-gradient-to-tr from-[#d4af37]/15 via-emerald-500/10 to-transparent blur-3xl pointer-events-none rounded-3xl" />

          <div className="w-full max-w-[420px] mx-auto p-1 relative z-10">
            <AnimatePresence mode="wait">
              <motion.div
                key={activePreset.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.3 }}
              >
                <BeforeAfterSlider
                  beforeImage={activePreset.beforeImage}
                  afterImage={activePreset.afterImage}
                  beforeLabel={activePreset.beforeLabel}
                  afterLabel={activePreset.afterLabel}
                  category={activePreset.category}
                  aspectRatio="4/5"
                />
              </motion.div>
            </AnimatePresence>

            {/* Live studio camera telemetry overlay */}
            <div className="mt-3.5 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.08] backdrop-blur-md flex items-center justify-between text-[10px] font-mono text-zinc-400">
              <div className="flex items-center gap-2">
                <span className="text-emerald-400 font-bold uppercase">✦ LIVE ENGINE</span>
                <span className="text-zinc-500">|</span>
                <span>ISO 100 · 85MM F/1.4 · DIFFUSE DAYLIGHT</span>
              </div>
              <div className="text-[#e5c992] font-semibold">4K RESOLUTION</div>
            </div>
          </div>
        </motion.div>

        {/* Bottom Hero Ribbon */}
        <div className="hero-bottom">
          <span>01 — 05 HIGH-FASHION SECTIONS</span>
          <span className="hero-scroll">
            SCROLL TO DIRECT <ArrowDown size={13} />
          </span>
          <span className="text-zinc-500">INDIVIDUAL GARMENT INTEGRITY · ZERO DIGITAL ARTIFACTS</span>
        </div>
      </section>

      {/* 4. Interactive Lookbook Showcase */}
      <LookbookSection />

      {/* 5. Multi-AI Engine Benchmark Showcase */}
      <EngineShowcase />

      {/* 6. Casting & Demographics Matrix */}
      <DemographicsGrid />

      {/* 7. Dynamic ROI & Pricing Calculator */}
      <RoiCalculator />

      {/* 8. Manifesto / Garment Truth Principle */}
      <section className="manifesto-section" id="approach">
        <div className="manifesto-side">
          <span className="eyebrow">A DIFFERENT KIND OF CREATIVE TOOL</span>
          <span className="manifesto-index">[ 05 — THE PRINCIPLE ]</span>
        </div>
        <div className="manifesto-main">
          <h2>
            Not just another image generator.{' '}
            <em>A better way to make fashion visible.</em>
          </h2>
          <p>
            ATELIER brings product fidelity, creative direction and production workflows into one
            considered space. Your garment stays at the centre. Everything else is yours to direct.
          </p>
          <Link to="/photoshoot" className="underlined-link">
            Explore the studio process <ArrowUpRight size={14} />
          </Link>
        </div>
        <div className="manifesto-aside">
          <div className="manifesto-aside-number">
            01<span>/</span>03
          </div>
          <p>
            THE GARMENT IS THE<br />
            SOURCE OF TRUTH.
          </p>
        </div>
      </section>

      {/* 9. Fabric Fidelity Standards */}
      <section className="fidelity-section">
        <div className="fidelity-visual">
          <img
            src="https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=1400&q=90"
            alt="Fabric fidelity detail"
          />
          <div className="fidelity-callout">
            <span>GARMENT FIDELITY</span>
            <strong>
              Keep the detail.<br />
              Change the world.
            </strong>
            <span className="callout-line" />
          </div>
        </div>
        <div className="fidelity-copy">
          <div className="eyebrow">THE ATELIER STANDARD / 01</div>
          <h2>
            Good imagery<br />
            starts with <em>getting<br />the garment right.</em>
          </h2>
          <p>
            Fabric, silhouette, print, drape and finish are not details to approximate. They are the
            product. ATELIER is designed around garment-aware workflows that keep those details
            visible and controllable.
          </p>
          <ul>
            <li>
              <Check size={16} /> Source-led creative workflows
            </li>
            <li>
              <Check size={16} /> Reference-aware direction controls
            </li>
            <li>
              <Check size={16} /> Consistent looks across a collection
            </li>
          </ul>
        </div>
      </section>

      {/* 10. High-Fashion Editorial Journal & Field Studies */}
      <JournalSection />

      {/* 11. Enterprise Technical & Commercial FAQ Accordion */}
      <FaqSection />

      {/* 12. Closing Call to Action & Footer */}
      <section className="closing-section">
        <div className="closing-top">
          <span className="eyebrow">YOUR NEXT COLLECTION STARTS HERE</span>
          <span className="font-mono text-xs text-zinc-500">ATELIER / EST. 2026</span>
        </div>
        <h2>
          Make the image<br />
          you <em>had in mind.</em>
        </h2>
        <div className="closing-bottom">
          <p>A considered creative space for the people who make, shape and sell fashion.</p>
          <Link to="/signup" className="button button-dark">
            Start creating <ArrowUpRight size={16} />
          </Link>
        </div>
        <div className="closing-wordmark">ATELIER</div>
      </section>

      <footer className="public-footer">
        <span>© 2026 ATELIER STUDIO</span>
        <span>MADE FOR THE LOVE OF THE GARMENT.</span>
        <div className="flex flex-wrap items-center gap-4">
          <a href="#lookbook">Lookbook</a>
          <a href="#pricing">ROI & Pricing</a>
          <Link to="/journal">Journal & Whitepapers</Link>
          <a href="#faq">Enterprise FAQ</a>
          <Link to="/photoshoot">Photoshoot Studio</Link>
          <Link to="/login">Log in</Link>
          <Link to="/signup">Get started</Link>
        </div>
      </footer>
    </div>
  )
}
