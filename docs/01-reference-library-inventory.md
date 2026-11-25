# 01 — Reference Library Inventory

This document provides a comprehensive inventory and technical audit of the three mandated reference libraries for the ATELIER platform redesign:
1. **Animmaster Lib** (`https://animmasterlib.dev/`)
2. **Skiper UI** (`https://skiper-ui.com/`)
3. **Vengeance UI** (`https://www.vengenceui.com/`)

---

## 1. Animmaster Lib

- **Canonical URL:** [https://animmasterlib.dev/](https://animmasterlib.dev/)
- **Live Showcase:** `https://animmasterlib.dev/`
- **Source Model:** Proprietary paid digital asset library ($49 – $99+ tiers distributed via private drives and channels).
- **License Status:** **PROPRIETARY / COMMERCIAL PURCHASE REQUIRED**. No public open-source repository or free commercial license.
- **Architectural Composition:**
  - ~300 animated web components.
  - Distribution breakdown: ~60% Vanilla HTML/CSS/JS, ~30% React, ~10% Next.js.
  - Heavy reliance on GSAP (ScrollTrigger, Flip), Three.js/WebGL shaders, and custom mouse-following physics.
- **Component Breakdown:**
  - *Scroll Animations:* 71 components (momentum pinned reveals, scrubbed scale transitions).
  - *Sliders & Carousels:* 25 components (kinetic elastic carousels, distortion transitions).
  - *Hero Sections:* 24 components (layered typography parallax, dynamic video masks).
  - *3D / WebGL Shaders:* 42 components (fluid deformation, chromatic aberration, normal-mapped specular reflection).
  - *Hover & Cursor Systems:* 42 components (magnetic boundary attractors, custom circular follower badges).
- **ATELIER Adoption Decision:** **INSPIRE ONLY**.
  - In strict compliance with the **No Paid Components** rule, zero source code or proprietary assets will be copied.
  - Interaction techniques (restrained inertial scroll cues, micro-facet specular highlights, editorial typography reveals) are independently engineered using native React 19 + Framer Motion.

---

## 2. Skiper UI

- **Canonical URL:** [https://skiper-ui.com/](https://skiper-ui.com/)
- **Live Showcase:** `https://skiper-ui.com/`
- **Source Model:** Hybrid registry built on top of `shadcn/ui` and Next.js / React, supporting direct installation via `npx shadcn add @skiper-ui/skiperXX`.
- **License Status:** **HYBRID** (Free community tier via open registry + Pro tier gated by Polar license tokens).
- **Architectural Composition:**
  - React, TypeScript, Tailwind CSS, Framer Motion, Swiper.js, Lucide Icons.
  - Compatible with standard React 19 and Vite/TanStack applications.
- **Free Component Roster Available for Commercial Use:**
  - `skiper47` — Perspective 3D Carousel (coverflow with tilt and depth).
  - `skiper48` — Card Swipe Carousel (touch & pointer physics).
  - `skiper44` — Vercel Scroll with Blur (scroll-driven backdrop blur and scale).
  - `skiper77` — Apple Product Feature Snap Carousel.
  - `skiper78` — Dia Browser Synchronized Progress Carousel.
  - `skiper06` / `skiper35` — Expandable Hover Team & Attribute Member Lists.
  - `skiper96` — Expandable Segmented Tabs.
  - `skiper104` — Scroll Reveal Grid Cards.
- **ATELIER Adoption Decision:** **ADAPT & INSPIRE**.
  - Verified free components are adapted into ATELIER’s Obsidian Noir (`#08080a`) and Champagne Gold (`#d4af37`) design system.
  - Pro-tier components are strictly excluded from installation; their layout concepts (e.g. multi-layer bento grids) are implemented in pure Tailwind v4.

---

## 3. Vengeance UI

- **Canonical URL:** [https://www.vengenceui.com/](https://www.vengenceui.com/)
- **GitHub Repository:** [Ashutoshx7/VengeanceUI](https://github.com/Ashutoshx7/VengeanceUI)
- **Live Showcase:** `https://www.vengenceui.com/`
- **Source Model:** 100% Free and Open-Source copy-paste component registry (compatible with `npx shadcn@latest add`).
- **License Status:** **MIT LICENSE** (Verified on GitHub repository).
  - 100% freely permissible for commercial exploitation, modification, and private/public distribution.
- **Architectural Composition:**
  - React, Next.js, TypeScript, Tailwind CSS, Framer Motion, GSAP, Radix UI primitives.
  - 78+ production-ready animated components specifically designed for landing pages, AI SaaS dashboards, and creative studios.
- **Component Breakdown:**
  - *Button Forge & Input Effects:*
    - `Generate Button` — Interactive AI generation button with ambient hue shift and loading particle aura.
    - `Glow Border Button` — Subtle running edge specular highlight.
    - `Input Trail` — Keystroke indicator and cursor spotlight.
  - *Registry Composer & Specialty Cards:*
    - `Glow Border Card` — Subtle gold/titanium edge tracking cursor position.
    - `Elastic Stack` & `Image Scatter` — Organic gesture-driven card stacks for creative assets.
    - `Cursor Card` & `Verse Cards` — Reactive hover tilt cards with depth perspective.
    - `Agent Bento Grid` & `Expandable Bento Grid` — Modular bento containers.
    - `Highlight Grid` & `Staggered Grid` — Architectural staggered showcases.
  - *Scene Fields & Visual Effects:*
    - `Perspective Grid` & `Light Lines` — Subdued architectural vector grids.
    - `Circular Gallery` & `Folder Preview` — Creative archive directory browsing.
    - `Kinetic Text Loader` — High-fashion character-by-character layout reveals.
- **ATELIER Adoption Decision:** **ADAPT**.
  - Fully compatible with ATELIER's tech stack (React 19 + Framer Motion + Tailwind CSS v4).
  - Directly adopted and adapted to fit the luxury couture brand guidelines, removing harsh neon glows and replacing them with champagne gold and obsidian dark tones.
