# ATELIER — Fashion Visual Production Studio

A substantial frontend foundation for ATELIER, a fashion-native creative production platform. This is a prototype application built with the requested React 19 + TypeScript + TanStack Start + Vite 7 + Cloudflare stack.

## What is included

- Public editorial website with dedicated Photoshoot and Catalog pages.
- Auth entry screens (clearly marked as not connected to Supabase).
- Authenticated-workspace UI shell with dashboard, Photoshoot Studio, Catalog Studio, Model Library, Campaign Studio, Creative Archive, Projects, Brand Kit, Billing and Settings.
- Functional local interactions: responsive navigation, image selection and preview, file validation, category/model/pose/scene controls, brief composition, archive filtering and grid/list views, editable brand palette, preference toggles and toast feedback.
- API-ready project layout and environment placeholders for Supabase, image generation and preview services.
- Cloudflare Workers deployment configuration.

## Important prototype boundaries

This deliverable is a frontend prototype and architecture foundation, not a production-connected service. Authentication, database persistence, remote uploads, AI image generation, provider routing, preview rendering, billing, export jobs and real workspace permissions are not connected. Sample dashboard metrics and library records are illustrative. The local Photoshoot Studio file preview uses a browser object URL; files are not uploaded.

The workspace is gated behind a session-only demo access flag set by the login/signup screens. This is not real authentication and must be replaced with Supabase Auth, server-side session validation and role-aware route guards before release.

## Requirements

- Node.js 20.19+ or 22.12+
- npm 10+ (or pnpm)

## Install and run

```bash
npm install
npm run dev
```

## Quality checks

```bash
npm run build
npm run test
npm run lint
```

## Cloudflare Workers

The project uses the official Cloudflare Vite plugin and TanStack Start server entry. Verify the build locally, then deploy only after configuring environment secrets and reviewing the generated Worker output:

```bash
npm run build
npx wrangler deploy --dry-run
npm run deploy
```

The Cloudflare integration follows the current TanStack Start / Cloudflare Workers guide: https://developers.cloudflare.com/workers/framework-guides/web-apps/tanstack-start/.

## Environment

Copy `.env.example` to `.env` and configure the Supabase URL and anon key when connecting Supabase. Never expose service-role keys or external provider secrets to client-side variables. Keep privileged keys in server-side Worker secrets.

## Suggested implementation sequence

1. Supabase Auth, workspace membership and route-level access guards.
2. Database schema and Row Level Security for workspaces, projects, products, models, campaigns, assets and generation jobs.
3. Storage upload pipeline with signed upload URLs, asset metadata and lifecycle handling.
4. Image backend adapter, provider registry, job orchestration and callback/webhook handling.
5. Preview service and image editor operations.
6. Credit ledger, billing integration, exports and audit events.
7. Automated tests, accessibility review, performance budgets and deployment validation.

## Free Framer references

Free Framer references reviewed for design patterns (not copied into the codebase): [Sequin Lite](https://www.framer.com/marketplace/templates/sequin-lite/) for fashion editorial motion and responsive presentation; [SimpleFashion](https://www.framer.com/marketplace/templates/simplefashion/) for fashion-house information architecture; and the [free fashion template directory](https://www.framer.com/marketplace/templates/categories/fashion/explore/free/). Their marketplace listings were marked Free at research time. No paid Framer assets, templates or dependencies are included in this codebase.
