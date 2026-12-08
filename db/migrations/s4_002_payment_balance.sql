-- S4-DBA-02: payment balance per sale (payment_balance) and per customer (customer_payment_balance).
--
-- total_billed = sales total (sales_total from s4_001); balance = total_billed - sum of active payments.
-- Only active rows are used (soft-deleted sales and payments are ignored).
-- A sale with no payments shows total_paid = 0 and the full total as balance.
-- Status:  UNPAID (nothing paid), PARTIAL (some paid, balance > 0),
--          PAID (balance = 0), OVERPAID (balance < 0).
-- If any line of the sale has no price, the total is understated, so
-- has_unpriced_lines is true and the status/balance should not be trusted
-- until that price is added.

create or replace view public.payment_balance as
select
    st.transno,
    st.salesdate,
    st.custno,
    st.custname,
    st.total_amount                                   as total_billed,
    coalesce(p.total_paid, 0)                         as total_paid,
    coalesce(p.payment_count, 0)                      as payment_count,
    p.last_payment_date,
    st.total_amount - coalesce(p.total_paid, 0)       as balance,
    case
        when coalesce(p.total_paid, 0) = 0
             then 'UNPAID'
        when st.total_amount - coalesce(p.total_paid, 0) > 0
             then 'PARTIAL'
        when st.total_amount - coalesce(p.total_paid, 0) = 0
             then 'PAID'
        else 'OVERPAID'
    end                                               as payment_status,
    st.lines_without_price > 0                        as has_unpriced_lines
from public.sales_total st
left join (
    select transno,
           sum(amount)  as total_paid,
           count(*)     as payment_count,
           max(paydate) as last_payment_date
    from public.payment_active
    group by transno
) p on p.transno = st.transno;

-- Per customer: totals over all of the customer's active sales.
-- Customers with no sales are included with zeros.
create or replace view public.customer_payment_balance as
select
    c.custno,
    c.custname,
    count(pb.transno)                                       as sale_count,
    coalesce(sum(pb.total_billed), 0)                       as total_billed,
    coalesce(sum(pb.total_paid), 0)                         as total_paid,
    coalesce(sum(pb.balance), 0)                            as balance,
    count(*) filter (where pb.payment_status in ('UNPAID', 'PARTIAL'))
                                                            as sales_with_balance,
    coalesce(bool_or(pb.has_unpriced_lines), false)         as has_unpriced_lines
from public.customer_active c
left join public.payment_balance pb on pb.custno = c.custno
group by c.custno, c.custname;

alter view public.payment_balance          set (security_invoker = true);
alter view public.customer_payment_balance set (security_invoker = true);

create index if not exists payment_transno_active_idx
    on public.payment (transno) where not is_deleted;

comment on view public.payment_balance is
    'One row per active sale: total billed, total paid, balance and payment status (UNPAID, PARTIAL, PAID, OVERPAID).';
comment on view public.customer_payment_balance is
    'One row per active customer: sale count, total billed, total paid and remaining balance over all active sales.';