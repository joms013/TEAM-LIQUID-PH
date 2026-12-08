-- S3-DBA-05: HR demo data (departments, jobs, employees, multi-entry job history).
-- Safe to run more than once: every insert ends with ON CONFLICT DO NOTHING.
-- Applied by the runner only with --include-seed.

BEGIN;

SET LOCAL app.username = 'hr_demo_seed';

INSERT INTO public.department (deptcode, deptname) VALUES
  ('D01', 'Human Resources'),
  ('D02', 'Finance'),
  ('D03', 'Operations'),
  ('D04', 'Customer Support')
ON CONFLICT DO NOTHING;

INSERT INTO public.job (jobcode, jobdesc) VALUES
  ('DH1', 'HR Officer'),
  ('DH2', 'HR Manager'),
  ('DF1', 'Accountant'),
  ('DF2', 'Finance Manager'),
  ('DO1', 'Ops Associate'),
  ('DO2', 'Ops Supervisor'),
  ('DC1', 'Support Agent'),
  ('DC2', 'Support Lead')
ON CONFLICT DO NOTHING;

INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES
  ('E9001', 'Santos',    'Maria',   'F', '1990-03-14', '2018-06-01', NULL),
  ('E9002', 'Dela Cruz', 'Juan',    'M', '1988-11-02', '2017-02-15', NULL),
  ('E9003', 'Reyes',     'Angela',  'F', '1995-07-21', '2021-01-10', NULL),
  ('E9004', 'Mendoza',   'Carlos',  'M', '1992-05-30', '2019-08-12', NULL),
  ('E9005', 'Lim',       'Patricia','F', '1985-12-09', '2016-04-04', NULL),
  ('E9006', 'Garcia',    'Miguel',  'M', '1998-01-25', '2024-03-01', NULL),
  ('E9007', 'Navarro',   'Rosa',    'F', '1983-09-17', '2015-10-05', '2025-06-30'),
  ('E9008', 'Bautista',  'Daniel',  'M', '1991-04-08', '2020-11-16', NULL),
  ('E9009', 'Cruz',      'Elena',   'F', '1993-02-19', '2022-01-03', NULL)
ON CONFLICT DO NOTHING;

INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES
  -- E9001: raise, then promotion to manager
  ('E9001', 'DH1', '2018-06-01', 28000, 'D01'),
  ('E9001', 'DH1', '2020-07-01', 32000, 'D01'),
  ('E9001', 'DH2', '2023-01-01', 45000, 'D01'),
  -- E9002: raise, then promotion
  ('E9002', 'DF1', '2017-02-15', 30000, 'D02'),
  ('E9002', 'DF1', '2019-03-01', 34000, 'D02'),
  ('E9002', 'DF2', '2022-09-01', 52000, 'D02'),
  -- E9003: raise, then promotion
  ('E9003', 'DO1', '2021-01-10', 22000, 'D03'),
  ('E9003', 'DO1', '2022-06-01', 25000, 'D03'),
  ('E9003', 'DO2', '2024-01-01', 33000, 'D03'),
  -- E9004: raise, then transfer between departments
  ('E9004', 'DC1', '2019-08-12', 21000, 'D04'),
  ('E9004', 'DC1', '2021-02-01', 24000, 'D04'),
  ('E9004', 'DO1', '2023-05-01', 27000, 'D03'),
  -- E9005: promotion to lead
  ('E9005', 'DC1', '2016-04-04', 23000, 'D04'),
  ('E9005', 'DC2', '2018-05-01', 36000, 'D04'),
  -- E9006: new hire, single entry
  ('E9006', 'DO1', '2024-03-01', 23500, 'D03'),
  -- E9007: separated employee (excluded from current-job view)
  ('E9007', 'DF1', '2015-10-05', 29000, 'D02'),
  ('E9007', 'DF1', '2018-01-01', 35000, 'D02'),
  -- E9008: no job history on purpose (shows empty job/department)
  -- E9009: one active entry
  ('E9009', 'DH1', '2022-01-03', 26000, 'D01')
ON CONFLICT DO NOTHING;

-- E9009: a wrong entry that was corrected (soft-deleted, same date as the active one)
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode, is_deleted) VALUES
  ('E9009', 'DO1', '2022-01-03', 20000, 'D03', true)
ON CONFLICT DO NOTHING;

COMMIT;