# Backup and restore (S3-DBA-06)

`db/backup.sh` saves the `public` schema (tables, data, views, functions, policies) to a file.
`db/restore.sh` loads that file into another database. Neither changes the database you back up.

## Setup (once)
1. Install the PostgreSQL client tools so `pg_dump`, `pg_restore` and `psql` work in Git Bash.
   Their major version must be the same as or newer than the Supabase server's.
2. In Supabase, click **Connect** and copy the **session-mode** connection string (port 5432).
3. Set it in your own terminal, never in a file:
   `export SUPABASE_DB_URL='postgresql://postgres.xxxx:PASSWORD@host:5432/postgres'`

## Back up
```bash
bash db/backup.sh
```
Creates `db/backups/hope_YYYYMMDD_HHMMSS.dump` and a `.sha256` checksum, and checks that the file
can be read. `db/backups/` is git-ignored.

## Restore (into a scratch database first)
```bash
export TARGET_DB_URL='postgresql://postgres.yyyy:PASSWORD@host:5432/postgres'   # an EMPTY scratch project
bash db/restore.sh db/backups/hope_YYYYMMDD_HHMMSS.dump
```
- It refuses to run if `TARGET_DB_URL` equals `SUPABASE_DB_URL`, if the target already has tables
  (unless you pass `--clean`), or if the checksum does not match.
- It asks you to type the database name before changing anything.
- The restore is one transaction: it fully succeeds or leaves the target unchanged.

Options: `--clean` drops existing objects in `public` first, `--with-accounts` also restores account
rows (see below), `--yes` skips the typed confirmation.

## What is and is not included
| Item | In the backup | Restored by default |
|---|---|---|
| ERP tables, views, functions, policies, indexes, `schema_migrations` | yes | yes |
| `audit_log` history | yes | yes |
| `password_reset_token` rows | no (never) | no |
| `app_user`, `user_right` rows | yes | no |
| Supabase Auth users (`auth.users`) | no (not in `public`) | no |

Account rows are skipped on restore because `app_user.auth_id` points at Supabase Auth users that do
not exist in a new project. After a restore, sign up again and promote your account (see the README).
Use `--with-accounts` only when the target already has the matching Auth users.

## Privacy
Backups contain birth dates, salaries and emails. Under the Data Privacy Act of 2012 (RA 10173) keep
them private: never commit them, never post them in chat, and delete scratch copies when done.

## How to verify a restore
1. Run the counts query below on the source database and note the numbers.
2. Run `bash db/backup.sh`.
3. Create an empty scratch Supabase project and set `TARGET_DB_URL` to its connection string.
4. Run `bash db/restore.sh <the new .dump file>` and type the database name when asked.
5. Run the counts query on the scratch project. The numbers must match.
6. Delete the scratch project when finished.

```sql
select 'customer' t, count(*) from customer
union all select 'product', count(*) from product
union all select 'employee', count(*) from employee
union all select 'jobhistory', count(*) from jobhistory
union all select 'sales', count(*) from sales
union all select 'salesdetail', count(*) from salesdetail
union all select 'audit_log', count(*) from audit_log
order by 1;
```

## Troubleshooting
- `server version mismatch` from `pg_dump`: install a newer PostgreSQL client.
- `pg_dump: command not found`: the client tools are not on your PATH in Git Bash.
- Connection errors: use the session-mode string (port 5432), not the transaction pooler (6543).
- Restore stops on an extension or role error: paste the message to the team DB admin.