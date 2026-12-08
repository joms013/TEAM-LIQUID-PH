
-- S4-DBA-03: the 7 ERP report queries.
--
--   1. report_product_master_list       view
--   2. report_active_employees          view
--   3. report_all_employees             view
--   4. report_employee_job_history      view   (filter with: where empno = '00001')
--   5. report_top_customers(from, to, n)   function
--   6. report_top_products(from, to, n)    function
--   7. report_top_sales(from, to, n)       function
--
-- Notes
--   * Only active (not soft-deleted) rows are used.
--   * Active employee = not separated, or separation date still in the future.
--   * Date range is inclusive on both ends; a NULL date means "no limit" on that side.
--   * n (Top N) must be 1 or more; from must not be after to. Otherwise the function raises an error.
--   * Rankings use the sale amounts from s4_001 (price as of the sales date).
--     Ties are broken by code (customer, product or transaction number), so results are repeatable.
--   * Depends on: s2_002 (price_as_of_date), s4_001 (sales_line_amount, sales_total).
 
-- 1. Product master list: every active product with its current price (as of today).
create or replace view public.report_product_master_list as
select
    p.prodcode,
    p.description,
    p.unit,
    pr.unitprice  as current_price,
    pr.effdate    as price_effective_since
from public.product_active p
left join lateral (
    select h.unitprice, h.effdate
    from public.pricehist_active h
    where h.prodcode = p.prodcode
      and h.effdate <= current_date
    order by h.effdate desc
    limit 1
) pr on true
order by p.prodcode;
 
-- 3. All employees (active and separated) with their current job.
create or replace view public.report_all_employees as
select
    e.empno,
    e.lastname,
    e.firstname,
    e.gender,
    e.birthdate,
    e.hiredate,
    e.sepdate,
    case when e.sepdate is null or e.sepdate > current_date
         then 'ACTIVE' else 'SEPARATED' end  as status,
    jh.jobcode,
    j.jobdesc,
    jh.deptcode,
    d.deptname,
    jh.salary,
    jh.effdate                               as job_effective_since
from public.employee_active e
left join lateral (
    select h.jobcode, h.deptcode, h.salary, h.effdate
    from public.jobhistory_active h
    where h.empno = e.empno
    order by h.effdate desc
    limit 1
) jh on true
left join public.job_active j        on j.jobcode  = jh.jobcode
left join public.department_active d on d.deptcode = jh.deptcode
order by e.lastname, e.firstname, e.empno;
 
-- 2. Active employees only.
create or replace view public.report_active_employees as
select * from public.report_all_employees
where status = 'ACTIVE';
 
-- 4. Employee job history: every job record, with the date range it applied.
--    effective_to is NULL for the current job.
create or replace view public.report_employee_job_history as
select
    h.empno,
    e.lastname,
    e.firstname,
    h.jobcode,
    j.jobdesc,
    h.deptcode,
    d.deptname,
    h.salary,
    h.effdate                                                        as effective_from,
    lead(h.effdate) over (partition by h.empno order by h.effdate) - 1 as effective_to,
    lead(h.effdate) over (partition by h.empno order by h.effdate) is null as is_current
from public.jobhistory_active h
join public.employee_active e        on e.empno    = h.empno
left join public.job_active j        on j.jobcode  = h.jobcode
left join public.department_active d on d.deptcode = h.deptcode
order by h.empno, h.effdate;
 
-- Shared parameter check for the Top N reports.
create or replace function public.report_check_params(p_from date, p_to date, p_limit integer)
returns void
language plpgsql
immutable
as $$
begin
    if p_limit is null or p_limit < 1 then
        raise exception 'Top N must be 1 or more (got %).', p_limit;
    end if;
    if p_from is not null and p_to is not null and p_from > p_to then
        raise exception 'Start date % is after end date %.', p_from, p_to;
    end if;
end;
$$;
 
-- 5. Top customers by total sales amount.
create or replace function public.report_top_customers(
    p_from  date    default null,
    p_to    date    default null,
    p_limit integer default 10
)
returns table (
    rank_no      bigint,
    custno       varchar,
    custname     varchar,
    sale_count   bigint,
    total_amount numeric
)
language plpgsql
stable
as $$
begin
    perform public.report_check_params(p_from, p_to, p_limit);
    return query
    select row_number() over (order by sum(st.total_amount) desc, st.custno),
           st.custno,
           st.custname,
           count(*),
           sum(st.total_amount)
    from public.sales_total st
    where (p_from is null or st.salesdate >= p_from)
      and (p_to   is null or st.salesdate <= p_to)
    group by st.custno, st.custname
    order by 1
    limit p_limit;
end;
$$;
 
-- 6. Top products by sales amount (quantity shown too).
create or replace function public.report_top_products(
    p_from  date    default null,
    p_to    date    default null,
    p_limit integer default 10
)
returns table (
    rank_no        bigint,
    prodcode       varchar,
    description    varchar,
    unit           varchar,
    sale_count     bigint,
    total_quantity numeric,
    total_amount   numeric
)
language plpgsql
stable
as $$
begin
    perform public.report_check_params(p_from, p_to, p_limit);
    return query
    select row_number() over (order by coalesce(sum(l.line_amount), 0) desc, l.prodcode),
           l.prodcode,
           l.description,
           l.unit,
           count(distinct l.transno),
           sum(l.quantity),
           coalesce(sum(l.line_amount), 0)
    from public.sales_line_amount l
    where (p_from is null or l.salesdate >= p_from)
      and (p_to   is null or l.salesdate <= p_to)
    group by l.prodcode, l.description, l.unit
    order by 1
    limit p_limit;
end;
$$;
 
-- 7. Top sales (single transactions) by total amount.
create or replace function public.report_top_sales(
    p_from  date    default null,
    p_to    date    default null,
    p_limit integer default 10
)
returns table (
    rank_no       bigint,
    transno       varchar,
    salesdate     date,
    custno        varchar,
    custname      varchar,
    employee_name text,
    total_amount  numeric
)
language plpgsql
stable
as $$
begin
    perform public.report_check_params(p_from, p_to, p_limit);
    return query
    select row_number() over (order by st.total_amount desc, st.transno),
           st.transno,
           st.salesdate,
           st.custno,
           st.custname,
           st.employee_name,
           st.total_amount
    from public.sales_total st
    where (p_from is null or st.salesdate >= p_from)
      and (p_to   is null or st.salesdate <= p_to)
    order by 1
    limit p_limit;
end;
$$;
 
alter view public.report_product_master_list set (security_invoker = true);
alter view public.report_all_employees       set (security_invoker = true);
alter view public.report_active_employees    set (security_invoker = true);
alter view public.report_employee_job_history set (security_invoker = true);
 
-- Speeds up the date-range filter used by the Top reports.
create index if not exists sales_salesdate_active_idx
    on public.sales (salesdate) where not is_deleted;
 
comment on view public.report_product_master_list    is 'Report 1: active products with current price.';
comment on view public.report_active_employees       is 'Report 2: active employees with current job, department and salary.';
comment on view public.report_all_employees          is 'Report 3: all employees with status ACTIVE or SEPARATED and current job.';
comment on view public.report_employee_job_history   is 'Report 4: every job record per employee with effective_from / effective_to.';
comment on function public.report_top_customers(date, date, integer) is 'Report 5: top N customers by total sales amount in a date range.';
comment on function public.report_top_products(date, date, integer)  is 'Report 6: top N products by sales amount in a date range.';
comment on function public.report_top_sales(date, date, integer)     is 'Report 7: top N sales by total amount in a date range.';