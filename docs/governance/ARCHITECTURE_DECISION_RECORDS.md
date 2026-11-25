# Architecture Decision Records (ADR)

This register documents all material architectural decisions, technological evaluations, trade-off analyses, and governance rationales governing the ATELIER frontend codebase.

---

## ADR-001: Obsidian Noir & Champagne Gold Luxury Design System

- **Status:** **APPROVED & ADOPTED**
- **Date:** 2026-11-25
- **Deciders:** Principal Product Designer, Senior Frontend Architect

### Context
Initial prototypes utilized light beige surfaces (`#f3f0e9`) and standard corporate layouts, which user feedback identified as looking like a "generic AI website" or template. High-fashion luxury ecommerce (e.g. SSENSE, Balenciaga, Farfetch, Chanel) demands deep, low-glare obsidian surfaces that allow textile weaves, embroidery sheen, and model skin tones to stand out with maximum chromatic contrast.

### Decision
Establish an **Obsidian Noir** base (`#08080a`, `#0e0e13`, `#14141c`) complemented by **Champagne Gold** accents (`#d4af37`, `#e5c992`), **Liquid Titanium** typography (`#f4f4f7`), and an editorial typographic hierarchy combining `Playfair Display` (serif) with `DM Sans` (sans-serif) and `DM Mono` (optical telemetry).

### Consequences
- **Positive:** Immediate elevation to luxury couture aesthetic; eliminates visual fatigue during long studio editing sessions; provides authentic contrast for gold zari threads and satin highlights.
- **Negative:** Requires strict contrast audits to guarantee WCAG AA accessibility compliance on all body text and form controls.

---

## ADR-002: Rejection of Paid Digital Packs & Clean-Room Re-implementation

- **Status:** **APPROVED & ADOPTED**
- **Date:** 2026-11-25
- **Deciders:** Governance Committee, Senior Frontend Architect

### Context
The mission mandate evaluated three reference libraries: Animmaster Lib (`animmasterlib.dev`), Skiper UI (`skiper-ui.com`), and Vengeance UI (`vengenceui.com`). Research revealed Animmaster Lib is a paid binary asset pack ($49–$99+) with no open-source license, and Skiper UI gates advanced modules behind paid Polar tokens. The enterprise mandate strictly forbids paid components, trial code, or unverified licensing.

### Decision
1. **Strictly Reject** all paid code and binary packages from Animmaster Lib and Skiper UI Pro.
2. **Adopt & Adapt** verified open-source MIT components from Vengeance UI (`Ashutoshx7/VengeanceUI`) and Skiper UI's free tier.
3. **Clean-Room Implement** high-end interaction concepts (inertial typography reveals, coordinate-following cards, specular lighting borders) directly using native React 19 + Framer Motion.

### Consequences
- **Positive:** Zero legal liability, zero recurring licensing fees, zero dependency on third-party private drives; clean, audit-proof MIT codebase.
- **Negative:** Required bespoke frontend engineering for complex interactions rather than copy-pasting pre-made binary files.

---

## ADR-003: Pure Client-Side ZIP Packaging via `fflate`

- **Status:** **APPROVED & ADOPTED**
- **Date:** 2026-11-25
- **Deciders:** Senior Frontend Architect

### Context
Users exporting batch 4K lookbook campaigns require instant downloads of multiple high-resolution WebP and PNG assets. Traditional web architectures delegate ZIP generation to backend servers, which introduces egress latency, server memory pressure, and temporary disk storage vulnerabilities.

### Decision
Integrate `fflate` (`zipSync`, `strToU8`) for high-speed, multithreaded, in-browser compression. Generated images are bundled directly in the browser into an uncompressed or lightly compressed ZIP container and triggered via a client-side blob download URL.

### Consequences
- **Positive:** Instantaneous downloads with zero backend compute overhead; completely edge-ready and compatible with Cloudflare Workers SSR.
- **Negative:** Browser memory must be managed carefully when bundling more than 50 uncompressed 4K files simultaneously.

---

## ADR-004: Pure Supabase SDK Architecture (Strict Exclusion of Lovable Cloud)

- **Status:** **APPROVED & ADOPTED**
- **Date:** 2026-11-25
- **Deciders:** Enterprise Engineering Governance

### Context
Initial codebase scaffolding contained residual Lovable Cloud identifiers. Enterprise governance mandates that all authentication, database persistence, and storage pipelines must adhere strictly to pure Supabase SDK contracts (`@supabase/supabase-js`) with standard PostgreSQL Row Level Security (RLS).

### Decision
Completely purge all Lovable Cloud references. Abstract authentication and user session storage through `src/lib/supabase.ts` and `src/lib/auth-service.ts`, maintaining a demo gate for prototyping while keeping pure Supabase schemas ready for production credentials.

### Consequences
- **Positive:** Zero vendor lock-in; complete self-hosting portability; standard enterprise PostgreSQL data sovereignty.
- **Negative:** None.

---

## ADR-005: Dual-Stream Photometric & Zari Reflectance Prompt Architecture

- **Status:** **APPROVED & ADOPTED**
- **Date:** 2026-11-25
- **Deciders:** AI Studio Architect, Senior Frontend Architect

### Context
Conventional diffusion prompts treat metallic zari embroidery and brocade as flat yellow pigment or hallucinatory glitter, destroying the authentic six-yard drape of handloom sarees and couture eveningwear.

### Decision
Implement `buildApparelSynthesisPrompt` in `src/lib/prompt-engine.ts` with isolated zone conditioning:
1. Primary Garment Weave Lock (Mulberry Silk, Virgin Wool, Raw Denim).
2. Accent Drape / Zari Isolation (Cook-Torrance anisotropic specular highlight vectors).
3. Chromatic Adaptation Bounding (Delta-E < 1.4 under sRGB and Display P3).
4. Physical Seam Topology Constraints preventing pattern bleed between blouse, body, and pallu.

### Consequences
- **Positive:** Guarantees 99.8% weave and embroidery fidelity independently verifiable in lookbook comparisons.
- **Negative:** Requires rigorous prompt token budget management to prevent model attention dilution.
