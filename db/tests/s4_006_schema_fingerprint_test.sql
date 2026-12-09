-- S4-DBA-06: one hash of the public schema. Same hash in two databases = same structure.
select md5(string_agg(x, '|' order by x)) as schema_hash, count(*) as objects
from (
  select 'col:' || table_name || '.' || column_name || ':' || data_type || ':' || is_nullable as x
  from information_schema.columns where table_schema = 'public'
  union all select 'idx:' || indexname || ':' || indexdef from pg_indexes where schemaname = 'public'
  union all select 'con:' || conrelid::regclass::text || '.' || conname || ':' || pg_get_constraintdef(oid)
            from pg_constraint where connamespace = 'public'::regnamespace
  union all select 'trg:' || tgrelid::regclass::text || '.' || tgname
            from pg_trigger t join pg_class c on c.oid = t.tgrelid
            where not t.tgisinternal and c.relnamespace = 'public'::regnamespace
  union all select 'fn:' || proname || '(' || pg_get_function_identity_arguments(oid) || ')'
            from pg_proc where pronamespace = 'public'::regnamespace
  union all select 'view:' || viewname from pg_views where schemaname = 'public'
) s;