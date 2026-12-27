-- Isolated fixture database only. Changes roll back; not production setup.
BEGIN;
SET ROLE authenticated;
SET request.uid='11111111-1111-1111-1111-111111111111';
DO $$ BEGIN
  IF NOT public.has_member_access() THEN RAISE EXCEPTION 'Existing member lost access'; END IF;
  BEGIN PERFORM public.admin_set_member_access(auth.uid(),'pro'); RAISE EXCEPTION 'Self grant allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES
 ('33333333-3333-3333-3333-333333333333','invited@example.com',now(),'{}'),
 ('44444444-4444-4444-4444-444444444444','normal@example.com',now(),'{}'),
 ('55555555-5555-5555-5555-555555555555','dedicated@example.com',now(),'{"certification_only":true}'),
 ('66666666-6666-6666-6666-666666666666','google@example.com',now(),'{}');
INSERT INTO public.certification_invites(email,token,created_by) VALUES
 ('invited@example.com',repeat('a',64),'22222222-2222-2222-2222-222222222222');
INSERT INTO public.profiles(id,full_name,phone) VALUES
 ('33333333-3333-3333-3333-333333333333','Invited Advisor','5555555555'),
 ('44444444-4444-4444-4444-444444444444','Normal Member','5555555555'),
 ('55555555-5555-5555-5555-555555555555','Dedicated Advisor','5555555555'),
 ('66666666-6666-6666-6666-666666666666','Google Advisor','5555555555');
INSERT INTO public.saved_plans(user_id) VALUES ('33333333-3333-3333-3333-333333333333');
SET ROLE authenticated;
SET request.uid='33333333-3333-3333-3333-333333333333';
DO $$ BEGIN
  IF public.has_member_access() THEN RAISE EXCEPTION 'New invited account gained app access'; END IF;
  IF public.has_certification_access() THEN RAISE EXCEPTION 'Account creation auto-approved certification'; END IF;
  IF public.redeem_certification_invite(repeat('a',64)) <> 'ok' THEN RAISE EXCEPTION 'Invite failed'; END IF;
  IF public.has_member_access() THEN RAISE EXCEPTION 'Invite granted app membership'; END IF;
  IF NOT public.has_certification_access() THEN RAISE EXCEPTION 'Invite did not approve certification'; END IF;
  IF EXISTS(SELECT 1 FROM public.saved_plans) THEN RAISE EXCEPTION 'Member data readable'; END IF;
  BEGIN INSERT INTO public.saved_plans(user_id) VALUES(auth.uid()); RAISE EXCEPTION 'Member data writable';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN UPDATE public.member_access SET access_mode='member' WHERE user_id=auth.uid(); RAISE EXCEPTION 'Scope editable';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN UPDATE public.profiles SET monthly_income=999 WHERE id=auth.uid(); RAISE EXCEPTION 'Member profile fields writable';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE public.profiles SET full_name='Updated Advisor',phone='5555554444' WHERE id=auth.uid();
END $$;
SET request.path='/rpc/member_security_definer';
DO $$ BEGIN
  BEGIN PERFORM public.certification_request_guard(); RAISE EXCEPTION 'Member RPC permitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SET request.path='/certification_progress';
SELECT public.certification_request_guard();
SET request.path='/saved_plans';
DO $$ BEGIN
  BEGIN PERFORM public.certification_request_guard(); RAISE EXCEPTION 'Member table API permitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SET request.uid='55555555-5555-5555-5555-555555555555';
DO $$ BEGIN IF public.has_member_access() THEN RAISE EXCEPTION 'Dedicated signup not isolated'; END IF; END $$;
SET request.uid='66666666-6666-6666-6666-666666666666';
SELECT public.mark_new_certification_account(now() - interval '1 minute');
DO $$ BEGIN IF public.has_member_access() THEN RAISE EXCEPTION 'New Google account not isolated'; END IF; END $$;
SET request.uid='11111111-1111-1111-1111-111111111111';
SELECT public.mark_new_certification_account(now() + interval '1 minute');
DO $$ BEGIN IF NOT public.has_member_access() THEN RAISE EXCEPTION 'Existing account demoted'; END IF; END $$;
SET request.uid='44444444-4444-4444-4444-444444444444';
DO $$ BEGIN IF NOT public.has_member_access() THEN RAISE EXCEPTION 'Normal signup changed'; END IF; END $$;
SET request.uid='22222222-2222-2222-2222-222222222222';
SELECT public.admin_set_member_access('33333333-3333-3333-3333-333333333333','free');
SET request.uid='33333333-3333-3333-3333-333333333333';
SELECT public.mark_new_certification_account(now() - interval '1 minute');
DO $$ BEGIN
 IF NOT public.has_member_access() OR NOT public.has_certification_access() THEN RAISE EXCEPTION 'Free grant lost access'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.saved_plans) THEN RAISE EXCEPTION 'Free grant did not restore member data'; END IF;
END $$;
SELECT public.certification_request_guard();
SET request.uid='22222222-2222-2222-2222-222222222222';
SELECT public.admin_set_member_access('33333333-3333-3333-3333-333333333333','partner');
DO $$ BEGIN IF (SELECT tier::text FROM public.user_subscriptions WHERE user_id='33333333-3333-3333-3333-333333333333') <> 'partner' THEN RAISE EXCEPTION 'Paid grant failed'; END IF; END $$;
SELECT public.admin_set_member_access('33333333-3333-3333-3333-333333333333','certification_only');
SET request.uid='33333333-3333-3333-3333-333333333333';
DO $$ BEGIN IF public.has_member_access() OR NOT public.has_certification_access() THEN RAISE EXCEPTION 'Member revocation affected certification'; END IF; END $$;
RESET ROLE;
DELETE FROM public.certification_access WHERE user_id='33333333-3333-3333-3333-333333333333';
SET ROLE authenticated;
SET request.uid='33333333-3333-3333-3333-333333333333';
DO $$ BEGIN IF public.redeem_certification_invite(repeat('a',64)) <> 'used' THEN RAISE EXCEPTION 'Used invite re-approved'; END IF; END $$;
SET ROLE anon;
SET request.uid='';
DO $$ BEGIN
 BEGIN PERFORM public.admin_set_member_access('33333333-3333-3333-3333-333333333333','pro'); RAISE EXCEPTION 'Anon grant allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
ROLLBACK;
