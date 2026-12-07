-- S3-DBA-02: an employee cannot have two active job history rows
-- with the same effective date, whatever the job code. Soft-deleted rows
-- are ignored, so a corrected entry can reuse the date of a deleted one.
-- (The primary key is (empno, jobcode, effdate), which alone allows two
-- different jobs on the same date.)

create unique index if not exists jobhistory_empno_effdate_uniq
    on public.jobhistory (empno, effdate)
    where not is_deleted;

comment on index public.jobhistory_empno_effdate_uniq is
    'One active job history row per employee per effective date.';
    