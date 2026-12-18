-- A-01 / A-03: Durable Postgres storage for generation jobs and runtime telemetry across Cloudflare Worker isolates
CREATE TABLE IF NOT EXISTS public.generation_jobs (
  job_id text PRIMARY KEY,
  user_id text NOT NULL,
  idempotency_key text,
  status text NOT NULL CHECK (status IN ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
  payload_json jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_generation_jobs_user ON public.generation_jobs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_generation_jobs_idem ON public.generation_jobs (user_id, idempotency_key);

ALTER TABLE public.generation_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS generation_jobs_owner_select ON public.generation_jobs;
CREATE POLICY generation_jobs_owner_select ON public.generation_jobs
  FOR SELECT USING ((select auth.uid())::text = user_id);

CREATE TABLE IF NOT EXISTS public.app_runtime_state (
  state_key text PRIMARY KEY,
  state_json jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.app_runtime_state ENABLE ROW LEVEL SECURITY;
