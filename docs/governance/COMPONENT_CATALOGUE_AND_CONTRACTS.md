# Component Catalogue & Interface Contracts

This catalogue documents the primary reusable components across the ATELIER platform, specifying their prop contracts, emitted events, state dependencies, and design token integration.

---

## 1. Landing & Public Components

### `BeforeAfterSlider`
- **Location:** `src/components/landing/BeforeAfterSlider.tsx`
- **Purpose:** Interactive dual-stream split-compare viewer for flat-lay vs neural on-model drape.
- **Contract:**
  ```typescript
  interface BeforeAfterSliderProps {
    beforeImage: string
    afterImage: string
    beforeLabel?: string
    afterLabel?: string
    category?: string
    aspectRatio?: '4/5' | '3/4' | '1/1' | '16/9'
  }
  ```
- **State Dependencies:** Local pointer coordinate state (`0%` to `100%`), keyboard arrow navigation handlers.
- **Accessibility:** Supports keyboard `ArrowLeft` / `ArrowRight` steps with `aria-valuenow` slider semantics.

### `FaqSection`
- **Location:** `src/components/landing/FaqSection.tsx`
- **Purpose:** Enterprise technical and commercial FAQ accordion with search and category filtering.
- **Contract:** Self-contained component rendering `FAQ_DATA`.
- **Data Export:** Exports `FAQ_DATA: FaqItem[]` for isomorphic JSON-LD embedding in `src/routes/__root.tsx`.
- **Accessibility:** Uses accessible accordion trigger attributes (`aria-expanded`, `aria-controls`).

### `JournalSection`
- **Location:** `src/components/landing/JournalSection.tsx`
- **Purpose:** Editorial research and case study showcase with full-article modal reader.
- **Data Dependency:** Consumes `JOURNAL_ARTICLES` from `src/lib/journal-data.ts`.
- **Interactions:** Category filter tabs, featured hero card, 3-column publication grid, modal full-text reading drawer.

---

## 2. Studio Workspace Components

### `Workspace`
- **Location:** `src/components/workspace.tsx`
- **Purpose:** Authenticated application shell providing layout, collapsible sidebar, topbar telemetry, and Omni-Search.
- **State Dependencies:** `useAuthStore` (user identity, credit balance), TanStack Router state (`pathname`).
- **Global Shortcut:** Listens for `Cmd+K` / `Ctrl+K` to toggle the Omni-Search modal.

### `StudioCanvasViewport`
- **Location:** `src/components/studio/StudioCanvasViewport.tsx`
- **Purpose:** Central darkroom viewport for inspecting generated high-fashion looks.
- **Contract:**
  ```typescript
  interface StudioCanvasViewportProps {
    looks: LookResult[]
    activeLookIndex: number
    onSelectLook: (index: number) => void
    isGenerating: boolean
    aspectRatio: string
    onAspectRatioChange: (ratio: string) => void
    resolution: string
    onResolutionChange: (res: string) => void
  }
  ```
- **Capabilities:** Zoom/pan inspection, split-compare overlay, high-speed client-side ZIP packaging via `fflate`.

### `ModelCastingDrawer`
- **Location:** `src/components/studio/ModelCastingDrawer.tsx`
- **Purpose:** Casting roster selector and custom virtual model persona synthesizer.
- **Contract:**
  ```typescript
  interface ModelCastingDrawerProps {
    isOpen: boolean
    onClose: () => void
    selectedModelId: string
    onSelectModel: (model: ModelPersona) => void
  }
  ```
- **Capabilities:** Gender filtering (Women, Men, Kids), ethnicity categorization, hair/skin tone filters, custom avatar creation modal.

### `GarmentSlotManager`
- **Location:** `src/components/studio/GarmentSlotManager.tsx`
- **Purpose:** Multi-garment styling coordinator managing Primary, Accent, and Footwear layers.
- **Capabilities:** Flat-lay image selection, fabric composition specification, zari preservation toggle, and silhouette weighting.
