import { ArrowLeft } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { DashboardSidebar } from "@/app/dashboard/dashboard-sidebar";
import {
  ReportTable,
  type ReportColumn,
  type ReportRow,
} from "@/app/dashboard/reports/report-table";
import { ReportPrintButton } from "@/app/dashboard/reports/report-print-button";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getDashboardAccess, hasModuleAccess } from "@/lib/dashboard-access";
import { getJobHistoryPermissions } from "@/lib/human-resources-permissions";
import {
  getReportsPermissions,
  REPORTS,
} from "@/lib/reports-permissions";

export const dynamic = "force-dynamic";

const PRODUCT_COLUMNS: ReportColumn[] = [
  { key: "prodcode", label: "Product code" },
  { key: "description", label: "Description" },
  { key: "unit", label: "Unit" },
];

const EMPLOYEE_COLUMNS: ReportColumn[] = [
  { key: "empno", label: "Employee no." },
  { key: "name", label: "Employee name" },
  { key: "gender", label: "Gender" },
  { key: "hiredate", label: "Hire date" },
  { key: "sepdate", label: "Separation date" },
  { key: "status", label: "Status" },
];

const JOB_HISTORY_COLUMNS: ReportColumn[] = [
  { key: "empno", label: "Employee no." },
  { key: "employeeName", label: "Employee name" },
  { key: "effdate", label: "Effective date" },
  { key: "job", label: "Job" },
  { key: "department", label: "Department" },
  { key: "salary", label: "Salary" },
];

const TOP_CUSTOMER_COLUMNS: ReportColumn[] = [
  { key: "rank", label: "Rank" },
  { key: "customerNumber", label: "Customer no." },
  { key: "customer", label: "Customer" },
  { key: "transactions", label: "Transactions" },
  { key: "salesTotal", label: "Sales total" },
];

const TOP_PRODUCT_COLUMNS: ReportColumn[] = [
  { key: "rank", label: "Rank" },
  { key: "prodcode", label: "Product code" },
  { key: "product", label: "Product" },
  { key: "unit", label: "Unit" },
  { key: "transactions", label: "Transactions" },
  { key: "quantitySold", label: "Quantity sold" },
];

const TOP_SALES_COLUMNS: ReportColumn[] = [
  { key: "rank", label: "Rank" },
  { key: "transno", label: "Transaction" },
  { key: "salesdate", label: "Sale date" },
  { key: "customer", label: "Customer" },
  { key: "salesperson", label: "Salesperson" },
  { key: "salesTotal", label: "Sale total" },
];

export default async function ReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ report: string }>;
  searchParams: Promise<{
    startDate?: string | string[];
    endDate?: string | string[];
    topN?: string | string[];
  }>;
}) {
  const { report: reportSlug } = await params;
  const report = REPORTS.find((item) => item.slug === reportSlug);
  if (!report) notFound();

  const access = await getDashboardAccess();
  if (!hasModuleAccess(access, "reports")) redirect("/dashboard");

  const [reportPermissions, jobHistoryPermissions] = await Promise.all([
    getReportsPermissions(access),
    report.slug === "employee-job-history"
      ? getJobHistoryPermissions(access)
      : Promise.resolve(null),
  ]);
  if (!reportPermissions.has(report.permission)) redirect("/dashboard/reports");
  if (
    report.slug === "employee-job-history" &&
    !jobHistoryPermissions?.has("job_history_view")
  ) {
    redirect("/dashboard/reports");
  }

  const filters = isRankedReport(report.slug)
    ? parseRankedReportFilters(await searchParams)
    : null;
  const admin = createSupabaseAdminClient();
  let rows: ReportRow[] = [];
  let columns: ReportColumn[] = [];
  let emptyMessage = "No records are available for this report.";
  let filterError = filters?.error ?? null;

  if (isRankedReport(report.slug)) {
    if (report.slug === "top-customers") {
      columns = TOP_CUSTOMER_COLUMNS;
      if (filters && !filterError) {
        const { data, error } = await admin.rpc("report_top_customers", {
          p_start_date: filters.startDate,
          p_end_date: filters.endDate,
          p_top_n: filters.topN,
        });
        if (error) {
          throw new Error(`Unable to load top customers report: ${error.message}`);
        }
        rows = getRpcRows(data, "top customers").map(
          (customer, index): ReportRow => ({
            rank: index + 1,
            customerNumber: getRpcString(customer, "custno"),
            customer: getRpcString(customer, "customer_name"),
            transactions: Number(
              getRpcNumber(customer, "transaction_count"),
            ).toLocaleString(),
            salesTotal: formatCurrency(getRpcNumber(customer, "sales_total")),
          }),
        );
      }
      emptyMessage = "No customers have sales in this date range.";
    } else if (report.slug === "top-products") {
      columns = TOP_PRODUCT_COLUMNS;
      if (filters && !filterError) {
        const { data, error } = await admin.rpc("report_top_products", {
          p_start_date: filters.startDate,
          p_end_date: filters.endDate,
          p_top_n: filters.topN,
        });
        if (error) {
          throw new Error(`Unable to load top products report: ${error.message}`);
        }
        rows = getRpcRows(data, "top products").map(
          (product, index): ReportRow => ({
            rank: index + 1,
            prodcode: getRpcString(product, "prodcode"),
            product: getRpcString(product, "description"),
            unit: getRpcNullableString(product, "unit") ?? "Not specified",
            transactions: Number(
              getRpcNumber(product, "transaction_count"),
            ).toLocaleString(),
            quantitySold: formatQuantity(
              getRpcNumber(product, "quantity_sold"),
            ),
          }),
        );
      }
      emptyMessage = "No products have sales in this date range.";
    } else {
      columns = TOP_SALES_COLUMNS;
      if (filters && !filterError) {
        const { data, error } = await admin.rpc("report_top_sales", {
          p_start_date: filters.startDate,
          p_end_date: filters.endDate,
          p_top_n: filters.topN,
        });
        if (error) {
          throw new Error(`Unable to load top sales report: ${error.message}`);
        }
        rows = getRpcRows(data, "top sales").map(
          (sale, index): ReportRow => {
            const custno = getRpcNullableString(sale, "custno") ?? "";
            const customerName =
              getRpcNullableString(sale, "customer_name") ?? "Not assigned";
            const empno = getRpcNullableString(sale, "empno") ?? "";
            const salespersonName =
              getRpcNullableString(sale, "salesperson_name") ?? "";
            return {
              rank: index + 1,
              transno: getRpcString(sale, "transno"),
              salesdate: formatDate(getRpcNullableString(sale, "salesdate")),
              customer:
                [custno, customerName].filter(Boolean).join(" · ") ||
                "Not assigned",
              salesperson:
                [empno, salespersonName].filter(Boolean).join(" · ") ||
                "Not assigned",
              salesTotal: formatCurrency(getRpcNumber(sale, "sales_total")),
            };
          },
        );
      }
      emptyMessage = "No sales transactions are available in this date range.";
    }

    if (filterError) {
      emptyMessage = "Correct the filters to view this report.";
    }
  } else if (report.slug === "product-master-list") {
    const { data, error } = await admin
      .from("product")
      .select("prodcode, description, unit")
      .eq("is_deleted", false)
      .order("prodcode");

    if (error) throw new Error(`Unable to load product report: ${error.message}`);
    columns = PRODUCT_COLUMNS;
    rows = (data ?? []).map(
      (product): ReportRow => ({
        prodcode: product.prodcode,
        description: product.description ?? "Not provided",
        unit: product.unit ?? "Not provided",
      }),
    );
    emptyMessage = "There are no active products to display.";
  } else if (
    report.slug === "active-employees" ||
    report.slug === "all-employees"
  ) {
    const today = new Date().toISOString().slice(0, 10);
    let query = admin
      .from("employee")
      .select("empno, firstname, lastname, gender, hiredate, sepdate")
      .eq("is_deleted", false)
      .order("lastname")
      .order("firstname")
      .order("empno");
    if (report.slug === "active-employees") {
      query = query.or(`sepdate.is.null,sepdate.gt.${today}`);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(`Unable to load employee report: ${error.message}`);
    }

    columns = EMPLOYEE_COLUMNS;
    rows = (data ?? []).map((employee): ReportRow => {
      const status =
        employee.sepdate && employee.sepdate <= today ? "Separated" : "Active";
      return {
        empno: employee.empno,
        name:
          [employee.firstname, employee.lastname].filter(Boolean).join(" ") ||
          "Unnamed employee",
        gender:
          employee.gender === "F"
            ? "Female"
            : employee.gender === "M"
              ? "Male"
              : "Not provided",
        hiredate: formatDate(employee.hiredate),
        sepdate: formatDate(employee.sepdate),
        status,
      };
    });
    emptyMessage =
      report.slug === "active-employees"
        ? "There are no active employees to display."
        : "There are no employees to display.";
  } else {
    const [historyResult, employeeResult] = await Promise.all([
      admin
        .from("jobhistory")
        .select("empno, jobcode, effdate, salary, deptcode")
        .eq("is_deleted", false)
        .order("empno")
        .order("effdate", { ascending: false }),
      admin
        .from("employee")
        .select("empno, firstname, lastname")
        .eq("is_deleted", false),
    ]);

    if (historyResult.error) {
      throw new Error(
        `Unable to load employee job history report: ${historyResult.error.message}`,
      );
    }
    if (employeeResult.error) {
      throw new Error(
        `Unable to load report employees: ${employeeResult.error.message}`,
      );
    }

    const employeeNames = new Map(
      (employeeResult.data ?? []).map((employee) => [
        employee.empno,
        [employee.firstname, employee.lastname].filter(Boolean).join(" ") ||
          "Unnamed employee",
      ]),
    );
    const historyRows = (historyResult.data ?? []).filter((entry) =>
      employeeNames.has(entry.empno),
    );
    const jobCodes = Array.from(new Set(historyRows.map((entry) => entry.jobcode)));
    const departmentCodes = Array.from(
      new Set(
        historyRows
          .map((entry) => entry.deptcode)
          .filter((code): code is string => Boolean(code)),
      ),
    );
    const jobsByCode = new Map<string, string | null>();
    const departmentsByCode = new Map<string, string | null>();

    if (jobCodes.length > 0) {
      const { data, error } = await admin
        .from("job")
        .select("jobcode, jobdesc")
        .in("jobcode", jobCodes);
      if (error) throw new Error(`Unable to load report jobs: ${error.message}`);
      for (const job of data ?? []) jobsByCode.set(job.jobcode, job.jobdesc);
    }

    if (departmentCodes.length > 0) {
      const { data, error } = await admin
        .from("department")
        .select("deptcode, deptname")
        .in("deptcode", departmentCodes);
      if (error) {
        throw new Error(`Unable to load report departments: ${error.message}`);
      }
      for (const department of data ?? []) {
        departmentsByCode.set(department.deptcode, department.deptname);
      }
    }

    const sortedHistoryRows = [...historyRows].sort(
      (first, second) =>
        (employeeNames.get(first.empno) ?? first.empno).localeCompare(
          employeeNames.get(second.empno) ?? second.empno,
        ) || second.effdate.localeCompare(first.effdate),
    );
    columns = JOB_HISTORY_COLUMNS;
    rows = sortedHistoryRows.map((entry): ReportRow => ({
      empno: entry.empno,
      employeeName: employeeNames.get(entry.empno) ?? entry.empno,
      effdate: formatDate(entry.effdate),
      job: [entry.jobcode, jobsByCode.get(entry.jobcode)]
        .filter(Boolean)
        .join(" · "),
      department: entry.deptcode
        ? [
            entry.deptcode,
            departmentsByCode.get(entry.deptcode) ?? null,
          ]
            .filter(Boolean)
            .join(" · ")
        : "Not assigned",
      salary: formatSalary(entry.salary),
    }));
    emptyMessage = "There is no job history to display.";
  }

  const generatedAt = new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date());

  return (
    <main className="report-root min-h-screen bg-[#f3f6fc] text-[#172a24]">
      <DashboardSidebar access={access} currentPath="/dashboard/reports" />
      <section className="users-main report-main">
        <div className="report-no-print">
          <a
            className="mb-7 inline-flex items-center gap-2 text-sm font-semibold text-[#315b48] no-underline hover:underline"
            href="/dashboard/reports"
          >
            <ArrowLeft aria-hidden="true" size={16} />
            All reports
          </a>
        </div>
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-[#668171]">
              Reports
            </p>
            <h1 className="font-[Newsreader,Georgia,serif] text-4xl leading-tight text-[#172a24]">
              {report.title}
            </h1>
            <p className="mt-2 text-sm text-[#69766f]">
              {filters
                ? `For ${formatDate(filters.startDate)} through ${formatDate(filters.endDate)} · Top ${filters.topN} · `
                : ""}
              Generated {generatedAt} · {rows.length}{" "}
              {rows.length === 1 ? "record" : "records"}
            </p>
          </div>
          <ReportPrintButton />
        </header>
        {filters && (
          <form
            action={`/dashboard/reports/${report.slug}`}
            className="report-controls report-no-print"
            method="get"
          >
            <label className="user-field">
              <span>From</span>
              <input
                defaultValue={filters.startDateInput}
                max={filters.endDate}
                name="startDate"
                required
                type="date"
              />
            </label>
            <label className="user-field">
              <span>Through</span>
              <input
                defaultValue={filters.endDateInput}
                min={filters.startDate}
                name="endDate"
                required
                type="date"
              />
            </label>
            <label className="user-field">
              <span>Top N (1–100)</span>
              <input
                defaultValue={filters.topNInput}
                max="100"
                min="1"
                name="topN"
                required
                step="1"
                type="number"
              />
            </label>
            <button className="user-primary-button" type="submit">
              Apply filters
            </button>
          </form>
        )}
        {filterError && (
          <p className="user-form-error mb-4" role="alert">
            {filterError}
          </p>
        )}
        {(report.slug === "top-customers" || report.slug === "top-sales") && (
          <p className="mb-4 text-xs text-[#69766f]">
            Transactions with any line item missing its quantity or unit-price
            snapshot are excluded from sales-value rankings.
          </p>
        )}
        {report.slug === "top-products" && (
          <p className="mb-4 text-xs text-[#69766f]">
            Line items with a missing quantity are excluded from quantity
            rankings.
          </p>
        )}
        {report.slug === "employee-job-history" && (
          <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-[#69766f]">
            Confidential employee compensation information
          </p>
        )}
        <ReportTable
          columns={columns}
          emptyMessage={emptyMessage}
          rows={rows}
        />
        <p className="report-print-footer mt-5 text-xs text-[#69766f]">
          Hope, Inc. ERP · {report.title}
        </p>
      </section>
    </main>
  );
}

type RankedSearchParams = {
  startDate?: string | string[];
  endDate?: string | string[];
  topN?: string | string[];
};

type RankedReportFilters = {
  startDate: string;
  endDate: string;
  topN: number;
  startDateInput: string;
  endDateInput: string;
  topNInput: string;
  error: string | null;
};

function isRankedReport(
  slug: (typeof REPORTS)[number]["slug"],
): slug is "top-customers" | "top-products" | "top-sales" {
  return (
    slug === "top-customers" ||
    slug === "top-products" ||
    slug === "top-sales"
  );
}

function parseRankedReportFilters(
  params: RankedSearchParams,
): RankedReportFilters {
  const today = getTodayInManila();
  const defaultStartDate = `${today.slice(0, 4)}-01-01`;
  const start = readDateFilter(params.startDate, defaultStartDate, "start");
  const end = readDateFilter(params.endDate, today, "end");
  const topNValue =
    params.topN === undefined
      ? "10"
      : typeof params.topN === "string"
        ? params.topN
        : "";
  const parsedTopN = /^\d+$/.test(topNValue) ? Number(topNValue) : NaN;
  const topNError =
    params.topN !== undefined &&
    (typeof params.topN !== "string" ||
      !Number.isInteger(parsedTopN) ||
      parsedTopN < 1 ||
      parsedTopN > 100)
      ? "Top N must be a whole number from 1 to 100."
      : null;
  const rangeError =
    !start.error && !end.error && start.value > end.value
      ? "The start date must be on or before the end date."
      : null;

  return {
    startDate: start.value,
    endDate: end.value,
    topN: Number.isInteger(parsedTopN) && parsedTopN >= 1 && parsedTopN <= 100
      ? parsedTopN
      : 10,
    startDateInput: start.input,
    endDateInput: end.input,
    topNInput: topNValue,
    error: start.error ?? end.error ?? topNError ?? rangeError,
  };
}

function readDateFilter(
  input: string | string[] | undefined,
  defaultValue: string,
  label: "start" | "end",
): { value: string; input: string; error: string | null } {
  if (input === undefined) {
    return { value: defaultValue, input: defaultValue, error: null };
  }
  if (typeof input !== "string" || !isValidDate(input)) {
    return {
      value: defaultValue,
      input: typeof input === "string" ? input : defaultValue,
      error: `Enter a valid ${label} date.`,
    };
  }
  return { value: input, input, error: null };
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function getRpcRows(
  value: unknown,
  reportName: string,
): Record<string, unknown>[] {
  if (!Array.isArray(value) || !value.every(isRecord)) {
    throw new Error(`Unexpected ${reportName} report response.`);
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getRpcString(
  row: Record<string, unknown>,
  key: string,
): string {
  const value = row[key];
  if (typeof value !== "string") {
    throw new Error(`Unexpected report field: ${key}.`);
  }
  return value;
}

function getRpcNullableString(
  row: Record<string, unknown>,
  key: string,
): string | null {
  const value = row[key];
  if (value !== null && typeof value !== "string") {
    throw new Error(`Unexpected report field: ${key}.`);
  }
  return value;
}

function getRpcNumber(
  row: Record<string, unknown>,
  key: string,
): number | string {
  const value = row[key];
  if (typeof value !== "number" && typeof value !== "string") {
    throw new Error(`Unexpected report field: ${key}.`);
  }
  return value;
}

function getTodayInManila(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Manila",
    year: "numeric",
  }).formatToParts(new Date());
  const part = (type: "year" | "month" | "day") =>
    parts.find((value) => value.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function formatDate(value: string | null): string {
  if (!value) return "Not recorded";
  const date = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return new Intl.DateTimeFormat("en-PH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatCurrency(value: number | string | null): string {
  if (value === null) return "Not recorded";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return String(value);
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatQuantity(value: number | string | null): string {
  const quantity = Number(value);
  if (!Number.isFinite(quantity)) return value === null ? "Not recorded" : String(value);
  return new Intl.NumberFormat("en-PH", {
    maximumFractionDigits: 2,
  }).format(quantity);
}

function formatSalary(value: number | string | null): string {
  return formatCurrency(value);
}
