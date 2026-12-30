-- Atomic wallet reservation, capture, and release RPCs (UAT first).
-- Forward-only, additive. Reuses existing credit_accounts.held_micros column.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE UNIQUE INDEX IF NOT EXISTS idx_credit_ledger_idempotency_key_unique
  ON public.credit_ledger_entries (idempotency_key);

-- 1. Reserve (HOLD) credits atomically BEFORE calling external AI providers.
CREATE OR REPLACE FUNCTION public.reserve_wallet_credits(
  p_user_id uuid,
  p_cost_micros bigint,
  p_action_type text,
  p_reference_id text,
  p_idempotency_key text,
  p_reason text DEFAULT 'AI generation credit hold'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_account public.credit_accounts%ROWTYPE;
  v_existing public.credit_ledger_entries%ROWTYPE;
  v_expired_micros bigint := 0;
  v_plan_avail bigint;
  v_addon_avail bigint;
  v_plan_hold bigint;
  v_addon_hold bigint;
  v_next_plan bigint;
  v_next_addon bigint;
  v_next_avail bigint;
  v_next_held bigint;
BEGIN
  IF p_cost_micros <= 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Cost must be positive');
  END IF;

  -- Lock wallet row FIRST so concurrent requests serialize cleanly.
  SELECT * INTO v_account
  FROM public.credit_accounts
  WHERE user_id = p_user_id AND currency = 'CREDITS'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Credit wallet not found');
  END IF;

  -- Check idempotency AFTER acquiring the row lock.
  SELECT * INTO v_existing
  FROM public.credit_ledger_entries
  WHERE idempotency_key = p_idempotency_key
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'ok', true,
      'deduplicated', true,
      'balance_after_micros', v_existing.balance_after_micros,
      'held_after_micros', v_existing.held_after_micros
    );
  END IF;

  v_plan_avail := v_account.plan_credits_micros;
  v_addon_avail := v_account.addon_credits_micros;

  IF v_account.plan_expires_at IS NOT NULL AND v_account.plan_expires_at < now() AND v_plan_avail > 0 THEN
    v_expired_micros := v_plan_avail;
    v_plan_avail := 0;
  END IF;

  IF (v_plan_avail + v_addon_avail) < p_cost_micros THEN
    IF v_expired_micros > 0 THEN
      UPDATE public.credit_accounts
      SET plan_credits_micros = 0,
          available_micros = v_addon_avail,
          updated_at = now()
      WHERE id = v_account.id;
    END IF;
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Insufficient credits',
      'available_micros', v_plan_avail + v_addon_avail,
      'held_micros', v_account.held_micros
    );
  END IF;

  v_plan_hold := LEAST(v_plan_avail, p_cost_micros);
  v_addon_hold := p_cost_micros - v_plan_hold;
  v_next_plan := v_plan_avail - v_plan_hold;
  v_next_addon := v_addon_avail - v_addon_hold;
  v_next_avail := v_next_plan + v_next_addon;
  v_next_held := v_account.held_micros + p_cost_micros;

  UPDATE public.credit_accounts
  SET plan_credits_micros = v_next_plan,
      addon_credits_micros = v_next_addon,
      available_micros = v_next_avail,
      held_micros = v_next_held,
      updated_at = now()
  WHERE id = v_account.id;

  IF v_expired_micros > 0 THEN
    INSERT INTO public.credit_ledger_entries (
      account_id, tenant_id, type, amount_micros, balance_after_micros, held_after_micros,
      reference_type, reference_id, idempotency_key, created_by, reason, metadata, prev_hash, hash
    ) VALUES (
      v_account.id, v_account.tenant_id, 'EXPIRY', -v_expired_micros,
      v_plan_avail + v_addon_avail, v_account.held_micros,
      'plan_cycle', v_account.plan_id, p_idempotency_key || ':expire',
      p_user_id::text, 'Monthly plan credits expired on cycle end',
      '{}'::jsonb, 'rpc',
      encode(digest(p_idempotency_key || ':expire:' || (v_plan_avail + v_addon_avail)::text, 'sha256'), 'hex')
    );
  END IF;

  INSERT INTO public.credit_ledger_entries (
    account_id, tenant_id, type, amount_micros, balance_after_micros, held_after_micros,
    reference_type, reference_id, idempotency_key, created_by, reason, metadata, prev_hash, hash
  ) VALUES (
    v_account.id, v_account.tenant_id, 'HOLD', -p_cost_micros,
    v_next_avail, v_next_held,
    p_action_type, p_reference_id, p_idempotency_key,
    p_user_id::text, p_reason,
    jsonb_build_object(
      'plan_held_micros', v_plan_hold,
      'addon_held_micros', v_addon_hold,
      'cost_micros', p_cost_micros
    ),
    'rpc',
    encode(digest(p_idempotency_key || ':hold:' || v_next_avail::text || ':' || v_next_held::text, 'sha256'), 'hex')
  );

  RETURN jsonb_build_object(
    'ok', true,
    'deduplicated', false,
    'plan_held_micros', v_plan_hold,
    'addon_held_micros', v_addon_hold,
    'balance_after_micros', v_next_avail,
    'held_after_micros', v_next_held
  );
END;
$$;

-- 2. Capture (commit) a previously reserved HOLD after AI generation succeeds.
CREATE OR REPLACE FUNCTION public.capture_wallet_hold(
  p_user_id uuid,
  p_reference_id text,
  p_idempotency_key text,
  p_reason text DEFAULT 'AI generation capture'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_account public.credit_accounts%ROWTYPE;
  v_existing public.credit_ledger_entries%ROWTYPE;
  v_hold public.credit_ledger_entries%ROWTYPE;
  v_hold_amount bigint;
  v_next_held bigint;
BEGIN
  SELECT * INTO v_account
  FROM public.credit_accounts
  WHERE user_id = p_user_id AND currency = 'CREDITS'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Credit wallet not found');
  END IF;

  SELECT * INTO v_existing
  FROM public.credit_ledger_entries
  WHERE idempotency_key = p_idempotency_key
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'ok', true,
      'deduplicated', true,
      'balance_after_micros', v_existing.balance_after_micros,
      'held_after_micros', v_existing.held_after_micros
    );
  END IF;

  SELECT * INTO v_hold
  FROM public.credit_ledger_entries
  WHERE account_id = v_account.id
    AND reference_id = p_reference_id
    AND type = 'HOLD'
  ORDER BY created_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No active credit hold found for reference');
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.credit_ledger_entries
    WHERE account_id = v_account.id
      AND reference_id = p_reference_id
      AND type IN ('CAPTURE', 'RELEASE')
  ) THEN
    RETURN jsonb_build_object(
      'ok', true,
      'deduplicated', true,
      'balance_after_micros', v_account.available_micros,
      'held_after_micros', v_account.held_micros
    );
  END IF;

  v_hold_amount := ABS(v_hold.amount_micros);
  v_next_held := GREATEST(0, v_account.held_micros - v_hold_amount);

  UPDATE public.credit_accounts
  SET held_micros = v_next_held,
      updated_at = now()
  WHERE id = v_account.id;

  INSERT INTO public.credit_ledger_entries (
    account_id, tenant_id, type, amount_micros, balance_after_micros, held_after_micros,
    reference_type, reference_id, idempotency_key, created_by, reason, metadata, prev_hash, hash
  ) VALUES (
    v_account.id, v_account.tenant_id, 'CAPTURE', 0,
    v_account.available_micros, v_next_held,
    v_hold.reference_type, p_reference_id, p_idempotency_key,
    p_user_id::text, p_reason,
    v_hold.metadata,
    'rpc',
    encode(digest(p_idempotency_key || ':capture:' || v_next_held::text, 'sha256'), 'hex')
  );

  RETURN jsonb_build_object(
    'ok', true,
    'deduplicated', false,
    'captured_micros', v_hold_amount,
    'balance_after_micros', v_account.available_micros,
    'held_after_micros', v_next_held
  );
END;
$$;

-- 3. Release (refund) a previously reserved HOLD after failure or cancellation.
CREATE OR REPLACE FUNCTION public.release_wallet_hold(
  p_user_id uuid,
  p_reference_id text,
  p_idempotency_key text,
  p_reason text DEFAULT 'AI generation failed - hold released'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_account public.credit_accounts%ROWTYPE;
  v_existing public.credit_ledger_entries%ROWTYPE;
  v_hold public.credit_ledger_entries%ROWTYPE;
  v_plan_restore bigint;
  v_addon_restore bigint;
  v_total_restore bigint;
  v_next_plan bigint;
  v_next_addon bigint;
  v_next_avail bigint;
  v_next_held bigint;
BEGIN
  SELECT * INTO v_account
  FROM public.credit_accounts
  WHERE user_id = p_user_id AND currency = 'CREDITS'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Credit wallet not found');
  END IF;

  SELECT * INTO v_existing
  FROM public.credit_ledger_entries
  WHERE idempotency_key = p_idempotency_key
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'ok', true,
      'deduplicated', true,
      'balance_after_micros', v_existing.balance_after_micros,
      'held_after_micros', v_existing.held_after_micros
    );
  END IF;

  SELECT * INTO v_hold
  FROM public.credit_ledger_entries
  WHERE account_id = v_account.id
    AND reference_id = p_reference_id
    AND type = 'HOLD'
  ORDER BY created_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No active credit hold found for reference');
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.credit_ledger_entries
    WHERE account_id = v_account.id
      AND reference_id = p_reference_id
      AND type IN ('CAPTURE', 'RELEASE')
  ) THEN
    RETURN jsonb_build_object(
      'ok', true,
      'deduplicated', true,
      'balance_after_micros', v_account.available_micros,
      'held_after_micros', v_account.held_micros
    );
  END IF;

  v_plan_restore := COALESCE((v_hold.metadata->>'plan_held_micros')::bigint, 0);
  v_addon_restore := COALESCE((v_hold.metadata->>'addon_held_micros')::bigint, 0);
  v_total_restore := ABS(v_hold.amount_micros);

  -- Fallback if metadata split is zero for any reason
  IF (v_plan_restore + v_addon_restore) = 0 THEN
    v_addon_restore := v_total_restore;
  END IF;

  v_next_plan := v_account.plan_credits_micros + v_plan_restore;
  v_next_addon := v_account.addon_credits_micros + v_addon_restore;
  v_next_avail := v_next_plan + v_next_addon;
  v_next_held := GREATEST(0, v_account.held_micros - v_total_restore);

  UPDATE public.credit_accounts
  SET plan_credits_micros = v_next_plan,
      addon_credits_micros = v_next_addon,
      available_micros = v_next_avail,
      held_micros = v_next_held,
      updated_at = now()
  WHERE id = v_account.id;

  INSERT INTO public.credit_ledger_entries (
    account_id, tenant_id, type, amount_micros, balance_after_micros, held_after_micros,
    reference_type, reference_id, idempotency_key, created_by, reason, metadata, prev_hash, hash
  ) VALUES (
    v_account.id, v_account.tenant_id, 'RELEASE', v_total_restore,
    v_next_avail, v_next_held,
    v_hold.reference_type, p_reference_id, p_idempotency_key,
    p_user_id::text, p_reason,
    jsonb_build_object('plan_restored_micros', v_plan_restore, 'addon_restored_micros', v_addon_restore),
    'rpc',
    encode(digest(p_idempotency_key || ':release:' || v_next_avail::text || ':' || v_next_held::text, 'sha256'), 'hex')
  );

  RETURN jsonb_build_object(
    'ok', true,
    'deduplicated', false,
    'released_micros', v_total_restore,
    'balance_after_micros', v_next_avail,
    'held_after_micros', v_next_held
  );
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_wallet_credits(uuid, bigint, text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.capture_wallet_hold(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_wallet_hold(uuid, text, text, text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.reserve_wallet_credits(uuid, bigint, text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.capture_wallet_hold(uuid, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_wallet_hold(uuid, text, text, text) TO service_role;
