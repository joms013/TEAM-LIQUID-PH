BEGIN;

CREATE SEQUENCE IF NOT EXISTS public.payment_orno_seq
    AS integer
    MINVALUE 1
    MAXVALUE 999999
    START WITH 1;

LOCK TABLE public.payment IN SHARE ROW EXCLUSIVE MODE;

DO $$
DECLARE
    v_max_number integer;
BEGIN
    SELECT MAX(SUBSTRING(orno FROM '^OR([0-9]{6})$')::integer)
    INTO v_max_number
    FROM public.payment;

    PERFORM setval(
        'public.payment_orno_seq'::regclass,
        GREATEST(COALESCE(v_max_number, 0), 1),
        COALESCE(v_max_number, 0) > 0
    );
END
$$;

CREATE OR REPLACE FUNCTION public.record_sale_payment(
    p_transno varchar(8),
    p_paydate date,
    p_amount numeric,
    p_actor text
)
RETURNS varchar(8)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_total numeric;
    v_paid numeric;
    v_balance numeric;
    v_unpriced_count bigint;
    v_orno varchar(8);
BEGIN
    IF p_transno IS NULL OR p_transno !~ '^TR[0-9]{6}$' THEN
        RAISE EXCEPTION 'Choose a valid sale.';
    END IF;

    IF p_paydate IS NULL THEN
        RAISE EXCEPTION 'Enter a valid payment date.';
    END IF;

    IF p_amount IS NULL
       OR p_amount <= 0
       OR p_amount > 99999999.99
       OR p_amount <> round(p_amount, 2) THEN
        RAISE EXCEPTION 'Enter a valid positive payment amount with up to two decimal places.';
    END IF;

    PERFORM 1
    FROM public.sales
    WHERE transno = p_transno
      AND NOT is_deleted
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'This sale is inactive or no longer exists.';
    END IF;

    SELECT
        COUNT(*) FILTER (
            WHERE detail.unitprice IS NULL OR detail.quantity IS NULL
        ),
        COALESCE(SUM(detail.quantity * detail.unitprice), 0)
    INTO v_unpriced_count, v_total
    FROM public.salesdetail AS detail
    WHERE detail.transno = p_transno
      AND NOT detail.is_deleted;

    IF v_unpriced_count > 0 THEN
        RAISE EXCEPTION 'This sale has line items without a unit price.';
    END IF;

    IF v_total <= 0 THEN
        RAISE EXCEPTION 'This sale has no payable line items.';
    END IF;

    SELECT COALESCE(SUM(payment.amount), 0)
    INTO v_paid
    FROM public.payment AS payment
    WHERE payment.transno = p_transno
      AND NOT payment.is_deleted;

    v_balance := v_total - v_paid;
    IF v_balance <= 0 THEN
        RAISE EXCEPTION 'This sale has no outstanding balance.';
    END IF;
    IF p_amount > v_balance THEN
        RAISE EXCEPTION 'Payment exceeds the outstanding balance.';
    END IF;

    PERFORM set_config(
        'app.username',
        LEFT(COALESCE(NULLIF(BTRIM(p_actor), ''), 'service_role'), 50),
        true
    );

    v_orno := ('OR' || LPAD(nextval('public.payment_orno_seq')::text, 6, '0'))::varchar(8);
    INSERT INTO public.payment (orno, paydate, amount, transno)
    VALUES (v_orno, p_paydate, p_amount, p_transno);

    RETURN v_orno;
END;
$$;

REVOKE ALL ON FUNCTION public.record_sale_payment(varchar, date, numeric, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_sale_payment(varchar, date, numeric, text) TO service_role;

CREATE OR REPLACE FUNCTION public.prevent_sale_detail_overpayment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_total numeric;
    v_paid numeric;
    v_unpriced_count bigint;
BEGIN
    IF TG_OP = 'UPDATE' AND NEW.transno <> OLD.transno THEN
        RAISE EXCEPTION 'A sale detail cannot be moved to another transaction.';
    END IF;

    PERFORM 1
    FROM public.sales
    WHERE transno = NEW.transno
      AND NOT is_deleted
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'This sale is inactive or no longer exists.';
    END IF;

    SELECT
        COUNT(*) FILTER (
            WHERE detail.unitprice IS NULL OR detail.quantity IS NULL
        ),
        COALESCE(SUM(detail.quantity * detail.unitprice), 0)
    INTO v_unpriced_count, v_total
    FROM public.salesdetail AS detail
    WHERE detail.transno = NEW.transno
      AND NOT detail.is_deleted;

    IF TG_OP = 'UPDATE' AND NOT OLD.is_deleted THEN
        IF OLD.unitprice IS NULL OR OLD.quantity IS NULL THEN
            v_unpriced_count := v_unpriced_count - 1;
        ELSE
            v_total := v_total - (OLD.quantity * OLD.unitprice);
        END IF;
    END IF;

    IF NOT NEW.is_deleted THEN
        IF NEW.unitprice IS NULL OR NEW.quantity IS NULL THEN
            v_unpriced_count := v_unpriced_count + 1;
        ELSE
            v_total := v_total + (NEW.quantity * NEW.unitprice);
        END IF;
    END IF;

    SELECT COALESCE(SUM(payment.amount), 0)
    INTO v_paid
    FROM public.payment AS payment
    WHERE payment.transno = NEW.transno
      AND NOT payment.is_deleted;

    IF v_paid > 0 AND v_unpriced_count > 0 THEN
        RAISE EXCEPTION 'Cannot change sale line items while a payment exists and a line item has no unit price.';
    END IF;

    IF v_total < v_paid THEN
        RAISE EXCEPTION 'Sale line item changes cannot reduce the total below payments already recorded.';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER salesdetail_prevent_overpayment
BEFORE INSERT OR UPDATE ON public.salesdetail
FOR EACH ROW
EXECUTE FUNCTION public.prevent_sale_detail_overpayment();

REVOKE ALL ON FUNCTION public.prevent_sale_detail_overpayment() FROM PUBLIC;

COMMIT;