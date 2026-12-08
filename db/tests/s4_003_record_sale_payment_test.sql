-- Verify receipt generation and that concurrent-safe payment validation
-- rejects amounts above the remaining transaction balance.
-- Run after all migrations using a role that can write to these tables.
-- All fixtures roll back when the script completes.
BEGIN;

SET LOCAL app.username = 'record_sale_payment_test';

INSERT INTO employee (empno) VALUES ('ZZ903');
INSERT INTO customer (custno, custname, address, payterm)
VALUES ('ZZ903', 'Payment test', 'Test fixture', 'COD');
INSERT INTO sales (transno, salesdate, custno, empno)
VALUES ('TR999998', CURRENT_DATE, 'ZZ903', 'ZZ903');
INSERT INTO product (prodcode, description, unit)
VALUES ('ZZ9003', 'Payment test product', 'ea');
INSERT INTO salesdetail (transno, prodcode, quantity, unitprice)
VALUES ('TR999998', 'ZZ9003', 2, 50);

DO $$
DECLARE
    v_orno varchar(8);
    v_amount numeric;
    v_blocked boolean := false;
BEGIN
    v_orno := public.record_sale_payment(
        'TR999998',
        CURRENT_DATE,
        60,
        'record_sale_payment_test'
    );

    IF v_orno !~ '^OR[0-9]{6}$' THEN
        RAISE EXCEPTION 'Unexpected receipt number: %', v_orno;
    END IF;

    SELECT amount INTO v_amount
    FROM public.payment
    WHERE orno = v_orno;

    IF v_amount <> 60 THEN
        RAISE EXCEPTION 'Expected payment amount 60, received %', v_amount;
    END IF;

    BEGIN
        PERFORM public.record_sale_payment(
            'TR999998',
            CURRENT_DATE,
            40.01,
            'record_sale_payment_test'
        );
    EXCEPTION
        WHEN OTHERS THEN
            IF SQLERRM = 'Payment exceeds the outstanding balance.' THEN
                v_blocked := true;
            ELSE
                RAISE;
            END IF;
    END;

    IF NOT v_blocked THEN
        RAISE EXCEPTION 'An overpayment was accepted.';
    END IF;

    v_blocked := false;
    BEGIN
        UPDATE public.salesdetail
        SET is_deleted = true
        WHERE transno = 'TR999998'
          AND prodcode = 'ZZ9003';
    EXCEPTION
        WHEN OTHERS THEN
            IF SQLERRM = 'Sale line item changes cannot reduce the total below payments already recorded.' THEN
                v_blocked := true;
            ELSE
                RAISE;
            END IF;
    END;

    IF NOT v_blocked THEN
        RAISE EXCEPTION 'Sale details were allowed to reduce the total below payments already recorded.';
    END IF;
END;
$$;

ROLLBACK;
