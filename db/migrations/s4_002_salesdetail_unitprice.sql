BEGIN;

ALTER TABLE public.salesdetail
    ADD COLUMN IF NOT EXISTS unitprice numeric(10,2);

UPDATE public.salesdetail AS detail
SET unitprice = public.price_as_of_date(detail.prodcode, sale.salesdate)
FROM public.sales AS sale
WHERE sale.transno = detail.transno
  AND detail.unitprice IS NULL
  AND sale.salesdate IS NOT NULL;

ALTER TABLE public.salesdetail
    DROP CONSTRAINT IF EXISTS salesdetail_unitprice_check;

ALTER TABLE public.salesdetail
    ADD CONSTRAINT salesdetail_unitprice_check
    CHECK (unitprice IS NULL OR unitprice > 0) NOT VALID;

ALTER TABLE public.salesdetail
    VALIDATE CONSTRAINT salesdetail_unitprice_check;

CREATE OR REPLACE VIEW public.salesdetail_active AS
SELECT *
FROM public.salesdetail
WHERE NOT is_deleted;

ALTER VIEW public.salesdetail_active SET (security_invoker = true);

COMMENT ON COLUMN public.salesdetail.unitprice IS
    'Unit price snapshot selected from price history as of the sale date.';

COMMIT; 