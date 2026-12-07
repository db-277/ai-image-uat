-- Phase 1-6 Admin Portal & Studio Schema (Supabase Postgres 17 + Strict RLS)
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE SCHEMA IF NOT EXISTS internal;

-- 1. User Profiles (synced from auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT 'Creator',
  brand_name TEXT NOT NULL DEFAULT 'ATELIER Studio',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'erased')),
  plan TEXT NOT NULL DEFAULT 'Studio',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own profile" ON public.profiles
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = id);

CREATE POLICY "Owner admin can manage all profiles" ON public.profiles
  FOR ALL TO authenticated
  USING (LOWER(COALESCE((SELECT auth.jwt() ->> 'email'), '')) = 'admin@atelier.com')
  WITH CHECK (LOWER(COALESCE((SELECT auth.jwt() ->> 'email'), '')) = 'admin@atelier.com');

CREATE OR REPLACE FUNCTION internal.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, brand_name, created_at)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', SPLIT_PART(COALESCE(NEW.email, 'User'), '@', 1)),
    COALESCE(NEW.raw_user_meta_data ->> 'brand_name', 'ATELIER Studio'),
    COALESCE(NEW.created_at, NOW())
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION internal.handle_new_user();

INSERT INTO public.profiles (id, email, full_name, brand_name, created_at)
SELECT
  id,
  COALESCE(email, ''),
  COALESCE(raw_user_meta_data ->> 'full_name', raw_user_meta_data ->> 'name', SPLIT_PART(COALESCE(email, 'User'), '@', 1)),
  COALESCE(raw_user_meta_data ->> 'brand_name', 'ATELIER Studio'),
  COALESCE(created_at, NOW())
FROM auth.users
ON CONFLICT (id) DO NOTHING;

-- 2. Single Admin Identity
CREATE TABLE IF NOT EXISTS public.admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  mfa_enforced BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'revoked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner admin can read admin_users" ON public.admin_users
  FOR SELECT TO authenticated
  USING (LOWER(COALESCE((SELECT auth.jwt() ->> 'email'), '')) = 'admin@atelier.com');

INSERT INTO public.admin_users (email, full_name)
VALUES ('admin@atelier.com', 'ATELIER Owner')
ON CONFLICT (email) DO NOTHING;

-- 3. Immutable Hash-Chained Audit Log
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seq BIGSERIAL NOT NULL,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  before_state JSONB,
  after_state JSONB,
  reason TEXT NOT NULL,
  ip_addr TEXT,
  user_agent TEXT,
  trace_id TEXT NOT NULL,
  prev_hash TEXT NOT NULL,
  hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner admin can read and append audit_logs" ON public.audit_logs
  FOR ALL TO authenticated
  USING (LOWER(COALESCE((SELECT auth.jwt() ->> 'email'), '')) = 'admin@atelier.com')
  WITH CHECK (LOWER(COALESCE((SELECT auth.jwt() ->> 'email'), '')) = 'admin@atelier.com');

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON public.audit_logs (entity_type, entity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_trace ON public.audit_logs (trace_id);

CREATE OR REPLACE FUNCTION internal.prevent_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'Append-only table % cannot be updated or deleted', TG_TABLE_NAME;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION internal.prevent_mutation();

-- 4. Providers & Live Models (Google Gemini)
CREATE TABLE IF NOT EXISTS public.providers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  base_url TEXT NOT NULL,
  auth_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'degraded', 'disabled')),
  rate_limit_rpm INTEGER NOT NULL DEFAULT 60,
  sla_ms INTEGER NOT NULL DEFAULT 30000,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.providers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated read providers" ON public.providers
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Owner admin write providers" ON public.providers
  FOR ALL TO authenticated
  USING (LOWER(COALESCE((SELECT auth.jwt() ->> 'email'), '')) = 'admin@atelier.com')
  WITH CHECK (LOWER(COALESCE((SELECT auth.jwt() ->> 'email'), '')) = 'admin@atelier.com');

CREATE TABLE IF NOT EXISTS public.models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES public.providers(id),
  provider_model_id TEXT NOT NULL,
  display_name TEXT NOT NULL,
  modality TEXT NOT NULL CHECK (modality IN ('txt2img', 'img2img', 'inpaint', 'upscale')),
  tier TEXT NOT NULL CHECK (tier IN ('Best Quality', 'Balanced', 'Fast')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'degraded', 'disabled')),
  kill_switch BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provider_id, provider_model_id)
);

ALTER TABLE public.models ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated read models" ON public.models
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Owner admin write models" ON public.models
  FOR ALL TO authenticated
  USING (LOWER(COALESCE((SELECT auth.jwt() ->> 'email'), '')) = 'admin@atelier.com')
  WITH CHECK (LOWER(COALESCE((SELECT auth.jwt() ->> 'email'), '')) = 'admin@atelier.com');

INSERT INTO public.providers (slug, name, base_url, auth_type)
VALUES ('google-gemini', 'Google Gemini', 'https://generativelanguage.googleapis.com', 'x-goog-api-key')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.models (provider_id, provider_model_id, display_name, modality, tier)
SELECT p.id, m.model_id, m.display_name, 'img2img', m.tier
FROM public.providers p
CROSS JOIN (
  VALUES
    ('gemini-3-pro-image', 'Gemini 3 Pro Image', 'Best Quality'),
    ('gemini-3.1-flash-image', 'Gemini 3.1 Flash Image', 'Balanced'),
    ('gemini-2.5-flash-image', 'Gemini 2.5 Flash Image', 'Balanced'),
    ('gemini-3.1-flash-lite-image', 'Gemini 3.1 Flash Lite Image', 'Fast')
) AS m(model_id, display_name, tier)
WHERE p.slug = 'google-gemini'
ON CONFLICT (provider_id, provider_model_id) DO NOTHING;

-- 5. Double-Entry Micro-Credit Ledger
CREATE TABLE IF NOT EXISTS public.credit_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  org_id UUID NOT NULL,
  user_id UUID NOT NULL,
  currency TEXT NOT NULL DEFAULT 'CREDITS',
  available_micros BIGINT NOT NULL DEFAULT 0 CHECK (available_micros >= 0),
  held_micros BIGINT NOT NULL DEFAULT 0 CHECK (held_micros >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, user_id, currency)
);

ALTER TABLE public.credit_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own credit_accounts" ON public.credit_accounts
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id OR LOWER(COALESCE((SELECT auth.jwt() ->> 'email'), '')) = 'admin@atelier.com');

CREATE TABLE IF NOT EXISTS public.credit_ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.credit_accounts(id),
  tenant_id UUID NOT NULL,
  type TEXT NOT NULL CHECK (type IN (
    'PURCHASE', 'SUBSCRIPTION_GRANT', 'PROMO_GRANT', 'HOLD', 'CAPTURE',
    'RELEASE', 'REFUND', 'CHARGEBACK', 'ADJUSTMENT_ADMIN', 'EXPIRY', 'TRANSFER', 'REVERSAL'
  )),
  amount_micros BIGINT NOT NULL,
  balance_after_micros BIGINT NOT NULL,
  held_after_micros BIGINT NOT NULL,
  reference_type TEXT NOT NULL,
  reference_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ,
  created_by TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  prev_hash TEXT NOT NULL,
  hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.credit_ledger_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner admin read/insert ledger" ON public.credit_ledger_entries
  FOR ALL TO authenticated
  USING (LOWER(COALESCE((SELECT auth.jwt() ->> 'email'), '')) = 'admin@atelier.com')
  WITH CHECK (LOWER(COALESCE((SELECT auth.jwt() ->> 'email'), '')) = 'admin@atelier.com');

DROP TRIGGER IF EXISTS trg_credit_ledger_immutable ON public.credit_ledger_entries;
CREATE TRIGGER trg_credit_ledger_immutable
  BEFORE UPDATE OR DELETE ON public.credit_ledger_entries
  FOR EACH ROW EXECUTE FUNCTION internal.prevent_mutation();

-- 6. Generation Requests & Attempts
CREATE TABLE IF NOT EXISTS public.generation_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  org_id UUID NOT NULL,
  user_id UUID NOT NULL,
  model_id UUID REFERENCES public.models(id),
  prompt_redacted TEXT NOT NULL,
  params JSONB NOT NULL DEFAULT '{}'::jsonb,
  resolution TEXT NOT NULL,
  aspect_ratio TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 1,
  idempotency_key TEXT NOT NULL,
  trace_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'succeeded', 'partial', 'failed', 'refunded')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.generation_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users and owner read generation_requests" ON public.generation_requests
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id OR LOWER(COALESCE((SELECT auth.jwt() ->> 'email'), '')) = 'admin@atelier.com');

CREATE POLICY "Authenticated insert generation_requests" ON public.generation_requests
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id OR LOWER(COALESCE((SELECT auth.jwt() ->> 'email'), '')) = 'admin@atelier.com');

CREATE TABLE IF NOT EXISTS public.generation_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  generation_request_id UUID NOT NULL REFERENCES public.generation_requests(id),
  provider_id UUID NOT NULL REFERENCES public.providers(id),
  model_id UUID REFERENCES public.models(id),
  attempt_number INTEGER NOT NULL DEFAULT 1,
  http_status INTEGER,
  latency_ms INTEGER,
  provider_request_id TEXT,
  provider_cost_usd_micros BIGINT NOT NULL DEFAULT 0,
  error_class TEXT,
  retry_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.generation_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner admin read generation_attempts" ON public.generation_attempts
  FOR SELECT TO authenticated
  USING (LOWER(COALESCE((SELECT auth.jwt() ->> 'email'), '')) = 'admin@atelier.com');

-- 7. Razorpay Orders
CREATE TABLE IF NOT EXISTS public.razorpay_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  user_id UUID NOT NULL,
  razorpay_order_id TEXT NOT NULL UNIQUE,
  razorpay_payment_id TEXT,
  amount_paise BIGINT NOT NULL,
  credits_micros BIGINT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('created', 'paid', 'failed', 'refunded')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.razorpay_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users and owner read razorpay_orders" ON public.razorpay_orders
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id OR LOWER(COALESCE((SELECT auth.jwt() ->> 'email'), '')) = 'admin@atelier.com');
