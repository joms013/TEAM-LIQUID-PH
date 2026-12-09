BEGIN;

-- A clean rebuild already has these functions from s4_003_report_queries.sql with a different
-- result shape; CREATE OR REPLACE cannot change a result shape, so drop them first.
DROP FUNCTION IF EXISTS public.report_top_customers(date, date, integer);
DROP FUNCTION IF EXISTS public.report_top_products(date, date, integer);
DROP FUNCTION IF EXISTS public.report_top_sales(date, date, integer);

CREATE OR REPLACE FUNCTION public.report_top_customers(
    p_start_date date,
    p_end_date date,
    p_top_n integer
)
RETURNS TABLE (
    custno varchar,
    customer_name text,
    transaction_count bigint,
    sales_total numeric
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
    IF p_start_date IS NULL OR p_end_date IS NULL OR p_start_date > p_end_date THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Enter a valid date range.';
    END IF;
    IF p_top_n IS NULL OR p_top_n < 1 OR p_top_n > 100 THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Top N must be between 1 and 100.';
    END IF;

    RETURN QUERY
    WITH eligible_sales AS (
        SELECT sale.transno, sale.custno
        FROM public.sales AS sale
        WHERE NOT sale.is_deleted
          AND sale.salesdate BETWEEN p_start_date AND p_end_date
          AND EXISTS (
              SELECT 1
              FROM public.salesdetail AS detail
              WHERE detail.transno = sale.transno
                AND NOT detail.is_deleted
          )
          AND NOT EXISTS (
              SELECT 1
              FROM public.salesdetail AS detail
              WHERE detail.transno = sale.transno
                AND NOT detail.is_deleted
                AND (
                    detail.unitprice IS NULL
                    OR detail.quantity IS NULL
                )
          )
    )
    SELECT
        customer.custno,
        COALESCE(customer.custname, customer.custno)::text,
        COUNT(DISTINCT eligible.transno),
        SUM(detail.quantity * detail.unitprice)
    FROM eligible_sales AS eligible
    JOIN public.customer AS customer
      ON customer.custno = eligible.custno
     AND NOT customer.is_deleted
    JOIN public.salesdetail AS detail
      ON detail.transno = eligible.transno
     AND NOT detail.is_deleted
    GROUP BY customer.custno, customer.custname
    ORDER BY SUM(detail.quantity * detail.unitprice) DESC,
             customer.custname,
             customer.custno
    LIMIT p_top_n;
END;
$$;

CREATE OR REPLACE FUNCTION public.report_top_products(
    p_start_date date,
    p_end_date date,
    p_top_n integer
)
RETURNS TABLE (
    prodcode varchar,
    description text,
    unit varchar,
    transaction_count bigint,
    quantity_sold numeric
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
    IF p_start_date IS NULL OR p_end_date IS NULL OR p_start_date > p_end_date THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Enter a valid date range.';
    END IF;
    IF p_top_n IS NULL OR p_top_n < 1 OR p_top_n > 100 THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Top N must be between 1 and 100.';
    END IF;

    RETURN QUERY
    SELECT
        product.prodcode,
        COALESCE(product.description, product.prodcode)::text,
        product.unit,
        COUNT(DISTINCT sale.transno),
        SUM(detail.quantity)
    FROM public.sales AS sale
    JOIN public.salesdetail AS detail
      ON detail.transno = sale.transno
     AND NOT detail.is_deleted
     AND detail.quantity IS NOT NULL
    JOIN public.product AS product
      ON product.prodcode = detail.prodcode
     AND NOT product.is_deleted
    WHERE NOT sale.is_deleted
      AND sale.salesdate BETWEEN p_start_date AND p_end_date
    GROUP BY product.prodcode, product.description, product.unit
    ORDER BY SUM(detail.quantity) DESC, product.prodcode
    LIMIT p_top_n;
END;
$$;

CREATE OR REPLACE FUNCTION public.report_top_sales(
    p_start_date date,
    p_end_date date,
    p_top_n integer
)
RETURNS TABLE (
    transno varchar,
    salesdate date,
    custno varchar,
    customer_name text,
    empno varchar,
    salesperson_name text,
    sales_total numeric
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
    IF p_start_date IS NULL OR p_end_date IS NULL OR p_start_date > p_end_date THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Enter a valid date range.';
    END IF;
    IF p_top_n IS NULL OR p_top_n < 1 OR p_top_n > 100 THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Top N must be between 1 and 100.';
    END IF;

    RETURN QUERY
    WITH eligible_sales AS (
        SELECT sale.transno
        FROM public.sales AS sale
        WHERE NOT sale.is_deleted
          AND sale.salesdate BETWEEN p_start_date AND p_end_date
          AND EXISTS (
              SELECT 1
              FROM public.salesdetail AS detail
              WHERE detail.transno = sale.transno
                AND NOT detail.is_deleted
          )
          AND NOT EXISTS (
              SELECT 1
              FROM public.salesdetail AS detail
              WHERE detail.transno = sale.transno
                AND NOT detail.is_deleted
                AND (
                    detail.unitprice IS NULL
                    OR detail.quantity IS NULL
                )
          )
    )
    SELECT
        sale.transno,
        sale.salesdate,
        sale.custno,
        COALESCE(customer.custname::text, sale.custno::text, 'Not assigned'),
        sale.empno,
        COALESCE(
            NULLIF(BTRIM(CONCAT_WS(' ', employee.firstname, employee.lastname)), ''),
            sale.empno::text,
            'Not assigned'
        ),
        SUM(detail.quantity * detail.unitprice)
    FROM eligible_sales AS eligible
    JOIN public.sales AS sale
      ON sale.transno = eligible.transno
    JOIN public.salesdetail AS detail
      ON detail.transno = sale.transno
     AND NOT detail.is_deleted
    LEFT JOIN public.customer AS customer
      ON customer.custno = sale.custno
    LEFT JOIN public.employee AS employee
      ON employee.empno = sale.empno
    GROUP BY
        sale.transno,
        sale.salesdate,
        sale.custno,
        customer.custname,
        sale.empno,
        employee.firstname,
        employee.lastname
    ORDER BY SUM(detail.quantity * detail.unitprice) DESC,
             sale.salesdate DESC,
             sale.transno
    LIMIT p_top_n;
END;
$$;

REVOKE ALL ON FUNCTION public.report_top_customers(date, date, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.report_top_products(date, date, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.report_top_sales(date, date, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.report_top_customers(date, date, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.report_top_products(date, date, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.report_top_sales(date, date, integer) TO service_role;

COMMIT;