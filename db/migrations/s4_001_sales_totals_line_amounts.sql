-- S4-DBA-01: sales totals and line amounts.
--
-- Line amount = quantity x the unit price that was in effect on the sales date
-- (price_as_of_date from s2_002), not today's price and not a future price.
-- Each line amount is rounded to 2 decimals; a sale total is the sum of its lines.
-- Only active rows are used (soft-deleted sales and detail lines are ignored).
-- A line whose product had no price on the sales date has unitprice and
-- line_amount = NULL; it is counted in sales_total.lines_without_price instead
-- of being silently treated as 0.

create or replace view public.sales_line_amount as
select
    sd.transno,
    s.salesdate,
    s.custno,
    s.empno,
    sd.prodcode,
    p.description,
    p.unit,
    sd.quantity,
    pr.unitprice,
    round(sd.quantity * pr.unitprice, 2) as line_amount
from public.salesdetail_active sd
join public.sales_active s on s.transno = sd.transno
left join public.product_active p on p.prodcode = sd.prodcode
cross join lateral (
    select public.price_as_of_date(sd.prodcode, s.salesdate) as unitprice
) pr;

create or replace view public.sales_total as
select
    s.transno,
    s.salesdate,
    s.custno,
    c.custname,
    s.empno,
    e.lastname || ', ' || e.firstname as employee_name,
    count(l.prodcode)                                        as line_count,
    coalesce(sum(l.quantity), 0)                             as total_quantity,
    coalesce(sum(l.line_amount), 0)                          as total_amount,
    count(*) filter (where l.prodcode is not null
                       and l.unitprice is null)              as lines_without_price
from public.sales_active s
left join public.customer_active c on c.custno = s.custno
left join public.employee_active e on e.empno  = s.empno
left join public.sales_line_amount l on l.transno = s.transno
group by s.transno, s.salesdate, s.custno, c.custname,
         s.empno, e.lastname, e.firstname;

alter view public.sales_line_amount set (security_invoker = true);
alter view public.sales_total       set (security_invoker = true);

comment on view public.sales_line_amount is
    'One row per active sales detail line: quantity, unit price as of the sales date, and line amount.';
comment on view public.sales_total is
    'One row per active sale with line count, total quantity, total amount and number of lines with no price.'; 