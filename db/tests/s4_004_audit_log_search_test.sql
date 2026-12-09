-- S4-DBA-04: verify audit_log_search filters. Rolled back at the end.
BEGIN;

SET LOCAL app.username = 'audit_search_test';

INSERT INTO public.audit_log (table_name, action, record_key, action_by, action_at) VALUES
  ('employee',   'ADD',    'T1', 'zz_audit_user', '2031-01-01 10:00+00'),
  ('employee',   'ADD',    'T2', 'zz_audit_user', '2031-01-01 11:00+00'),
  ('employee',   'ADD',    'T3', 'zz_audit_user', '2031-01-01 12:00+00'),
  ('customer',   'DELETE', 'T4', 'zz_audit_user', '2031-01-02 10:00+00'),
  ('customer',   'DELETE', 'T5', 'zz_audit_user', '2031-01-02 11:00+00'),
  ('jobhistory', 'ADD',    'T6', 'zz_other_user', '2031-01-03 10:00+00');

DO $$
DECLARE
  v_from timestamptz := '2031-01-01 00:00+00';
  v_to   timestamptz := '2031-02-01 00:00+00';
  n int;
BEGIN
  SELECT count(*) INTO n FROM public.audit_log_search('zz_audit_user', NULL, NULL, v_from, v_to);
  IF n <> 5 THEN RAISE EXCEPTION 'FAIL user filter: expected 5, got %', n; END IF;

  SELECT count(*) INTO n FROM public.audit_log_search(NULL, 'Human Resources', NULL, v_from, v_to);
  IF n <> 4 THEN RAISE EXCEPTION 'FAIL module filter: expected 4, got %', n; END IF;

  SELECT count(*) INTO n FROM public.audit_log_search(NULL, NULL, 'add', v_from, v_to);
  IF n <> 4 THEN RAISE EXCEPTION 'FAIL action filter: expected 4, got %', n; END IF;

  SELECT count(*) INTO n FROM public.audit_log_search('zz_audit_user', 'Customer Management', NULL, v_from, v_to);
  IF n <> 2 THEN RAISE EXCEPTION 'FAIL user+module: expected 2, got %', n; END IF;

  SELECT count(*) INTO n FROM public.audit_log_search(NULL, NULL, NULL,
         '2031-01-02 00:00+00', '2031-01-03 00:00+00');
  IF n <> 2 THEN RAISE EXCEPTION 'FAIL date range: expected 2, got %', n; END IF;

  SELECT count(*) INTO n FROM public.audit_log_search(NULL, 'No Such Module', NULL, v_from, v_to);
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL unknown module: expected 0, got %', n; END IF;

  SELECT count(*) INTO n FROM public.audit_log_search('zz_audit_user', NULL, NULL, v_from, v_to, 2, 0);
  IF n <> 2 THEN RAISE EXCEPTION 'FAIL limit: expected 2, got %', n; END IF;

  IF (SELECT record_key FROM public.audit_log_search('zz_audit_user', NULL, NULL, v_from, v_to) LIMIT 1) <> 'T5' THEN
    RAISE EXCEPTION 'FAIL order: newest entry should come first';
  END IF;

  RAISE NOTICE 'PASS: all audit_log_search filters behave correctly';
END;
$$;

ROLLBACK;