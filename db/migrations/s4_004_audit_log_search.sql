-- S4-DBA-04: Superadmin audit log search by user, module, action and date range.

-- Module -> tables used by the audit log (audit_log stores the table name only).
create or replace function public.audit_module_tables(p_module text)
returns text[]
language sql
immutable
as $$
    select case lower(trim(p_module))
        when 'customer management' then array['customer']
        when 'product management'  then array['product', 'pricehist']
        when 'human resources'     then array['employee', 'department', 'job', 'jobhistory']
        when 'sales management'    then array['sales', 'salesdetail', 'payment']
        else array[]::text[]   -- unknown module (or Reports): matches nothing
    end;
$$;

-- All filters are optional. p_to is an exclusive upper bound
-- (for an inclusive end date pass end_date + 1 day). Newest first, paged.
create or replace function public.audit_log_search(
    p_user   text        default null,
    p_module text        default null,
    p_action text        default null,
    p_from   timestamptz default null,
    p_to     timestamptz default null,
    p_limit  int         default 50,
    p_offset int         default 0
)
returns setof public.audit_log
language sql
stable
as $$
    select a.*
    from public.audit_log a
    where (p_user   is null or a.action_by = p_user)
      and (p_module is null or a.table_name = any (public.audit_module_tables(p_module)))
      and (p_action is null or a.action = upper(p_action))
      and (p_from   is null or a.action_at >= p_from)
      and (p_to     is null or a.action_at <  p_to)
    order by a.action_at desc, a.audit_id desc
    limit least(greatest(p_limit, 1), 500)
    offset greatest(p_offset, 0);
$$;

-- Indexes: each filter combined with the sort order (newest first).
create index if not exists audit_log_action_at_idx
    on public.audit_log (action_at desc, audit_id desc);
create index if not exists audit_log_user_action_at_idx
    on public.audit_log (action_by, action_at desc, audit_id desc);
create index if not exists audit_log_table_action_at_idx
    on public.audit_log (table_name, action_at desc, audit_id desc);
create index if not exists audit_log_action_type_at_idx
    on public.audit_log (action, action_at desc, audit_id desc);

comment on function public.audit_log_search(text, text, text, timestamptz, timestamptz, int, int) is
    'Filtered audit log search by user, module, action type and date range, newest first.';