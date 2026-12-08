-- S3-DBA-04: verify child-record delete checks for employee, department and job.
-- Run in the Supabase SQL Editor. Everything is rolled back at the end.
BEGIN;

SET LOCAL app.username = 'delete_checks_s3_test';

CREATE FUNCTION pg_temp.soft_blocked(p_sql text) RETURNS boolean
LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN false;
EXCEPTION WHEN raise_exception OR foreign_key_violation THEN
  RETURN true;
END $$;

CREATE FUNCTION pg_temp.any_error(p_sql text) RETURNS boolean
LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN false;
EXCEPTION WHEN OTHERS THEN
  RETURN true;
END $$;

-- fixtures
INSERT INTO public.employee (empno) VALUES ('ZZ904'), ('ZZ905'), ('ZZ906');
INSERT INTO public.department (deptcode, deptname) VALUES ('ZZ9', 'ZZ used dept'), ('ZZ8', 'ZZ free dept');
INSERT INTO public.job (jobcode, jobdesc) VALUES ('ZZ9', 'ZZ used job'), ('ZZ8', 'ZZ free job');
INSERT INTO public.customer (custno, custname, address, payterm)
VALUES ('ZZ906', 'ZZ cust', 'Test fixture', 'COD');
INSERT INTO public.sales (transno, salesdate, custno, empno)
VALUES ('ZZ900002', CURRENT_DATE, 'ZZ906', 'ZZ906');
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode)
VALUES ('ZZ904', 'ZZ9', DATE '2030-01-01', 1000, 'ZZ9');

DO $$
BEGIN
  -- 1. hard deletes stay blocked
  IF NOT pg_temp.any_error($q$DELETE FROM public.employee WHERE empno = 'ZZ904'$q$) THEN
    RAISE EXCEPTION 'FAIL: employee was hard-deleted';
  END IF;
  RAISE NOTICE 'PASS: hard delete is blocked';

  -- 2. soft delete of a parent with active children is blocked
  IF NOT pg_temp.soft_blocked($q$UPDATE public.employee SET is_deleted = true WHERE empno = 'ZZ904'$q$) THEN
    RAISE EXCEPTION 'FAIL: employee with active job history was soft-deleted';
  END IF;
  RAISE NOTICE 'PASS: employee with job history cannot be deleted';

  IF NOT pg_temp.soft_blocked($q$UPDATE public.employee SET is_deleted = true WHERE empno = 'ZZ906'$q$) THEN
    RAISE EXCEPTION 'FAIL: employee with active sales was soft-deleted';
  END IF;
  RAISE NOTICE 'PASS: employee with sales cannot be deleted';

  IF NOT pg_temp.soft_blocked($q$UPDATE public.department SET is_deleted = true WHERE deptcode = 'ZZ9'$q$) THEN
    RAISE EXCEPTION 'FAIL: department with assigned employees was soft-deleted';
  END IF;
  RAISE NOTICE 'PASS: department in use cannot be deleted';

  IF NOT pg_temp.soft_blocked($q$UPDATE public.job SET is_deleted = true WHERE jobcode = 'ZZ9'$q$) THEN
    RAISE EXCEPTION 'FAIL: job with assigned employees was soft-deleted';
  END IF;
  RAISE NOTICE 'PASS: job in use cannot be deleted';

  -- 3. records without active children can be soft-deleted normally
  UPDATE public.employee   SET is_deleted = true WHERE empno = 'ZZ905';
  UPDATE public.department SET is_deleted = true WHERE deptcode = 'ZZ8';
  UPDATE public.job        SET is_deleted = true WHERE jobcode = 'ZZ8';
  IF (SELECT count(*) FROM public.employee WHERE empno = 'ZZ905' AND is_deleted) <> 1
     OR (SELECT count(*) FROM public.department WHERE deptcode = 'ZZ8' AND is_deleted) <> 1
     OR (SELECT count(*) FROM public.job WHERE jobcode = 'ZZ8' AND is_deleted) <> 1 THEN
    RAISE EXCEPTION 'FAIL: a record without children could not be soft-deleted';
  END IF;
  RAISE NOTICE 'PASS: records without active children can be soft-deleted';

  -- 4. once the child is soft-deleted, the parents can be soft-deleted
  UPDATE public.jobhistory SET is_deleted = true WHERE empno = 'ZZ904';
  UPDATE public.employee   SET is_deleted = true WHERE empno = 'ZZ904';
  UPDATE public.department SET is_deleted = true WHERE deptcode = 'ZZ9';
  UPDATE public.job        SET is_deleted = true WHERE jobcode = 'ZZ9';
  RAISE NOTICE 'PASS: parents can be deleted after their children are deleted';
END;
$$;

ROLLBACK;