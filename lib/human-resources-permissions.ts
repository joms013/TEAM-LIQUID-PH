import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { DashboardAccess } from "@/lib/dashboard-access";

const departmentPermissionCodes = [
  "department_add",
  "department_edit",
  "department_delete",
] as const;

export type DepartmentPermissionCode =
  (typeof departmentPermissionCodes)[number];

function isDepartmentPermissionCode(
  code: string,
): code is DepartmentPermissionCode {
  return departmentPermissionCodes.some((permission) => permission === code);
}

export async function getDepartmentPermissions(
  access: DashboardAccess,
): Promise<Set<DepartmentPermissionCode>> {
  if (access.role !== "user") {
    return new Set(departmentPermissionCodes);
  }

  const admin = createSupabaseAdminClient();
  const { data: actions, error: actionsError } = await admin
    .from("permission_actions")
    .select("id, code")
    .in("code", [...departmentPermissionCodes]);

  if (actionsError) {
    throw new Error(
      `Unable to load department permissions: ${actionsError.message}`,
    );
  }

  const codeById = new Map<number, DepartmentPermissionCode>();
  for (const action of actions ?? []) {
    if (isDepartmentPermissionCode(action.code)) {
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
    throw new Error(
      `Unable to load department permissions: ${rightsError.message}`,
    );
  }

  return new Set(
    (assignedRights ?? [])
      .map((right) => codeById.get(right.permission_id))
      .filter(
        (code): code is DepartmentPermissionCode => Boolean(code),
      ),
  );
}
