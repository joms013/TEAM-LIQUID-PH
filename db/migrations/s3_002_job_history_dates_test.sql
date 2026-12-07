-- S3-DBA-02: verify job history rejects two entries on the same effective date.
-- Run in the Supabase SQL Editor. Everything is rolled back at the end.
BEGIN;

SET LOCAL app.username = 'job_history_dates_test';

INSERT INTO public.employee (empno) VALUES ('ZZ902');

DO $$
DECLARE
  v_job1 text;
  v_job2 text;
  v_dept text;
  v_blocked boolean := false;
BEGIN
  SELECT jobcode INTO v_job1 FROM public.job WHERE NOT is_deleted ORDER BY jobcode LIMIT 1;
  SELECT jobcode INTO v_job2 FROM public.job WHERE NOT is_deleted ORDER BY jobcode OFFSET 1 LIMIT 1;
  SELECT deptcode INTO v_dept FROM public.department WHERE NOT is_deleted ORDER BY deptcode LIMIT 1;

  IF v_job1 IS NULL OR v_job2 IS NULL OR v_dept IS NULL THEN
    RAISE EXCEPTION 'SETUP: need at least 2 jobs and 1 department';
  END IF;

  INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode)
  VALUES ('ZZ902', v_job1, DATE '2030-01-01', 1000, v_dept);

  -- 1. same employee + same date + DIFFERENT job code must be rejected
  BEGIN
    INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode)
    VALUES ('ZZ902', v_job2, DATE '2030-01-01', 2000, v_dept);
  EXCEPTION WHEN unique_violation THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL: two job history rows on the same date were accepted';
  END IF;
  RAISE NOTICE 'PASS: second entry on the same effective date is rejected';

  -- 2. a different effective date must be accepted
  INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode)
  VALUES ('ZZ902', v_job2, DATE '2030-02-01', 2000, v_dept);
  RAISE NOTICE 'PASS: a different effective date is accepted';

  -- 3. after a soft delete, that date can be used by another entry
  UPDATE public.jobhistory SET is_deleted = true
  WHERE empno = 'ZZ902' AND effdate = DATE '2030-01-01';

  INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode)
  VALUES ('ZZ902', v_job2, DATE '2030-01-01', 3000, v_dept);
  RAISE NOTICE 'PASS: a soft-deleted date can be used again';
END;
$$;

ROLLBACK;