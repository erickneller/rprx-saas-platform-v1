-- Isolated fixture database only (stubbed auth schema + repo migrations). Rolls back; not production setup.
\set ON_ERROR_STOP 1
BEGIN;
-- fixtures (as postgres)
INSERT INTO auth.users(id,email,email_confirmed_at) VALUES
 ('aaaaaaaa-0000-0000-0000-000000000001','a@x.com',now()),
 ('bbbbbbbb-0000-0000-0000-000000000002','admin@x.com',now()),
 ('cccccccc-0000-0000-0000-000000000003','c@x.com',now());
INSERT INTO public.profiles(id) VALUES ('aaaaaaaa-0000-0000-0000-000000000001'),('bbbbbbbb-0000-0000-0000-000000000002'),('cccccccc-0000-0000-0000-000000000003') ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles(user_id,role) VALUES ('bbbbbbbb-0000-0000-0000-000000000002','admin') ON CONFLICT DO NOTHING;
INSERT INTO public.companies(id,name,slug,plan,owner_id) VALUES ('dddddddd-0000-0000-0000-000000000004','Acme','acme','pro','cccccccc-0000-0000-0000-000000000003');
INSERT INTO public.company_members(company_id,user_id,role) VALUES ('dddddddd-0000-0000-0000-000000000004','cccccccc-0000-0000-0000-000000000003','owner');
DELETE FROM public.partners; DELETE FROM public.partner_categories;
INSERT INTO public.partner_categories(id,name,is_active) VALUES ('cat1','Cat',true),('cat2','Off',false);
INSERT INTO public.partners(category_id,name,is_active) VALUES ('cat1','P1',true),('cat1','P2',false);
DELETE FROM public.sidebar_nav_config WHERE id IN ('item:partners','partners-directory') OR url='/partners';
INSERT INTO public.page_help_content(id,page_name,hint_text,help_title,help_body,is_active) SELECT 'tst-off','p','h','t','b',false;
SELECT set_config('t.token',(SELECT invite_token::text FROM public.companies WHERE id='dddddddd-0000-0000-0000-000000000004'),false);

-- ===== as free user A
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','aaaaaaaa-0000-0000-0000-000000000001',false), set_config('request.jwt.claim.role','authenticated',false);
DO $$
DECLARE n int; v text; cid uuid;
BEGIN
  IF public.has_role('bbbbbbbb-0000-0000-0000-000000000002','admin') THEN RAISE EXCEPTION 'A can probe admin role'; END IF;
  IF public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'A is admin?'; END IF;
  IF public.get_subscription_tier('cccccccc-0000-0000-0000-000000000003') IS NOT NULL THEN RAISE EXCEPTION 'A can read C tier'; END IF;
  IF public.get_subscription_tier(auth.uid()) <> 'free' THEN RAISE EXCEPTION 'A own tier wrong'; END IF;
  IF public.get_user_company_id('cccccccc-0000-0000-0000-000000000003') IS NOT NULL THEN RAISE EXCEPTION 'A can read C company'; END IF;
  IF public.is_company_admin('cccccccc-0000-0000-0000-000000000003','dddddddd-0000-0000-0000-000000000004') THEN RAISE EXCEPTION 'A can probe company admin'; END IF;
  SELECT count(*) INTO n FROM public.companies; IF n<>0 THEN RAISE EXCEPTION 'A sees % companies', n; END IF;
  -- cannot point profile at Acme
  BEGIN UPDATE public.profiles SET company_id='dddddddd-0000-0000-0000-000000000004' WHERE id=auth.uid(); RAISE EXCEPTION 'profile company hijack allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE public.profiles SET full_name='Ann' WHERE id=auth.uid();
  -- own company forced to free
  INSERT INTO public.companies(id,name,slug,plan,owner_id) VALUES ('eeeeeeee-0000-0000-0000-000000000005','Mine','mine','pro',auth.uid());
  SELECT plan INTO v FROM public.companies WHERE id='eeeeeeee-0000-0000-0000-000000000005'; IF v<>'free' THEN RAISE EXCEPTION 'plan %', v; END IF;
  UPDATE public.companies SET plan='pro', name='Mine2' WHERE id='eeeeeeee-0000-0000-0000-000000000005';
  SELECT plan INTO v FROM public.companies WHERE id='eeeeeeee-0000-0000-0000-000000000005'; IF v<>'free' THEN RAISE EXCEPTION 'plan after update %', v; END IF;
  UPDATE public.profiles SET company_id='eeeeeeee-0000-0000-0000-000000000005' WHERE id=auth.uid(); -- owner: allowed
  IF public.get_subscription_tier(auth.uid()) <> 'free' THEN RAISE EXCEPTION 'tier escalated'; END IF;
  UPDATE public.profiles SET company_id=NULL WHERE id=auth.uid();
  -- inactive content hidden
  SELECT count(*) INTO n FROM public.page_help_content WHERE id='tst-off'; IF n<>0 THEN RAISE EXCEPTION 'inactive help visible'; END IF;
  SELECT count(*) INTO n FROM public.partner_categories; IF n<>1 THEN RAISE EXCEPTION 'partner cats %', n; END IF;
  SELECT count(*) INTO n FROM public.partners; IF n<>0 THEN RAISE EXCEPTION 'free user sees % partners', n; END IF;
  -- chat messages cannot be planted
  INSERT INTO public.conversations(id,user_id) VALUES ('99999999-0000-0000-0000-000000000009',auth.uid());
  BEGIN INSERT INTO public.messages(conversation_id,role,content) VALUES ('99999999-0000-0000-0000-000000000009','assistant','x'); RAISE EXCEPTION 'assistant message planted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  -- onboarding
  INSERT INTO public.user_onboarding_progress(user_id,onboarding_start_date,current_day,completed_days,total_points_earned,status) VALUES (auth.uid(),current_date,30,'[1,2,3]',99999,'completed');
  SELECT total_points_earned INTO n FROM public.user_onboarding_progress WHERE user_id=auth.uid(); IF n<>0 THEN RAISE EXCEPTION 'insert points %', n; END IF;
  UPDATE public.user_onboarding_progress SET completed_days='[1]', total_points_earned=99999, streak_count=50, status='completed' WHERE user_id=auth.uid();
  SELECT total_points_earned INTO n FROM public.user_onboarding_progress WHERE user_id=auth.uid();
  IF n > (SELECT COALESCE(max(points_reward),0) FROM public.onboarding_content WHERE day_number=1 AND is_active) THEN RAISE EXCEPTION 'points inflated %', n; END IF;
  RAISE NOTICE 'day1 points credited: %', n;
  SELECT streak_count INTO n FROM public.user_onboarding_progress WHERE user_id=auth.uid(); IF n<>1 THEN RAISE EXCEPTION 'streak %', n; END IF;
  SELECT status INTO v FROM public.user_onboarding_progress WHERE user_id=auth.uid(); IF v<>'active' THEN RAISE EXCEPTION 'status %', v; END IF;
  BEGIN UPDATE public.user_onboarding_progress SET completed_days='[]' WHERE user_id=auth.uid(); RAISE EXCEPTION 'day reopened';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  -- badge
  BEGIN INSERT INTO public.user_badges(user_id,badge_id,points_awarded) SELECT auth.uid(), id, 100000 FROM public.badge_definitions WHERE trigger_type='tier_reached' LIMIT 1;
    IF FOUND THEN RAISE EXCEPTION 'unearned badge'; END IF;
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  -- join by token still works and links profile
  cid := public.join_company_by_token_with_affiliate(current_setting('t.token')::uuid, NULL, NULL);
  IF cid <> 'dddddddd-0000-0000-0000-000000000004' THEN RAISE EXCEPTION 'join failed'; END IF;
  SELECT count(*) INTO n FROM public.companies WHERE id=cid; IF n<>1 THEN RAISE EXCEPTION 'member cannot see company'; END IF;
  IF public.get_subscription_tier(auth.uid()) <> 'pro' THEN RAISE EXCEPTION 'company plan not applied: %', public.get_subscription_tier(auth.uid()); END IF;
  SELECT count(*) INTO n FROM public.partners; IF n<>1 THEN RAISE EXCEPTION 'paid user sees % partners', n; END IF;
END $$;

-- debt payment to someone else's debt
RESET ROLE;
INSERT INTO public.debt_journeys(id,user_id) SELECT 'f0000000-0000-0000-0000-00000000000a','cccccccc-0000-0000-0000-000000000003';
INSERT INTO public.user_debts(id,journey_id,user_id,debt_type,name,original_balance,current_balance) SELECT 'f0000000-0000-0000-0000-00000000000b','f0000000-0000-0000-0000-00000000000a','cccccccc-0000-0000-0000-000000000003',(enum_range(NULL::public.debt_type))[1],'d',1,1;
SET ROLE authenticated;
DO $$ BEGIN
  BEGIN INSERT INTO public.debt_payments(debt_id,user_id,amount) VALUES ('f0000000-0000-0000-0000-00000000000b',auth.uid(),1); RAISE EXCEPTION 'payment on foreign debt';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

-- ===== company owner C: sees member tier; removing an admin rotates the link
SELECT set_config('request.jwt.claim.sub','cccccccc-0000-0000-0000-000000000003',false);
DO $$ BEGIN
  IF public.get_subscription_tier('aaaaaaaa-0000-0000-0000-000000000001') IS NULL THEN RAISE EXCEPTION 'owner cannot see member tier'; END IF;
  IF (SELECT count(*) FROM public.company_dashboard_stats('dddddddd-0000-0000-0000-000000000004')) <> 2 THEN RAISE EXCEPTION 'dashboard stats broken'; END IF;
END $$;
RESET ROLE;
UPDATE public.company_members SET role='admin' WHERE user_id='aaaaaaaa-0000-0000-0000-000000000001';
DELETE FROM public.company_members WHERE user_id='aaaaaaaa-0000-0000-0000-000000000001';
DO $$ BEGIN
  IF (SELECT invite_token::text FROM public.companies WHERE id='dddddddd-0000-0000-0000-000000000004') = current_setting('t.token') THEN RAISE EXCEPTION 'token not rotated'; END IF;
END $$;
DELETE FROM public.companies WHERE id='eeeeeeee-0000-0000-0000-000000000005';

-- ===== admin B
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','bbbbbbbb-0000-0000-0000-000000000002',false);
DO $$ DECLARE n int; BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'admin lost role'; END IF;
  IF public.get_subscription_tier('cccccccc-0000-0000-0000-000000000003') IS NULL THEN RAISE EXCEPTION 'admin cannot read tier'; END IF;
  SELECT count(*) INTO n FROM public.page_help_content WHERE id='tst-off'; IF n<>1 THEN RAISE EXCEPTION 'admin cannot see inactive help'; END IF;
  SELECT count(*) INTO n FROM public.partners; IF n<>2 THEN RAISE EXCEPTION 'admin partners %', n; END IF;
  SELECT count(*) INTO n FROM public.partner_categories; IF n<>2 THEN RAISE EXCEPTION 'admin cats %', n; END IF;
  SELECT count(*) INTO n FROM public.companies; IF n<1 THEN RAISE EXCEPTION 'admin companies'; END IF;
  UPDATE public.companies SET plan='partner' WHERE id='dddddddd-0000-0000-0000-000000000004';
  IF (SELECT plan FROM public.companies WHERE id='dddddddd-0000-0000-0000-000000000004')<>'partner' THEN RAISE EXCEPTION 'admin cannot set plan'; END IF;
  UPDATE public.user_onboarding_progress SET completed_days='[]' WHERE user_id='aaaaaaaa-0000-0000-0000-000000000001';
  PERFORM count(*) FROM public.admin_list_users();
END $$;

-- ===== signed-out visitor
RESET ROLE; 
INSERT INTO public.certification_form_links(token_hash,created_by) VALUES (encode(sha256(convert_to(repeat('b',64),'UTF8')),'hex'),'bbbbbbbb-0000-0000-0000-000000000002');
SET ROLE anon;
SELECT set_config('request.jwt.claim.sub','',false), set_config('request.jwt.claim.role','anon',false);
DO $$ DECLARE n int; BEGIN
  IF public.has_role('bbbbbbbb-0000-0000-0000-000000000002','admin') THEN RAISE EXCEPTION 'anon can probe admin'; END IF;
  IF public.get_subscription_tier('cccccccc-0000-0000-0000-000000000003') IS NOT NULL THEN RAISE EXCEPTION 'anon reads tier'; END IF;
  IF public.certification_form_link_status(repeat('b',64)) <> 'valid' THEN RAISE EXCEPTION 'cert form link broken: %', public.certification_form_link_status(repeat('b',64)); END IF;
  SELECT count(*) INTO n FROM public.companies; IF n<>0 THEN RAISE EXCEPTION 'anon sees companies'; END IF;
  SELECT count(*) INTO n FROM public.admin_list_users(); IF n<>0 THEN RAISE EXCEPTION 'anon user list'; END IF;
EXCEPTION WHEN insufficient_privilege THEN
  IF SQLERRM NOT LIKE '%admin_list_users%' THEN RAISE; END IF;
END $$;
SELECT public.lookup_company_by_invite_token((SELECT gen_random_uuid())) IS NULL AS join_lookup_callable;
-- service role stays trusted
RESET ROLE; SET ROLE service_role; SELECT set_config('request.jwt.claim.role','service_role',false);
DO $$ BEGIN IF NOT public.has_role('bbbbbbbb-0000-0000-0000-000000000002','admin') THEN RAISE EXCEPTION 'service role cannot check admin'; END IF; END $$;
RESET ROLE;
ROLLBACK;
\echo ALL CHECKS PASSED
