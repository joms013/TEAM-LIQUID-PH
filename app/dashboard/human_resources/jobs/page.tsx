import { redirect } from "next/navigation";
import {
  JobList,
  type JobRecord,
} from "@/app/dashboard/human_resources/jobs/job-list";
import { DashboardSidebar } from "@/app/dashboard/dashboard-sidebar";
import { getHumanResourcesPermissions } from "@/lib/human-resources-permissions";
import { getDashboardAccess, hasModuleAccess } from "@/lib/dashboard-access";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function JobsPage() {
  const access = await getDashboardAccess();
  if (!hasModuleAccess(access, "human_resources")) redirect("/dashboard");

  const permissions = await getHumanResourcesPermissions(access);
  const canDelete = permissions.has("job_delete");
  let jobQuery = createSupabaseAdminClient()
    .from("job")
    .select("jobcode, jobdesc, is_deleted")
    .order("jobcode");
  if (!canDelete) jobQuery = jobQuery.eq("is_deleted", false);

  const { data, error } = await jobQuery;
  if (error) throw new Error(`Unable to load jobs: ${error.message}`);

  return (
    <main className="min-h-screen bg-[#f3f6fc] text-[#172a24]">
      <DashboardSidebar
        access={access}
        currentPath="/dashboard/human_resources"
      />
      <JobList
        canAdd={permissions.has("job_add")}
        canEdit={permissions.has("job_edit")}
        canDelete={canDelete}
        jobs={(data ?? []) as JobRecord[]}
      />
    </main>
  );
}
