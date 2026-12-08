-- S4-DBA-01: verify sales_line_amount and sales_total.
-- Run in the Supabase SQL Editor (or psql). Everything is rolled back at the end.
BEGIN;

SET LOCAL app.username = 'sales_totals_test';

INSERT INTO public.employee (empno, lastname, firstname) VALUES ('ZZ911', 'Test', 'Tina');
INSERT INTO public.customer (custno, custname, address, payterm)
VALUES ('ZZ911', 'Totals check', 'Test fixture', 'COD');

INSERT INTO public.product (prodcode, description, unit) VALUES
  ('ZZ9101', 'Priced item',   'ea'),
  ('ZZ9102', 'No price item', 'ea'),
  ('ZZ9103', 'Deleted line',  'ea');

-- ZZ9101 price history: 10.00 from 2030-01-01, 12.50 from 2030-06-01, 99.00 from 2031-01-01 (future)
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES
  ('2030-01-01', 'ZZ9101', 10.00),
  ('2030-06-01', 'ZZ9101', 12.50),
  ('2031-01-01', 'ZZ9101', 99.00),
  ('2030-01-01', 'ZZ9103', 5.00);

INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES
  ('ZZ910001', '2030-03-15', 'ZZ911', 'ZZ911'),   -- priced at 10.00
  ('ZZ910002', '2030-07-01', 'ZZ911', 'ZZ911'),   -- priced at 12.50
  ('ZZ910003', '2030-07-01', 'ZZ911', 'ZZ911');   -- no detail lines

INSERT INTO public.salesdetail (transno, prodcode, quantity) VALUES
  ('ZZ910001', 'ZZ9101', 3),
  ('ZZ910001', 'ZZ9102', 2),      -- product has no price
  ('ZZ910001', 'ZZ9103', 4),      -- will be soft-deleted below
  ('ZZ910002', 'ZZ9101', 2.5);

UPDATE public.salesdetail SET is_deleted = true
WHERE transno = 'ZZ910001' AND prodcode = 'ZZ9103';

DO $$
DECLARE
  v_amount numeric;
  v_count  int;
  r        record;
BEGIN
  -- 1. line amount uses the price in effect on the sales date (3 x 10.00)
  SELECT line_amount INTO v_amount FROM public.sales_line_amount
  WHERE transno = 'ZZ910001' AND prodcode = 'ZZ9101';
  IF v_amount IS DISTINCT FROM 30.00 THEN
    RAISE EXCEPTION 'FAIL: expected line amount 30.00, got %', v_amount;
  END IF;
  RAISE NOTICE 'PASS: line amount uses the price as of the sales date';

  -- 2. a later sale picks up the later price (2.5 x 12.50), not the future 99.00
  SELECT line_amount INTO v_amount FROM public.sales_line_amount
  WHERE transno = 'ZZ910002' AND prodcode = 'ZZ9101';
  IF v_amount IS DISTINCT FROM 31.25 THEN
    RAISE EXCEPTION 'FAIL: expected line amount 31.25, got %', v_amount;
  END IF;
  RAISE NOTICE 'PASS: later sale uses the later price, future price ignored';

  -- 3. a line with no price has NULL amount
  SELECT line_amount INTO v_amount FROM public.sales_line_amount
  WHERE transno = 'ZZ910001' AND prodcode = 'ZZ9102';
  IF v_amount IS NOT NULL THEN
    RAISE EXCEPTION 'FAIL: line without a price should have NULL amount, got %', v_amount;
  END IF;
  RAISE NOTICE 'PASS: line without a price has NULL amount';

  -- 4. soft-deleted lines are excluded
  SELECT count(*) INTO v_count FROM public.sales_line_amount
  WHERE transno = 'ZZ910001' AND prodcode = 'ZZ9103';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FAIL: soft-deleted line appears in sales_line_amount';
  END IF;
  RAISE NOTICE 'PASS: soft-deleted line is excluded';

  -- 5. sale total: 30.00 from the priced line; unpriced line counted, deleted line ignored
  SELECT * INTO r FROM public.sales_total WHERE transno = 'ZZ910001';
  IF r.total_amount <> 30.00 OR r.line_count <> 2
     OR r.total_quantity <> 5 OR r.lines_without_price <> 1 THEN
    RAISE EXCEPTION 'FAIL: bad total for ZZ910001: amount %, lines %, qty %, unpriced %',
      r.total_amount, r.line_count, r.total_quantity, r.lines_without_price;
  END IF;
  RAISE NOTICE 'PASS: sale total sums priced lines and flags unpriced lines';

  -- 6. a sale with no lines still appears, with total 0
  SELECT * INTO r FROM public.sales_total WHERE transno = 'ZZ910003';
  IF NOT FOUND OR r.total_amount <> 0 OR r.line_count <> 0 THEN
    RAISE EXCEPTION 'FAIL: sale with no lines should show total 0';
  END IF;
  RAISE NOTICE 'PASS: sale with no lines shows total 0';

  -- 7. soft-deleted sales are excluded
  UPDATE public.sales SET is_deleted = true WHERE transno = 'ZZ910003';
  SELECT count(*) INTO v_count FROM public.sales_total WHERE transno = 'ZZ910003';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FAIL: soft-deleted sale appears in sales_total';
  END IF;
  RAISE NOTICE 'PASS: soft-deleted sale is excluded';
END;
$$;

ROLLBACK;  