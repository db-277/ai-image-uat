# ATELIER — Operational & Recovery Runbooks

## 1. Environment Separation
- **Development**: Local Vite (`http://localhost:5173`) with `VITE_ENABLE_DEMO_AUTH=true` in `.env.local` only.
- **Staging**: Dedicated Cloudflare Workers preview/staging environment + separate Supabase staging project. Never use production `GEMINI_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` in dev/staging.
- **Production**: Cloudflare Workers production environment with `AUTH_TOKEN_SECRET`, `ADMIN_OWNER_EMAIL`, `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY` stored in Cloudflare Secrets (`wrangler secret put`).

## 2. Deployment & Rollback Procedure
1. Ensure CI (`npm run lint && npm run build && npm test`) is green.
2. Apply any forward-only Supabase SQL migrations before deploying application code.
3. Deploy via `npx wrangler deploy`.
4. Verify `/health` returns `status: "ok"` and `database: "ok"`.
5. **Rollback**: Run `npx wrangler rollback` to restore the previous Worker deployment immediately. Never run destructive `DROP` migrations during rollback; keep schema changes backward-compatible.

## 3. Supabase Backup & Restore Verification
- **Schedule**: Daily automated snapshots (or PITR on Pro+ plans).
- **Quarterly Restore Drill**:
  1. Restore the latest snapshot to a temporary Supabase branch/project.
  2. Verify row counts in `profiles`, `credit_accounts`, `credit_ledger_entries`, `generation_requests`, and `subscription_plans`.
  3. Record the restore timestamp, RPO, and RTO in the audit Evidence Register.

## 4. Incident Response
- **AI Provider Outage / Cost Spike**: Toggle `Google Gemini Kill Switch` in `/admin/providers` (enforced server-side immediately).
- **Secret Compromise**: Rotate `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, or `AUTH_TOKEN_SECRET` via `wrangler secret put` and Supabase Dashboard immediately, then redeploy.
- **Health Monitoring**: Poll `/health` every 60 seconds; alert owner (`ADMIN_OWNER_EMAIL`) on non-200 or `status: "degraded"`.
