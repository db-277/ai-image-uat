-- Production Hardening: Storage RLS, Query Indexes, and Atomic Credit Capture RPC

-- 1. Private Storage Buckets (garments, renders, personas)
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('garments', 'garments', FALSE),
  ('renders', 'renders', FALSE),
  ('personas', 'personas', FALSE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Users manage own studio objects" ON storage.objects;
CREATE POLICY "Users manage own studio objects" ON storage.objects
  FOR ALL TO authenticated
  USING (
    bucket_id IN ('garments', 'renders', 'personas')
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR internal.is_owner_admin()
    )
  )
  WITH CHECK (
    bucket_id IN ('garments', 'renders', 'personas')
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR internal.is_owner_admin()
    )
  );

-- 2. Performance Indexes for High-Frequency Queries
CREATE INDEX IF NOT EXISTS idx_generation_requests_user_created
  ON public.generation_requests (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_credit_accounts_user_currency
  ON public.credit_accounts (user_id, currency);

CREATE INDEX IF NOT EXISTS idx_credit_ledger_account_created
  ON public.credit_ledger_entries (account_id, created_at DESC);

-- 3. Atomic Idempotent Credit Capture RPC
CREATE OR REPLACE FUNCTION public.capture_generation_credits(
  p_user_id UUID,
  p_cost_micros BIGINT,
  p_job_id TEXT,
  p_idempotency_key TEXT,
  p_reason TEXT DEFAULT 'AI generation capture'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_account public.credit_accounts%ROWTYPE;
  v_existing public.credit_ledger_entries%ROWTYPE;
  v_next_balance BIGINT;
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
    RETURN jsonb_build_object('ok', FALSE, 'error', 'Credit account not found');
  END IF;

  IF v_account.available_micros < p_cost_micros THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'Insufficient credits');
  END IF;

  v_next_balance := v_account.available_micros - p_cost_micros;

  UPDATE public.credit_accounts
  SET available_micros = v_next_balance, updated_at = NOW()
  WHERE id = v_account.id;

  INSERT INTO public.credit_ledger_entries (
    account_id,
    tenant_id,
    type,
    amount_micros,
    balance_after_micros,
    held_after_micros,
    reference_type,
    reference_id,
    idempotency_key,
    created_by,
    reason,
    prev_hash,
    hash
  ) VALUES (
    v_account.id,
    v_account.tenant_id,
    'CAPTURE',
    -p_cost_micros,
    v_next_balance,
    v_account.held_micros,
    'generation_job',
    p_job_id,
    p_idempotency_key,
    p_user_id::text,
    p_reason,
    'rpc',
    md5(p_idempotency_key || ':' || v_next_balance::text)
  );

  RETURN jsonb_build_object(
    'ok', TRUE,
    'deduplicated', FALSE,
    'balance_after_micros', v_next_balance
  );
END;
$$;

REVOKE ALL ON FUNCTION public.capture_generation_credits(UUID, BIGINT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.capture_generation_credits(UUID, BIGINT, TEXT, TEXT, TEXT) TO service_role;
