import { redirect } from "next/navigation";
import {
  DepartmentList,
  type DepartmentRecord,
} from "@/app/dashboard/human_resources/department-list";
import { DashboardSidebar } from "@/app/dashboard/dashboard-sidebar";
import { getHumanResourcesPermissions } from "@/lib/human-resources-permissions";
import { getDashboardAccess, hasModuleAccess } from "@/lib/dashboard-access";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function HumanResourcesPage() {
  const access = await getDashboardAccess();
  if (!hasModuleAccess(access, "human_resources")) redirect("/dashboard");

  const permissions = await getHumanResourcesPermissions(access);
  const canDelete = permissions.has("department_delete");
  let departmentQuery = createSupabaseAdminClient()
    .from("department")
    .select("deptcode, deptname, is_deleted")
    .order("deptcode");
  if (!canDelete) departmentQuery = departmentQuery.eq("is_deleted", false);

  const { data, error } = await departmentQuery;
  if (error) throw new Error(`Unable to load departments: ${error.message}`);

  return (
    <main className="min-h-screen bg-[#f3f6fc] text-[#172a24]">
      <DashboardSidebar
        access={access}
        currentPath="/dashboard/human_resources"
      />
      <DepartmentList
        canAdd={permissions.has("department_add")}
        canEdit={permissions.has("department_edit")}
        canDelete={canDelete}
        departments={(data ?? []) as DepartmentRecord[]}
      />
    </main>
  );
}
