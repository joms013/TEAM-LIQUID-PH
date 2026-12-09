# Final database review (S4-DBA-06)

## Result
The database can be rebuilt from the repo's migration files on an empty Supabase project. The rebuild passes the ranked reports test and the final review check.

## How to rebuild
1. Create a new, empty Supabase project. Never put its password in the repo.
2. Apply `db/migrations/*.sql` in `LC_ALL=C` name order. Use `bash db/migrations/run_migrations.sh` (needs `psql`, see `db/README.md`), or paste each file into the SQL Editor one by one, stopping at the first error.
3. Apply `supabase/migrations/*.sql` in name order. These files create the account and permission tables (`account_profiles`, `permission_*`, `user_permissions`). The runner does not apply this folder.
4. Run `db/tests/s4_006_final_review_check.sql`. All rows must show `OK`.
5. Run `db/tests/s4_006_schema_fingerprint.sql` in the new project and in `hope-db`, and compare.

## Problems found and fixed in the rebuild
- `s4_004_ranked_reports.sql` could not run on an empty database: `s4_003_report_queries.sql` already creates `report_top_*` with a different result shape, and `CREATE OR REPLACE` cannot change that. The file now drops the three functions first.
- `report_top_sales` returned `varchar` for a `text` column. The customer name is now cast with `::text`.
- Nobody could have applied the old `s4_004_ranked_reports.sql` through the runner, because it failed on a clean database, so editing it breaks no recorded checksum.

## Live database (hope-db) compared with a clean rebuild
- `hope-db` was missing the Sprint 4 sales migrations (`s4_001_sales_transaction_number`, `s4_002_salesdetail_unitprice`, `s4_003_record_sale_payment`, `s4_004_ranked_reports`, `s4_005_balance_summaries`, `s4_006_sales_soft_delete`). They were applied after this review.
- Object counts after that:

| Object | hope-db | clean rebuild |
|---|---|---|
| columns | 281 | 276 |
| constraints | 73 | 69 |
| functions | 26 | 25 |
| indexes | 66 | 65 |
| triggers | 54 | 54 |
| views | 20 | 20 |

- Triggers and views are identical. The remaining differences are only the objects below.

## Known differences (not created by any migration)
`hope-db` has an unused starter-template table `public.profiles`, the function `handle_new_user()` and the trigger `on_auth_user_created` on `auth.users`. They are harmless and the app does not use them (it uses `account_profiles`). The team decides later whether to remove them.

## Documented exception
The access tables `role`, `module`, `app_right` and `app_user` use `is_deleted` but do not block hard delete, so the account flow can manage them. The final review check skips them on purpose.

## Backup and restore
See `db/BACKUP_RESTORE.md`, `db/backup.sh` and `db/restore.sh`.