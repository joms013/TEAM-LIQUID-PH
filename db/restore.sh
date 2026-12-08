#!/usr/bin/env bash
# Restores a backup made by db/backup.sh into a TARGET database.
#
# Usage:
#   export TARGET_DB_URL='postgresql://postgres.yyyy:PASSWORD@host:5432/postgres'
#   bash db/restore.sh db/backups/hope_YYYYMMDD_HHMMSS.dump [--clean] [--with-accounts] [--yes]
#
#   --clean          drop existing objects in public first (default: refuse if public has tables)
#   --with-accounts  also restore app_user, user_right and password_reset_token rows.
#                    Only works if the matching Supabase Auth users exist in the target.
#   --yes            skip the typed confirmation (for scripts)
#
# Restore into an EMPTY scratch Supabase project first. It uses TARGET_DB_URL on purpose, not
# SUPABASE_DB_URL, so a restore can never hit production by accident.
set -Eeuo pipefail

usage() { echo "Usage: TARGET_DB_URL=postgresql://... $(basename "$0") BACKUP.dump [--clean] [--with-accounts] [--yes]"; }

dump=""; clean=false; with_accounts=false; assume_yes=false
while (($#)); do
	case "$1" in
		--clean) clean=true ;;
		--with-accounts) with_accounts=true ;;
		--yes) assume_yes=true ;;
		-h|--help) usage; exit 0 ;;
		-*) usage >&2; exit 2 ;;
		*) [[ -z "$dump" ]] && dump="$1" || { usage >&2; exit 2; } ;;
	esac
	shift
done
[[ -n "$dump" && -f "$dump" ]] || { usage >&2; echo "Error: backup file not found." >&2; exit 2; }
: "${TARGET_DB_URL:?Set TARGET_DB_URL to the database you want to restore INTO.}"
if [[ -n "${SUPABASE_DB_URL:-}" && "$TARGET_DB_URL" == "$SUPABASE_DB_URL" && "${ALLOW_PRODUCTION_RESTORE:-}" != yes ]]; then
	echo 'Error: TARGET_DB_URL is the same as SUPABASE_DB_URL. Refusing. Set ALLOW_PRODUCTION_RESTORE=yes only if you mean it.' >&2
	exit 1
fi
for cmd in psql pg_restore; do
	command -v "$cmd" >/dev/null 2>&1 || { echo "Error: $cmd is required." >&2; exit 1; }
done

psql_t() { psql "$TARGET_DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }

# 1. Verify the backup file has not been damaged.
sumfile="$dump.sha256"
if [[ -f "$sumfile" ]]; then
	(cd "$(dirname "$dump")" && { sha256sum -c "$(basename "$sumfile")" 2>/dev/null || shasum -a 256 -c "$(basename "$sumfile")"; }) \
		|| { echo 'Error: checksum does not match the backup file.' >&2; exit 1; }
fi
pg_restore --list "$dump" >/dev/null

# 2. Show the target and ask for confirmation.
target_db="$(psql_t -Atc 'select current_database()')"
echo "Target database: $target_db"
tables="$(psql_t -Atc "select count(*) from information_schema.tables where table_schema='public'")"
if [[ "$tables" != 0 && "$clean" != true ]]; then
	echo "Error: the target already has $tables objects in public. Use an empty database, or pass --clean." >&2
	exit 1
fi
if [[ "$assume_yes" != true ]]; then
	read -r -p "Type the database name ($target_db) to restore into it: " answer
	[[ "$answer" == "$target_db" ]] || { echo 'Cancelled.'; exit 1; }
fi

# 3. Extensions the indexes need (best effort).
psql_t -c "create extension if not exists pg_trgm with schema extensions" \
	|| echo 'Warning: could not create pg_trgm; trigram indexes may fail to restore.' >&2

# 4. Build the restore list. Account rows are skipped unless asked for.
list="$(mktemp)"
trap 'rm -f "$list"' EXIT
pg_restore --list "$dump" > "$list"
if [[ "$with_accounts" != true ]]; then
	grep -v -E ' TABLE DATA public (app_user|user_right|password_reset_token) ' "$list" > "$list.f" || true
	mv "$list.f" "$list"
	echo 'Skipping account rows (app_user, user_right, password_reset_token). Use --with-accounts to include them.'
fi

clean_args=()
[[ "$clean" == true ]] && clean_args=(--clean --if-exists)

# 5. Restore in one transaction: it all succeeds or nothing changes.
echo 'Restoring ...'
pg_restore --use-list="$list" --single-transaction --exit-on-error --no-owner --no-privileges \
	"${clean_args[@]}" --dbname="$TARGET_DB_URL" "$dump"

# 6. Quick sanity counts.
echo 'Restored row counts:'
psql_t -At -c "select 'customer', count(*) from customer
 union all select 'product', count(*) from product
 union all select 'employee', count(*) from employee
 union all select 'jobhistory', count(*) from jobhistory
 union all select 'sales', count(*) from sales
 union all select 'salesdetail', count(*) from salesdetail
 union all select 'app_right', count(*) from app_right
 order by 1"
echo 'Done.'