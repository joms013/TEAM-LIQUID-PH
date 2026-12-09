-- Verify per-transaction balances, customer aggregation, and incomplete totals.
-- Run after all migrations using the database owner or service_role.
-- All fixtures roll back when the script completes.
BEGIN;

SET LOCAL app.username = 'balance_summaries_test';

INSERT INTO employee (empno) VALUES ('ZZ908');
INSERT INTO customer (custno, custname, address, payterm)
VALUES
    ('ZZ908', 'Balance customer A', 'Test fixture', 'COD'),
    ('ZZ909', 'Balance customer B', 'Test fixture', 'COD'),
    ('ZZ910', 'Balance customer C', 'Test fixture', 'COD');
INSERT INTO product (prodcode, description, unit)
VALUES
    ('ZZ9081', 'Balance product A', 'ea'),
    ('ZZ9082', 'Balance product B', 'ea');
INSERT INTO sales (transno, salesdate, custno, empno)
VALUES
    ('TR999986', CURRENT_DATE, 'ZZ908', 'ZZ908'),
    ('TR999985', CURRENT_DATE, 'ZZ908', 'ZZ908'),
    ('TR999984', CURRENT_DATE, 'ZZ909', 'ZZ908'),
    ('TR999983', CURRENT_DATE, 'ZZ909', 'ZZ908');
INSERT INTO salesdetail (transno, prodcode, quantity, unitprice)
VALUES
    ('TR999986', 'ZZ9081', 2, 50),
    ('TR999985', 'ZZ9082', 1, 50),
    ('TR999984', 'ZZ9081', 1, NULL),
    ('TR999983', 'ZZ9082', 1, 20);
INSERT INTO payment (orno, paydate, amount, transno)
VALUES
    ('OR999986', CURRENT_DATE, 25, 'TR999986'),
    ('OR999985', CURRENT_DATE, 50, 'TR999985'),
    ('OR999984', CURRENT_DATE, NULL, 'TR999983');

DO $$
DECLARE
    v_balance numeric;
BEGIN
    SELECT summary.balance
    INTO v_balance
    FROM public.sale_balance_summary(ARRAY['TR999986']::varchar[]) AS summary
    WHERE summary.transno = 'TR999986';
    IF v_balance IS DISTINCT FROM 75::numeric THEN
        RAISE EXCEPTION 'Expected partial transaction balance 75, received %.', v_balance;
    END IF;

    SELECT summary.balance
    INTO v_balance
    FROM public.sale_balance_summary(ARRAY['TR999985']::varchar[]) AS summary
    WHERE summary.transno = 'TR999985';
    IF v_balance IS DISTINCT FROM 0::numeric THEN
        RAISE EXCEPTION 'Expected paid transaction balance 0, received %.', v_balance;
    END IF;

    SELECT summary.balance
    INTO v_balance
    FROM public.sale_balance_summary(ARRAY['TR999984']::varchar[]) AS summary
    WHERE summary.transno = 'TR999984';
    IF v_balance IS NOT NULL THEN
        RAISE EXCEPTION 'Expected incomplete transaction balance to be unavailable.';
    END IF;

    SELECT summary.balance
    INTO v_balance
    FROM public.sale_balance_summary(ARRAY['TR999983']::varchar[]) AS summary
    WHERE summary.transno = 'TR999983';
    IF v_balance IS NOT NULL THEN
        RAISE EXCEPTION 'Expected transaction with an incomplete payment to be unavailable.';
    END IF;

    SELECT summary.balance
    INTO v_balance
    FROM public.customer_balance_summary(ARRAY['ZZ908']::varchar[]) AS summary
    WHERE summary.custno = 'ZZ908';
    IF v_balance IS DISTINCT FROM 75::numeric THEN
        RAISE EXCEPTION 'Expected customer balance 75, received %.', v_balance;
    END IF;

    SELECT summary.balance
    INTO v_balance
    FROM public.customer_balance_summary(ARRAY['ZZ909']::varchar[]) AS summary
    WHERE summary.custno = 'ZZ909';
    IF v_balance IS NOT NULL THEN
        RAISE EXCEPTION 'Expected incomplete customer balance to be unavailable.';
    END IF;

    SELECT summary.balance
    INTO v_balance
    FROM public.customer_balance_summary(ARRAY['ZZ910']::varchar[]) AS summary
    WHERE summary.custno = 'ZZ910';
    IF v_balance IS DISTINCT FROM 0::numeric THEN
        RAISE EXCEPTION 'Expected customer with no sales to have balance 0, received %.', v_balance;
    END IF;
END;
$$;

ROLLBACK;
