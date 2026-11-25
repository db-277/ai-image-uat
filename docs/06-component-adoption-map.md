# 06 — Component Adoption Map

This document maps all adopted, adapted, and inspired components from the three reference libraries (**Animmaster Lib**, **Skiper UI**, and **Vengeance UI**) to their designated locations within the ATELIER architecture.

---

## Component Architecture & Code Mapping

### 1. Public Experience (Landing & Editorial Pages)

| Reference Component & Origin | License | Action | ATELIER Target File | Customization & Luxury Calibration |
|---|---|---|---|---|
| **Aurora & Perspective Grid** (Vengeance UI) | MIT | **ADAPT** | `src/routes/index.tsx`, `src/styles.css` | Subdued gold/titanium ambient glows (`#d4af37`/15) replacing neon cyber colors; mathematical vector grid background. |
| **Perspective 3D Carousel** (`skiper47` / Skiper UI) | Free MIT | **ADAPT** | `src/components/landing/LookbookSection.tsx` | Luxury lookbook carousel with 3D perspective depth, fabric micro-texture zooms, and demographic switching. |
| **Dual-Stream Split Compare** (Native + Skiper concept) | MIT | **ADAPT** | `src/components/landing/BeforeAfterSlider.tsx` | Touch/mouse interactive divider with camera telemetry overlay (`ISO 100 · 85MM F/1.4 · 4K RESOLUTION`). |
| **Agent Bento Grid** (Vengeance UI) | MIT | **ADAPT** | `src/components/landing/EngineShowcase.tsx` | Benchmark grid comparing Gemini 2.1 Ultra, FLUX Schnell, Seedream 5.5, and GPT Image 2.5 on fabric fidelity. |
| **Vercel Scroll with Blur** (`skiper44` / Skiper UI) | Free MIT | **ADAPT** | `src/components/landing/RoiCalculator.tsx` | Dynamic ROI calculator with interactive SKU volume slider, currency selector, and payback analysis. |
| **Expandable FAQ Accordion** (Vengeance UI / Radix) | MIT | **ADAPT** | `src/components/landing/FaqSection.tsx` | Enterprise FAQ accordion with category filter pills, live keyword search, highlight tags, and Schema.org integration. |
| **Kinetic Editorial Cards** (Vengeance UI) | MIT | **ADAPT** | `src/components/landing/JournalSection.tsx`, `src/routes/journal.tsx` | Editorial publications with read time, author bylines, KPI metrics, modal reader, and Schema.org Blog/Article JSON-LD. |

---

### 2. Workspace & Authenticated Studio Experience

| Reference Component & Origin | License | Action | ATELIER Target File | Customization & Luxury Calibration |
|---|---|---|---|---|
| **Spotlight Workspace Sidebar** (Vengeance UI / Native) | MIT | **ADAPT** | `src/components/workspace.tsx` | Architectural collapsible sidebar with credit meter, workspace switcher, and role-based status indicators. |
| **Studio Canvas Viewport** (Native Atelier + Radix) | MIT | **ADAPT** | `src/components/studio/StudioCanvasViewport.tsx` | Full-bleed darkroom canvas with zoom/pan, aspect ratio switching (`4:5`, `3:4`, `9:16`, `1:1`), and real-time generation progress. |
| **Model Casting Drawer** (Skiper / Vengeance modal) | MIT | **ADAPT** | `src/components/studio/ModelCastingDrawer.tsx` | Curated casting drawer across Women, Men, and Kids with cultural demographics, skin tone filters, and facial hair/height controls. |
| **Garment Slot Manager** (Native Atelier) | MIT | **ADAPT** | `src/components/studio/GarmentSlotManager.tsx` | Multi-garment coordinator managing Primary Garment (Saree body, Suit jacket), Accent Layer (Pallu, Vest), and Footwear/Accessories. |
| **Inspector Panel** (Vengeance Bento Card) | MIT | **ADAPT** | `src/components/studio/InspectorPanel.tsx` | Real-time telemetry inspector displaying Delta-E color accuracy, Zari reflectance lock, lighting setup, and camera focal length. |
| **Generate Button with Specular Glow** (Vengeance UI) | MIT | **ADAPT** | `src/components/ui.tsx`, `src/routes/app/photoshoot.tsx` | High-fashion generation action button with champagne gold edge pulse and credit cost estimation. |

---

## Licensing & Governance Summary

* **No Paid Code:** Zero proprietary code from Animmaster Lib or Skiper UI Pro has been included in the codebase.
* **100% Permissive Open Source:** All adopted code originates from MIT-licensed repositories (`Ashutoshx7/VengeanceUI`, Radix UI primitives, Lucide Icons, and standard Tailwind v4 utility patterns).
* **Self-Contained:** No external runtime CDN scripts or unauthorized third-party trackers are invoked.
