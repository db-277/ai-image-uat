# Enterprise Quality Gates Framework

This specification defines the six mandatory quality gates governing every engineering change within the ATELIER platform. A failure at any gate blocks progression immediately.

---

## The Quality Gate Sequence

```mermaid
flowchart LR
    GA["Gate A: Requirements"] --> GB["Gate B: Architecture"]
    GB --> GC["Gate C: Design"]
    GC --> GD["Gate D: Implementation"]
    GD --> GE["Gate E: Verification"]
    GE --> GF["Gate F: Completion"]
```

---

### Gate A: Requirements Specification
* **Objective:** Establish unambiguous problem definition before writing code.
* **Checklist:**
  - [ ] Requirement ID is assigned from the RTM.
  - [ ] Problem statement and business value are documented.
  - [ ] Precise functional scope and out-of-scope boundaries are established.
  - [ ] Unambiguous acceptance criteria are defined.
  - [ ] Dependencies and prerequisites are identified.
* **Blocker Condition:** Any contradictory or undocumented requirement halts execution.

---

### Gate B: Architecture & Licensing Governance
* **Objective:** Ensure technological compliance, licensing integrity, and module boundaries.
* **Checklist:**
  - [ ] Adheres strictly to the React 19 + TanStack Router + Tailwind v4 stack.
  - [ ] Zero paid or proprietary dependencies introduced.
  - [ ] All third-party libraries verified under permissive MIT or Apache 2.0 licenses.
  - [ ] Module boundaries respected; zero circular dependencies introduced.
  - [ ] Material architectural deviations documented via an ADR.
* **Blocker Condition:** Unverified licenses or undocumented architecture changes block progression.

---

### Gate C: Design System Governance
* **Objective:** Maintain visual coherence and haute-couture aesthetic standards.
* **Checklist:**
  - [ ] Strict utilization of centralized tokens (Obsidian Noir `#08080a`, Champagne Gold `#d4af37`, Liquid Titanium `#f4f4f7`).
  - [ ] Standard typographic hierarchy enforced (`Playfair Display`, `DM Sans`, `DM Mono`).
  - [ ] Responsive scaling defined across Mobile (375px), Tablet (768px), and Laptop (1280x800).
  - [ ] Interaction states (hover, focus, active, disabled) explicitly designed.
  - [ ] Motion tokens comply with inertia standards and `prefers-reduced-motion`.
* **Blocker Condition:** Page-specific ad-hoc color overrides or jarring animations block progression.

---

### Gate D: Implementation Standards
* **Objective:** Deliver clean, maintainable, strongly typed source code.
* **Checklist:**
  - [ ] Strict TypeScript compilation with zero type errors (`tsc --noEmit`).
  - [ ] Zero broken imports or missing module resolutions.
  - [ ] No placeholder buttons without functionality.
  - [ ] No dead navigation links.
  - [ ] Zero runtime console errors or unhandled promise rejections.
  - [ ] Proper semantic HTML and accessible ARIA attributes.
* **Blocker Condition:** Any TypeScript error or console warning halts sign-off.

---

### Gate E: Verification & Risk-Based Testing
* **Objective:** Prove functionality through automated tests and browser visual validation.
* **Checklist:**
  - [ ] Unit tests pass for isolated transformation logic.
  - [ ] Component integration tests pass for interactive state changes.
  - [ ] End-to-end user workflows validated.
  - [ ] Browser rendering inspected across multiple viewports via subagent visual testing.
  - [ ] Zero regression on previously working routes or features.
* **Blocker Condition:** Any failing test or layout breakage blocks sign-off.

---

### Gate F: Completion & Traceability Sign-Off
* **Objective:** Formal closure with documented completion evidence.
* **Checklist:**
  - [ ] RTM updated with verification results and test file links.
  - [ ] ADR and Defect Registers updated if relevant.
  - [ ] Visual verification evidence recorded with exact timestamps and screenshots.
  - [ ] Outstanding technical debt or risks transparently disclosed.
  - [ ] Git commit message structured according to conventional commit guidelines.
* **Blocker Condition:** Unverified or undocumented claims block completion.
