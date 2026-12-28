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

-- 3. Badges: the server decides the points and checks the badge was really earned
CREATE OR REPLACE FUNCTION public.enforce_badge_award()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_def public.badge_definitions;
  v_tv jsonb;
  v_ok boolean := false;
  v_profile jsonb;
  v_field text;
  v_val jsonb;
  v_filled integer := 0;
BEGIN
  -- Server-side writers (service role, SQL editor) have no signed-in user: trusted
  IF v_uid IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.user_id IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'Cannot award a badge to another user' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_def FROM public.badge_definitions WHERE id = NEW.badge_id;
  IF v_def.id IS NULL OR NOT v_def.is_active THEN
    RAISE EXCEPTION 'Unknown or inactive badge' USING ERRCODE = '42501';
  END IF;

  -- Points and date always come from the badge definition, never from the caller
  NEW.points_awarded := v_def.points;
  NEW.earned_at := now();

  -- Admins may grant any active badge
  IF public.has_role(v_uid, 'admin') THEN
    RETURN NEW;
  END IF;

  v_tv := COALESCE(v_def.trigger_value, '{}'::jsonb);

  CASE v_def.trigger_type
    WHEN 'assessment_complete' THEN
      v_ok := (SELECT count(*) FROM public.user_assessments WHERE user_id = v_uid)
              >= COALESCE((v_tv->>'count')::int, 1);

    WHEN 'deep_dive_complete' THEN
      v_ok := (SELECT count(*) FROM public.user_deep_dives WHERE user_id = v_uid)
              >= COALESCE((v_tv->>'count')::int, 1);

    WHEN 'strategy_activated' THEN
      IF COALESCE((v_tv->>'all_horsemen')::boolean, false) THEN
        v_ok := (
          SELECT count(DISTINCT sd.horseman_type)
          FROM public.user_active_strategies uas
          JOIN public.strategy_definitions sd ON sd.id = uas.strategy_id
          WHERE uas.user_id = v_uid
            AND sd.horseman_type IN ('interest', 'taxes', 'insurance', 'education')
        ) = 4;
      ELSE
        v_ok := (SELECT count(*) FROM public.user_active_strategies WHERE user_id = v_uid)
                >= COALESCE((v_tv->>'count')::int, 1);
      END IF;

    WHEN 'strategy_completed' THEN
      v_ok := (SELECT count(*) FROM public.user_active_strategies
               WHERE user_id = v_uid AND status = 'completed')
              >= COALESCE((v_tv->>'count')::int, 1);

    WHEN 'tier_reached' THEN
      v_ok := EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = v_uid AND current_tier::text = COALESCE(v_tv->>'tier', '')
      );

    WHEN 'streak_reached' THEN
      v_ok := (v_tv->>'streak_days') IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = v_uid AND COALESCE(current_streak, 0) >= (v_tv->>'streak_days')::int
      );

    WHEN 'onboarding_milestone' THEN
      v_ok := (v_tv->>'day') IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.user_onboarding_progress
        WHERE user_id = v_uid
          AND completed_days @> to_jsonb((v_tv->>'day')::int)
      );

    WHEN 'profile_complete' THEN
      SELECT to_jsonb(p) INTO v_profile FROM public.profiles p WHERE p.id = v_uid;
      IF v_profile IS NOT NULL THEN
        FOREACH v_field IN ARRAY ARRAY[
          'full_name', 'phone', 'monthly_income', 'monthly_debt_payments',
          'monthly_housing', 'monthly_insurance', 'monthly_living_expenses',
          'profile_type', 'financial_goals', 'filing_status'
        ] LOOP
          v_val := v_profile -> v_field;
          IF v_val IS NOT NULL AND v_val NOT IN ('null'::jsonb, '""'::jsonb, '[]'::jsonb) THEN
            v_filled := v_filled + 1;
          END IF;
        END LOOP;
        v_ok := (v_filled * 10) >= COALESCE((v_tv->>'completeness')::int, 100);
      END IF;

    ELSE
      -- Any other badge type can only be granted by an admin or the server
      v_ok := false;
  END CASE;

  IF NOT COALESCE(v_ok, false) THEN
    RAISE EXCEPTION 'Badge requirements not met' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_badge_award() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_badge_award_trg ON public.user_badges;
CREATE TRIGGER enforce_badge_award_trg
BEFORE INSERT ON public.user_badges
FOR EACH ROW EXECUTE FUNCTION public.enforce_badge_award();

-- Earned badges cannot be edited or re-pointed afterwards by signed-in users
REVOKE UPDATE ON public.user_badges FROM anon, authenticated;

-- =====================================================================
-- PART 2 — additional security fixes. Safe to run more than once.
-- Deletes no tables and no user data. Runs as one unit: if any step
-- fails, nothing in this part is applied.
-- =====================================================================
BEGIN;

-- 4. Role, company and plan lookups only answer about the caller.
--    App admins and trusted server code can still ask about anyone.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  ) AND (
    COALESCE(auth.role(), '') NOT IN ('anon', 'authenticated')
    OR _user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  )
$$;

CREATE OR REPLACE FUNCTION public.is_company_admin(_user_id uuid, _company_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.company_members
    WHERE user_id = _user_id
      AND company_id = _company_id
      AND role IN ('owner', 'admin')
  ) AND (
    COALESCE(auth.role(), '') NOT IN ('anon', 'authenticated')
    OR _user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
    OR EXISTS (
      SELECT 1 FROM public.company_members me
      WHERE me.user_id = auth.uid()
        AND me.company_id = _company_id
        AND me.role IN ('owner', 'admin')
    )
  )
$$;

CREATE OR REPLACE FUNCTION public.get_user_company_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT company_id FROM public.company_members
  WHERE user_id = _user_id
    AND (
      COALESCE(auth.role(), '') NOT IN ('anon', 'authenticated')
      OR _user_id = auth.uid()
      OR EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = auth.uid() AND role = 'admin'
      )
    )
  LIMIT 1
$$;

-- Company owners/admins may still see the plan of their own members
-- (used by the company dashboard).
CREATE OR REPLACE FUNCTION public.get_subscription_tier(_user_id uuid)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT CASE WHEN (
    COALESCE(auth.role(), '') NOT IN ('anon', 'authenticated')
    OR _user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
    OR EXISTS (
      SELECT 1
      FROM public.company_members me
      JOIN public.company_members them ON them.company_id = me.company_id
      WHERE me.user_id = auth.uid()
        AND me.role IN ('owner', 'admin')
        AND them.user_id = _user_id
    )
  ) THEN COALESCE(
    (SELECT COALESCE(tier_override, tier)::text
       FROM public.user_subscriptions
       WHERE user_id = _user_id
       LIMIT 1),
    (SELECT c.plan
       FROM public.profiles p
       JOIN public.companies c ON c.id = p.company_id
       WHERE p.id = _user_id
         AND c.plan IN ('partner','pro')
       LIMIT 1),
    'free'
  ) END
$$;

-- The signed-out certification form checks that the admin who made the
-- link is still an admin. It now reads that directly, because has_role no
-- longer answers a signed-out visitor about someone else.
DO $do$
BEGIN
  IF to_regclass('public.certification_form_links') IS NOT NULL
     AND to_regclass('public.certification_invites') IS NOT NULL THEN
    EXECUTE $f$
CREATE OR REPLACE FUNCTION public.certification_form_link_status(p_token text)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_link public.certification_form_links;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[a-f0-9]{64}$' THEN RETURN 'invalid'; END IF;
  SELECT * INTO v_link FROM public.certification_form_links
    WHERE token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  IF v_link.id IS NULL OR v_link.revoked_at IS NOT NULL
    OR NOT EXISTS (SELECT 1 FROM public.user_roles ur
                   WHERE ur.user_id = v_link.created_by AND ur.role = 'admin')
    THEN RETURN 'invalid'; END IF;
  IF v_link.expires_at IS NOT NULL AND v_link.expires_at <= now() THEN RETURN 'expired'; END IF;
  RETURN 'valid';
END;
$$;
    $f$;
    EXECUTE $f$
CREATE OR REPLACE FUNCTION public.create_certification_invite_from_form(p_token text, p_email text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_link public.certification_form_links;
  v_email text := lower(btrim(p_email));
  v_invite public.certification_invites;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[a-f0-9]{64}$' THEN
    RAISE EXCEPTION 'Form access unavailable' USING ERRCODE = '42501';
  END IF;
  -- Serialize with revocation: a request starting after revocation cannot create.
  SELECT * INTO v_link FROM public.certification_form_links
    WHERE token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') FOR UPDATE;
  IF v_link.id IS NULL OR v_link.revoked_at IS NOT NULL
    OR (v_link.expires_at IS NOT NULL AND v_link.expires_at <= now())
    OR NOT EXISTS (SELECT 1 FROM public.user_roles ur
                   WHERE ur.user_id = v_link.created_by AND ur.role = 'admin') THEN
    RAISE EXCEPTION 'Form access unavailable' USING ERRCODE = '42501';
  END IF;
  IF v_email IS NULL OR length(v_email) > 320
    OR v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' THEN
    RAISE EXCEPTION 'Enter a valid email address' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.certification_invites(email, created_by)
    VALUES (v_email, v_link.created_by) RETURNING * INTO v_invite;
  RETURN jsonb_build_object('id', v_invite.id, 'token', v_invite.token,
    'email', v_invite.email, 'created_at', v_invite.created_at,
    'expires_at', v_invite.expires_at, 'redeemed_at', v_invite.redeemed_at);
END;
$$;
    $f$;
  END IF;
END
$do$;

-- 5. Companies: only members, the owner and app admins can read a company.
--    The join page keeps working through its own invite-link lookup.
DROP POLICY IF EXISTS "Public can view companies by invite token" ON public.companies;

-- A company's plan and owner can only be set by an app admin or the server.
CREATE OR REPLACE FUNCTION public.protect_company_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon')
     OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.plan := 'free';
    NEW.owner_id := auth.uid();
  ELSE
    NEW.plan := OLD.plan;
    NEW.owner_id := OLD.owner_id;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS protect_company_fields_trg ON public.companies;
CREATE TRIGGER protect_company_fields_trg
BEFORE INSERT OR UPDATE ON public.companies
FOR EACH ROW EXECUTE FUNCTION public.protect_company_fields();

-- A profile can only point at a company the person really belongs to.
CREATE OR REPLACE FUNCTION public.protect_profile_company()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_old uuid := NULL;
BEGIN
  IF current_user NOT IN ('authenticated', 'anon')
     OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    v_old := OLD.company_id;
  END IF;
  IF NEW.company_id IS NOT NULL
     AND NEW.company_id IS DISTINCT FROM v_old
     AND NOT EXISTS (
       SELECT 1 FROM public.company_members cm
       WHERE cm.user_id = NEW.id AND cm.company_id = NEW.company_id
     )
     AND NOT EXISTS (
       SELECT 1 FROM public.companies c
       WHERE c.id = NEW.company_id AND c.owner_id = NEW.id
     ) THEN
    RAISE EXCEPTION 'You can only link your profile to a company you belong to'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS protect_profile_company_trg ON public.profiles;
CREATE TRIGGER protect_profile_company_trg
BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_profile_company();

-- 6. When a company owner or admin is removed or demoted, the company's
--    invite link is replaced, so a link they kept stops working.
CREATE OR REPLACE FUNCTION public.rotate_company_invite_on_admin_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.role IN ('owner', 'admin') AND (
       TG_OP = 'DELETE'
       OR NEW.role NOT IN ('owner', 'admin')
       OR NEW.company_id IS DISTINCT FROM OLD.company_id
       OR NEW.user_id IS DISTINCT FROM OLD.user_id
     ) THEN
    UPDATE public.companies
    SET invite_token = gen_random_uuid()
    WHERE id = OLD.company_id;
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.rotate_company_invite_on_admin_change() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS rotate_company_invite_on_admin_change_trg ON public.company_members;
CREATE TRIGGER rotate_company_invite_on_admin_change_trg
AFTER DELETE OR UPDATE ON public.company_members
FOR EACH ROW EXECUTE FUNCTION public.rotate_company_invite_on_admin_change();

-- 7. Switched-off content is only readable by admins.
DROP POLICY IF EXISTS "Authenticated users can read page help" ON public.page_help_content;
CREATE POLICY "Authenticated users can read page help" ON public.page_help_content
  FOR SELECT TO authenticated
  USING (is_active OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Authenticated users can read activity xp config" ON public.activity_xp_config;
CREATE POLICY "Authenticated users can read activity xp config" ON public.activity_xp_config
  FOR SELECT TO authenticated
  USING (is_active OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Authenticated users can read strategy_catalog_v2" ON public.strategy_catalog_v2;
CREATE POLICY "Authenticated users can read strategy_catalog_v2" ON public.strategy_catalog_v2
  FOR SELECT TO authenticated
  USING (is_active OR public.has_role(auth.uid(), 'admin'));

-- Library admins keep full access through their existing "manage" rule.
DROP POLICY IF EXISTS "Authenticated can read library categories" ON public.library_categories;
CREATE POLICY "Authenticated can read library categories" ON public.library_categories
  FOR SELECT TO authenticated
  USING (is_active);

DROP POLICY IF EXISTS "Authenticated can read library videos by tier" ON public.library_videos;
CREATE POLICY "Authenticated can read library videos by tier" ON public.library_videos
  FOR SELECT TO authenticated
  USING (
    is_active AND (
      COALESCE(required_tier, 'free') = 'free'
      OR (required_tier = 'partner' AND public.get_subscription_tier(auth.uid()) IN ('partner','pro'))
      OR (required_tier = 'pro' AND public.get_subscription_tier(auth.uid()) = 'pro')
    )
  );

DROP POLICY IF EXISTS "Authenticated users can read onboarding content" ON public.onboarding_content;
CREATE POLICY "Authenticated users can read onboarding content" ON public.onboarding_content
  FOR SELECT TO authenticated
  USING (is_active OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Authenticated can read guide" ON public.user_guide_sections;
CREATE POLICY "Authenticated can read guide" ON public.user_guide_sections
  FOR SELECT TO authenticated
  USING (is_active);

DROP POLICY IF EXISTS "Authenticated can read partner categories" ON public.partner_categories;
CREATE POLICY "Authenticated can read partner categories" ON public.partner_categories
  FOR SELECT TO authenticated
  USING (is_active);

-- People keep seeing a badge they already earned, even if it is later switched off.
DROP POLICY IF EXISTS "Authenticated users can read badge definitions" ON public.badge_definitions;
CREATE POLICY "Authenticated users can read badge definitions" ON public.badge_definitions
  FOR SELECT TO authenticated
  USING (
    is_active
    OR public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.user_badges ub
      WHERE ub.badge_id = badge_definitions.id AND ub.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Anyone can read landing cards" ON public.landing_card_config;
CREATE POLICY "Anyone can read landing cards" ON public.landing_card_config
  FOR SELECT TO anon, authenticated
  USING (is_visible OR public.has_role(auth.uid(), 'admin'));

-- Dashboard cards: only the cards meant for this person.
DROP POLICY IF EXISTS "Authenticated users can read dashboard config" ON public.dashboard_card_config;
CREATE POLICY "Authenticated users can read dashboard config" ON public.dashboard_card_config
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR (
      is_visible
      AND (
        COALESCE(cardinality(audience_company_ids), 0) = 0
        OR EXISTS (
          SELECT 1 FROM public.company_members cm
          WHERE cm.user_id = auth.uid()
            AND cm.company_id = ANY (audience_company_ids)
        )
      )
      AND (
        COALESCE(cardinality(audience_tiers), 0) = 0
        OR (CASE public.get_subscription_tier(auth.uid())
              WHEN 'paid' THEN 'partner'
              ELSE public.get_subscription_tier(auth.uid())
            END) = ANY (audience_tiers)
      )
    )
  );

-- Partner directory: the same plan rule the page uses (the plan chosen for
-- the page in the navigation settings, otherwise Partner), now checked by
-- the database as well.
CREATE OR REPLACE FUNCTION public.caller_meets_page_tier(_url text, _nav_ids text[], _default text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH configured AS (
    SELECT COALESCE(
      (SELECT n.required_tier FROM public.sidebar_nav_config n
        WHERE n.url = _url ORDER BY n.sort_order LIMIT 1),
      (SELECT n.required_tier FROM public.sidebar_nav_config n
        WHERE n.id = ANY (_nav_ids)
        ORDER BY array_position(_nav_ids, n.id) LIMIT 1),
      _default
    ) AS required
  )
  SELECT auth.uid() IS NOT NULL AND (
    CASE public.get_subscription_tier(auth.uid())
      WHEN 'pro' THEN 2 WHEN 'partner' THEN 1 WHEN 'paid' THEN 1 ELSE 0
    END
  ) >= (
    CASE (SELECT required FROM configured)
      WHEN 'pro' THEN 2 WHEN 'partner' THEN 1 ELSE 0
    END
  )
$$;
REVOKE ALL ON FUNCTION public.caller_meets_page_tier(text, text[], text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.caller_meets_page_tier(text, text[], text) TO authenticated;

DROP POLICY IF EXISTS "Authenticated can read partners" ON public.partners;
CREATE POLICY "Authenticated can read partners" ON public.partners
  FOR SELECT TO authenticated
  USING (
    is_active
    AND public.caller_meets_page_tier('/partners', ARRAY['item:partners', 'partners-directory'], 'partner')
  );

-- 8. A payment can only be attached to the person's own debt.
DROP POLICY IF EXISTS "Users can create their own payments" ON public.debt_payments;
CREATE POLICY "Users can create their own payments" ON public.debt_payments
  FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (SELECT 1 FROM public.user_debts d WHERE d.id = debt_id AND d.user_id = auth.uid())
  );
DROP POLICY IF EXISTS "Users can update their own payments" ON public.debt_payments;
CREATE POLICY "Users can update their own payments" ON public.debt_payments
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (SELECT 1 FROM public.user_debts d WHERE d.id = debt_id AND d.user_id = auth.uid())
  );

-- 9. Chat history is written only by the assistant service, so nobody can
--    plant messages that look like they came from the assistant.
DROP POLICY IF EXISTS "Users can create messages in their conversations" ON public.messages;

-- 10. Onboarding journey: completed days cannot be reopened and points
--     cannot be raised beyond what the completed days are worth.
--     Admins keep the "Unlock day" control.
CREATE OR REPLACE FUNCTION public.guard_onboarding_progress()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_day integer;
  v_gain integer := 0;
  v_added integer := 0;
BEGIN
  IF current_user NOT IN ('authenticated', 'anon')
     OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;

  IF jsonb_typeof(NEW.completed_days) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Invalid onboarding progress' USING ERRCODE = '22023';
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.completed_days := '[]'::jsonb;
    NEW.current_day := 1;
    NEW.streak_count := 0;
    NEW.total_points_earned := 0;
    NEW.status := 'active';
    NEW.completed_at := NULL;
    RETURN NEW;
  END IF;

  IF NOT (NEW.completed_days @> OLD.completed_days) THEN
    RAISE EXCEPTION 'Completed days cannot be reopened' USING ERRCODE = '42501';
  END IF;

  FOR v_day IN
    SELECT DISTINCT (e.value)::integer
    FROM jsonb_array_elements_text(NEW.completed_days) AS e(value)
    WHERE NOT (OLD.completed_days @> to_jsonb((e.value)::integer))
  LOOP
    IF v_day < 1 OR v_day > 30 THEN
      RAISE EXCEPTION 'Invalid onboarding day' USING ERRCODE = '22023';
    END IF;
    v_added := v_added + 1;
    v_gain := v_gain + COALESCE((
      SELECT max(oc.points_reward) FROM public.onboarding_content oc
      WHERE oc.day_number = v_day AND oc.is_active
    ), 0);
  END LOOP;

  NEW.total_points_earned := GREATEST(0, LEAST(
    COALESCE(NEW.total_points_earned, 0),
    COALESCE(OLD.total_points_earned, 0) + v_gain
  ));
  NEW.streak_count := GREATEST(0, LEAST(
    COALESCE(NEW.streak_count, 0),
    COALESCE(OLD.streak_count, 0) + LEAST(v_added, 1)
  ));

  IF NEW.status = 'completed' AND OLD.status IS DISTINCT FROM 'completed'
     AND NOT (NEW.completed_days @> '[30]'::jsonb) THEN
    NEW.status := OLD.status;
    NEW.completed_at := OLD.completed_at;
  END IF;

  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_onboarding_progress_trg ON public.user_onboarding_progress;
CREATE TRIGGER guard_onboarding_progress_trg
BEFORE INSERT OR UPDATE ON public.user_onboarding_progress
FOR EACH ROW EXECUTE FUNCTION public.guard_onboarding_progress();

NOTIFY pgrst, 'reload schema';
COMMIT;
