-- Isolated test database only. Requires fixture profiles 111... and 222...,
-- auth.uid() reading request.uid, and the certification setup scripts.
-- All fixture changes are rolled back; never use this as production setup.
BEGIN;
DELETE FROM public.certification_form_links;
DELETE FROM public.certification_invites;
DELETE FROM public.certification_access;
DELETE FROM public.user_roles;
INSERT INTO public.user_roles VALUES ('22222222-2222-2222-2222-222222222222', 'admin');
CREATE TEMP TABLE form_test(k text PRIMARY KEY, data jsonb);
GRANT ALL ON form_test TO authenticated, anon;

SET ROLE authenticated;
SET request.uid = '11111111-1111-1111-1111-111111111111';
DO $$ BEGIN
  BEGIN PERFORM public.create_certification_form_link(); RAISE EXCEPTION 'Member created form access';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  IF EXISTS(SELECT 1 FROM public.certification_form_links) THEN RAISE EXCEPTION 'Member read form credentials'; END IF;
END $$;
SET request.uid = '22222222-2222-2222-2222-222222222222';
INSERT INTO form_test VALUES ('active', public.create_certification_form_link());
INSERT INTO form_test VALUES ('expired', public.create_certification_form_link());
INSERT INTO form_test VALUES ('never', public.create_certification_form_link(true));
INSERT INTO form_test VALUES ('revoke', public.create_certification_form_link(true));
DO $$ BEGIN
  IF (SELECT length(data->>'token') FROM form_test WHERE k='active') <> 64 THEN RAISE EXCEPTION 'Weak credential'; END IF;
  IF (SELECT (data->>'expires_at')::timestamptz FROM form_test WHERE k='active') <> now() + interval '7 days' THEN RAISE EXCEPTION 'Not seven days'; END IF;
  IF (SELECT data->>'expires_at' FROM form_test WHERE k='never') IS NOT NULL THEN RAISE EXCEPTION 'Non-expiring link has an expiry'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.certification_form_links WHERE id=(SELECT (data->>'id')::uuid FROM form_test WHERE k='never') AND expires_at IS NULL) THEN RAISE EXCEPTION 'Non-expiring link not stored'; END IF;
  IF EXISTS(SELECT 1 FROM public.certification_form_links l JOIN form_test t ON l.token_hash=t.data->>'token') THEN RAISE EXCEPTION 'Raw credential stored'; END IF;
  BEGIN UPDATE public.certification_form_links SET expires_at=now() + interval '1 year'; RAISE EXCEPTION 'Direct link edit allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
UPDATE public.certification_form_links SET expires_at=now() - interval '1 second'
  WHERE id=(SELECT (data->>'id')::uuid FROM form_test WHERE k='expired');
UPDATE public.certification_form_links SET created_at=now() - interval '10 years'
  WHERE id=(SELECT (data->>'id')::uuid FROM form_test WHERE k='never');

SET ROLE anon;
SET request.uid = '';
DO $$ DECLARE token text := (SELECT data->>'token' FROM form_test WHERE k='active'); result jsonb; BEGIN
  BEGIN PERFORM public.create_certification_form_link(); RAISE EXCEPTION 'Anon created credential';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.revoke_certification_form_link((SELECT (data->>'id')::uuid FROM form_test WHERE k='active')); RAISE EXCEPTION 'Anon revoked credential';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM 1 FROM public.certification_form_links; RAISE EXCEPTION 'Anon read form history';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM 1 FROM public.certification_invites; RAISE EXCEPTION 'Anon read invite history';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  IF public.certification_form_link_status(token) <> 'valid' THEN RAISE EXCEPTION 'Valid status failed'; END IF;
  IF public.certification_form_link_status((SELECT data->>'token' FROM form_test WHERE k='never')) <> 'valid' THEN RAISE EXCEPTION 'Non-expiring status failed'; END IF;
  IF public.certification_form_link_status(NULL) <> 'invalid' OR public.certification_form_link_status(repeat('0',64)) <> 'invalid' THEN RAISE EXCEPTION 'Invalid status failed'; END IF;
  IF public.certification_form_link_status((SELECT data->>'token' FROM form_test WHERE k='expired')) <> 'expired' THEN RAISE EXCEPTION 'Expired status failed'; END IF;
  BEGIN PERFORM public.create_certification_invite_from_form(NULL, 'ada@example.com'); RAISE EXCEPTION 'Missing credential accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.create_certification_invite_from_form(repeat('0',64), 'ada@example.com'); RAISE EXCEPTION 'Wrong credential accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.create_certification_invite_from_form((SELECT data->>'token' FROM form_test WHERE k='expired'), 'ada@example.com'); RAISE EXCEPTION 'Expired credential accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.create_certification_invite_from_form(token, 'not-an-email'); RAISE EXCEPTION 'Invalid email accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  result := public.create_certification_invite_from_form((SELECT data->>'token' FROM form_test WHERE k='never'), '  Ada@Example.COM ');
  IF result->>'email' <> 'ada@example.com' OR length(result->>'token') <> 64 THEN RAISE EXCEPTION 'Personal invite creation failed'; END IF;
  IF (result->>'expires_at')::timestamptz <> now() + interval '30 days' THEN RAISE EXCEPTION 'Recipient validity changed'; END IF;
  INSERT INTO form_test VALUES ('invite', result);
END $$;
RESET ROLE;
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM public.certification_access) THEN RAISE EXCEPTION 'Form directly approved user'; END IF;
  IF (SELECT created_by FROM public.certification_invites LIMIT 1) <> '22222222-2222-2222-2222-222222222222' THEN RAISE EXCEPTION 'Wrong attribution'; END IF;
END $$;
SET ROLE authenticated;
SET request.uid = '11111111-1111-1111-1111-111111111111';
DO $$ BEGIN
  BEGIN PERFORM public.revoke_certification_form_link((SELECT (data->>'id')::uuid FROM form_test WHERE k='active')); RAISE EXCEPTION 'Member revoked credential';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SET request.uid = '22222222-2222-2222-2222-222222222222';
SELECT public.revoke_certification_form_link((SELECT (data->>'id')::uuid FROM form_test WHERE k='revoke'));
SET ROLE anon;
SET request.uid = '';
DO $$ DECLARE token text := (SELECT data->>'token' FROM form_test WHERE k='revoke'); BEGIN
  IF public.certification_form_link_status(token) <> 'invalid' THEN RAISE EXCEPTION 'Revoked link status failed'; END IF;
  BEGIN PERFORM public.create_certification_invite_from_form(token, 'ada@example.com'); RAISE EXCEPTION 'Revoked link created invite';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  IF public.certification_invite_status((SELECT data->>'token' FROM form_test WHERE k='invite')) <> 'valid' THEN RAISE EXCEPTION 'Existing recipient invitation invalidated'; END IF;
END $$;
RESET ROLE;
DELETE FROM public.user_roles WHERE user_id='22222222-2222-2222-2222-222222222222';
SET ROLE anon;
DO $$ DECLARE token text := (SELECT data->>'token' FROM form_test WHERE k='active'); BEGIN
  IF public.certification_form_link_status(token) <> 'invalid' THEN RAISE EXCEPTION 'Former admin link still valid'; END IF;
  BEGIN PERFORM public.create_certification_invite_from_form(token, 'ada@example.com'); RAISE EXCEPTION 'Former admin link created invite';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
ROLLBACK;