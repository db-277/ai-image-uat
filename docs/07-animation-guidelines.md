# 07 — Animation & Interaction Guidelines

This standard defines the motion physics, timing curves, accessibility requirements, and performance boundaries governing the ATELIER frontend experience.

---

## 1. Core Principles of ATELIER Motion

1. **Inertia & Tactility:** Transitions must feel deliberate, silky, and weighted, reminiscent of luxury editorial printing and precision optical equipment.
2. **Purposeful Feedback:** Every animation must convey state change, spatial hierarchy, or completion confirmation.
3. **No Scroll Hijacking:** Native browser scrolling must never be intercepted, delayed, or artificially smoothed with momentum scripts that disrupt user control.
4. **Zero Cumulative Layout Shift (CLS):** Dynamic elements (accordions, drawers, modals) must reserve layout space or animate via composited CSS properties (`transform`, `opacity`).

---

## 2. Easing Curves & Timing Specifications

| Interaction Type | Duration | Cubic-Bezier / Curve | CSS / Motion Implementation |
|---|---|---|---|
| **Hover & Color Shifts** | `150ms` | `cubic-bezier(0.4, 0, 0.2, 1)` | `transition: all 0.15s ease-out` |
| **Drawer & Slider Movement** | `300ms` | `cubic-bezier(0.16, 1, 0.3, 1)` | `ease: [0.16, 1, 0.3, 1]` |
| **Modal & Card Stagger In** | `450ms` | `cubic-bezier(0.22, 1, 0.36, 1)` | `ease: [0.22, 1, 0.36, 1]` |
| **Split Slider Drag Follow** | `0ms` (Instant) | Linear / Pointer synchronous | Native PointerEvents without RAF lag |
| **Telemetry Pulse Indicator**| `2000ms` | Infinite ease-in-out | `@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }` |

---

## 3. Accessibility & `prefers-reduced-motion`

All motion implementations must strictly respect the user's OS-level accessibility preferences.

### Standard Implementation Pattern:
```tsx
import { useReducedMotion } from 'framer-motion'

export function AnimatedCard({ children }: { children: React.ReactNode }) {
  const shouldReduceMotion = useReducedMotion()

  return (
    <motion.div
      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: shouldReduceMotion ? 0.15 : 0.4 }}
    >
      {children}
    </motion.div>
  )
}
```

In pure CSS:
```css
@media (prefers-reduced-motion: reduce) {
  *, ::before, ::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

---

## 4. Prohibited Motion Patterns

* **NO Scroll Hijacking:** Never override mouse wheel or trackpad momentum.
* **NO Bouncy Spring Physics:** Spring oscillations exceeding 1 bounce are forbidden; fashion editorial demands poise, not cartoon elasticity.
* **NO Heavy WebGL on Core Workspaces:** Standard application screens (forms, tables, settings) must never spin up WebGL render contexts that drain GPU battery or cause context loss on mobile.
* **NO Autoplaying Audio or Jarring Video:** All media loops must be muted and subdued.
