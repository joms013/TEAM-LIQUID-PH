-- S3-DBA-03: link app_user.empno to employee.empno.
-- empno is nullable: system accounts (e.g. superadmins) need no employee record.

alter table public.app_user
    add column if not exists empno varchar;

alter table public.app_user
    drop constraint if exists app_user_empno_fkey;

alter table public.app_user
    add constraint app_user_empno_fkey
    foreign key (empno) references public.employee (empno)
    on update cascade
    on delete restrict
    not valid;

alter table public.app_user
    validate constraint app_user_empno_fkey;

-- one employee, at most one login (many null empno values are allowed)
create unique index if not exists app_user_empno_uniq
    on public.app_user (empno)
    where empno is not null;

comment on column public.app_user.empno is
    'Employee this account belongs to. Null for system accounts with no employee record.';