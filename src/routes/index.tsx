import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowDown, ArrowUpRight, Check, CirclePlay, Sparkles } from 'lucide-react'
import { motion } from 'framer-motion'
import { PublicNav } from '../components/public-nav'
import { StudioTimezones } from '../components/landing/StudioTimezones'
import { BeforeAfterSlider } from '../components/landing/BeforeAfterSlider'
import { LookbookSection } from '../components/landing/LookbookSection'
import { EngineShowcase } from '../components/landing/EngineShowcase'
import { DemographicsGrid } from '../components/landing/DemographicsGrid'
import { RoiCalculator } from '../components/landing/RoiCalculator'

export const Route = createFileRoute('/')({ component: Home })

function Home() {
  return (
    <div className="site-shell">
      {/* 1. Global Studio Timezone Ticker */}
      <StudioTimezones />

      {/* 2. Top Navigation */}
      <PublicNav />

      {/* 3. Hero Section with Interactive Before/After Split-Compare Slider */}
      <section className="hero-section">
        <motion.div
          className="hero-copy"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="eyebrow">
            <span className="eyebrow-line" /> THE VISUAL PRODUCTION STUDIO FOR FASHION
          </div>
          <h1>
            Fashion imagery,<br />
            <em>directed.</em>
          </h1>
          <p className="hero-intro">
            From the first flat-lay garment cut to complete haute couture and catalog campaigns.
            Keep the exact fabric weave, silhouette, and drape fidelity — without physical photoshoots.
          </p>
          <div className="hero-actions">
            <Link to="/signup" className="button button-dark">
              Enter the studio <ArrowUpRight size={16} />
            </Link>
            <a href="#lookbook" className="text-link">
              <CirclePlay size={17} /> Explore Lookbook
            </a>
          </div>
          <div className="hero-footnote">
            <span className="hero-footnote-mark">✳</span>
            <span>
              Neural fabric simulation calibrated for Indian ethnic wear & global tailoring.
            </span>
          </div>
        </motion.div>

        {/* Hero Interactive Split-Compare Canvas */}
        <motion.div
          className="hero-art"
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="w-full max-w-[480px] mx-auto p-2">
            <BeforeAfterSlider
              beforeImage="https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=85"
              afterImage="https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=1200&q=90"
              beforeLabel="RAW FLAT-LAY"
              afterLabel="AI STUDIO RENDER (4K)"
              category="BANARASI SILK ZARI SAREE"
              aspectRatio="4/5"
            />
          </div>
        </motion.div>

        <div className="hero-bottom">
          <span>01 — 05 SECTIONS</span>
          <span className="hero-scroll">
            SCROLL TO EXPLORE <ArrowDown size={13} />
          </span>
          <span>INDEPENDENT FASHION. UNLIMITED POSSIBILITY.</span>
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
            Explore the process <ArrowUpRight size={14} />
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
            src="https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=1200&q=85"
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
              <Check size={15} /> Source-led creative workflows
            </li>
            <li>
              <Check size={15} /> Reference-aware direction controls
            </li>
            <li>
              <Check size={15} /> Consistent looks across a collection
            </li>
          </ul>
        </div>
      </section>

      {/* 10. Closing Call to Action & Footer */}
      <section className="closing-section">
        <div className="closing-top">
          <span className="eyebrow">YOUR NEXT COLLECTION STARTS HERE</span>
          <span>ATELIER / EST. 2026</span>
        </div>
        <h2>
          Make the image<br />
          you <em>had in mind.</em>
        </h2>
        <div className="closing-bottom">
          <p>A considered creative space for the people who make, shape and sell fashion.</p>
          <Link to="/signup" className="button button-light">
            Start creating <ArrowUpRight size={16} />
          </Link>
        </div>
        <div className="closing-wordmark">ATELIER</div>
      </section>

      <footer className="public-footer">
        <span>© 2026 ATELIER STUDIO</span>
        <span>MADE FOR THE LOVE OF THE GARMENT.</span>
        <div>
          <Link to="/login">Log in</Link>
          <Link to="/signup">Get started</Link>
        </div>
      </footer>
    </div>
  )
}
