import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { DashboardAccess } from "@/lib/dashboard-access";

export type SalesPermissionCode =
  | "sale_add"
  | "sale_edit"
  | "sale_delete"
  | "sale_detail_view"
  | "sale_detail_add"
  | "sale_detail_edit"
  | "sale_detail_delete";

const SALES_PERMISSION_CODES: SalesPermissionCode[] = [
  "sale_add",
  "sale_edit",
  "sale_delete",
  "sale_detail_view",
  "sale_detail_add",
  "sale_detail_edit",
  "sale_detail_delete",
];

export async function getSalesPermissions(
  access: DashboardAccess,
): Promise<Set<SalesPermissionCode>> {
  if (access.role !== "user") return new Set(SALES_PERMISSION_CODES);

  const admin = createSupabaseAdminClient();
  const { data: actions, error: actionsError } = await admin
    .from("permission_actions")
    .select("id, code")
    .in("code", SALES_PERMISSION_CODES);

  if (actionsError) {
    throw new Error(`Unable to load sales permissions: ${actionsError.message}`);
  }

  const codeById = new Map(
    (actions ?? []).map((action) => [
      action.id,
      action.code as SalesPermissionCode,
    ]),
  );
  if (codeById.size === 0) return new Set();

  const { data: assignedRights, error: rightsError } = await admin
    .from("user_permissions")
    .select("permission_id")
    .eq("user_id", access.userId)
    .in("permission_id", [...codeById.keys()]);

  if (rightsError) {
    throw new Error(`Unable to load sales permissions: ${rightsError.message}`);
  }

  return new Set(
    (assignedRights ?? [])
      .map((right) => codeById.get(right.permission_id))
      .filter((code): code is SalesPermissionCode => Boolean(code)),
  );
}
