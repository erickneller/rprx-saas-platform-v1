-- Run after certification-setup.sql and certification-external-form-setup.sql.
-- Existing accounts keep member access. New invited advisors are certification-only.
-- Run before publishing the standalone advisor screens. Idempotent, transactional.
BEGIN;
CREATE TABLE IF NOT EXISTS public.member_access (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  access_mode text NOT NULL DEFAULT 'member' CHECK (access_mode IN ('member', 'certification_only')),
  granted_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.member_access TO authenticated;
GRANT ALL ON public.member_access TO service_role;
ALTER TABLE public.member_access ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS member_access_read ON public.member_access;
CREATE POLICY member_access_read ON public.member_access FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE INDEX IF NOT EXISTS member_access_granted_by_idx ON public.member_access(granted_by);
-- Snapshot existing accounts without changing any existing access decision.
INSERT INTO public.member_access(user_id) SELECT id FROM public.profiles ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.has_member_access()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND (
    public.has_role(auth.uid(), 'admin') OR COALESCE(
      (SELECT access_mode = 'member' FROM public.member_access WHERE user_id = auth.uid()),
      (SELECT NOT (COALESCE(raw_user_meta_data->>'certification_only', 'false') = 'true' OR EXISTS (
        SELECT 1 FROM public.certification_invites i
        WHERE i.email = lower(btrim(u.email)) AND i.redeemed_at IS NULL AND i.expires_at > now()
      )) FROM auth.users u WHERE u.id = auth.uid()), false)
  );
$$;
REVOKE ALL ON FUNCTION public.has_member_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_member_access() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.initialize_member_access()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_only boolean;
BEGIN
  SELECT COALESCE(raw_user_meta_data->>'certification_only', 'false') = 'true' OR EXISTS (
    SELECT 1 FROM public.certification_invites i
      WHERE i.email = lower(btrim(u.email)) AND i.redeemed_at IS NULL AND i.expires_at > now()
  ) INTO v_only FROM auth.users u WHERE u.id = NEW.id;
  INSERT INTO public.member_access(user_id, access_mode)
    VALUES (NEW.id, CASE WHEN v_only THEN 'certification_only' ELSE 'member' END) ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.initialize_member_access() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS initialize_member_access ON public.profiles;
CREATE TRIGGER initialize_member_access AFTER INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.initialize_member_access();

-- This can only remove access from a newly created account, never grant it.
-- The timestamp distinguishes a new Google signup from an existing member signing in.
CREATE OR REPLACE FUNCTION public.mark_new_certification_account(p_started_at timestamptz)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in' USING ERRCODE='42501'; END IF;
  IF p_started_at IS NULL OR p_started_at < now() - interval '15 minutes' OR p_started_at > now() THEN RETURN false; END IF;
  IF EXISTS(SELECT 1 FROM auth.users WHERE id=auth.uid() AND created_at >= p_started_at)
    AND NOT public.has_role(auth.uid(), 'admin') THEN
    UPDATE public.member_access SET access_mode='certification_only', updated_at=now()
      WHERE user_id=auth.uid() AND granted_by IS NULL;
    RETURN true;
  END IF;
  RETURN false;
END;
$$;
REVOKE ALL ON FUNCTION public.mark_new_certification_account(timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_new_certification_account(timestamptz) TO authenticated;

-- The sole app grant operation. Certification approval remains independent.
CREATE OR REPLACE FUNCTION public.admin_set_member_access(p_user_id uuid, p_access text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admin access required' USING ERRCODE='42501'; END IF;
  IF p_access IS NULL OR p_access NOT IN ('certification_only', 'free', 'partner', 'pro') THEN
    RAISE EXCEPTION 'Choose Certification Only, Free, Partner, or Pro' USING ERRCODE='22023';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_user_id) THEN RAISE EXCEPTION 'Account not found' USING ERRCODE='22023'; END IF;
  IF p_access = 'certification_only' AND public.has_role(p_user_id, 'admin') THEN
    RAISE EXCEPTION 'Remove the admin role before changing to certification only' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.member_access(user_id, access_mode, granted_by) VALUES
    (p_user_id, CASE WHEN p_access='certification_only' THEN 'certification_only' ELSE 'member' END, auth.uid())
    ON CONFLICT(user_id) DO UPDATE SET access_mode=EXCLUDED.access_mode, granted_by=EXCLUDED.granted_by, updated_at=now();
  IF p_access <> 'certification_only' THEN
    INSERT INTO public.user_subscriptions(user_id, tier, updated_by)
      VALUES(p_user_id, p_access::public.subscription_tier, auth.uid())
      ON CONFLICT(user_id) DO UPDATE SET tier=EXCLUDED.tier, tier_override=NULL, expires_at=NULL, updated_by=auth.uid(), updated_at=now();
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_set_member_access(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_member_access(uuid,text) TO authenticated;

-- A certification-only account may maintain its name and phone, not member fields.
CREATE OR REPLACE FUNCTION public.guard_certification_profile()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() = NEW.id AND NOT public.has_member_access() AND
    (to_jsonb(NEW) - ARRAY['full_name','phone','updated_at']) IS DISTINCT FROM
    (to_jsonb(OLD) - ARRAY['full_name','phone','updated_at']) THEN
    RAISE EXCEPTION 'Certification-only accounts can update only their name and phone' USING ERRCODE='42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_certification_profile() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_certification_profile ON public.profiles;
CREATE TRIGGER guard_certification_profile BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.guard_certification_profile();

-- Restrictive policies AND with existing owner/admin policies; they never widen access.
-- Cover every existing member table, including configurations, plans and assessments.
DO $$ DECLARE t record; BEGIN
  FOR t IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relkind IN ('r','p') AND c.relname NOT IN (
      'profiles','user_roles','member_access','certification_access','certification_progress',
      'certification_attempts','advisor_certificates','certification_invites','certification_form_links')
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.relname);
    EXECUTE format('DROP POLICY IF EXISTS certification_member_boundary ON public.%I', t.relname);
    EXECUTE format('CREATE POLICY certification_member_boundary ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (public.has_member_access()) WITH CHECK (public.has_member_access())',t.relname);
  END LOOP;
END $$;
DROP POLICY IF EXISTS certification_profile_boundary ON public.profiles;
CREATE POLICY certification_profile_boundary ON public.profiles AS RESTRICTIVE FOR ALL TO authenticated
  USING(public.has_member_access() OR id=auth.uid()) WITH CHECK(public.has_member_access() OR id=auth.uid());

-- PostgREST pre-request guard also covers views, SECURITY DEFINER RPCs and future tables.
-- Preserve any existing pre-request hook by chaining it before this guard.
CREATE SCHEMA IF NOT EXISTS certification_private;
REVOKE ALL ON SCHEMA certification_private FROM PUBLIC, anon, authenticated;
CREATE TABLE IF NOT EXISTS certification_private.previous_hook (id boolean PRIMARY KEY DEFAULT true CHECK(id), hook text);
INSERT INTO certification_private.previous_hook(id,hook)
  SELECT true, substring(setting FROM length('pgrst.db_pre_request=')+1)
  FROM pg_db_role_setting s JOIN pg_roles r ON r.oid=s.setrole CROSS JOIN LATERAL unnest(s.setconfig) setting
  WHERE r.rolname='authenticator' AND setting LIKE 'pgrst.db_pre_request=%'
    AND setting <> 'pgrst.db_pre_request=public.certification_request_guard'
  ORDER BY (s.setdatabase <> 0) DESC LIMIT 1 ON CONFLICT DO NOTHING;
CREATE OR REPLACE FUNCTION public.certification_request_guard()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_path text := current_setting('request.path',true); v_hook text;
BEGIN
  SELECT hook INTO v_hook FROM certification_private.previous_hook WHERE id;
  IF v_hook IS NOT NULL AND v_hook <> 'public.certification_request_guard' THEN
    EXECUTE format('SELECT %s()',v_hook::regproc);
  END IF;
  IF auth.uid() IS NULL OR public.has_member_access() THEN RETURN; END IF;
  IF v_path = ANY(ARRAY[
    '/profiles','/member_access','/certification_progress','/certification_attempts','/advisor_certificates',
    '/rpc/has_member_access','/rpc/has_certification_access','/rpc/certification_invite_status',
    '/rpc/redeem_certification_invite','/rpc/submit_certification_assessment',
    '/rpc/mark_new_certification_account','/rpc/has_role','/rpc/get_subscription_tier'
  ]) THEN RETURN; END IF;
  RAISE EXCEPTION 'Your account includes advisor certification only. Ask an administrator for app access.' USING ERRCODE='42501';
END;
$$;
REVOKE ALL ON FUNCTION public.certification_request_guard() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.certification_request_guard() TO authenticated, anon, service_role;
ALTER ROLE authenticator SET pgrst.db_pre_request = 'public.certification_request_guard';
NOTIFY pgrst, 'reload config';
NOTIFY pgrst, 'reload schema';
COMMIT;
