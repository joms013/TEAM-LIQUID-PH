-- S4-DBA-04: query plans for audit log filters on 30,000 generated rows.
-- Run before and after the migration; compare scan types and execution times.
-- The result lists every plan line. Everything is rolled back at the end.
BEGIN;

SET LOCAL app.username = 'audit_plans_check';

INSERT INTO public.audit_log (table_name, action, record_key, action_by, action_at)
SELECT (ARRAY['customer','product','pricehist','employee','department',
              'job','jobhistory','sales','salesdetail','payment'])[1 + g % 10],
       (ARRAY['ADD','DELETE'])[1 + g % 2],
       'P' || g,
       (ARRAY['alice','bob','carol','dave','erin'])[1 + g % 5],
       now() - (g % 90) * interval '1 day' - (g % 1440) * interval '1 minute'
FROM generate_series(1, 30000) AS g;

ANALYZE public.audit_log;

CREATE TEMP TABLE plan_out (n serial, label text, line text);

DO $$
DECLARE
  r record;
  q record;
BEGIN
  FOR q IN
    SELECT * FROM (VALUES
      ('1 user + date range',
       $q$SELECT * FROM public.audit_log WHERE action_by = 'alice'
          AND action_at >= now() - interval '7 days'
          ORDER BY action_at DESC, audit_id DESC LIMIT 50$q$),
      ('2 module (HR tables) + date range',
       $q$SELECT * FROM public.audit_log
          WHERE table_name = ANY (ARRAY['employee','department','job','jobhistory'])
          AND action_at >= now() - interval '7 days'
          ORDER BY action_at DESC, audit_id DESC LIMIT 50$q$),
      ('3 action + date range',
       $q$SELECT * FROM public.audit_log WHERE action = 'DELETE'
          AND action_at >= now() - interval '7 days'
          ORDER BY action_at DESC, audit_id DESC LIMIT 50$q$),
      ('4 date range only',
       $q$SELECT * FROM public.audit_log
          WHERE action_at >= now() - interval '2 days'
          ORDER BY action_at DESC, audit_id DESC LIMIT 50$q$),
      ('5 all filters',
       $q$SELECT * FROM public.audit_log WHERE action_by = 'bob'
          AND table_name = ANY (ARRAY['customer'])
          AND action = 'ADD' AND action_at >= now() - interval '30 days'
          ORDER BY action_at DESC, audit_id DESC LIMIT 50$q$)
    ) AS t(label, sql_text)
  LOOP
    FOR r IN EXECUTE 'EXPLAIN (ANALYZE, BUFFERS) ' || q.sql_text LOOP
      INSERT INTO plan_out (label, line) VALUES (q.label, r."QUERY PLAN");
    END LOOP;
  END LOOP;
END;
$$;

SELECT label, line FROM plan_out ORDER BY n;

ROLLBACK;