BEGIN;

CREATE OR REPLACE FUNCTION public.set_sale_status(
    p_transno varchar(8),
    p_is_deleted boolean,
    p_actor text
)
RETURNS varchar(8)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_transno varchar(8);
BEGIN
    IF p_transno IS NULL OR p_transno !~ '^TR[0-9]{6}$' THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Choose a valid sale.';
    END IF;
    IF p_is_deleted IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Choose a valid sale status.';
    END IF;

    PERFORM 1
    FROM public.sales AS sale
    WHERE sale.transno = p_transno
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P0002',
            MESSAGE = 'Sale is already inactive or no longer exists.';
    END IF;

    IF NOT p_is_deleted THEN
        PERFORM 1
        FROM public.sales AS sale
        JOIN public.customer AS customer
          ON customer.custno = sale.custno
         AND NOT customer.is_deleted
        JOIN public.employee AS employee
          ON employee.empno = sale.empno
         AND NOT employee.is_deleted
        WHERE sale.transno = p_transno
        FOR UPDATE OF customer, employee;
        IF NOT FOUND THEN
            RAISE EXCEPTION USING
                ERRCODE = 'P0001',
                MESSAGE = 'Restore the linked customer and employee before restoring this sale.';
        END IF;
    END IF;

    PERFORM set_config(
        'app.username',
        LEFT(COALESCE(NULLIF(BTRIM(p_actor), ''), 'service_role'), 32),
        true
    );

    UPDATE public.sales AS sale
    SET is_deleted = p_is_deleted
    WHERE sale.transno = p_transno
      AND sale.is_deleted IS DISTINCT FROM p_is_deleted
    RETURNING sale.transno INTO v_transno;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P0002',
            MESSAGE = CASE
                WHEN p_is_deleted THEN 'Sale is already inactive or no longer exists.'
                ELSE 'Sale is already active or no longer exists.'
            END;
    END IF;

    RETURN v_transno;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_sale_detail_status(
    p_transno varchar(8),
    p_prodcode varchar(6),
    p_is_deleted boolean,
    p_actor text
)
RETURNS varchar(6)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_prodcode varchar(6);
BEGIN
    IF p_transno IS NULL OR p_transno !~ '^TR[0-9]{6}$'
       OR p_prodcode IS NULL OR p_prodcode !~ '^[A-Z]{2}[0-9]{4}$' THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Choose a valid sale detail.';
    END IF;
    IF p_is_deleted IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Choose a valid sale detail status.';
    END IF;

    IF NOT p_is_deleted THEN
        PERFORM 1
        FROM public.sales AS sale
        WHERE sale.transno = p_transno
          AND NOT sale.is_deleted
        FOR UPDATE;
        IF NOT FOUND THEN
            RAISE EXCEPTION USING
                ERRCODE = 'P0001',
                MESSAGE = 'This sale is inactive or no longer exists.';
        END IF;

        PERFORM 1
        FROM public.product AS product
        WHERE product.prodcode = p_prodcode
          AND NOT product.is_deleted
        FOR UPDATE;
        IF NOT FOUND THEN
            RAISE EXCEPTION USING
                ERRCODE = 'P0001',
                MESSAGE = 'The selected product is inactive or no longer exists.';
        END IF;
    END IF;

    PERFORM set_config(
        'app.username',
        LEFT(COALESCE(NULLIF(BTRIM(p_actor), ''), 'service_role'), 32),
        true
    );

    UPDATE public.salesdetail AS detail
    SET is_deleted = p_is_deleted
    WHERE detail.transno = p_transno
      AND detail.prodcode = p_prodcode
      AND detail.is_deleted IS DISTINCT FROM p_is_deleted
    RETURNING detail.prodcode INTO v_prodcode;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P0002',
            MESSAGE = CASE
                WHEN p_is_deleted THEN 'Sale detail is already inactive or no longer exists.'
                ELSE 'Sale detail is already active or no longer exists.'
            END;
    END IF;

    RETURN v_prodcode;
END;
$$;

REVOKE ALL ON FUNCTION public.set_sale_status(varchar, boolean, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_sale_detail_status(varchar, varchar, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_sale_status(varchar, boolean, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.set_sale_detail_status(varchar, varchar, boolean, text) TO service_role;

COMMIT;