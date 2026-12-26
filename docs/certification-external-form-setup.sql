-- Run after certification-setup-v3.sql. Safe to run more than once.
-- Access links are bearer credentials: only their SHA-256 digest is stored.
BEGIN;
CREATE TABLE IF NOT EXISTS public.certification_form_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz DEFAULT (now() + interval '7 days'),
  revoked_at timestamptz
);
ALTER TABLE public.certification_form_links ALTER COLUMN expires_at DROP NOT NULL;
CREATE INDEX IF NOT EXISTS certification_form_links_creator_idx ON public.certification_form_links(created_by);
REVOKE ALL ON public.certification_form_links FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.certification_form_links TO authenticated;
GRANT ALL ON public.certification_form_links TO service_role;
ALTER TABLE public.certification_form_links ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read certification form links" ON public.certification_form_links;
CREATE POLICY "Admins read certification form links" ON public.certification_form_links
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

DROP FUNCTION IF EXISTS public.create_certification_form_link();
CREATE OR REPLACE FUNCTION public.create_certification_form_link(p_never_expires boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_link public.certification_form_links;
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') IS NOT TRUE THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.certification_form_links(token_hash, created_by, expires_at)
    VALUES (encode(sha256(convert_to(v_token, 'UTF8')), 'hex'), auth.uid(),
      CASE WHEN COALESCE(p_never_expires, false) THEN NULL ELSE now() + interval '7 days' END)
    RETURNING * INTO v_link;
  RETURN jsonb_build_object('id', v_link.id, 'token', v_token, 'expires_at', v_link.expires_at);
END;
$$;
REVOKE ALL ON FUNCTION public.create_certification_form_link(boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_certification_form_link(boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.revoke_certification_form_link(p_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') IS NOT TRUE THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  UPDATE public.certification_form_links SET revoked_at = COALESCE(revoked_at, now()) WHERE id = p_id;
END;
$$;
REVOKE ALL ON FUNCTION public.revoke_certification_form_link(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revoke_certification_form_link(uuid) TO authenticated;

-- Anonymous callers learn only whether their credential is still usable.
CREATE OR REPLACE FUNCTION public.certification_form_link_status(p_token text)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_link public.certification_form_links;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[a-f0-9]{64}$' THEN RETURN 'invalid'; END IF;
  SELECT * INTO v_link FROM public.certification_form_links
    WHERE token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  IF v_link.id IS NULL OR v_link.revoked_at IS NOT NULL
    OR public.has_role(v_link.created_by, 'admin') IS NOT TRUE THEN RETURN 'invalid'; END IF;
  IF v_link.expires_at IS NOT NULL AND v_link.expires_at <= now() THEN RETURN 'expired'; END IF;
  RETURN 'valid';
END;
$$;
REVOKE ALL ON FUNCTION public.certification_form_link_status(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.certification_form_link_status(text) TO anon, authenticated;

-- The credential grants ONLY invitation creation. No account data, invitation
-- history, certificate issuance, or direct approval is exposed to its holder.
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
    OR public.has_role(v_link.created_by, 'admin') IS NOT TRUE THEN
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
REVOKE ALL ON FUNCTION public.create_certification_invite_from_form(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_certification_invite_from_form(text, text) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;