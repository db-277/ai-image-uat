-- S-06: Distributed rate limit table + RPC for Cloudflare Workers
CREATE TABLE IF NOT EXISTS public.rate_limit_buckets (
  bucket_key text PRIMARY KEY,
  request_count integer NOT NULL DEFAULT 1,
  window_reset_at timestamptz NOT NULL
);

ALTER TABLE public.rate_limit_buckets ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.check_distributed_rate_limit(
  p_key text,
  p_max_requests integer,
  p_window_seconds integer
)
RETURNS TABLE(allowed boolean, retry_after_seconds integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now timestamptz := now();
  v_window interval := make_interval(secs => GREATEST(1, p_window_seconds));
  v_count integer;
  v_reset timestamptz;
BEGIN
  INSERT INTO public.rate_limit_buckets (bucket_key, request_count, window_reset_at)
  VALUES (p_key, 1, v_now + v_window)
  ON CONFLICT (bucket_key) DO UPDATE
  SET
    request_count = CASE
      WHEN public.rate_limit_buckets.window_reset_at <= v_now THEN 1
      ELSE public.rate_limit_buckets.request_count + 1
    END,
    window_reset_at = CASE
      WHEN public.rate_limit_buckets.window_reset_at <= v_now THEN v_now + v_window
      ELSE public.rate_limit_buckets.window_reset_at
    END
  RETURNING request_count, window_reset_at INTO v_count, v_reset;

  IF v_count <= p_max_requests THEN
    RETURN QUERY SELECT true, 0;
  ELSE
    RETURN QUERY SELECT false, GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_reset - v_now)))::integer);
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.check_distributed_rate_limit(text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_distributed_rate_limit(text, integer, integer) TO service_role;

-- D-03: Drop unused Market Engine / Social Agent tables from UAT
DROP TABLE IF EXISTS public.market_messages CASCADE;
DROP TABLE IF EXISTS public.market_threads CASCADE;
DROP TABLE IF EXISTS public.market_monitors CASCADE;
DROP TABLE IF EXISTS public.market_jobs CASCADE;
DROP TABLE IF EXISTS public.ai_usage_audit CASCADE;
