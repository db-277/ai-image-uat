-- S-07: Add role column to admin_users for DB-backed role authorization
ALTER TABLE public.admin_users
  ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'owner';

ALTER TABLE public.admin_users
  DROP CONSTRAINT IF EXISTS admin_users_role_check;
ALTER TABLE public.admin_users
  ADD CONSTRAINT admin_users_role_check CHECK (role IN ('owner', 'admin'));

-- D-03: Drop remaining unused marketing tables from UAT
DROP TABLE IF EXISTS public.marketing_weekly_checkins CASCADE;
DROP TABLE IF EXISTS public.marketing_campaign_messages CASCADE;
DROP TABLE IF EXISTS public.marketing_campaigns CASCADE;
DROP TABLE IF EXISTS public.content_approvals CASCADE;
DROP TABLE IF EXISTS public.brand_profiles CASCADE;
