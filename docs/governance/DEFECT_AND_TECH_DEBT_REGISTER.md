# Defect & Technical Debt Register

This register tracks all identified defects, root causes, remediations, verification evidence, and scheduled technical debt items in accordance with the ATELIER Enterprise Governance Directive.

---

## 1. Defect Classification Scheme

- **P0 (Critical):** Blocks progression immediately; system crash, hydration invariant violation, or build failure.
- **P1 (High):** Prevents acceptance of core advertised functionality; broken navigation, unhandled network exception.
- **P2 (Medium):** Requires scheduled correction; layout truncation, visual misalignment, or mobile wrap flaw.
- **P3 (Low):** Minor polish, styling consistency, or micro-interaction refinement.

---

## 2. Historical & Remediated Defects Register

| Defect ID | Severity | Module / File | Description | Root Cause | Resolution Applied | Verification Evidence | Status |
|---|---|---|---|---|---|---|---|
| **DEF-001** | **P0** | `src/client.tsx` | Isomorphic hydration crash (`window.$_TSR` invariant failed) | TanStack Start client bootstrap expected server-rendered data that was absent in client dev mode | Implemented fallback SPA render via `createRoot` when `window.$_TSR` is undefined | Clean hydration on `http://localhost:5173/` with zero console errors | **CLOSED** |
| **DEF-002** | **P1** | `src/routes/index.tsx` | 404 broken image on Banarasi flat-lay asset | Unsplash photo ID `photo-1607344645866-009c320c5ab8` was decommissioned | Replaced with verified high-resolution textile asset `photo-1595777457583-95e059d581b8` | Subagent confirmed HTTP 200 on all images | **CLOSED** |
| **DEF-003** | **P2** | `src/routes/index.tsx` | Hero section vertical overflow on 1280x800 displays | Excessive hero padding (48px) and oversized canvas container (540px) pushed CTAs to `y=853px` | Constrained slider to 420px max-width, reduced nav height to 62px, clamped h1; all elements end at `y=730px` | Subagent screenshot verified 100% visibility above the fold | **CLOSED** |
| **DEF-004** | **P3** | `src/components/landing/BeforeAfterSlider.tsx` | Keyboard instruction text wrap on narrow widths | String `Hold & drag divider · or use ← →` wrapped the right arrow to line 2 | Shortened string to `Drag divider or use ← →` with `whitespace-nowrap` | Single-line rendering verified | **CLOSED** |
| **DEF-005** | **P2** | `src/components/public-nav.tsx` | In-page anchor links from `/journal` failed to navigate to homepage sections | Anchor links used `#faq` instead of root-qualified `/#faq` | Updated all nav links to `/#lookbook`, `/#engines`, `/#pricing`, `/#faq` | Subagent tested clicking FAQ from `/journal` — smoothly scrolled to `#faq` on root | **CLOSED** |
| **DEF-006** | **P3** | `src/routes/journal.tsx` | Search placeholder truncation on tablet viewports | Search bar was flexed in single row alongside 5 wide filter pills in narrow container | Stacked search bar above filter pills with `max-w-xl` full width | Subagent verified complete placeholder string visible without truncation | **CLOSED** |

---

## 3. Active Technical Debt Register

| Debt ID | Priority | Module | Description | Architectural Rationale | Scheduled Target |
|---|---|---|---|---|---|
| **DEBT-001** | **P2** | `src/lib/supabase.ts` | Local storage prototype gate vs production Supabase JWT session | Prototyping uses a session gate to allow client preview without requiring live cloud database provisioning | Milestone 2: Enterprise Backend Integration |
| **DEBT-002** | **P2** | `src/lib/server/generation.ts` | Mock Generation Provider scaffold vs live GPU tensor cluster endpoints | Real GPU inference costs and API quotas are simulated using realistic timeouts and high-res verified output models | Milestone 2: GPU Pipeline Activation |
| **DEBT-003** | **P3** | `src/components/studio/StudioCanvasViewport.tsx` | WebGL 3D fabric shader vs 2D Canvas normal mapping | Current sub-pixel 2D canvas provides 60fps performance on mobile devices with zero WebGL context loss risks | Milestone 3: Optional 3D Viewport Toggle |
