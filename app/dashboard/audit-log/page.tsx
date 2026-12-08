import { redirect } from "next/navigation";
import { DashboardSidebar } from "@/app/dashboard/dashboard-sidebar";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getDashboardAccess } from "@/lib/dashboard-access";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;
const ACTIONS = ["ADD", "EDIT", "DELETE", "RESTORE"] as const;
const MAX_BIGINT = "9223372036854775807";
const FILTER_INPUT_CLASS =
  "w-full rounded-lg border border-[#dce3dc] bg-white px-3 py-2 text-sm text-[#172a24] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#668171]";

type AuditAction = (typeof ACTIONS)[number];
type SearchParams = Record<string, string | string[] | undefined>;

type AuditLogEntry = {
  audit_id: number | string;
  table_name: string;
  action: AuditAction;
  record_key: string | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  action_by: string;
  action_at: string;
};

type AuditFilters = {
  table: string;
  action: string;
  actor: string;
  recordKey: string;
  from: string;
  to: string;
};

function firstValue(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function nextDate(value: string): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

function parseCursor(value: string): string | null {
  if (!/^[1-9]\d{0,18}$/.test(value)) return null;
  if (value.length > MAX_BIGINT.length) return null;
  if (value.length === MAX_BIGINT.length && value > MAX_BIGINT) return null;
  return value;
}

function cursorHref(
  filters: AuditFilters,
  cursorName: "before" | "after",
  cursor: string,
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({
    table: filters.table,
    action: filters.action,
    actor: filters.actor,
    recordKey: filters.recordKey,
    from: filters.from,
    to: filters.to,
  })) {
    if (value) params.set(key, value);
  }
  params.set(cursorName, cursor);
  return `/dashboard/audit-log?${params.toString()}`;
}

function formatActionAt(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

function Snapshot({
  label,
  value,
}: {
  label: string;
  value: Record<string, unknown> | null;
}) {
  return (
    <div className="min-w-0">
      <h3 className="text-xs font-bold uppercase tracking-wide text-[#55657d]">
        {label}
      </h3>
      <pre className="mt-1 max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-[#f7f8f5] p-3 text-xs text-[#172a24]">
        {value === null ? "No snapshot" : JSON.stringify(value, null, 2)}
      </pre>
    </div>
  );
}

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const access = await getDashboardAccess();
  if (access.role !== "superadmin") redirect("/dashboard");

  const params = await searchParams;
  const filters: AuditFilters = {
    table: firstValue(params.table).trim(),
    action: firstValue(params.action).trim().toUpperCase(),
    actor: firstValue(params.actor).trim(),
    recordKey: firstValue(params.recordKey).trim(),
    from: firstValue(params.from).trim(),
    to: firstValue(params.to).trim(),
  };
  const beforeValue = firstValue(params.before);
  const afterValue = firstValue(params.after);
  const before = beforeValue ? parseCursor(beforeValue) : null;
  const after = afterValue ? parseCursor(afterValue) : null;
  const errors: string[] = [];

  if (filters.table.length > 30) errors.push("Table name must be 30 characters or fewer.");
  if (filters.actor.length > 50) errors.push("Actor must be 50 characters or fewer.");
  if (filters.recordKey.length > 60) errors.push("Record key must be 60 characters or fewer.");
  if (
    filters.action &&
    !ACTIONS.some((action) => action === filters.action)
  ) {
    errors.push("Choose a valid audit action.");
  }
  if (filters.from && !isValidDate(filters.from)) {
    errors.push("Enter a valid start date.");
  }
  if (filters.to && !isValidDate(filters.to)) {
    errors.push("Enter a valid end date.");
  }
  if (
    filters.from &&
    filters.to &&
    isValidDate(filters.from) &&
    isValidDate(filters.to) &&
    filters.from > filters.to
  ) {
    errors.push("Start date must be on or before end date.");
  }
  if ((beforeValue && !before) || (afterValue && !after)) {
    errors.push("The audit log page cursor is invalid.");
  }
  if (before && after) errors.push("Choose only one audit log page cursor.");

  let entries: AuditLogEntry[] = [];
  let hasMore = false;
  if (errors.length === 0) {
    const admin = createSupabaseAdminClient();
    let query = admin
      .from("audit_log")
      .select(
        "audit_id, table_name, action, record_key, old_values, new_values, action_by, action_at",
      );

    if (filters.table) query = query.eq("table_name", filters.table);
    if (filters.action) query = query.eq("action", filters.action);
    if (filters.actor) query = query.eq("action_by", filters.actor);
    if (filters.recordKey) query = query.eq("record_key", filters.recordKey);
    if (filters.from) {
      query = query.gte(
        "action_at",
        new Date(`${filters.from}T00:00:00+08:00`).toISOString(),
      );
    }
    if (filters.to) {
      query = query.lt(
        "action_at",
        new Date(`${nextDate(filters.to)}T00:00:00+08:00`).toISOString(),
      );
    }
    if (after) {
      query = query
        .gt("audit_id", after)
        .order("audit_id", { ascending: true });
    } else {
      if (before) query = query.lt("audit_id", before);
      query = query.order("audit_id", { ascending: false });
    }

    const { data, error } = await query.limit(PAGE_SIZE + 1);
    if (error) {
      throw new Error(`Unable to load the audit log: ${error.message}`);
    }
    const result = (data ?? []) as AuditLogEntry[];
    hasMore = result.length > PAGE_SIZE;
    entries = result.slice(0, PAGE_SIZE);
    if (after) entries.reverse();
  }

  const hasOlder = Boolean(entries.length && (after || (!before && hasMore)));
  const hasNewer = Boolean(entries.length && (before || (after && hasMore)));

  return (
    <main className="min-h-screen bg-[#f3f6fc] text-[#172a24]">
      <DashboardSidebar access={access} currentPath="/dashboard/audit-log" />
      <section className="users-main">
        <header className="mb-7">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-[#668171]">
            System administration
          </p>
          <h1 className="font-[Newsreader,Georgia,serif] text-4xl leading-tight text-[#172a24]">
            Audit log
          </h1>
          <p className="mt-2 text-sm text-[#69766f]">
            Read-only history of changes to ERP records. Timestamps are shown in Manila time.
          </p>
        </header>

        <form
          action="/dashboard/audit-log"
          className="mb-5 grid gap-3 rounded-xl border border-[#dce3dc] bg-white p-4 sm:grid-cols-2 xl:grid-cols-3"
          method="get"
        >
          <label className="grid gap-1 text-sm font-medium text-[#55657d]">
            Table name
            <input
              className={FILTER_INPUT_CLASS}
              maxLength={30}
              name="table"
              placeholder="e.g. sales"
              type="text"
              defaultValue={filters.table}
            />
          </label>
          <label className="grid gap-1 text-sm font-medium text-[#55657d]">
            Action
            <select
              className={FILTER_INPUT_CLASS}
              defaultValue={filters.action}
              name="action"
            >
              <option value="">All actions</option>
              {ACTIONS.map((action) => (
                <option key={action} value={action}>
                  {action}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium text-[#55657d]">
            Actor (exact match)
            <input
              className={FILTER_INPUT_CLASS}
              maxLength={50}
              name="actor"
              type="text"
              defaultValue={filters.actor}
            />
          </label>
          <label className="grid gap-1 text-sm font-medium text-[#55657d]">
            Record key (exact match)
            <input
              className={FILTER_INPUT_CLASS}
              maxLength={60}
              name="recordKey"
              type="text"
              defaultValue={filters.recordKey}
            />
          </label>
          <label className="grid gap-1 text-sm font-medium text-[#55657d]">
            From (Manila date)
            <input
              className={FILTER_INPUT_CLASS}
              name="from"
              type="date"
              defaultValue={filters.from}
            />
          </label>
          <label className="grid gap-1 text-sm font-medium text-[#55657d]">
            Through (Manila date)
            <input
              className={FILTER_INPUT_CLASS}
              name="to"
              type="date"
              defaultValue={filters.to}
            />
          </label>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2 xl:col-span-3">
            <button className="user-primary-button" type="submit">
              Apply filters
            </button>
            <a
              className="text-sm font-semibold text-[#315b48] underline underline-offset-4"
              href="/dashboard/audit-log"
            >
              Clear filters
            </a>
          </div>
        </form>

        {errors.length > 0 && (
          <div
            aria-live="assertive"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            role="alert"
          >
            {errors.map((error) => (
              <p key={error}>{error}</p>
            ))}
          </div>
        )}

        <p className="mb-3 text-sm text-[#69766f]" role="status">
          {entries.length
            ? `Showing ${entries.length} audit entr${entries.length === 1 ? "y" : "ies"}.`
            : "No audit entries match these filters."}
        </p>

        <div className="user-table-shell">
          <table className="user-table">
            <thead>
              <tr>
                <th scope="col">ID</th>
                <th scope="col">Date and time</th>
                <th scope="col">Actor</th>
                <th scope="col">Table</th>
                <th scope="col">Action</th>
                <th scope="col">Record key</th>
                <th scope="col">Changes</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={String(entry.audit_id)}>
                  <td className="text-xs text-[#69766f]">{entry.audit_id}</td>
                  <td className="whitespace-nowrap text-sm">
                    {formatActionAt(entry.action_at)}
                  </td>
                  <td className="text-sm">{entry.action_by}</td>
                  <td className="font-medium">{entry.table_name}</td>
                  <td className="font-semibold">{entry.action}</td>
                  <td className="text-sm">{entry.record_key ?? "—"}</td>
                  <td>
                    <details className="min-w-48">
                      <summary className="cursor-pointer text-sm font-semibold text-[#315b48]">
                        View snapshots
                      </summary>
                      <div className="mt-3 grid gap-3 xl:grid-cols-2">
                        <Snapshot label="Before" value={entry.old_values} />
                        <Snapshot label="After" value={entry.new_values} />
                      </div>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {entries.length === 0 && (
            <div className="user-empty-state">
              <h2 className="font-semibold text-[#172a24]">
                No audit entries found
              </h2>
              <p className="mt-1 text-sm text-[#69766f]">
                Change or clear the filters to search the audit history.
              </p>
            </div>
          )}
        </div>

        {entries.length > 0 && (hasNewer || hasOlder) && (
          <nav
            aria-label="Audit log pagination"
            className="mt-5 flex flex-wrap items-center justify-between gap-3"
          >
            {hasNewer ? (
              <a
                className="user-action-button"
                href={cursorHref(filters, "after", String(entries[0].audit_id))}
              >
                Newer entries
              </a>
            ) : (
              <span />
            )}
            <span className="text-xs text-[#69766f]">
              Newest entries first · {PAGE_SIZE} per page
            </span>
            {hasOlder ? (
              <a
                className="user-action-button"
                href={cursorHref(filters, "before", String(entries[entries.length - 1].audit_id))}
              >
                Older entries
              </a>
            ) : (
              <span />
            )}
          </nav>
        )}
      </section>
    </main>
  );
}
