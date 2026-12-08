DO $$
DECLARE
    v_unitprice numeric;
    v_before_change numeric;
    v_after_change numeric;
BEGIN
    SELECT unitprice
    INTO v_unitprice
    FROM public.salesdetail
    WHERE transno = 'TR000001'
      AND prodcode = 'AK0002';

    IF v_unitprice IS DISTINCT FROM 8.37::numeric THEN
        RAISE EXCEPTION
            'FAIL: expected TR000001 / AK0002 unit price 8.37, got %',
            v_unitprice;
    END IF;

    v_before_change := public.price_as_of_date('PC0001', '2010-07-11');
    v_after_change := public.price_as_of_date('PC0001', '2010-07-12');
    IF v_before_change IS DISTINCT FROM 499.99::numeric
       OR v_after_change IS DISTINCT FROM 454.54::numeric THEN
        RAISE EXCEPTION
            'FAIL: expected the as-of price to change on 2010-07-12, got % then %',
            v_before_change,
            v_after_change;
    END IF;

    RAISE NOTICE 'PASS: existing sale detail uses its effective historical price';
    RAISE NOTICE 'PASS: price history changes are applied by their effective date';
END
$$;
