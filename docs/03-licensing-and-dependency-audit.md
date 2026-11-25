# 03 — Licensing and Dependency Audit

This document details the legal licensing verification, maintenance status, bundle size implications, and dependency rationale for all libraries evaluated for the ATELIER platform.

---

## 1. Compliance with Critical Licensing Rules

> **MANDATE:** Only use components and assets that are freely available for commercial use under verified licensing terms. No paid components. No trial-only components. No purchase-gated source code.

### Reference Library Verification Audit

| Resource | URL | Verified License | Commercial Use Permitted | Action Taken |
|---|---|---|---|---|
| **Vengeance UI** | `https://www.vengenceui.com/` | **MIT License** (GitHub: `Ashutoshx7/VengeanceUI`) | **YES (Unconditional)** | **Approved for Adaptation**. Code is free, open source, and legally cleared for commercial deployment. |
| **Skiper UI (Free Tier)** | `https://skiper-ui.com/` | **MIT / Open Source Component Registry** | **YES** | **Approved for Selective Adaptation**. Free CLI components (`skiper44`, `skiper47`, `skiper77`) are utilized; all Pro-tier components are bypassed. |
| **Skiper UI (Pro Tier)** | `https://skiper-ui.com/` | **Commercial Purchase via Polar** | NO (Without Paid License) | **STRICTLY REJECTED**. Pro components are not installed. |
| **Animmaster Lib** | `https://animmasterlib.dev/` | **Proprietary Commercial Asset Pack** | NO (Without Paid Purchase) | **STRICTLY REJECTED**. Zero code copied. Interaction concepts are independently implemented in clean-room native code. |

---

## 2. Existing Project Dependencies Audit

The current `atelier-platform/package.json` was audited for license compatibility, maintenance health, and bundle impact:

| Package | Version | License | Maintenance Status | Bundle Impact | Rationale |
|---|---|---|---|---|---|
| `react` & `react-dom` | `19.1.1` | MIT | Active (Meta) | Core Runtime | Standard React foundation. |
| `@tanstack/react-router` | `1.132.0` | MIT | Active (TanStack) | ~14 kB (Gzip) | Type-safe routing and code-splitting. |
| `@tanstack/react-start` | `1.132.0` | MIT | Active (TanStack) | SSR Framework | Edge-first full-stack SSR runtime. |
| `framer-motion` | `12.23.12` | MIT | Active (Motion Engine) | ~34 kB (Gzip) | Primary fluid motion and layout transition engine. |
| `tailwindcss` | `4.1.13` | MIT | Active (Tailwind Labs) | Zero Runtime (CSS) | High-performance v4 engine with native CSS variables. |
| `lucide-react` | `0.545.0` | ISC / MIT | Active | Tree-shaken | Consistent geometric iconography. |
| `@radix-ui/react-*` | Various | MIT | Active (WorkOS) | Modular (~2-4 kB/ea) | Unstyled, fully accessible WAI-ARIA primitives. |
| `zustand` | `5.0.8` | MIT | Active (Poimandres) | ~1.5 kB (Gzip) | Client state management (Studio, Auth, Project). |
| `zod` | `4.1.11` | MIT | Active | ~12 kB (Gzip) | Schema validation for generation briefs and API inputs. |
| `recharts` | `3.2.1` | MIT | Active | Isolated to ROI/Billing | Performance and ROI charts. |
| `sonner` | `2.0.7` | MIT | Active | ~3 kB (Gzip) | Toast notification system. |
| `fflate` | `0.8.2` | MIT | Active | ~8 kB (Gzip) | High-speed client-side ZIP packaging for 4K exports. |
| `@supabase/supabase-js` | `2.57.4` | MIT | Active (Supabase) | Tree-shaken | Pure client SDK for auth and future storage hooks. |

---

## 3. Dependency Addition Policy

To maintain lean bundle performance and instant Time to Interactive (TTI):
1. **No Heavy External Carousels:** Avoid bundling heavy third-party carousel libraries when pure Motion or lightweight CSS snap handles touch and mouse scrolling natively.
2. **GSAP Assessment:** GSAP is not added to the bundle because Framer Motion 12 + Tailwind v4 CSS animations handle all required scroll-driven effects and gesture physics without introducing redundant 60kB runtimes.
3. **Three.js Assessment:** Three.js is reserved strictly for specialized 3D canvas viewports. For standard image inspection, high-performance 2D Canvas with sub-pixel CSS transforms provides higher fidelity, zero WebGL context loss risks, and instant mobile load.
4. **Conclusion:** All required animations, editorial layouts, and micro-interactions can be executed with **zero net new heavy dependencies**, leveraging the existing, verified MIT stack.
