-- Subscription / Credit Plans managed in /admin/plans and displayed on Website & /app/billing
CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  credits INTEGER NOT NULL CHECK (credits > 0),
  price_inr INTEGER NOT NULL CHECK (price_inr >= 0),
  billing_cycle TEXT NOT NULL DEFAULT 'one_time' CHECK (billing_cycle IN ('one_time', 'monthly')),
  badge TEXT,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  show_on_website BOOLEAN NOT NULL DEFAULT TRUE,
  show_in_billing BOOLEAN NOT NULL DEFAULT TRUE,
  popular BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 10,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read published subscription_plans" ON public.subscription_plans;
CREATE POLICY "Public read published subscription_plans" ON public.subscription_plans
  FOR SELECT TO anon, authenticated
  USING (status = 'published');

DROP POLICY IF EXISTS "Owner full access subscription_plans" ON public.subscription_plans;
CREATE POLICY "Owner full access subscription_plans" ON public.subscription_plans
  FOR ALL TO authenticated
  USING (LOWER(COALESCE((SELECT auth.jwt() ->> 'email'), '')) = 'admin@atelier.com')
  WITH CHECK (LOWER(COALESCE((SELECT auth.jwt() ->> 'email'), '')) = 'admin@atelier.com');

INSERT INTO public.subscription_plans (
  id, name, tagline, credits, price_inr, billing_cycle, badge, features, status, show_on_website, show_in_billing, popular, sort_order
) VALUES
  (
    'pack-starter',
    'Starter Capsule',
    'For boutique labels launching seasonal catalog drops.',
    50,
    999,
    'one_time',
    NULL,
    '["50 Creation Credits","Standard Resolution (1K/2K)","Direct Banarasi & Kurti Draping","Standard Generation Queue"]'::jsonb,
    'published',
    TRUE,
    TRUE,
    FALSE,
    1
  ),
  (
    'pack-growth',
    'Studio Growth',
    'For scaling fashion brands & e-commerce teams.',
    250,
    3999,
    'one_time',
    'MOST POPULAR',
    '["250 Creation Credits","Ultra 4K Master Synthesis","Full Casting Roster Access","Priority GPU Ingestion Queue","Batch ZIP Archive Export"]'::jsonb,
    'published',
    TRUE,
    TRUE,
    TRUE,
    2
  ),
  (
    'pack-enterprise',
    'Atelier Enterprise',
    'For high-volume houses & multi-brand studios.',
    1000,
    12999,
    'one_time',
    'BEST VALUE',
    '["1,000 Creation Credits","Unlimited 4K Neural Upscaling","Custom AI Persona Training","Commercial IP Indemnity","Dedicated Studio Support"]'::jsonb,
    'published',
    TRUE,
    TRUE,
    FALSE,
    3
  )
ON CONFLICT (id) DO NOTHING;
