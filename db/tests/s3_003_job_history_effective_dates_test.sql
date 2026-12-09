-- Verify a future-dated job-history row does not become current early.
-- Run in the Supabase SQL Editor. Everything is rolled back at the end.
begin;

set local app.username = 'job_history_effective_dates_test';

insert into public.employee (empno, firstname, lastname)
values ('ZZ903', 'Job History', 'Date Test');

do $$
declare
  v_job text;
  v_current_job text;
  v_effective_since date;
begin
  select jobcode into v_job
  from public.job
  where not is_deleted
  order by jobcode
  limit 1;

  if v_job is null then
    raise exception 'SETUP: need at least one active job';
  end if;

  insert into public.jobhistory (empno, jobcode, effdate, salary)
  values
    ('ZZ903', v_job, current_date - 1, 1000),
    ('ZZ903', v_job, current_date + 1, 2000);

  select jobcode, effective_since
    into v_current_job, v_effective_since
  from public.employee_current_job
  where empno = 'ZZ903';

  if v_current_job is distinct from v_job
     or v_effective_since is distinct from current_date - 1 then
    raise exception 'FAIL: a future job-history row replaced the current assignment';
  end if;

  raise notice 'PASS: current job remains in effect until the future effective date';
end;
$$;

rollback;
