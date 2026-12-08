import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { DashboardAccess } from "@/lib/dashboard-access";

export const REPORTS = [
  {
    slug: "product-master-list",
    title: "Product Master List",
    description: "Active product codes, descriptions, and units.",
    permission: "report_product_master_list",
  },
  {
    slug: "active-employees",
    title: "Active Employees",
    description: "Employees who have not yet reached their separation date.",
    permission: "report_active_employees",
  },
  {
    slug: "all-employees",
    title: "All Employees",
    description: "Current and separated employees, excluding archived records.",
    permission: "report_all_employees",
  },
  {
    slug: "employee-job-history",
    title: "Employee Job History",
    description: "Effective dates, job assignments, departments, and salaries.",
    permission: "report_employee_job_history",
  },
  {
    slug: "top-customers",
    title: "Top Customers",
    description: "Rank customers by sales value for a selected period.",
    permission: "report_top_customers",
  },
  {
    slug: "top-products",
    title: "Top Products",
    description: "Rank products by quantity sold for a selected period.",
    permission: "report_top_products",
  },
  {
    slug: "top-sales",
    title: "Top Sales",
    description: "Rank sales transactions by total value for a selected period.",
    permission: "report_top_sales",
  },
] as const;

export type ReportDefinition = (typeof REPORTS)[number];
export type ReportPermissionCode = ReportDefinition["permission"];

function isReportPermissionCode(code: string): code is ReportPermissionCode {
  return REPORTS.some((report) => report.permission === code);
}

export async function getReportsPermissions(
  access: DashboardAccess,
): Promise<Set<ReportPermissionCode>> {
  if (access.role !== "user") {
    return new Set(REPORTS.map((report) => report.permission));
  }

  const admin = createSupabaseAdminClient();
  const reportCodes = REPORTS.map((report) => report.permission);
  const { data: actions, error: actionsError } = await admin
    .from("permission_actions")
    .select("id, code")
    .in("code", reportCodes);

  if (actionsError) {
    throw new Error(`Unable to load report permissions: ${actionsError.message}`);
  }

  const codeById = new Map<number, ReportPermissionCode>();
  for (const action of actions ?? []) {
    if (isReportPermissionCode(action.code)) {
      codeById.set(action.id, action.code);
    }
  }
  if (codeById.size === 0) return new Set();

  const { data: assignedRights, error: rightsError } = await admin
    .from("user_permissions")
    .select("permission_id")
    .eq("user_id", access.userId)
    .in("permission_id", [...codeById.keys()]);

  if (rightsError) {
    throw new Error(`Unable to load report permissions: ${rightsError.message}`);
  }

  return new Set(
    (assignedRights ?? [])
      .map((right) => codeById.get(right.permission_id))
      .filter((code): code is ReportPermissionCode => Boolean(code)),
  );
}
