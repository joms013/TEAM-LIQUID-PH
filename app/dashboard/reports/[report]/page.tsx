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

export default async function ReportPage({
  params,
}: {
  params: Promise<{ report: string }>;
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

  const admin = createSupabaseAdminClient();
  let rows: ReportRow[] = [];
  let columns: ReportColumn[] = [];
  let emptyMessage = "No records are available for this report.";

  if (report.slug === "product-master-list") {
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
              Generated {generatedAt} · {rows.length}{" "}
              {rows.length === 1 ? "record" : "records"}
            </p>
          </div>
          <ReportPrintButton />
        </header>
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

function formatSalary(value: number | string | null): string {
  if (value === null) return "Not recorded";
  const salary = Number(value);
  if (!Number.isFinite(salary)) return String(value);
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(salary);
}
