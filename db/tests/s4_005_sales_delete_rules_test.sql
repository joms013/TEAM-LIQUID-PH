-- S4-DBA-05: sales with active line details or payments must not be deleted
-- (no orphaned salesdetail / payment rows). Rolled back at the end.
BEGIN;

SET LOCAL app.username = 'sales_delete_rules_test';

-- true = the statement raised an error (blocked), false = it succeeded
CREATE FUNCTION pg_temp.blocked(p_sql text) RETURNS boolean
LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN false;
EXCEPTION WHEN OTHERS THEN
  RETURN true;
END;
$$;

-- Fixtures: four sales (no customer/employee needed, both columns are nullable)
INSERT INTO public.sales (transno, salesdate) VALUES
  ('ZZ900051', current_date),   -- A: one detail only
  ('ZZ900052', current_date),   -- B: one payment only
  ('ZZ900053', current_date),   -- C: detail and payment
  ('ZZ900054', current_date);   -- D: no children

DO $$
DECLARE
  v_prod text;
  n int;
BEGIN
  SELECT prodcode INTO v_prod FROM public.product WHERE NOT is_deleted LIMIT 1;
  IF v_prod IS NULL THEN RAISE EXCEPTION 'SETUP: need at least one product'; END IF;

  INSERT INTO public.salesdetail (transno, prodcode, quantity) VALUES
    ('ZZ900051', v_prod, 1),
    ('ZZ900053', v_prod, 1);

  INSERT INTO public.payment (orno, paydate, amount, transno) VALUES
    ('ZZ900052', current_date, 100, 'ZZ900052'),
    ('ZZ900053', current_date, 100, 'ZZ900053');

  -- 1. hard delete is blocked, even with children
  IF NOT pg_temp.blocked($q$DELETE FROM public.sales WHERE transno = 'ZZ900053'$q$) THEN
    RAISE EXCEPTION 'FAIL 1: hard delete of a sale should be blocked';
  END IF;

  -- 2. sale with an active detail cannot be soft-deleted
  IF NOT pg_temp.blocked($q$UPDATE public.sales SET is_deleted = true WHERE transno = 'ZZ900051'$q$) THEN
    RAISE EXCEPTION 'FAIL 2: sale with an active line detail was soft-deleted';
  END IF;

  -- 3. sale with an active payment cannot be soft-deleted
  IF NOT pg_temp.blocked($q$UPDATE public.sales SET is_deleted = true WHERE transno = 'ZZ900052'$q$) THEN
    RAISE EXCEPTION 'FAIL 3: sale with an active payment was soft-deleted';
  END IF;

  -- 4. sale with both cannot be soft-deleted
  IF NOT pg_temp.blocked($q$UPDATE public.sales SET is_deleted = true WHERE transno = 'ZZ900053'$q$) THEN
    RAISE EXCEPTION 'FAIL 4: sale with detail and payment was soft-deleted';
  END IF;

  -- 5. sale with no children can be soft-deleted
  IF pg_temp.blocked($q$UPDATE public.sales SET is_deleted = true WHERE transno = 'ZZ900054'$q$) THEN
    RAISE EXCEPTION 'FAIL 5: sale without children should soft-delete';
  END IF;

  -- 6. children can be soft-deleted, then the sale can follow
  IF pg_temp.blocked($q$UPDATE public.salesdetail SET is_deleted = true WHERE transno = 'ZZ900051'$q$) THEN
    RAISE EXCEPTION 'FAIL 6a: line detail should soft-delete';
  END IF;
  IF pg_temp.blocked($q$UPDATE public.sales SET is_deleted = true WHERE transno = 'ZZ900051'$q$) THEN
    RAISE EXCEPTION 'FAIL 6b: sale should soft-delete after its detail is deleted';
  END IF;

  IF pg_temp.blocked($q$UPDATE public.payment SET is_deleted = true WHERE transno = 'ZZ900052'$q$) THEN
    RAISE EXCEPTION 'FAIL 6c: payment should soft-delete';
  END IF;
  IF pg_temp.blocked($q$UPDATE public.sales SET is_deleted = true WHERE transno = 'ZZ900052'$q$) THEN
    RAISE EXCEPTION 'FAIL 6d: sale should soft-delete after its payment is deleted';
  END IF;

  -- 7. with detail gone but payment still active, sale C is still protected
  PERFORM pg_temp.blocked($q$UPDATE public.salesdetail SET is_deleted = true WHERE transno = 'ZZ900053'$q$);
  IF NOT pg_temp.blocked($q$UPDATE public.sales SET is_deleted = true WHERE transno = 'ZZ900053'$q$) THEN
    RAISE EXCEPTION 'FAIL 7: sale with an active payment only was soft-deleted';
  END IF;

  -- 8. no orphans anywhere: no deleted sale with an active detail or payment
  SELECT count(*) INTO n
  FROM public.sales s
  WHERE s.is_deleted
    AND (EXISTS (SELECT 1 FROM public.salesdetail d WHERE d.transno = s.transno AND NOT d.is_deleted)
      OR EXISTS (SELECT 1 FROM public.payment p WHERE p.transno = s.transno AND NOT p.is_deleted));
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL 8: % deleted sale(s) still have active details or payments', n; END IF;

  RAISE NOTICE 'PASS: sales delete rules protect details and payments';
END;
$$;

ROLLBACK;