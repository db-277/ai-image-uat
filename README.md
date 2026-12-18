# ATELIER — Enterprise AI Fashion Visual Production Studio

Full-stack AI fashion visual production platform built with **React 19**, **TypeScript**, **TanStack Start / Router**, **Tailwind CSS v4**, **Cloudflare Workers**, and **Supabase (Auth + Postgres RLS)**.

## Architecture & Core Routes

- **Public Website:** `/` (Landing, Pricing, FAQ, Legal) & `/login`, `/signup` (Supabase Auth)
- **Customer Studio (`/app/*`):**
  - `/app` — Workspace Overview
  - `/app/create` — Creation Engine (Multi-apparel wardrobe, Gemini Vision, 1K/2K/4K studio shoots)
  - `/app/videos` — Video & Reels Studio (9:16 15s Reels via ElevenLabs + Shotstack)
  - `/app/creations` — Catalog Creation History
  - `/app/brand-kit` — Brand Identity & Palette
  - `/app/billing` — Unified Credit Wallet, Plans & Razorpay Checkout
  - `/app/settings` — Workspace & Connected Channels
- **Admin Portal (`/admin/*`):** Dashboard, Users, Generations, Ledger, Logs, Plans, Providers, Moderation, and E2E QA (`/admin/qa`).

## Requirements

- Node.js 20.19+ or 22+
- npm 10+

## Install & Run Locally

```bash
npm install --legacy-peer-deps
npm run dev
```

## Quality & Security Checks

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
```

## Environment & Deployment (Cloudflare Workers)

1. Copy `.env.example` to `.env` for local development.
2. Never put `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_TOKEN_SECRET`, `GEMINI_API_KEY`, `RAZORPAY_KEY_SECRET`, `ELEVENLABS_API_KEY`, or `SHOTSTACK_API_KEY` in `VITE_*` variables or `wrangler.jsonc` `vars`—store them as **Cloudflare Worker Secrets**.
3. Use separate Supabase projects, Workers, and payment keys for **UAT/Staging** vs **Production**.
