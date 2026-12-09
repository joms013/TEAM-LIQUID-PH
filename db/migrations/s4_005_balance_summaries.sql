BEGIN;

CREATE INDEX IF NOT EXISTS payment_transno_active_idx
    ON public.payment (transno)
    WHERE NOT is_deleted;

CREATE OR REPLACE FUNCTION public.sale_balance_summary(
    p_transnos varchar[]
)
RETURNS TABLE (
    transno varchar,
    custno varchar,
    balance numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    WITH active_details AS (
        SELECT
            detail.transno,
            COUNT(*) FILTER (
                WHERE detail.quantity IS NULL OR detail.unitprice IS NULL
            ) AS incomplete_count,
            COALESCE(
                SUM(detail.quantity * detail.unitprice) FILTER (
                    WHERE detail.quantity IS NOT NULL
                      AND detail.unitprice IS NOT NULL
                ),
                0
            ) AS sales_total
        FROM public.salesdetail AS detail
        WHERE NOT detail.is_deleted
          AND (
              p_transnos IS NULL
              OR detail.transno = ANY(p_transnos)
          )
        GROUP BY detail.transno
    ),
    active_payments AS (
        SELECT
            payment.transno,
            COUNT(*) FILTER (WHERE payment.amount IS NULL) AS incomplete_count,
            SUM(payment.amount) AS amount_paid
        FROM public.payment AS payment
        WHERE NOT payment.is_deleted
          AND (
              p_transnos IS NULL
              OR payment.transno = ANY(p_transnos)
          )
        GROUP BY payment.transno
    )
    SELECT
        sale.transno,
        sale.custno,
        CASE
            WHEN COALESCE(detail.incomplete_count, 0) > 0
              OR COALESCE(payment.incomplete_count, 0) > 0
                THEN NULL::numeric
            ELSE COALESCE(detail.sales_total, 0)
                 - COALESCE(payment.amount_paid, 0)
        END
    FROM public.sales AS sale
    LEFT JOIN active_details AS detail
      ON detail.transno = sale.transno
    LEFT JOIN active_payments AS payment
      ON payment.transno = sale.transno
    WHERE NOT sale.is_deleted
      AND (p_transnos IS NULL OR sale.transno = ANY(p_transnos));
$$;

CREATE OR REPLACE FUNCTION public.customer_balance_summary(
    p_custnos varchar[]
)
RETURNS TABLE (
    custno varchar,
    balance numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    WITH requested_customers AS (
        SELECT DISTINCT requested.custno
        FROM UNNEST(p_custnos) AS requested(custno)
    ),
    customer_sales AS (
        SELECT sale.custno, sale.balance
        FROM public.sale_balance_summary(
            ARRAY(
                SELECT sale_header.transno
                FROM public.sales AS sale_header
                WHERE NOT sale_header.is_deleted
                  AND sale_header.custno = ANY(p_custnos)
            )
        ) AS sale
    ),
    customer_totals AS (
        SELECT
            sale.custno,
            CASE
                WHEN BOOL_OR(sale.balance IS NULL) THEN NULL::numeric
                ELSE SUM(sale.balance)
            END AS balance
        FROM customer_sales AS sale
        GROUP BY sale.custno
    )
    SELECT
        requested.custno,
        CASE
            WHEN total.custno IS NULL THEN 0::numeric
            ELSE total.balance
        END
    FROM requested_customers AS requested
    LEFT JOIN customer_totals AS total
      ON total.custno = requested.custno;
$$;

REVOKE ALL ON FUNCTION public.sale_balance_summary(varchar[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.customer_balance_summary(varchar[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sale_balance_summary(varchar[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.customer_balance_summary(varchar[]) TO service_role;

COMMIT;