# 05 — ATELIER Design System

This specification outlines the centralized design tokens, geometric systems, spacing rules, and component conventions implemented across the ATELIER platform.

---

## 1. Design Token Layer

### A. Colors & Semantic Surfaces (Tailwind v4 / CSS Variables)
```css
:root {
  /* Surfaces */
  --color-surface-base: #08080a;
  --color-surface-card: #0e0e13;
  --color-surface-elevated: #14141c;
  --color-surface-overlay: rgba(14, 14, 19, 0.85);

  /* Typography */
  --color-text-primary: #f4f4f7;
  --color-text-secondary: #a1a1aa;
  --color-text-tertiary: #71717a;

  /* Luxury Gold Accents */
  --color-accent-gold: #d4af37;
  --color-accent-gold-bright: #e5c992;
  --color-accent-gold-glow: rgba(212, 175, 55, 0.25);
  --color-accent-gold-subtle: rgba(212, 175, 55, 0.08);

  /* Borders & Dividers */
  --color-border-subtle: rgba(255, 255, 255, 0.06);
  --color-border-standard: rgba(255, 255, 255, 0.09);
  --color-border-bright: rgba(255, 255, 255, 0.16);

  /* Functional Status */
  --color-status-success: #34d399;
  --color-status-warning: #fbbf24;
  --color-status-error: #f87171;
  --color-status-info: #60a5fa;
}
```

---

## 2. Typography Scale

| Token | Size | Line Height | Letter Spacing | Font Family | Default Use |
|---|---|---|---|---|---|
| `text-display` | `clamp(36px, 4.5vw, 68px)` | `1.08` | `-0.03em` | `Playfair Display` | Hero headline, editorial covers |
| `text-h1` | `clamp(28px, 3.2vw, 44px)` | `1.15` | `-0.02em` | `Playfair Display` | Section titles, publication headers |
| `text-h2` | `clamp(22px, 2.4vw, 32px)` | `1.22` | `-0.015em` | `Playfair Display` | Feature headings, card group titles |
| `text-h3` | `18px – 20px` | `1.35` | `-0.01em` | `DM Sans` (600) | Card headings, drawer subheadings |
| `text-body` | `14px – 15px` | `1.6` | `0.01em` | `DM Sans` (400) | Body paragraphs, explanations |
| `text-body-sm` | `12px – 13px` | `1.5` | `0.02em` | `DM Sans` (400) | Secondary descriptions, footnotes |
| `text-caption` | `10px – 11px` | `1.4` | `0.08em` | `DM Mono` (500) | Eyebrow tags, category badges |
| `text-telemetry` | `11px – 12px` | `1.4` | `0.05em` | `DM Mono` (400) | Camera settings, SKU codes, dates |

---

## 3. Spacing & Spatial Scale

* **Micro-Spacing:** `4px (0.25rem)`, `8px (0.5rem)`, `12px (0.75rem)` — tight icon gaps, badge padding.
* **Component-Spacing:** `16px (1rem)`, `20px (1.25rem)`, `24px (1.5rem)` — card padding, form control spacing.
* **Layout-Spacing:** `32px (2rem)`, `48px (3rem)`, `64px (4rem)` — grid gutters, section headers.
* **Macro-Spacing:** `80px (5rem)`, `112px (7rem)`, `140px (8.75rem)` — landing page section separation.

---

## 4. Radius & Border Philosophy

* **Subtle Geometry:** High-fashion luxury avoids overly round, toy-like pills for structural containers.
  * Structural Cards / Panels: `rounded-2xl (16px)` or `rounded-xl (12px)`.
  * Small Badges / Buttons: `rounded-full` (for distinct contrast against rectangular geometry).
  * Inputs & Controls: `rounded-xl (12px)`.
* **Border Lines:** All borders are crisp `1px solid rgba(255, 255, 255, 0.08)` with hover states escalating to `rgba(212, 175, 55, 0.35)`.

---

## 5. Elevation & Shadows

* **Level 0 (Flat):** `bg-[#08080a]` — zero shadow.
* **Level 1 (Card):** `bg-[#0e0e13]` + `shadow-[0_4px_20px_rgba(0,0,0,0.4)]` + standard 1px border.
* **Level 2 (Hover):** `shadow-[0_8px_32px_rgba(0,0,0,0.6)]` + `border-[#d4af37]/35`.
* **Level 3 (Modal / Floating):** `bg-[#0d0d12]/95 backdrop-blur-2xl` + `shadow-[0_24px_70px_rgba(0,0,0,0.85)]` + `border-white/12`.

---

## 6. Motion Tokens

* **Fast Micro-Interaction:** `150ms ease-out` — button hover, color transition.
* **Standard Transition:** `250ms cubic-bezier(0.16, 1, 0.3, 1)` — drawer slide, dropdown reveal.
* **Expressive Page / Accordion:** `400ms – 600ms cubic-bezier(0.22, 1, 0.36, 1)` — accordion expand, modal entrance, card staggered reveal.
* **Reduced Motion:** If `prefers-reduced-motion` is enabled, all transitions drop to instant opacity cross-fades without coordinate displacement.
