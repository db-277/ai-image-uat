# ATELIER architecture notes

## Application shape

ATELIER is a single TypeScript application built on React 19, TanStack Start and TanStack Router. Vite 7 is the build system; the Cloudflare Vite plugin runs the SSR environment against the Workers runtime. Tailwind CSS v4 is configured, with an editorial token layer and custom components for the brand-specific visual system. Radix primitives provide accessible interaction foundations; Framer Motion handles restrained motion.

## Route map

### Public

- `/` — editorial product landing page
- `/photoshoot` — photoshoot workflow explainer
- `/catalog` — catalog workflow explainer
- `/login`, `/signup` — demo access screens; replace with Supabase Auth

### Workspace

- `/app` — overview and recent activity
- `/app/photoshoot` — product upload and creative-direction workflow
- `/app/catalog` — collection and SKU organisation
- `/app/campaigns` — campaign list and validated campaign brief form
- `/app/editor` — zoom/pan and crop-ratio preview foundation
- `/app/creations` — searchable and filterable creative archive
- `/app/models` — reusable model reference library
- `/app/projects` — project overview
- `/app/brand-kit` — brand details and palette editor
- `/app/billing` — illustrative plan and credit UI
- `/app/settings` — workspace preferences and provider-routing preference

Workspace routes are currently protected by a session-only demo gate. This is strictly a prototype gate, not authentication. Replace it with server-validated Supabase sessions, membership checks and role-based authorization before any deployment with real user data.

## Domain boundaries

- **Identity and tenancy:** Supabase Auth, workspaces and workspace membership.
- **Projects and catalog:** projects, products, variants, categories and shot plans.
- **Creative direction:** model references, environment presets, campaign briefs and brand-kit settings.
- **Assets:** source uploads, generated outputs, thumbnails, metadata and review states.
- **Generation orchestration:** provider registry, routing policy, jobs, callbacks and retries.
- **Credits and billing:** append-only credit ledger, plan entitlements and payment-provider events.

## Generation pipeline (target architecture)

1. Validate user session and workspace membership server-side.
2. Validate source asset ownership, MIME type, dimensions and size.
3. Persist a generation job in `queued` state and reserve credits transactionally.
4. Resolve provider candidates by required capability and health.
5. Score candidates using garment fidelity, identity consistency, quality, latency and cost.
6. Submit through a server-only provider adapter; persist provider job identifiers.
7. Process signed callbacks or poll provider status; make transitions idempotent.
8. Store outputs in workspace-scoped storage and attach metadata to the job.
9. Move the job to `review`; only user approval moves outputs to `approved`.
10. Reconcile reserved credits on success, failure, cancellation and provider timeout.

The current `GenerationProvider` contract and `prepareGenerationBrief` server function are scaffolding only. No provider is connected.

## Security and privacy requirements

- Never expose Supabase service-role credentials or provider API keys to the browser.
- Use server functions for privileged operations and validate every input with Zod.
- Apply Supabase Row Level Security to every tenant-owned table and storage object.
- Derive workspace identity from the authenticated session; never trust a client-supplied workspace ID alone.
- Use short-lived signed upload and preview URLs.
- Add MIME sniffing, file size/dimension limits, malware scanning where appropriate, and upload lifecycle cleanup.
- Record generation, credit and administrative events in an audit trail.

## Current implementation status

Functional in this frontend prototype: navigation, session demo gate, local image selection/preview, category/model/pose/environment selections, local creative brief assembly, campaign-form validation, archive search/filter/view modes, brand palette editing, preference toggles, editor zoom/pan and crop-ratio preview.

Not connected: Supabase Auth/database/storage, true tenant isolation, remote uploads, image analysis, AI generation, provider selection, callbacks, preview rendering, advanced image editing, real billing/credits, CMS and production exports.
