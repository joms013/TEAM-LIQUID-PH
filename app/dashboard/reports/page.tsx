import { ArrowLeft, ArrowUpRight, FileText } from "lucide-react";
import { redirect } from "next/navigation";
import { DashboardSidebar } from "@/app/dashboard/dashboard-sidebar";
import { getDashboardAccess, hasModuleAccess } from "@/lib/dashboard-access";
import { getJobHistoryPermissions } from "@/lib/human-resources-permissions";
import { getReportsPermissions, REPORTS } from "@/lib/reports-permissions";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const access = await getDashboardAccess();
  if (!hasModuleAccess(access, "reports")) redirect("/dashboard");

  const [reportPermissions, jobHistoryPermissions] = await Promise.all([
    getReportsPermissions(access),
    getJobHistoryPermissions(access),
  ]);
  const availableReports = REPORTS.filter(
    (report) =>
      reportPermissions.has(report.permission) &&
      (report.slug !== "employee-job-history" ||
        jobHistoryPermissions.has("job_history_view")),
  );

  return (
    <main className="report-root min-h-screen bg-[#f3f6fc] text-[#172a24]">
      <DashboardSidebar access={access} currentPath="/dashboard/reports" />
      <section className="users-main">
        <a
          className="report-no-print mb-7 inline-flex items-center gap-2 text-sm font-semibold text-[#315b48] no-underline hover:underline"
          href="/dashboard"
        >
          <ArrowLeft aria-hidden="true" size={16} />
          All modules
        </a>
        <header className="mb-8">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-[#668171]">
            Reports
          </p>
          <h1 className="font-[Newsreader,Georgia,serif] text-4xl leading-tight text-[#172a24]">
            Reports
          </h1>
          <p className="mt-2 text-sm text-[#69766f]">
            Open a report to review, print, or save it as a PDF.
          </p>
        </header>

        {availableReports.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {availableReports.map((report) => (
              <a
                className="dashboard-module-card group"
                href={`/dashboard/reports/${report.slug}`}
                key={report.slug}
              >
                <span className="dashboard-module-icon">
                  <FileText aria-hidden="true" size={21} />
                </span>
                <span className="mt-5 flex items-start justify-between gap-3">
                  <span>
                    <span className="block font-semibold text-[#172a24]">
                      {report.title}
                    </span>
                    <span className="mt-1 block text-sm leading-6 text-[#69766f]">
                      {report.description}
                    </span>
                  </span>
                  <ArrowUpRight
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-[#668171] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    size={18}
                  />
                </span>
              </a>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#cbd7d0] bg-white px-6 py-10 text-center">
            <h2 className="font-semibold text-[#172a24]">
              No reports assigned
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#69766f]">
              Contact an administrator to request access to the reports you need.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
