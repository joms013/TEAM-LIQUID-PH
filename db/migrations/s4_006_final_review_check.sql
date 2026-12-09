-- S4-DBA-06: final review checks. Read-only. Every row should show status OK.
with checks as (
  select 'tables without RLS' as check_name, count(*) as problems,
         string_agg(c.relname, ', ') as detail
  from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
    and not c.relrowsecurity and c.relname <> 'schema_migrations'
  union all
  select 'tables without primary key', count(*), string_agg(c.relname, ', ')
  from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
    and not exists (select 1 from pg_constraint k where k.conrelid = c.oid and k.contype = 'p')
  union all
  select 'constraints not validated', count(*), string_agg(k.conname, ', ')
  from pg_constraint k
  where k.connamespace = 'public'::regnamespace and not k.convalidated
  union all
  select 'invalid indexes', count(*), string_agg(i.indexrelid::regclass::text, ', ')
  from pg_index i
  join pg_class c on c.oid = i.indrelid
  where c.relnamespace = 'public'::regnamespace and not i.indisvalid
  union all
  select 'views without security_invoker', count(*), string_agg(c.relname, ', ')
  from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind = 'v'
    and coalesce(c.reloptions::text, '') not like '%security_invoker=true%'
  union all
  select 'soft-delete tables without hard-delete block', count(*), string_agg(c.relname, ', ')
  from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
    and c.relname not in ('role', 'module', 'app_right', 'app_user')  -- access tables: documented exception
    and exists (select 1 from pg_attribute a
                where a.attrelid = c.oid and a.attname = 'is_deleted' and not a.attisdropped)
    and not exists (select 1 from pg_trigger t
                    where t.tgrelid = c.oid and not t.tgisinternal and t.tgname like '%\_bd\_block')
  union all
  select 'leftover ZZ test rows',
         (select count(*) from public.employee   where empno    like 'ZZ%')
       + (select count(*) from public.department where deptcode like 'ZZ%')
       + (select count(*) from public.job        where jobcode  like 'ZZ%')
       + (select count(*) from public.customer   where custno   like 'ZZ%')
       + (select count(*) from public.sales      where transno  like 'ZZ%'),
         null
)
select check_name, problems, detail,
       case when problems = 0 then 'OK' else 'CHECK' end as status
from checks
order by status desc, check_name;