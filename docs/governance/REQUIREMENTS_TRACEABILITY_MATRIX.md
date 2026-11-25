# Requirements Traceability Matrix (RTM)

This matrix establishes the authoritative mapping between product requirements, architecture specifications, component implementation files, verification test cases, and quality gate status.

---

## 1. Public Experience Requirements

| Req ID | Description | Specification Ref | Target Module | Implemented Components | Test Coverage | Gate Status |
|---|---|---|---|---|---|---|
| **REQ-PUB-001** | Multi-demographic hero with interactive split-compare slider, camera telemetry, and above-the-fold balance | `docs/04-visual-design-direction.md` | Public Home (`/`) | `src/routes/index.tsx`, `src/components/landing/BeforeAfterSlider.tsx` | `src/lib/__tests__/landing.test.ts` | **GATE F PASSED** |
| **REQ-PUB-002** | Haute-couture lookbook showcase with 3D perspective depth and fabric macro zoom | `docs/06-component-adoption-map.md` | Public Home (`/`) | `src/components/landing/LookbookSection.tsx` | `src/lib/__tests__/landing.test.ts` | **GATE F PASSED** |
| **REQ-PUB-003** | Multi-AI Engine benchmark comparison across Gemini 2.1, Seedream 5.5, FLUX, and GPT Image | `docs/01-reference-library-inventory.md` | Public Home (`/`) | `src/components/landing/EngineShowcase.tsx` | `src/lib/__tests__/landing.test.ts` | **GATE F PASSED** |
| **REQ-PUB-004** | Global casting matrix across Women, Men, and Kids with skin tone and cultural attributes | `docs/04-visual-design-direction.md` | Public Home (`/`) | `src/components/landing/DemographicsGrid.tsx` | `src/lib/__tests__/landing.test.ts` | **GATE F PASSED** |
| **REQ-PUB-005** | Dynamic ROI & SKU Pricing calculator with volume slider, currency switch, and payback curve | `docs/05-atelier-design-system.md` | Public Home (`/`) | `src/components/landing/RoiCalculator.tsx` | `src/lib/__tests__/landing.test.ts` | **GATE F PASSED** |
| **REQ-PUB-006** | Enterprise technical and commercial FAQ accordion with keyword search and category filtering | `docs/06-component-adoption-map.md` | Public Home (`#faq`) | `src/components/landing/FaqSection.tsx` | `src/lib/__tests__/journal-faq.test.ts` | **GATE F PASSED** |
| **REQ-PUB-007** | Editorial Journal & empirical case studies home section with interactive full-text reader modal | `docs/04-visual-design-direction.md` | Public Home (`#journal`) | `src/components/landing/JournalSection.tsx`, `src/lib/journal-data.ts` | `src/lib/__tests__/journal-faq.test.ts` | **GATE F PASSED** |
| **REQ-PUB-008** | Dedicated `/journal` publication archive with live keyword search, category pills, and shareable URLs | `docs/06-component-adoption-map.md` | Journal Route (`/journal`) | `src/routes/journal.tsx`, `src/lib/journal-data.ts` | `src/lib/__tests__/journal-faq.test.ts` | **GATE F PASSED** |
| **REQ-PUB-009** | Schema.org JSON-LD structured data for `SoftwareApplication`, `Organization`, `FAQPage`, and `Blog` | `docs/09-testing-and-validation-report.md` | Root Document (`__root.tsx`) | `src/routes/__root.tsx`, `src/routes/journal.tsx` | `src/lib/__tests__/journal-faq.test.ts` | **GATE F PASSED** |

---

## 2. Authenticated Studio Experience Requirements

| Req ID | Description | Specification Ref | Target Module | Implemented Components | Test Coverage | Gate Status |
|---|---|---|---|---|---|---|
| **REQ-STU-001** | Workspace shell with luxury collapsible sidebar, Omni-Search (`Cmd+K`), and session demo gate | `docs/ARCHITECTURE.md` | Workspace (`/app/*`) | `src/components/workspace.tsx`, `src/stores/useAuthStore.ts` | `src/lib/__tests__/auth.test.ts` | **GATE F PASSED** |
| **REQ-STU-002** | Visual Universe & Photoshoot Studio with multi-angle canvas, telemetry inspector, and apparel slots | `docs/06-component-adoption-map.md` | Photoshoot Studio (`/app/photoshoot`) | `src/routes/app/photoshoot.tsx`, `StudioCanvasViewport.tsx`, `InspectorPanel.tsx`, `GarmentSlotManager.tsx` | `src/lib/__tests__/studio.test.ts` | **GATE F PASSED** |
| **REQ-STU-003** | Collection DNA Studio with SKU management, 4-shot plan density, and colorway consistency locks | `docs/08-implementation-plan.md` | Catalog Studio (`/app/catalog`) | `src/routes/app/catalog.tsx` | `src/lib/__tests__/catalog-campaigns.test.ts` | **GATE F PASSED** |
| **REQ-STU-004** | Campaign Composer with storyboard composition, multi-channel deliverable quotas, and casting assignments | `docs/08-implementation-plan.md` | Campaign Studio (`/app/campaigns`) | `src/routes/app/campaigns.tsx` | `src/lib/__tests__/catalog-campaigns.test.ts` | **GATE F PASSED** |
| **REQ-STU-005** | Creative Archive with search, category filtering, high-resolution preview modal, and client-side ZIP packaging | `docs/ARCHITECTURE.md` | Creative Archive (`/app/creations`) | `src/routes/app/creations.tsx` | `src/lib/__tests__/e2e-audit.test.ts` | **GATE F PASSED** |
| **REQ-STU-006** | Model & Casting library across Women, Men, Kids with persona generator and commercial clearance badges | `docs/06-component-adoption-map.md` | Model Library (`/app/models`) | `src/routes/app/models.tsx`, `ModelCastingDrawer.tsx` | `src/lib/__tests__/studio.test.ts` | **GATE F PASSED** |
| **REQ-STU-007** | Brand Kit with color palette editor, brand typography tokens, and creative direction guidelines | `docs/ARCHITECTURE.md` | Brand Kit (`/app/brand-kit`) | `src/routes/app/brand-kit.tsx` | `src/lib/__tests__/e2e-audit.test.ts` | **GATE F PASSED** |
| **REQ-STU-008** | Creation credits ledger, plan entitlement tiers, and mock billing portal | `docs/ARCHITECTURE.md` | Billing Portal (`/app/billing`) | `src/routes/app/billing.tsx` | `src/lib/__tests__/auth.test.ts` | **GATE F PASSED** |

---

## 3. Non-Functional & Governance Requirements

| Req ID | Description | Specification Ref | Target Scope | Enforcement Mechanism | Verification Result | Gate Status |
|---|---|---|---|---|---|---|
| **REQ-NFR-001** | Zero paid or proprietary dependencies; 100% verified MIT / open-source licensing | `docs/03-licensing-and-dependency-audit.md` | Entire Codebase | Dependency Audit & License Inspection | **Zero Paid Code Confirmed** | **GATE F PASSED** |
| **REQ-NFR-002** | Strict TypeScript compilation with zero type errors and clean module contracts | `docs/05-atelier-design-system.md` | Entire Codebase | `tsc --noEmit` Build Step | **0 Errors (Exit 0)** | **GATE F PASSED** |
| **REQ-NFR-003** | Responsive layout integrity across Mobile (375px), Tablet (768px), and Laptop (1280x800) | `docs/07-animation-guidelines.md` | Public & Workspace | Subagent Browser Testing | **Validated Cleanly** | **GATE F PASSED** |
| **REQ-NFR-004** | Automated test pyramid covering unit, component, API resilience, and end-to-end audit | `docs/09-testing-and-validation-report.md` | Test Suite | `vitest run` (`npm test`) | **55 / 55 Passing (100%)** | **GATE F PASSED** |
| **REQ-NFR-005** | Delta-E < 1.4 chromatic constancy and Cook-Torrance zari reflectance guarantees | `docs/04-visual-design-direction.md` | Photometric Engine | `src/lib/prompt-engine.ts`, `InspectorPanel.tsx` | **Telemetry Verified** | **GATE F PASSED** |
