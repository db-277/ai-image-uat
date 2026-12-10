-- Phase 1: Unified Dual-Bucket Credit Wallet, Live FX Cache, Razorpay Orders,
-- ATELIER Marketing Team Campaigns, Video Render Jobs, and Social Integrations.

-- 1. Extend credit_accounts with dual-bucket tracking (plan vs rollover addon)
ALTER TABLE public.credit_accounts
  ADD COLUMN IF NOT EXISTS plan_id TEXT NOT NULL DEFAULT 'starter-studio',
  ADD COLUMN IF NOT EXISTS plan_credits_micros BIGINT NOT NULL DEFAULT 0 CHECK (plan_credits_micros >= 0),
  ADD COLUMN IF NOT EXISTS addon_credits_micros BIGINT NOT NULL DEFAULT 0 CHECK (addon_credits_micros >= 0),
  ADD COLUMN IF NOT EXISTS plan_started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS preferred_currency TEXT NOT NULL DEFAULT 'INR' CHECK (preferred_currency IN ('INR', 'USD'));

-- Preserve any existing available_micros as non-expiring addon_credits_micros
UPDATE public.credit_accounts
SET addon_credits_micros = available_micros
WHERE plan_credits_micros = 0
  AND addon_credits_micros = 0
  AND available_micros > 0;

-- 2. Extend subscription_plans with campaign bifurcation & plan kind
ALTER TABLE public.subscription_plans
  ADD COLUMN IF NOT EXISTS plan_kind TEXT NOT NULL DEFAULT 'subscription' CHECK (plan_kind IN ('subscription', 'addon_pack')),
  ADD COLUMN IF NOT EXISTS campaign_quota INTEGER NOT NULL DEFAULT 0 CHECK (campaign_quota >= 0),
  ADD COLUMN IF NOT EXISTS marketing_access BOOLEAN NOT NULL DEFAULT FALSE;

-- Archive legacy pack-* plans if present
UPDATE public.subscription_plans
SET status = 'archived', show_on_website = FALSE, show_in_billing = FALSE
WHERE id IN ('pack-starter', 'pack-growth', 'pack-enterprise');

-- Seed locked plans & suggestive add-on packs
INSERT INTO public.subscription_plans (
  id, name, tagline, credits, price_inr, billing_cycle, badge, features,
  status, show_on_website, show_in_billing, popular, sort_order,
  plan_kind, campaign_quota, marketing_access, updated_at
) VALUES
  (
    'starter-studio',
    'Starter Studio',
    'Basic image generation studio for boutique labels.',
    50,
    399,
    'monthly',
    'BASIC',
    '["50 Credits / month (₹7.98/Cr)","0 Marketing Campaigns (Image Studio Only)","1K = 1 Cr · 2K = 2 Cr · 4K = 4 Cr","Multi-Apparel Wardrobe (up to 4 pieces)","Buy Rollover Add-On Credits Anytime"]'::jsonb,
    'published', TRUE, TRUE, FALSE, 1,
    'subscription', 0, FALSE, NOW()
  ),
  (
    'studio-growth',
    'Studio Growth',
    'Image studio + ATELIER Marketing Team with regional strategy.',
    130,
    999,
    'monthly',
    'MOST POPULAR',
    '["130 Credits / month (₹7.68/Cr)","Up to 10 Marketing Campaigns / mo (5 Cr each)","ATELIER Marketing Team (Regional Research + Playbooks)","Organic Instagram & Facebook Publishing + Meta Ads Drafts","Buy Rollover Add-On Credits Anytime"]'::jsonb,
    'published', TRUE, TRUE, TRUE, 2,
    'subscription', 10, TRUE, NOW()
  ),
  (
    'atelier-pro',
    'Atelier Pro',
    'Full-scale creative & marketing powerhouse for high-growth brands.',
    235,
    1799,
    'monthly',
    'MAX PLAN',
    '["235 Credits / month (₹7.66/Cr)","Up to 25 Marketing Campaigns / mo (5 Cr each)","Multi-Region Market Intelligence & Priority Queue","Agency Video Reels (18 Cr / 15s Reel w/ Voiceover)","Full Meta Ads & Weekly AI Growth Check-ins"]'::jsonb,
    'published', TRUE, TRUE, FALSE, 3,
    'subscription', 25, TRUE, NOW()
  ),
  (
    'addon-25',
    '25 Credits Pack',
    'Rollover add-on credits for shoots, campaigns, and video reels.',
    25,
    199,
    'one_time',
    'ADD-ON',
    '["25 Credits (₹7.96/Cr)","Never Expires — Rolls Over Across Months","Valid for Images, Campaigns & 15s Video Reels"]'::jsonb,
    'published', FALSE, TRUE, FALSE, 10,
    'addon_pack', 0, FALSE, NOW()
  ),
  (
    'addon-90',
    '90 Credits Pack',
    'High-value rollover add-on pack for agencies & active drops.',
    90,
    699,
    'one_time',
    'BEST VALUE ADD-ON',
    '["90 Credits (₹7.77/Cr)","Never Expires — Rolls Over Across Months","Valid for Images, Campaigns & 15s Video Reels"]'::jsonb,
    'published', FALSE, TRUE, TRUE, 11,
    'addon_pack', 0, FALSE, NOW()
  )
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  tagline = EXCLUDED.tagline,
  credits = EXCLUDED.credits,
  price_inr = EXCLUDED.price_inr,
  billing_cycle = EXCLUDED.billing_cycle,
  badge = EXCLUDED.badge,
  features = EXCLUDED.features,
  status = EXCLUDED.status,
  show_on_website = EXCLUDED.show_on_website,
  show_in_billing = EXCLUDED.show_in_billing,
  popular = EXCLUDED.popular,
  sort_order = EXCLUDED.sort_order,
  plan_kind = EXCLUDED.plan_kind,
  campaign_quota = EXCLUDED.campaign_quota,
  marketing_access = EXCLUDED.marketing_access,
  updated_at = NOW();

-- 3. Live FX rates cache
CREATE TABLE IF NOT EXISTS public.fx_rates_cache (
  id TEXT PRIMARY KEY,
  base_currency TEXT NOT NULL,
  quote_currency TEXT NOT NULL,
  rate NUMERIC(14, 6) NOT NULL CHECK (rate > 0),
  source TEXT NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

ALTER TABLE public.fx_rates_cache ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "FX rates readable by authenticated" ON public.fx_rates_cache;
CREATE POLICY "FX rates readable by authenticated" ON public.fx_rates_cache
  FOR SELECT TO authenticated, anon
  USING (TRUE);

-- 4. Payment orders (Razorpay idempotent order state machine)
CREATE TABLE IF NOT EXISTS public.payment_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'razorpay',
  provider_order_id TEXT UNIQUE NOT NULL,
  provider_payment_id TEXT,
  order_type TEXT NOT NULL CHECK (order_type IN ('plan', 'addon_pack', 'custom_topup')),
  plan_or_pack_id TEXT NOT NULL,
  credits_to_grant INTEGER NOT NULL CHECK (credits_to_grant > 0),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency TEXT NOT NULL CHECK (currency IN ('INR', 'USD')),
  status TEXT NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'paid', 'failed', 'refunded')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_orders_user_created
  ON public.payment_orders (user_id, created_at DESC);

ALTER TABLE public.payment_orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own payment orders" ON public.payment_orders;
CREATE POLICY "Users read own payment orders" ON public.payment_orders
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR internal.is_owner_admin());

-- 5. ATELIER Marketing Team tables
CREATE TABLE IF NOT EXISTS public.marketing_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  target_region TEXT NOT NULL,
  country_code TEXT NOT NULL DEFAULT 'IN',
  language TEXT NOT NULL DEFAULT 'English',
  industry_niche TEXT NOT NULL,
  objective TEXT NOT NULL DEFAULT 'sales',
  brand_kit_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  research_brief JSONB NOT NULL DEFAULT '{}'::jsonb,
  playbook JSONB NOT NULL DEFAULT '{}'::jsonb,
  chat_turns_used INTEGER NOT NULL DEFAULT 0 CHECK (chat_turns_used >= 0 AND chat_turns_used <= 20),
  checkins_used INTEGER NOT NULL DEFAULT 0 CHECK (checkins_used >= 0 AND checkins_used <= 4),
  credits_charged INTEGER NOT NULL DEFAULT 5 CHECK (credits_charged >= 0),
  status TEXT NOT NULL DEFAULT 'researching' CHECK (status IN ('researching', 'active', 'completed', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_marketing_campaigns_user_created
  ON public.marketing_campaigns (user_id, created_at DESC);

ALTER TABLE public.marketing_campaigns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own marketing campaigns" ON public.marketing_campaigns;
CREATE POLICY "Users manage own marketing campaigns" ON public.marketing_campaigns
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()) OR internal.is_owner_admin())
  WITH CHECK (user_id = (SELECT auth.uid()) OR internal.is_owner_admin());

CREATE TABLE IF NOT EXISTS public.marketing_campaign_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.marketing_campaigns(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  tokens_used INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_marketing_messages_campaign_created
  ON public.marketing_campaign_messages (campaign_id, created_at ASC);

ALTER TABLE public.marketing_campaign_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own campaign messages" ON public.marketing_campaign_messages;
CREATE POLICY "Users read own campaign messages" ON public.marketing_campaign_messages
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()) OR internal.is_owner_admin())
  WITH CHECK (user_id = (SELECT auth.uid()) OR internal.is_owner_admin());

CREATE TABLE IF NOT EXISTS public.marketing_weekly_checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.marketing_campaigns(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_number INTEGER NOT NULL CHECK (week_number BETWEEN 1 AND 4),
  metrics_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  ai_diagnosis TEXT NOT NULL,
  next_week_actions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (campaign_id, week_number)
);

ALTER TABLE public.marketing_weekly_checkins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own weekly checkins" ON public.marketing_weekly_checkins;
CREATE POLICY "Users manage own weekly checkins" ON public.marketing_weekly_checkins
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()) OR internal.is_owner_admin())
  WITH CHECK (user_id = (SELECT auth.uid()) OR internal.is_owner_admin());

-- 6. Agency Video & Reels Render Jobs (18 Credits / 15s Reel)
CREATE TABLE IF NOT EXISTS public.video_render_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  campaign_id UUID REFERENCES public.marketing_campaigns(id) ON DELETE SET NULL,
  source_image_url TEXT NOT NULL,
  script TEXT NOT NULL,
  voice_id TEXT NOT NULL DEFAULT 'default',
  aspect_ratio TEXT NOT NULL DEFAULT '9:16',
  duration_sec INTEGER NOT NULL DEFAULT 15 CHECK (duration_sec BETWEEN 5 AND 60),
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'motion_gen', 'voiceover', 'compositing', 'ready', 'failed')),
  provider_job_id TEXT,
  provider_cost_usd NUMERIC(10, 4) NOT NULL DEFAULT 0,
  output_mp4_url TEXT,
  error_message TEXT,
  credits_charged INTEGER NOT NULL DEFAULT 18 CHECK (credits_charged >= 0),
  refunded BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_video_render_jobs_user_created
  ON public.video_render_jobs (user_id, created_at DESC);

ALTER TABLE public.video_render_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own video render jobs" ON public.video_render_jobs;
CREATE POLICY "Users manage own video render jobs" ON public.video_render_jobs
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()) OR internal.is_owner_admin())
  WITH CHECK (user_id = (SELECT auth.uid()) OR internal.is_owner_admin());

-- 7. Social Integrations (Meta / Instagram / Facebook) & Published Posts
CREATE TABLE IF NOT EXISTS public.social_integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL DEFAULT 'meta' CHECK (platform IN ('meta')),
  meta_user_id TEXT,
  ad_account_id TEXT,
  page_id TEXT,
  page_name TEXT,
  ig_business_id TEXT,
  ig_username TEXT,
  encrypted_access_token TEXT NOT NULL,
  token_expires_at TIMESTAMPTZ,
  scopes TEXT[] NOT NULL DEFAULT '{}'::text[],
  status TEXT NOT NULL DEFAULT 'connected' CHECK (status IN ('connected', 'expired', 'revoked')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, platform)
);

ALTER TABLE public.social_integrations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own social integrations" ON public.social_integrations;
CREATE POLICY "Users read own social integrations" ON public.social_integrations
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR internal.is_owner_admin());

CREATE TABLE IF NOT EXISTS public.social_published_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  campaign_id UUID REFERENCES public.marketing_campaigns(id) ON DELETE SET NULL,
  platform TEXT NOT NULL CHECK (platform IN ('instagram', 'facebook', 'meta_ads')),
  external_post_id TEXT NOT NULL,
  media_type TEXT NOT NULL CHECK (media_type IN ('image', 'carousel', 'reel', 'ad_campaign')),
  caption TEXT,
  metrics_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metrics_synced_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_social_published_posts_user
  ON public.social_published_posts (user_id, published_at DESC);

ALTER TABLE public.social_published_posts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own published posts" ON public.social_published_posts;
CREATE POLICY "Users read own published posts" ON public.social_published_posts
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR internal.is_owner_admin());

-- 8. Atomic Dual-Bucket Wallet RPCs (plan_credits burned first, addon_credits roll over)
CREATE OR REPLACE FUNCTION public.consume_wallet_credits(
  p_user_id UUID,
  p_cost_micros BIGINT,
  p_action_type TEXT,
  p_reference_id TEXT,
  p_idempotency_key TEXT,
  p_reason TEXT DEFAULT 'Unified wallet debit'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_account public.credit_accounts%ROWTYPE;
  v_existing public.credit_ledger_entries%ROWTYPE;
  v_expired_micros BIGINT := 0;
  v_plan_avail BIGINT;
  v_addon_avail BIGINT;
  v_plan_deduct BIGINT;
  v_addon_deduct BIGINT;
  v_next_plan BIGINT;
  v_next_addon BIGINT;
  v_next_total BIGINT;
BEGIN
  IF p_cost_micros <= 0 THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'Cost must be positive');
  END IF;

  SELECT * INTO v_existing
  FROM public.credit_ledger_entries
  WHERE idempotency_key = p_idempotency_key
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'ok', TRUE,
      'deduplicated', TRUE,
      'balance_after_micros', v_existing.balance_after_micros
    );
  END IF;

  SELECT * INTO v_account
  FROM public.credit_accounts
  WHERE user_id = p_user_id AND currency = 'CREDITS'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'Credit wallet not found');
  END IF;

  v_plan_avail := v_account.plan_credits_micros;
  v_addon_avail := v_account.addon_credits_micros;

  -- Expire stale monthly plan credits if past calendar cycle
  IF v_account.plan_expires_at IS NOT NULL AND v_account.plan_expires_at < NOW() AND v_plan_avail > 0 THEN
    v_expired_micros := v_plan_avail;
    v_plan_avail := 0;
  END IF;

  IF (v_plan_avail + v_addon_avail) < p_cost_micros THEN
    IF v_expired_micros > 0 THEN
      UPDATE public.credit_accounts
      SET plan_credits_micros = 0,
          available_micros = v_addon_avail,
          updated_at = NOW()
      WHERE id = v_account.id;
    END IF;
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error', 'Insufficient credits',
      'plan_credits_micros', v_plan_avail,
      'addon_credits_micros', v_addon_avail
    );
  END IF;

  v_plan_deduct := LEAST(v_plan_avail, p_cost_micros);
  v_addon_deduct := p_cost_micros - v_plan_deduct;
  v_next_plan := v_plan_avail - v_plan_deduct;
  v_next_addon := v_addon_avail - v_addon_deduct;
  v_next_total := v_next_plan + v_next_addon;

  UPDATE public.credit_accounts
  SET plan_credits_micros = v_next_plan,
      addon_credits_micros = v_next_addon,
      available_micros = v_next_total,
      updated_at = NOW()
  WHERE id = v_account.id;

  IF v_expired_micros > 0 THEN
    INSERT INTO public.credit_ledger_entries (
      account_id, tenant_id, type, amount_micros, balance_after_micros,
      held_after_micros, reference_type, reference_id, idempotency_key,
      created_by, reason, prev_hash, hash
    ) VALUES (
      v_account.id, v_account.tenant_id, 'EXPIRY', -v_expired_micros,
      v_plan_avail + v_addon_avail, v_account.held_micros, 'plan_cycle',
      v_account.plan_id, p_idempotency_key || ':expire', p_user_id::text,
      'Monthly plan credits expired on cycle end', 'rpc',
      md5(p_idempotency_key || ':expire:' || (v_plan_avail + v_addon_avail)::text)
    );
  END IF;

  INSERT INTO public.credit_ledger_entries (
    account_id, tenant_id, type, amount_micros, balance_after_micros,
    held_after_micros, reference_type, reference_id, idempotency_key,
    created_by, reason, prev_hash, hash
  ) VALUES (
    v_account.id, v_account.tenant_id, 'CAPTURE', -p_cost_micros,
    v_next_total, v_account.held_micros, p_action_type,
    p_reference_id, p_idempotency_key, p_user_id::text,
    p_reason || format(' [plan=%s, addon=%s]', v_plan_deduct, v_addon_deduct),
    'rpc',
    md5(p_idempotency_key || ':' || v_next_total::text)
  );

  RETURN jsonb_build_object(
    'ok', TRUE,
    'deduplicated', FALSE,
    'plan_deducted_micros', v_plan_deduct,
    'addon_deducted_micros', v_addon_deduct,
    'plan_credits_micros', v_next_plan,
    'addon_credits_micros', v_next_addon,
    'balance_after_micros', v_next_total
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.grant_wallet_credits(
  p_user_id UUID,
  p_bucket TEXT,
  p_credits_micros BIGINT,
  p_action_type TEXT,
  p_reference_id TEXT,
  p_idempotency_key TEXT,
  p_plan_id TEXT DEFAULT NULL,
  p_plan_expires_at TIMESTAMPTZ DEFAULT NULL,
  p_reason TEXT DEFAULT 'Credit grant'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_account public.credit_accounts%ROWTYPE;
  v_existing public.credit_ledger_entries%ROWTYPE;
  v_next_plan BIGINT;
  v_next_addon BIGINT;
  v_next_total BIGINT;
BEGIN
  IF p_credits_micros <= 0 THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'Grant amount must be positive');
  END IF;
  IF p_bucket NOT IN ('plan', 'addon') THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'Invalid credit bucket');
  END IF;

  SELECT * INTO v_existing
  FROM public.credit_ledger_entries
  WHERE idempotency_key = p_idempotency_key
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'ok', TRUE,
      'deduplicated', TRUE,
      'balance_after_micros', v_existing.balance_after_micros
    );
  END IF;

  SELECT * INTO v_account
  FROM public.credit_accounts
  WHERE user_id = p_user_id AND currency = 'CREDITS'
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.credit_accounts (
      user_id, org_id, tenant_id, currency, available_micros, held_micros,
      plan_id, plan_credits_micros, addon_credits_micros
    ) VALUES (
      p_user_id, p_user_id, p_user_id, 'CREDITS', 0, 0,
      COALESCE(p_plan_id, 'starter-studio'), 0, 0
    )
    RETURNING * INTO v_account;
  END IF;

  IF p_bucket = 'plan' THEN
    -- New monthly plan replaces expired/remaining monthly bucket; addon_credits roll over untouched
    v_next_plan := p_credits_micros;
    v_next_addon := v_account.addon_credits_micros;
  ELSE
    v_next_plan := CASE
      WHEN v_account.plan_expires_at IS NOT NULL AND v_account.plan_expires_at < NOW() THEN 0
      ELSE v_account.plan_credits_micros
    END;
    v_next_addon := v_account.addon_credits_micros + p_credits_micros;
  END IF;

  v_next_total := v_next_plan + v_next_addon;

  UPDATE public.credit_accounts
  SET plan_credits_micros = v_next_plan,
      addon_credits_micros = v_next_addon,
      available_micros = v_next_total,
      plan_id = COALESCE(p_plan_id, plan_id),
      plan_started_at = CASE WHEN p_bucket = 'plan' THEN NOW() ELSE plan_started_at END,
      plan_expires_at = COALESCE(p_plan_expires_at, plan_expires_at),
      updated_at = NOW()
  WHERE id = v_account.id;

  INSERT INTO public.credit_ledger_entries (
    account_id, tenant_id, type, amount_micros, balance_after_micros,
    held_after_micros, reference_type, reference_id, idempotency_key,
    created_by, reason, prev_hash, hash
  ) VALUES (
    v_account.id,
    v_account.tenant_id,
    CASE
      WHEN p_action_type = 'refund' THEN 'REFUND'
      WHEN p_bucket = 'plan' THEN 'SUBSCRIPTION_GRANT'
      ELSE 'PURCHASE'
    END,
    p_credits_micros,
    v_next_total, v_account.held_micros, p_action_type,
    p_reference_id, p_idempotency_key, p_user_id::text,
    p_reason, 'rpc',
    md5(p_idempotency_key || ':' || v_next_total::text)
  );

  RETURN jsonb_build_object(
    'ok', TRUE,
    'deduplicated', FALSE,
    'plan_credits_micros', v_next_plan,
    'addon_credits_micros', v_next_addon,
    'balance_after_micros', v_next_total
  );
END;
$$;

REVOKE ALL ON FUNCTION public.consume_wallet_credits(UUID, BIGINT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.grant_wallet_credits(UUID, TEXT, BIGINT, TEXT, TEXT, TEXT, TEXT, TIMESTAMPTZ, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_wallet_credits(UUID, BIGINT, TEXT, TEXT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.grant_wallet_credits(UUID, TEXT, BIGINT, TEXT, TEXT, TEXT, TEXT, TIMESTAMPTZ, TEXT) TO service_role;
