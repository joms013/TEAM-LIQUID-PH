-- Verify date filtering, ranking metrics, Top N, and input validation.
-- Run after all migrations as the database owner or service_role.
-- All fixtures roll back when the script completes.
BEGIN;

SET LOCAL app.username = 'ranked_reports_test';

INSERT INTO employee (empno, firstname, lastname)
VALUES ('ZZ904', 'Report', 'Tester');
INSERT INTO customer (custno, custname, address, payterm)
VALUES
    ('ZZ904', 'Top customer A', 'Test fixture', 'COD'),
    ('ZZ905', 'Top customer B', 'Test fixture', 'COD');
INSERT INTO product (prodcode, description, unit)
VALUES
    ('ZZ9004', 'Top product A', 'ea'),
    ('ZZ9005', 'Top product B', 'ea');
INSERT INTO sales (transno, salesdate, custno, empno)
VALUES
    ('TR999997', DATE '2999-01-01', 'ZZ904', 'ZZ904'),
    ('TR999996', DATE '2999-12-31', 'ZZ904', 'ZZ904'),
    ('TR999995', DATE '2999-06-05', 'ZZ905', 'ZZ904'),
    ('TR999994', DATE '2998-12-31', 'ZZ905', 'ZZ904');
INSERT INTO salesdetail (transno, prodcode, quantity, unitprice)
VALUES
    ('TR999997', 'ZZ9004', 2, 10),
    ('TR999997', 'ZZ9005', 1, 5),
    ('TR999996', 'ZZ9004', 3, 10),
    ('TR999995', 'ZZ9005', 5, 5),
    ('TR999994', 'ZZ9004', 100, 10);

DO $$
DECLARE
    v_customer record;
    v_product record;
    v_sale record;
    v_rejected boolean := false;
BEGIN
    SELECT *
    INTO v_customer
    FROM public.report_top_customers(DATE '2999-01-01', DATE '2999-12-31', 1);

    IF v_customer.custno <> 'ZZ904'
       OR v_customer.transaction_count <> 2
       OR v_customer.sales_total <> 55 THEN
        RAISE EXCEPTION 'Top customer ranking or date filtering returned an unexpected result.';
    END IF;

    SELECT *
    INTO v_product
    FROM public.report_top_products(DATE '2999-01-01', DATE '2999-12-31', 1);

    IF v_product.prodcode <> 'ZZ9005'
       OR v_product.transaction_count <> 2
       OR v_product.quantity_sold <> 6 THEN
        RAISE EXCEPTION 'Top product quantity ranking returned an unexpected result.';
    END IF;

    SELECT *
    INTO v_sale
    FROM public.report_top_sales(DATE '2999-01-01', DATE '2999-12-31', 1);

    IF v_sale.transno <> 'TR999996'
       OR v_sale.sales_total <> 30 THEN
        RAISE EXCEPTION 'Top sale value ranking returned an unexpected result.';
    END IF;

    BEGIN
        PERFORM *
        FROM public.report_top_sales(DATE '2999-01-01', DATE '2999-12-31', 101);
    EXCEPTION
        WHEN SQLSTATE '22023' THEN
            v_rejected := true;
    END;

    IF NOT v_rejected THEN
        RAISE EXCEPTION 'Top N above 100 was accepted.';
    END IF;
END;
$$;

ROLLBACK;
