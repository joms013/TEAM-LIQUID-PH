-- Future-dated promotions and transfers do not become current before their effective date.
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
      and h.effdate <= current_date
    order by h.effdate desc
    limit 1
) jh on true
left join public.job_active j on j.jobcode = jh.jobcode
left join public.department_active d on d.deptcode = jh.deptcode
where e.sepdate is null or e.sepdate > current_date;

alter view public.employee_current_job set (security_invoker = true);

comment on view public.employee_current_job is
    'One row per active employee with the latest effective job, department and salary as of today.';
