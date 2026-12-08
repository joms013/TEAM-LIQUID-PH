BEGIN;

CREATE SEQUENCE IF NOT EXISTS public.sales_transno_seq
    AS integer
    MINVALUE 1
    MAXVALUE 999999
    START WITH 1;

LOCK TABLE public.sales IN SHARE ROW EXCLUSIVE MODE;

DO $$
DECLARE
    v_max_number integer;
BEGIN
    SELECT MAX(SUBSTRING(transno FROM '^TR([0-9]{6})$')::integer)
    INTO v_max_number
    FROM public.sales;

    PERFORM setval(
        'public.sales_transno_seq'::regclass,
        GREATEST(COALESCE(v_max_number, 0), 1),
        COALESCE(v_max_number, 0) > 0
    );
END
$$;

CREATE OR REPLACE FUNCTION public.next_sales_transno()
RETURNS varchar(8)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT ('TR' || lpad(nextval('public.sales_transno_seq')::text, 6, '0'))::varchar(8)
$$;

REVOKE ALL ON FUNCTION public.next_sales_transno() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.next_sales_transno() TO service_role;

COMMIT;
