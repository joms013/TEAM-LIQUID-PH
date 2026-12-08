export type ReportRow = Record<string, string | number | null>;

export type ReportColumn = {
  key: string;
  label: string;
};

export function ReportTable({
  columns,
  emptyMessage,
  rows,
}: {
  columns: ReportColumn[];
  emptyMessage: string;
  rows: ReportRow[];
}) {
  return (
    <div className="user-table-shell report-table-shell">
      <table className="report-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={String(row.id ?? index)}>
              {columns.map((column) => (
                <td key={column.key}>{row[column.key] ?? "—"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && (
        <div className="user-empty-state">
          <p className="text-sm text-[#69766f]">{emptyMessage}</p>
        </div>
      )}
    </div>
  );
}
