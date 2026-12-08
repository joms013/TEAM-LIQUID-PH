-- s3_006_performance_check.sql   (Sprint 3, S3-DBA-06)
-- Compares query plans with and without the new HR indexes. Everything is rolled back.
-- Run in the Supabase SQL Editor. The editor shows only the LAST result, so run it twice:
--   Run A ("before"): leave the three DROP INDEX lines in.
--   Run B ("after"):  delete (or comment out) the three DROP INDEX lines.
-- To test the job history query instead, swap the EXPLAIN at the bottom (see the comment there).
BEGIN;
SET LOCAL app.username = 'hr_perf_test';

INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate)
SELECT 'Y' || lpad(g::text, 4, '0'),
       'Perf' || left(md5(g::text), 8),
       'Test' || left(md5((g + 1)::text), 8),
       (array['M','F'])[1 + g % 2],
       DATE '1980-01-01' + (g % 9000),
       DATE '2010-01-01' + (g % 5000)
FROM generate_series(1, 9999) AS g;

INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode)
SELECT 'Y' || lpad(g::text, 4, '0'), 'DH1', DATE '2020-01-01' + (n * 365), 30000 + g, 'D01'
FROM generate_series(1, 9999) AS g, generate_series(0, 2) AS n;

-- Run A only (rolled back at the end, so the indexes come back):
DROP INDEX employee_lastname_trgm_idx;
DROP INDEX employee_firstname_trgm_idx;
DROP INDEX jobhistory_deptcode_active_idx;

ANALYZE public.employee;
ANALYZE public.jobhistory;

EXPLAIN (ANALYZE, BUFFERS)
SELECT empno, lastname, firstname FROM public.employee
WHERE lastname ILIKE '%' || left(md5('777'), 8) || '%' AND NOT is_deleted;

-- For the job history query, comment out the EXPLAIN above and use this one instead:
-- EXPLAIN (ANALYZE, BUFFERS)
-- SELECT count(*) FROM public.jobhistory WHERE deptcode = 'D02' AND NOT is_deleted;

ROLLBACK;