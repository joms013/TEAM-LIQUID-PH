-- Verify sale/detail delete guards, restore behavior, and audit stamps.
-- Run after all migrations using the database owner or service_role.
-- All fixtures roll back when the script completes.
BEGIN;

SET LOCAL app.username = 'sales_status_test';

INSERT INTO employee (empno) VALUES ('ZZ907');
INSERT INTO customer (custno, custname, address, payterm)
VALUES ('ZZ907', 'Sales status test', 'Test fixture', 'COD');
INSERT INTO product (prodcode, description, unit)
VALUES ('ZZ9071', 'Sales status product', 'ea');
INSERT INTO sales (transno, salesdate, custno, empno)
VALUES ('TR999982', CURRENT_DATE, 'ZZ907', 'ZZ907');
INSERT INTO salesdetail (transno, prodcode, quantity, unitprice)
VALUES ('TR999982', 'ZZ9071', 1, 25);

DO $$
DECLARE
    v_blocked boolean := false;
    v_stamp varchar(60);
BEGIN
    BEGIN
        PERFORM public.set_sale_status(
            'TR999982',
            true,
            'sales_status_test'
        );
    EXCEPTION
        WHEN SQLSTATE 'P0001' THEN
            v_blocked := true;
    END;
    IF NOT v_blocked THEN
        RAISE EXCEPTION 'A sale with an active detail was allowed to be deactivated.';
    END IF;

    PERFORM public.set_sale_detail_status(
        'TR999982',
        'ZZ9071',
        true,
        'sales_status_test'
    );
    SELECT stamp INTO v_stamp
    FROM public.salesdetail
    WHERE transno = 'TR999982' AND prodcode = 'ZZ9071';
    IF v_stamp IS NULL OR v_stamp NOT LIKE 'DELETE sales_status_test %' THEN
        RAISE EXCEPTION 'Sale detail delete stamp was not recorded: %.', v_stamp;
    END IF;

    PERFORM public.set_sale_status(
        'TR999982',
        true,
        'sales_status_test'
    );
    SELECT stamp INTO v_stamp
    FROM public.sales
    WHERE transno = 'TR999982';
    IF v_stamp IS NULL OR v_stamp NOT LIKE 'DELETE sales_status_test %' THEN
        RAISE EXCEPTION 'Sale delete stamp was not recorded: %.', v_stamp;
    END IF;

    UPDATE public.customer
    SET is_deleted = true
    WHERE custno = 'ZZ907';
    UPDATE public.employee
    SET is_deleted = true
    WHERE empno = 'ZZ907';

    v_blocked := false;
    BEGIN
        PERFORM public.set_sale_status(
            'TR999982',
            false,
            'sales_status_test'
        );
    EXCEPTION
        WHEN SQLSTATE 'P0001' THEN
            v_blocked := true;
    END;
    IF NOT v_blocked THEN
        RAISE EXCEPTION 'A sale linked to inactive records was allowed to be restored.';
    END IF;

    UPDATE public.customer
    SET is_deleted = false
    WHERE custno = 'ZZ907';
    UPDATE public.employee
    SET is_deleted = false
    WHERE empno = 'ZZ907';

    PERFORM public.set_sale_status(
        'TR999982',
        false,
        'sales_status_test'
    );
    SELECT stamp INTO v_stamp
    FROM public.sales
    WHERE transno = 'TR999982';
    IF v_stamp IS NULL OR v_stamp NOT LIKE 'RESTORE sales_status_test %' THEN
        RAISE EXCEPTION 'Sale restore stamp was not recorded: %.', v_stamp;
    END IF;

    PERFORM public.set_sale_detail_status(
        'TR999982',
        'ZZ9071',
        false,
        'sales_status_test'
    );
    SELECT stamp INTO v_stamp
    FROM public.salesdetail
    WHERE transno = 'TR999982' AND prodcode = 'ZZ9071';
    IF v_stamp IS NULL OR v_stamp NOT LIKE 'RESTORE sales_status_test %' THEN
        RAISE EXCEPTION 'Sale detail restore stamp was not recorded: %.', v_stamp;
    END IF;
END;
$$;

ROLLBACK;
