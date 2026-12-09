-- S3-DBA-06, part 1: HR query performance indexes
create extension if not exists pg_trgm with schema extensions;

-- Employees list, sorted by name
create index if not exists employee_name_active_idx
  on employee (lastname, firstname) where not is_deleted;

-- Employee search box (ILIKE '%text%')
create index if not exists employee_lastname_trgm_idx
  on employee using gin (lastname extensions.gin_trgm_ops) where not is_deleted;
create index if not exists employee_firstname_trgm_idx
  on employee using gin (firstname extensions.gin_trgm_ops) where not is_deleted;

-- "Active Employees" report (sepdate is null) and hire-date filters
create index if not exists employee_current_idx
  on employee (lastname, firstname) where sepdate is null and not is_deleted;
create index if not exists employee_hiredate_active_idx
  on employee (hiredate) where not is_deleted;

-- Drop the duplicate: jobhistory_empno_effdate_uniq already serves "latest job per employee"
drop index if exists jobhistory_empno_effdate_idx;

-- Delete checks for job, department and employee
create index if not exists jobhistory_jobcode_active_idx
  on jobhistory (jobcode) where not is_deleted;
create index if not exists jobhistory_deptcode_active_idx
  on jobhistory (deptcode) where not is_deleted;
create index if not exists sales_empno_active_idx
  on sales (empno) where not is_deleted;