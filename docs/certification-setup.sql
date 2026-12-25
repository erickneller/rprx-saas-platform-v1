-- RPRx Certified Advisor certification: tables, access rules and grading
-- Safe to run more than once.

-- Approval is explicit, including for administrators taking the course.
CREATE TABLE IF NOT EXISTS public.certification_access (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  approved_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.certification_access TO authenticated;
GRANT ALL ON public.certification_access TO service_role;
ALTER TABLE public.certification_access ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Read certification approvals" ON public.certification_access;
CREATE POLICY "Read certification approvals" ON public.certification_access
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admins approve certification" ON public.certification_access;
CREATE POLICY "Admins approve certification" ON public.certification_access
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admins revoke certification" ON public.certification_access;
CREATE POLICY "Admins revoke certification" ON public.certification_access
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.has_certification_access()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.certification_access WHERE user_id = auth.uid()) $$;
REVOKE ALL ON FUNCTION public.has_certification_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_certification_access() TO authenticated, service_role;

-- 1. Progress through the modules (one row per person)
CREATE TABLE IF NOT EXISTS public.certification_progress (
  user_id uuid PRIMARY KEY,
  advisor_role text CHECK (advisor_role IN ('financial_advisor', 'life_insurance_agent', 'both')),
  modules_completed integer[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.certification_progress TO authenticated;
GRANT ALL ON public.certification_progress TO service_role;
ALTER TABLE public.certification_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own certification progress" ON public.certification_progress;
CREATE POLICY "Users read own certification progress" ON public.certification_progress
  FOR SELECT TO authenticated
  USING ((auth.uid() = user_id AND public.has_certification_access()) OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Users start own certification progress" ON public.certification_progress;
CREATE POLICY "Users start own certification progress" ON public.certification_progress
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND public.has_certification_access());
DROP POLICY IF EXISTS "Users update own certification progress" ON public.certification_progress;
CREATE POLICY "Users update own certification progress" ON public.certification_progress
  FOR UPDATE TO authenticated USING (auth.uid() = user_id AND public.has_certification_access()) WITH CHECK (auth.uid() = user_id AND public.has_certification_access());

-- 2. Assessment attempts (written only by the grading function below)
CREATE TABLE IF NOT EXISTS public.certification_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  scenario_ids integer[] NOT NULL,
  answers jsonb NOT NULL,
  score integer NOT NULL,
  passed boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS certification_attempts_user_id_idx ON public.certification_attempts (user_id);
GRANT SELECT ON public.certification_attempts TO authenticated;
GRANT ALL ON public.certification_attempts TO service_role;
ALTER TABLE public.certification_attempts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users read own certification attempts" ON public.certification_attempts;
CREATE POLICY "Users read own certification attempts" ON public.certification_attempts
  FOR SELECT TO authenticated
  USING ((auth.uid() = user_id AND public.has_certification_access()) OR public.has_role(auth.uid(), 'admin'));

-- 3. Certificates (written only by the grading function below)
CREATE TABLE IF NOT EXISTS public.advisor_certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  certificate_id text NOT NULL UNIQUE,
  full_name text NOT NULL,
  role text NOT NULL,
  issue_date date NOT NULL DEFAULT CURRENT_DATE,
  expiration_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS advisor_certificates_user_id_idx ON public.advisor_certificates (user_id);
GRANT SELECT ON public.advisor_certificates TO authenticated;
GRANT ALL ON public.advisor_certificates TO service_role;
ALTER TABLE public.advisor_certificates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users read own advisor certificates" ON public.advisor_certificates;
CREATE POLICY "Users read own advisor certificates" ON public.advisor_certificates
  FOR SELECT TO authenticated
  USING ((auth.uid() = user_id AND public.has_certification_access()) OR public.has_role(auth.uid(), 'admin'));

-- 4. Grade an assessment and, on a pass, issue a certificate valid for 12 months.
--    p_answers maps scenario id -> chosen letter, e.g. {"3":"C","7":"A", ...} (exactly 10).
CREATE OR REPLACE FUNCTION public.submit_certification_assessment(p_answers jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_progress public.certification_progress;
  v_name text;
  v_role text;
  v_ids integer[];
  v_score integer;
  v_passed boolean;
  v_cert public.advisor_certificates;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501';
  END IF;

  IF NOT public.has_certification_access() THEN
    RAISE EXCEPTION 'Certification approval required' USING ERRCODE = '42501';
  END IF;

  IF p_answers IS NULL OR jsonb_typeof(p_answers) <> 'object' THEN
    RAISE EXCEPTION 'Invalid answers';
  END IF;

  IF EXISTS (SELECT 1 FROM jsonb_object_keys(p_answers) k WHERE k !~ '^[0-9]{1,2}$') THEN
    RAISE EXCEPTION 'Invalid answers';
  END IF;

  SELECT array_agg(k::int ORDER BY k::int) INTO v_ids FROM jsonb_object_keys(p_answers) k;
  IF v_ids IS NULL OR array_length(v_ids, 1) <> 10
     OR EXISTS (SELECT 1 FROM unnest(v_ids) i WHERE i < 1 OR i > 18) THEN
    RAISE EXCEPTION 'An assessment has exactly 10 scenarios';
  END IF;

  SELECT * INTO v_progress FROM public.certification_progress WHERE user_id = v_uid;
  IF v_progress.user_id IS NULL OR NOT (v_progress.modules_completed @> ARRAY[1, 2, 3]) THEN
    RAISE EXCEPTION 'Complete modules 1 to 3 before the assessment';
  END IF;

  -- Answer key: scenario 2 is D, every other scenario is C
  SELECT count(*) INTO v_score
  FROM jsonb_each_text(p_answers) a
  WHERE upper(a.value) = CASE WHEN a.key::int = 2 THEN 'D' ELSE 'C' END;

  v_passed := v_score >= 8;

  INSERT INTO public.certification_attempts (user_id, scenario_ids, answers, score, passed)
  VALUES (v_uid, v_ids, p_answers, v_score, v_passed);

  IF NOT v_passed THEN
    RETURN jsonb_build_object('score', v_score, 'passed', false, 'certificate', NULL);
  END IF;

  UPDATE public.certification_progress
  SET modules_completed = ARRAY[1, 2, 3, 4], updated_at = now()
  WHERE user_id = v_uid;

  -- Keep the current certificate unless it is expired or within 30 days of expiring
  SELECT * INTO v_cert FROM public.advisor_certificates
  WHERE user_id = v_uid AND expiration_date > CURRENT_DATE + 30
  ORDER BY expiration_date DESC LIMIT 1;

  IF v_cert.id IS NULL THEN
    SELECT NULLIF(btrim(full_name), '') INTO v_name FROM public.profiles WHERE id = v_uid;
    IF v_name IS NULL THEN
      RAISE EXCEPTION 'Add your full name to your profile before taking the assessment';
    END IF;

    v_role := CASE v_progress.advisor_role
      WHEN 'financial_advisor' THEN 'Financial Advisor'
      WHEN 'life_insurance_agent' THEN 'Life Insurance Agent'
      WHEN 'both' THEN 'Financial Advisor & Life Insurance Agent'
      ELSE 'Advisor'
    END;

    INSERT INTO public.advisor_certificates (user_id, certificate_id, full_name, role, issue_date, expiration_date)
    VALUES (
      v_uid,
      'RPRX-CA-' || to_char(CURRENT_DATE, 'YYYY') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 8)),
      v_name,
      v_role,
      CURRENT_DATE,
      (CURRENT_DATE + interval '12 months')::date
    )
    RETURNING * INTO v_cert;
  END IF;

  RETURN jsonb_build_object(
    'score', v_score,
    'passed', true,
    'certificate', jsonb_build_object(
      'certificate_id', v_cert.certificate_id,
      'full_name', v_cert.full_name,
      'role', v_cert.role,
      'issue_date', v_cert.issue_date,
      'expiration_date', v_cert.expiration_date
    )
  );
END;
$$;
REVOKE ALL ON FUNCTION public.submit_certification_assessment(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_certification_assessment(jsonb) TO authenticated;

-- 5. Personal invitation links. An administrator creates a link for one email
--    address; when the account with that confirmed email opens it, the account
--    is approved for certification. Links stop working after 30 days.
CREATE TABLE IF NOT EXISTS public.certification_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  email text NOT NULL CHECK (email = lower(btrim(email)) AND length(email) <= 320 AND email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  redeemed_by uuid,
  redeemed_at timestamptz
);
CREATE INDEX IF NOT EXISTS certification_invites_email_idx ON public.certification_invites (email);
REVOKE ALL ON public.certification_invites FROM PUBLIC, anon;
GRANT SELECT, INSERT, DELETE ON public.certification_invites TO authenticated;
GRANT ALL ON public.certification_invites TO service_role;
ALTER TABLE public.certification_invites ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read certification invites" ON public.certification_invites;
CREATE POLICY "Admins read certification invites" ON public.certification_invites
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admins create certification invites" ON public.certification_invites;
CREATE POLICY "Admins create certification invites" ON public.certification_invites
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin') AND redeemed_by IS NULL AND redeemed_at IS NULL);
DROP POLICY IF EXISTS "Admins delete certification invites" ON public.certification_invites;
CREATE POLICY "Admins delete certification invites" ON public.certification_invites
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Tells a visitor who is not signed in yet whether the link can still be used.
-- Returns only 'valid', 'expired' or 'invalid' — never the email it was made for.
CREATE OR REPLACE FUNCTION public.certification_invite_status(p_token text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT CASE WHEN redeemed_at IS NULL AND expires_at <= now() THEN 'expired' ELSE 'valid' END
     FROM public.certification_invites WHERE token = p_token),
    'invalid')
$$;
REVOKE ALL ON FUNCTION public.certification_invite_status(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.certification_invite_status(text) TO anon, authenticated, service_role;

-- Approves the signed-in account when the link was created for its confirmed email.
CREATE OR REPLACE FUNCTION public.redeem_certification_invite(p_token text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_invite public.certification_invites;
  v_email text;
  v_confirmed timestamptz;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_invite FROM public.certification_invites WHERE token = p_token FOR UPDATE;
  IF v_invite.id IS NULL THEN
    RETURN 'invalid';
  END IF;

  SELECT lower(btrim(email)), email_confirmed_at INTO v_email, v_confirmed FROM auth.users WHERE id = v_uid;
  IF v_email IS NULL OR v_email <> v_invite.email THEN
    RETURN 'wrong_email';
  END IF;
  IF v_confirmed IS NULL THEN
    RETURN 'email_not_confirmed';
  END IF;

  -- A used link never approves again, so revoking access stays revoked.
  IF v_invite.redeemed_at IS NOT NULL THEN
    RETURN CASE WHEN public.has_certification_access() THEN 'ok' ELSE 'used' END;
  END IF;
  IF v_invite.expires_at <= now() THEN
    RETURN 'expired';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_uid) THEN
    RETURN 'profile_missing';
  END IF;

  INSERT INTO public.certification_access (user_id) VALUES (v_uid) ON CONFLICT (user_id) DO NOTHING;
  UPDATE public.certification_invites SET redeemed_by = v_uid, redeemed_at = now() WHERE id = v_invite.id;
  RETURN 'ok';
END;
$$;
REVOKE ALL ON FUNCTION public.redeem_certification_invite(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_certification_invite(text) TO authenticated;
