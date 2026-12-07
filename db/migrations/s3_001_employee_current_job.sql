-- S3-DBA-01: current job title, department and salary per active employee.
-- Active = not soft-deleted and not yet separated (sepdate is null or in the future).
-- Current job = the latest non-deleted jobhistory row (by effdate) per employee.

create or replace view public.employee_current_job as
select
    e.empno,
    e.firstname,
    e.lastname,
    jh.jobcode,
    j.jobdesc,
    jh.deptcode,
    d.deptname,
    jh.salary,
    jh.effdate as effective_since
from public.employee_active e
left join lateral (
    select h.jobcode, h.deptcode, h.salary, h.effdate
    from public.jobhistory h
    where h.empno = e.empno
      and not h.is_deleted
    order by h.effdate desc
    limit 1
) jh on true
left join public.job_active j on j.jobcode = jh.jobcode
left join public.department_active d on d.deptcode = jh.deptcode
where e.sepdate is null or e.sepdate > current_date;

alter view public.employee_current_job set (security_invoker = true);

create index if not exists jobhistory_empno_effdate_idx
    on public.jobhistory (empno, effdate desc)
    where not is_deleted;

comment on view public.employee_current_job is
    'One row per active employee with the current job, department and salary from the latest jobhistory entry.';