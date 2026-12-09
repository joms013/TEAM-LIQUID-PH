-- S3-DBA-03: verify app_user.empno links to employee and tolerates null.
-- Run in the Supabase SQL Editor after the migration. Rolled back at the end.
BEGIN;

SET LOCAL app.username = 'app_user_empno_test';

INSERT INTO public.employee (empno) VALUES ('ZZ903');

DO $$
DECLARE
  v_role bigint;
  v_id   bigint;
  v_blocked boolean;
BEGIN
  SELECT id INTO v_role FROM public.role ORDER BY id LIMIT 1;
  IF v_role IS NULL THEN
    RAISE EXCEPTION 'SETUP: need at least one role row (run the seed)';
  END IF;

  -- unlinked system account (empno null) is accepted
  INSERT INTO public.app_user (username, role_id, status)
  VALUES ('zz_empno_test', v_role, 'active')
  RETURNING id INTO v_id;
  RAISE NOTICE 'PASS: account with null empno is accepted';

  -- 1. linking to an existing employee works
  UPDATE public.app_user SET empno = 'ZZ903' WHERE id = v_id;
  RAISE NOTICE 'PASS: account linked to an existing employee';

  -- 2. linking to an employee that does not exist is rejected
  v_blocked := false;
  BEGIN
    UPDATE public.app_user SET empno = 'NOPE9' WHERE id = v_id;
  EXCEPTION WHEN foreign_key_violation THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL: account was linked to a non-existent employee';
  END IF;
  RAISE NOTICE 'PASS: unknown empno is rejected';

  -- 3. a second account cannot take the same employee
  v_blocked := false;
  BEGIN
    INSERT INTO public.app_user (username, role_id, status, empno)
    VALUES ('zz_empno_test2', v_role, 'active', 'ZZ903');
  EXCEPTION WHEN unique_violation THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL: two accounts were linked to the same employee';
  END IF;
  RAISE NOTICE 'PASS: one employee cannot have two accounts';

  -- 4. unlinking back to null is accepted
  UPDATE public.app_user SET empno = NULL WHERE id = v_id;
  RAISE NOTICE 'PASS: account can be unlinked';
END;
$$;

ROLLBACK;