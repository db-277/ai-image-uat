import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { PublicNav } from '../components/public-nav'
import { creativeAssetUrl } from '../lib/creatives-cdn'
import { LookbookSection } from '../components/landing/LookbookSection'
import { EngineShowcase } from '../components/landing/EngineShowcase'
import { DemographicsGrid } from '../components/landing/DemographicsGrid'
import { RoiCalculator } from '../components/landing/RoiCalculator'
import { JournalSection } from '../components/landing/JournalSection'
import { FaqSection } from '../components/landing/FaqSection'
import {
  ScrollProgressBar,
  KineticText,
  MagneticButton,
  FadeInView,
} from '../components/ui/atelier-motion'

export const Route = createFileRoute('/')({ component: Home })

const PIPELINE_STEPS = [
  {
    step: '01',
    title: 'Upload Garment',
    caption: 'Flat-lay, hanger, or ghost-mannequin SKU',
    image: creativeAssetUrl('/creatives/step1-garment-blazer.jpg'),
  },
  {
    step: '02',
    title: 'Select Model & Direction',
    caption: 'Pick your cast, pose, lighting & set',
    image: creativeAssetUrl('/creatives/step2-model-portrait.jpg'),
  },
  {
    step: '03',
    title: 'Photoshoot Ready',
    caption: '4K campaign look with exact drape & fit',
    image: creativeAssetUrl('/creatives/step3-photoshoot-blazer.jpg'),
  },
]

const TURN_THIS_PAIRS = [
  {
    id: 'blazer-pair',
    title: 'Espresso Double-Breasted Wool Blazer',
    garmentImage: creativeAssetUrl('/creatives/step1-garment-blazer.jpg'),
    campaignImage: creativeAssetUrl('/creatives/step3-photoshoot-blazer.jpg'),
  },
  {
    id: 'coat-pair',
    title: 'Charcoal Cashmere Tailored Overcoat',
    garmentImage: creativeAssetUrl('/creatives/turnthis-menswear-coat.jpg'),
    campaignImage: creativeAssetUrl('/creatives/lookbook-menswear-coat.jpg'),
  },
  {
    id: 'bomber-pair',
    title: 'Olive Technical Bomber Jacket',
    garmentImage: creativeAssetUrl('/creatives/turnthis-olive-bomber.jpg'),
    campaignImage: creativeAssetUrl('/creatives/lookbook-streetwear.jpg'),
  },
]

function Home() {
  return (
    <div className="site-shell min-h-screen bg-white text-zinc-950">
      <ScrollProgressBar />

      {/* 1. Sticky Gallery-White Top Navigation */}
      <PublicNav />

      {/* 2. AI Studio Transformation Hero (Clearly shows Flat-Lay -> AI Model Shoot) */}
      <section className="relative bg-[#FAF9F6] text-zinc-950 border-b border-zinc-200/70 pt-14 pb-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left: Clear AI Photoshoot Platform Value Prop */}
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3.5 py-1 text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-600 mb-5">
              AI Fashion Photoshoot Studio
            </span>

            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[62px] font-normal tracking-tight leading-[1.04] text-zinc-950">
              <KineticText
                lines={[
                  { text: 'Turn Garments Into' },
                  { text: 'Editorial Campaigns.', italic: true },
                ]}
              />
            </h1>

            <p className="mt-5 text-sm sm:text-base text-zinc-600 max-w-lg leading-relaxed font-normal">
              Upload any flat-lay or hanger photo, cast or customise your AI model, and generate 4K catalog &amp; editorial shoots without booking physical studios.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <MagneticButton>
                <Link
                  to="/signup"
                  className="px-7 py-3.5 rounded-full bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold tracking-wide transition-all inline-flex items-center gap-2 shadow-sm"
                >
                  <span>Start Creating</span>
                  <ArrowUpRight size={15} />
                </Link>
              </MagneticButton>
              <a
                href="#lookbook"
                className="px-6 py-3.5 rounded-full bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-800 text-xs font-medium transition-all"
              >
                Explore Lookbook
              </a>
            </div>
          </div>

          {/* Right: Dedicated Flat-Lay -> AI Studio Model Visual */}
          <div className="lg:col-span-6">
            <div className="relative rounded-2xl border border-zinc-200/90 bg-white p-4 sm:p-5 shadow-[0_24px_60px_rgba(0,0,0,0.06)]">
              <div className="grid grid-cols-2 gap-3 sm:gap-4 items-stretch relative">
                {/* Input: Garment Flat-Lay */}
                <div className="flex flex-col">
                  <div className="aspect-[3/4] rounded-xl bg-[#F3F2EE] border border-zinc-200/70 p-2.5 overflow-hidden">
                    <img
                      src={creativeAssetUrl('/creatives/hero-flatlay-trench.jpg')}
                      alt="Uploaded garment flat-lay input"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between px-1">
                    <span className="text-[11px] font-semibold text-zinc-900">1. Garment Input</span>
                    <span className="text-[10px] font-mono text-zinc-500">FLAT-LAY</span>
                  </div>
                </div>

                {/* Center Arrow Connector */}
                <div
                  aria-hidden="true"
                  className="hidden sm:flex absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 z-10 h-9 w-9 items-center justify-center rounded-full bg-zinc-950 text-white shadow-md border-2 border-white"
                >
                  <ArrowRight size={15} />
                </div>

                {/* Output: AI Studio Model Shoot */}
                <div className="flex flex-col">
                  <div className="aspect-[3/4] rounded-xl bg-zinc-100 border border-zinc-200/70 overflow-hidden">
                    <img
                      src={creativeAssetUrl('/creatives/hero-model-trench.jpg')}
                      alt="AI generated studio model photoshoot output"
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between px-1">
                    <span className="text-[11px] font-semibold text-zinc-900">2. AI Model Shoot</span>
                    <span className="text-[10px] font-mono text-emerald-700 font-semibold">4K READY</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Elevated Customer Metrics Card (Fash-Inspired Floating Strip) */}
      <section className="relative z-20 -mt-12 px-4 sm:px-6">
        <FadeInView className="max-w-5xl mx-auto rounded-2xl bg-white border border-zinc-200/80 shadow-[0_20px_60px_rgba(0,0,0,0.08)] px-6 py-7 sm:px-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center md:text-left">
            <div>
              <div className="text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-950">-90%</div>
              <div className="text-xs text-zinc-500 mt-1">Lower campaign production cost</div>
            </div>
            <div>
              <div className="text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-950">10×</div>
              <div className="text-xs text-zinc-500 mt-1">Faster seasonal collection launch</div>
            </div>
            <div>
              <div className="text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-950">99.8%</div>
              <div className="text-xs text-zinc-500 mt-1">Fabric, seam &amp; fit fidelity</div>
            </div>
            <div>
              <div className="text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-950">4K</div>
              <div className="text-xs text-zinc-500 mt-1">Print &amp; billboard master output</div>
            </div>
          </div>
        </FadeInView>
      </section>

      {/* 4. Three-Step Garment-to-Photoshoot Pipeline */}
      <section className="py-24 bg-[#FAF9F6] mt-12 border-y border-zinc-200/70" id="approach">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <FadeInView className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-zinc-500 block mb-2">
                Three-Step Studio Process
              </span>
              <h2 className="text-3xl sm:text-5xl font-serif font-light text-zinc-950 tracking-tight leading-tight">
                From garment to <em className="italic text-zinc-600">photoshoot ready.</em>
              </h2>
            </div>
            <Link
              to="/photoshoot"
              className="px-6 py-3 rounded-full bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center gap-2 transition-colors self-start md:self-auto"
            >
              <span>Try the Studio</span>
              <ArrowUpRight size={14} />
            </Link>
          </FadeInView>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 items-stretch">
            {PIPELINE_STEPS.map((item, idx) => (
              <FadeInView key={item.step} delay={idx * 0.12} className="relative flex flex-col">
                <div className="group rounded-2xl bg-white border border-zinc-200/90 overflow-hidden shadow-sm hover:shadow-[0_20px_50px_rgba(0,0,0,0.08)] transition-all flex-1 flex flex-col">
                  <div className="aspect-[3/4] overflow-hidden bg-zinc-100 relative">
                    <img
                      src={item.image}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-700"
                    />
                    <span className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-white/90 backdrop-blur-md text-[11px] font-mono font-semibold text-zinc-950 border border-zinc-200/80">
                      Step {item.step}
                    </span>
                  </div>
                  <div className="p-5 flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-serif text-zinc-950">{item.title}</h3>
                      <p className="text-xs text-zinc-500 mt-0.5">{item.caption}</p>
                    </div>
                    {idx < PIPELINE_STEPS.length - 1 && (
                      <span className="hidden md:flex w-8 h-8 rounded-full bg-zinc-100 text-zinc-950 items-center justify-center shrink-0">
                        <ArrowRight size={14} />
                      </span>
                    )}
                  </div>
                </div>
              </FadeInView>
            ))}
          </div>
        </div>
      </section>

      {/* 4b. "Turn This Into This" Garment-to-Campaign Showcase */}
      <section className="py-24 bg-white border-b border-zinc-200/70" id="transformations">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <FadeInView className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-zinc-500 block mb-2">
                Real Garment Transformations
              </span>
              <h2 className="text-3xl sm:text-5xl font-serif font-light text-zinc-950 tracking-tight">
                Turn flat-lays into <em className="italic text-zinc-600">editorial campaigns.</em>
              </h2>
            </div>
            <Link
              to="/signup"
              className="px-6 py-3 rounded-full bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center gap-2 transition-colors self-start md:self-auto"
            >
              <span>Create Yours Now</span>
              <ArrowUpRight size={14} />
            </Link>
          </FadeInView>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            {TURN_THIS_PAIRS.map((pair, idx) => (
              <FadeInView key={pair.id} delay={idx * 0.1}>
                <div className="group rounded-2xl overflow-hidden border border-zinc-200/90 bg-white shadow-sm hover:shadow-[0_24px_60px_rgba(0,0,0,0.1)] transition-all">
                  {/* Top Half: "turn this" Flat-Lay (Full garment visibility, zero crop) */}
                  <div className="relative aspect-[4/5] bg-[#F3F2EE] overflow-hidden border-b border-zinc-200/70 p-3">
                    <img
                      src={pair.garmentImage}
                      alt={`${pair.title} flat-lay`}
                      className="w-full h-full object-contain group-hover:scale-[1.02] transition-transform duration-500"
                    />
                    <span className="absolute bottom-3 left-4 text-2xl sm:text-[28px] font-extrabold tracking-tight text-zinc-900/90 select-none">
                      turn this
                    </span>
                  </div>

                  {/* Bottom Half: "into this" Sunlit Campaign */}
                  <div className="relative aspect-[3/4] bg-zinc-900 overflow-hidden">
                    <img
                      src={pair.campaignImage}
                      alt={`${pair.title} campaign`}
                      className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-700"
                    />
                    <span className="absolute top-3 left-4 text-2xl sm:text-[28px] font-extrabold tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.55)] select-none">
                      into this
                    </span>
                  </div>
                </div>
              </FadeInView>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Interactive Lookbook Showcase */}
      <LookbookSection />

      {/* 6. Multi-AI Engine Benchmark Showcase */}
      <EngineShowcase />

      {/* 7. Casting & Demographics Matrix */}
      <DemographicsGrid />

      {/* 8. Dynamic ROI & Pricing Calculator */}
      <RoiCalculator />

      {/* 9. High-Fashion Editorial Journal & Field Studies */}
      <JournalSection />

      {/* 10. Enterprise Technical & Commercial FAQ Accordion */}
      <FaqSection />

      {/* 11. Pre-Footer Bordered Banner + Deep Ink Footer */}
      <section className="py-16 bg-white px-4 sm:px-6">
        <div className="max-w-5xl mx-auto rounded-2xl border border-zinc-950 p-8 sm:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-zinc-500 block mb-2">
              Your Next Collection Starts Here
            </span>
            <h2 className="text-2xl sm:text-4xl font-serif font-light text-zinc-950 tracking-tight">
              Make the image you <em className="italic">had in mind.</em>
            </h2>
          </div>
          <MagneticButton>
            <Link
              to="/signup"
              className="px-7 py-3.5 rounded-full bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors shrink-0"
            >
              <span>Start Creating</span>
              <ArrowUpRight size={15} />
            </Link>
          </MagneticButton>
        </div>
      </section>

      <footer className="bg-zinc-950 text-white py-10 px-6 sm:px-[5%] border-t border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-400">
        <div className="font-mono tracking-[0.25em] text-white font-semibold">A · ATELIER</div>
        <div className="flex flex-wrap items-center justify-center gap-6">
          <a href="#lookbook" className="hover:text-white transition-colors">Lookbook</a>
          <a href="#engines" className="hover:text-white transition-colors">Engines</a>
          <a href="#pricing" className="hover:text-white transition-colors">ROI &amp; Pricing</a>
          <Link to="/journal" className="hover:text-white transition-colors">Journal</Link>
          <a href="#faq" className="hover:text-white transition-colors">FAQ</a>
          <Link to="/photoshoot" className="hover:text-white transition-colors">Studio</Link>
          <Link to="/privacy" className="hover:text-white transition-colors">Privacy</Link>
          <Link to="/terms" className="hover:text-white transition-colors">Terms</Link>
          <Link to="/login" className="hover:text-white transition-colors">Log in</Link>
        </div>
        <span className="font-mono text-[11px] text-zinc-500">© 2026 ATELIER STUDIO</span>
      </footer>
    </div>
  )
}
