-- Security audit fixes
-- 1. Admin user list: only admins get rows; block anonymous callers
CREATE OR REPLACE FUNCTION public.admin_list_users()
RETURNS TABLE(
  id uuid,
  email text,
  created_at timestamp with time zone,
  last_sign_in_at timestamp with time zone,
  email_confirmed_at timestamp with time zone,
  banned_until timestamp with time zone,
  raw_user_meta_data jsonb,
  full_name text,
  phone text,
  monthly_income numeric,
  monthly_debt_payments numeric,
  monthly_housing numeric,
  monthly_insurance numeric,
  monthly_living_expenses numeric,
  emergency_fund_balance numeric,
  filing_status text,
  financial_goals text[],
  onboarding_completed boolean,
  rprx_score_total numeric,
  current_tier text,
  total_points_earned integer,
  current_streak integer,
  health_insurance boolean,
  life_insurance boolean,
  disability_insurance boolean,
  long_term_care_insurance boolean,
  no_insurance boolean,
  stress_money_worry text,
  stress_emergency_confidence text,
  stress_control_feeling text,
  rprx_grade text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    au.id,
    au.email::text,
    au.created_at,
    au.last_sign_in_at,
    au.email_confirmed_at,
    au.banned_until,
    au.raw_user_meta_data,
    p.full_name,
    p.phone,
    p.monthly_income,
    p.monthly_debt_payments,
    p.monthly_housing,
    p.monthly_insurance,
    p.monthly_living_expenses,
    p.emergency_fund_balance,
    p.filing_status,
    p.financial_goals,
    p.onboarding_completed,
    p.rprx_score_total,
    p.current_tier,
    p.total_points_earned,
    p.current_streak,
    p.health_insurance,
    p.life_insurance,
    p.disability_insurance,
    p.long_term_care_insurance,
    p.no_insurance,
    p.stress_money_worry,
    p.stress_emergency_confidence,
    p.stress_control_feeling,
    p.rprx_grade
  FROM auth.users au
  LEFT JOIN public.profiles p ON p.id = au.id
  WHERE public.has_role(auth.uid(), 'admin')
  ORDER BY au.created_at DESC
$$;
REVOKE ALL ON FUNCTION public.admin_list_users() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_users() TO authenticated;

-- 2. Pending purchase claim requires a confirmed email address
CREATE OR REPLACE FUNCTION public.claim_pending_ghl_subscription()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_email text;
  v_pending public.pending_ghl_subscriptions;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('claimed', false, 'reason', 'not_authenticated');
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_user_id AND email_confirmed_at IS NOT NULL;
  IF v_email IS NULL THEN
    RETURN jsonb_build_object('claimed', false, 'reason', 'email_not_confirmed');
  END IF;

  SELECT * INTO v_pending
  FROM public.pending_ghl_subscriptions
  WHERE lower(email) = lower(v_email) AND claimed_at IS NULL
  LIMIT 1;

  IF v_pending.email IS NULL THEN
    RETURN jsonb_build_object('claimed', false, 'reason', 'no_pending');
  END IF;

  INSERT INTO public.user_subscriptions (
    user_id, email, tier, status, source, billing_interval,
    ghl_contact_id, ghl_subscription_id, ghl_product_id,
    current_period_end, updated_at
  ) VALUES (
    v_user_id, v_email, v_pending.tier::subscription_tier, 'active', 'ghl', v_pending.billing_interval,
    v_pending.ghl_contact_id, v_pending.ghl_subscription_id, v_pending.ghl_product_id,
    v_pending.current_period_end, now()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    tier = EXCLUDED.tier,
    status = 'active',
    source = 'ghl',
    billing_interval = EXCLUDED.billing_interval,
    ghl_contact_id = EXCLUDED.ghl_contact_id,
    ghl_subscription_id = EXCLUDED.ghl_subscription_id,
    ghl_product_id = EXCLUDED.ghl_product_id,
    current_period_end = EXCLUDED.current_period_end,
    email = EXCLUDED.email,
    updated_at = now();

  UPDATE public.pending_ghl_subscriptions
  SET claimed_at = now()
  WHERE email = v_pending.email;

  RETURN jsonb_build_object('claimed', true, 'tier', v_pending.tier);
END;
$$;
REVOKE ALL ON FUNCTION public.claim_pending_ghl_subscription() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_pending_ghl_subscription() TO authenticated;
