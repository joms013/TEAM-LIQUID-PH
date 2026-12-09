import { redirect } from "next/navigation";
import {
  EmployeeList,
  type EmployeeRecord,
} from "@/app/dashboard/human_resources/employees/employee-list";
import { DashboardSidebar } from "@/app/dashboard/dashboard-sidebar";
import { getDashboardAccess, hasModuleAccess } from "@/lib/dashboard-access";
import {
  getEmployeePermissions,
  getJobHistoryPermissions,
} from "@/lib/human-resources-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function EmployeesPage() {
  const access = await getDashboardAccess();
  if (!hasModuleAccess(access, "human_resources")) redirect("/dashboard");

  const [permissions, jobHistoryPermissions] = await Promise.all([
    getEmployeePermissions(access),
    getJobHistoryPermissions(access),
  ]);
  const canDelete = permissions.has("employee_delete");
  const canViewJobHistory = jobHistoryPermissions.has("job_history_view");
  const admin = createSupabaseAdminClient();
  let employeeQuery = admin
    .from("employee")
    .select(
      "empno, firstname, lastname, gender, birthdate, hiredate, sepdate, is_deleted",
    )
    .order("lastname")
    .order("firstname")
    .order("empno");
  if (!canDelete) employeeQuery = employeeQuery.eq("is_deleted", false);

  const { data: employeeRows, error: employeeError } = await employeeQuery;
  if (employeeError) {
    throw new Error(`Unable to load employees: ${employeeError.message}`);
  }

  const employeeNumbers = (employeeRows ?? []).map((employee) => employee.empno);
  const currentJobsByEmployee = new Map<
    string,
    {
      jobcode: string | null;
      jobdesc: string | null;
      deptcode: string | null;
      deptname: string | null;
    }
  >();

  if (canViewJobHistory && employeeNumbers.length > 0) {
    const { data: currentJobs, error: currentJobsError } = await admin
      .from("employee_current_job")
      .select("empno, jobcode, jobdesc, deptcode, deptname")
      .in("empno", employeeNumbers);

    if (currentJobsError) {
      throw new Error(
        `Unable to load current employee assignments: ${currentJobsError.message}`,
      );
    }

    for (const currentJob of currentJobs ?? []) {
      currentJobsByEmployee.set(currentJob.empno, {
        jobcode: currentJob.jobcode,
        jobdesc: currentJob.jobdesc,
        deptcode: currentJob.deptcode,
        deptname: currentJob.deptname,
      });
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const employees: EmployeeRecord[] = (employeeRows ?? []).map((employee) => {
    const currentJob = currentJobsByEmployee.get(employee.empno);
    return {
      ...employee,
      jobcode: currentJob?.jobcode ?? null,
      jobdesc: currentJob?.jobdesc ?? null,
      deptcode: currentJob?.deptcode ?? null,
      deptname: currentJob?.deptname ?? null,
      employmentStatus:
        employee.sepdate && employee.sepdate <= today
          ? "separated"
          : "current",
    };
  });

  return (
    <main className="min-h-screen bg-[#f3f6fc] text-[#172a24]">
      <DashboardSidebar
        access={access}
        currentPath="/dashboard/human_resources"
      />
      <EmployeeList
        canAdd={permissions.has("employee_add")}
        canEdit={permissions.has("employee_edit")}
        canDelete={canDelete}
        canViewJobHistory={canViewJobHistory}
        employees={employees}
      />
    </main>
  );
}
