import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { DashboardAccess } from "@/lib/dashboard-access";

export type DepartmentPermissionCode =
  | "department_add"
  | "department_edit"
  | "department_delete";
export type JobPermissionCode = "job_add" | "job_edit" | "job_delete";
export type HumanResourcesPermissionCode =
  | DepartmentPermissionCode
  | JobPermissionCode;

const humanResourcesPermissionCodes = [
  "job_add",
  "job_edit",
  "job_delete",
  "department_add",
  "department_edit",
  "department_delete",
] as const satisfies readonly HumanResourcesPermissionCode[];

function isHumanResourcesPermissionCode(
  code: string,
): code is HumanResourcesPermissionCode {
  return humanResourcesPermissionCodes.some((permission) => permission === code);
}

export async function getHumanResourcesPermissions(
  access: DashboardAccess,
): Promise<Set<HumanResourcesPermissionCode>> {
  if (access.role !== "user") {
    return new Set(humanResourcesPermissionCodes);
  }

  const admin = createSupabaseAdminClient();
  const { data: actions, error: actionsError } = await admin
    .from("permission_actions")
    .select("id, code")
    .in("code", [...humanResourcesPermissionCodes]);

  if (actionsError) {
    throw new Error(
      `Unable to load Human Resources permissions: ${actionsError.message}`,
    );
  }

  const codeById = new Map<number, HumanResourcesPermissionCode>();
  for (const action of actions ?? []) {
    if (isHumanResourcesPermissionCode(action.code)) {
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
      `Unable to load Human Resources permissions: ${rightsError.message}`,
    );
  }

  return new Set(
    (assignedRights ?? [])
      .map((right) => codeById.get(right.permission_id))
      .filter(
        (code): code is HumanResourcesPermissionCode => Boolean(code),
      ),
  );
}
