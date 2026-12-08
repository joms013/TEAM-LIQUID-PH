#!/usr/bin/env bash
# Backs up the public schema (tables, data, views, functions, policies) of the Supabase database
# to a timestamped file in db/backups/. Does NOT change the database.
#
# Usage (set the variable in your own shell; never store credentials in files):
#   export SUPABASE_DB_URL='postgresql://postgres.xxxx:PASSWORD@host:5432/postgres'
#   bash db/backup.sh
#
# Needs pg_dump and pg_restore (PostgreSQL client tools) at a version >= the server's.
# Use the session-mode connection string (port 5432), not the transaction pooler (6543).
# The backup contains personal data (birth dates, salaries, emails): never commit or share it.
set -Eeuo pipefail

: "${SUPABASE_DB_URL:?Set SUPABASE_DB_URL in your shell; never store credentials in this file.}"
for cmd in pg_dump pg_restore; do
	command -v "$cmd" >/dev/null 2>&1 || { echo "Error: $cmd is required (install the PostgreSQL client tools)." >&2; exit 1; }
done

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
out_dir="${BACKUP_DIR:-$script_dir/backups}"
mkdir -p "$out_dir"
chmod 700 "$out_dir" 2>/dev/null || true

file="$out_dir/hope_$(date +%Y%m%d_%H%M%S).dump"

echo "Backing up to $file ..."
# Password reset tokens are never backed up.
pg_dump "$SUPABASE_DB_URL" \
	--schema=public --format=custom --no-owner --no-privileges \
	--exclude-table-data=public.password_reset_token \
	--file "$file"

# Prove the file is readable before calling it a backup.
pg_restore --list "$file" >/dev/null
echo "Backup file is readable ($(pg_restore --list "$file" | grep -c 'TABLE DATA') tables with data)."

if command -v sha256sum >/dev/null 2>&1; then
	(cd "$out_dir" && sha256sum "$(basename "$file")" > "$(basename "$file").sha256")
elif command -v shasum >/dev/null 2>&1; then
	(cd "$out_dir" && shasum -a 256 "$(basename "$file")" > "$(basename "$file").sha256")
fi

echo "Done: $file"
echo "Keep it private. It contains personal data."
