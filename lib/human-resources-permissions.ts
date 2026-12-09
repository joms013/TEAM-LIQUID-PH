import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { DashboardAccess } from "@/lib/dashboard-access";

const departmentPermissionCodes = [
  "department_add",
  "department_edit",
  "department_delete",
] as const;
const employeePermissionCodes = [
  "employee_add",
  "employee_edit",
  "employee_delete",
] as const;
const jobHistoryPermissionCodes = [
  "job_history_view",
  "job_history_add",
  "job_history_edit",
  "job_history_delete",
] as const;

export type DepartmentPermissionCode =
  (typeof departmentPermissionCodes)[number];
export type EmployeePermissionCode = (typeof employeePermissionCodes)[number];
export type JobHistoryPermissionCode =
  (typeof jobHistoryPermissionCodes)[number];
type HumanResourcesPermissionCode =
  | DepartmentPermissionCode
  | EmployeePermissionCode
  | JobHistoryPermissionCode;

function isPermissionCode<T extends string>(
  code: string,
  permissions: readonly T[],
): code is T {
  return permissions.some((permission) => permission === code);
}

async function getPermissions<T extends HumanResourcesPermissionCode>(
  access: DashboardAccess,
  permissionCodes: readonly T[],
  resource: "department" | "employee" | "job history",
): Promise<Set<T>> {
  if (access.role !== "user") {
    return new Set(permissionCodes);
  }

  const admin = createSupabaseAdminClient();
  const { data: actions, error: actionsError } = await admin
    .from("permission_actions")
    .select("id, code")
    .in("code", [...permissionCodes]);

  if (actionsError) {
    throw new Error(`Unable to load ${resource} permissions: ${actionsError.message}`);
  }

  const codeById = new Map<number, T>();
  for (const action of actions ?? []) {
    if (isPermissionCode(action.code, permissionCodes)) {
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
    throw new Error(`Unable to load ${resource} permissions: ${rightsError.message}`);
  }

  return new Set(
    (assignedRights ?? [])
      .map((right) => codeById.get(right.permission_id))
      .filter((code): code is T => Boolean(code)),
  );
}

export async function getDepartmentPermissions(
  access: DashboardAccess,
): Promise<Set<DepartmentPermissionCode>> {
  return getPermissions(access, departmentPermissionCodes, "department");
}

export async function getEmployeePermissions(
  access: DashboardAccess,
): Promise<Set<EmployeePermissionCode>> {
  return getPermissions(access, employeePermissionCodes, "employee");
}

export async function getJobHistoryPermissions(
  access: DashboardAccess,
): Promise<Set<JobHistoryPermissionCode>> {
  return getPermissions(access, jobHistoryPermissionCodes, "job history");
}
