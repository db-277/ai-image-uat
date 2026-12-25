-- End-to-End Security Hardening Migration (UAT only)
-- Covers D-04 (tamper-evident append-only audit log), ledger immutability, and N-4 (rate limit purge).
-- Forward-only, idempotent. Does not drop any user data.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. D-04: Make audit_logs and credit_ledger_entries append-only for client roles.
REVOKE UPDATE, DELETE ON public.audit_logs FROM anon, authenticated;
REVOKE UPDATE, DELETE ON public.credit_ledger_entries FROM anon, authenticated;

-- 2. D-04: Server-computed SHA-256 hash chain on public.audit_logs.
CREATE OR REPLACE FUNCTION internal.chain_audit_log_hash()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_prev_hash text;
BEGIN
  SELECT hash INTO v_prev_hash
  FROM public.audit_logs
  ORDER BY created_at DESC, id DESC
  LIMIT 1;

  NEW.prev_hash := COALESCE(v_prev_hash, 'GENESIS');
  NEW.hash := encode(
    digest(
      CONCAT_WS(
        '|',
        NEW.prev_hash,
        COALESCE(NEW.actor_id, ''),
        COALESCE(NEW.action, ''),
        COALESCE(NEW.entity_type, ''),
        COALESCE(NEW.entity_id, ''),
        COALESCE(NEW.reason, ''),
        COALESCE(NEW.trace_id, ''),
        COALESCE(NEW.created_at::text, now()::text)
      ),
      'sha256'
    ),
    'hex'
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_chain_hash ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_chain_hash
  BEFORE INSERT ON public.audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION internal.chain_audit_log_hash();

-- 3. N-4: Purge helper for expired rate_limit_buckets rows (service_role only).
CREATE OR REPLACE FUNCTION public.purge_expired_rate_limit_buckets()
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted bigint;
BEGIN
  DELETE FROM public.rate_limit_buckets
  WHERE reset_at < now();
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_expired_rate_limit_buckets() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_rate_limit_buckets() TO service_role;
