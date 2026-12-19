-- Phase 0 / D-03 / D-08 / D-09 / N-1 / N-4 security hardening migration (UAT only).
-- Forward-only, idempotent. Does not drop any data tables.

-- 1. N-1: Ensure seeded placeholder admin account is removed if present.
DELETE FROM public.admin_users WHERE LOWER(email) = 'admin@atelier.com';

-- 2. D-08: Replace hardcoded email RLS policies with internal.is_owner_admin()
--    so admin access derives strictly from public.admin_users.
DROP POLICY IF EXISTS "Owner admin can read admin_users" ON public.admin_users;
CREATE POLICY "Owner admin can read admin_users"
  ON public.admin_users FOR SELECT TO authenticated
  USING (internal.is_owner_admin());

DROP POLICY IF EXISTS "Owner admin can read and append audit_logs" ON public.audit_logs;
CREATE POLICY "Owner admin can read and append audit_logs"
  ON public.audit_logs FOR ALL TO authenticated
  USING (internal.is_owner_admin())
  WITH CHECK (internal.is_owner_admin());

DROP POLICY IF EXISTS "Users read own credit_accounts" ON public.credit_accounts;
CREATE POLICY "Users read own credit_accounts"
  ON public.credit_accounts FOR SELECT TO authenticated
  USING (((SELECT auth.uid()) = user_id) OR internal.is_owner_admin());

DROP POLICY IF EXISTS "Owner admin read/insert ledger" ON public.credit_ledger_entries;
CREATE POLICY "Owner admin read/insert ledger"
  ON public.credit_ledger_entries FOR ALL TO authenticated
  USING (internal.is_owner_admin())
  WITH CHECK (internal.is_owner_admin());

DROP POLICY IF EXISTS "Owner admin read generation_attempts" ON public.generation_attempts;
CREATE POLICY "Owner admin read generation_attempts"
  ON public.generation_attempts FOR SELECT TO authenticated
  USING (internal.is_owner_admin());

DROP POLICY IF EXISTS "Users and owner read generation_requests" ON public.generation_requests;
CREATE POLICY "Users and owner read generation_requests"
  ON public.generation_requests FOR SELECT TO authenticated
  USING (((SELECT auth.uid()) = user_id) OR internal.is_owner_admin());

DROP POLICY IF EXISTS "Owner admin write models" ON public.models;
CREATE POLICY "Owner admin write models"
  ON public.models FOR ALL TO authenticated
  USING (internal.is_owner_admin())
  WITH CHECK (internal.is_owner_admin());

DROP POLICY IF EXISTS "Owner admin can manage all profiles" ON public.profiles;
CREATE POLICY "Owner admin can manage all profiles"
  ON public.profiles FOR ALL TO authenticated
  USING (internal.is_owner_admin())
  WITH CHECK (internal.is_owner_admin());

DROP POLICY IF EXISTS "Owner admin write providers" ON public.providers;
CREATE POLICY "Owner admin write providers"
  ON public.providers FOR ALL TO authenticated
  USING (internal.is_owner_admin())
  WITH CHECK (internal.is_owner_admin());

DROP POLICY IF EXISTS "Users and owner read razorpay_orders" ON public.razorpay_orders;
CREATE POLICY "Users and owner read razorpay_orders"
  ON public.razorpay_orders FOR SELECT TO authenticated
  USING (((SELECT auth.uid()) = user_id) OR internal.is_owner_admin());

DROP POLICY IF EXISTS "Owner full access subscription_plans" ON public.subscription_plans;
CREATE POLICY "Owner full access subscription_plans"
  ON public.subscription_plans FOR ALL TO authenticated
  USING (internal.is_owner_admin())
  WITH CHECK (internal.is_owner_admin());

-- 3. D-09: Server-only writes for generation_requests and video_render_jobs.
DROP POLICY IF EXISTS "Authenticated insert generation_requests" ON public.generation_requests;

DROP POLICY IF EXISTS "Users manage own video render jobs" ON public.video_render_jobs;
CREATE POLICY "Users read own video render jobs"
  ON public.video_render_jobs FOR SELECT TO authenticated
  USING ((user_id = (SELECT auth.uid())) OR internal.is_owner_admin());

-- 4. D-03: Prevent browser/authenticated clients from selecting encrypted_access_token.
REVOKE SELECT ON public.social_integrations FROM anon, authenticated;
GRANT SELECT (
  id,
  user_id,
  platform,
  meta_user_id,
  ad_account_id,
  page_id,
  page_name,
  ig_business_id,
  ig_username,
  token_expires_at,
  scopes,
  status,
  updated_at
) ON public.social_integrations TO authenticated;

-- 5. N-4: Enforce unique idempotency keys per user on generation_jobs.
CREATE UNIQUE INDEX IF NOT EXISTS idx_generation_jobs_user_idempotency_unique
  ON public.generation_jobs (user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;
