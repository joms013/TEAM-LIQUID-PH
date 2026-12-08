import { redirect } from "next/navigation";
import {
  JobHistoryList,
  type JobHistoryDepartmentOption,
  type JobHistoryEmployeeOption,
  type JobHistoryJobOption,
  type JobHistoryRecord,
} from "@/app/dashboard/human_resources/job-history/job-history-list";
import { DashboardSidebar } from "@/app/dashboard/dashboard-sidebar";
import { getDashboardAccess, hasModuleAccess } from "@/lib/dashboard-access";
import { getJobHistoryPermissions } from "@/lib/human-resources-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function JobHistoryPage() {
  const access = await getDashboardAccess();
  if (!hasModuleAccess(access, "human_resources")) redirect("/dashboard");

  const permissions = await getJobHistoryPermissions(access);
  if (!permissions.has("job_history_view")) {
    redirect("/dashboard/human_resources");
  }

  const admin = createSupabaseAdminClient();
  const [
    { data: historyRows, error: historyError },
    { data: employeeRows, error: employeeError },
    { data: jobRows, error: jobError },
    { data: departmentRows, error: departmentError },
  ] = await Promise.all([
    admin
      .from("jobhistory")
      .select("empno, jobcode, effdate, salary, deptcode")
      .eq("is_deleted", false)
      .order("effdate", { ascending: false })
      .order("empno"),
    admin
      .from("employee")
      .select("empno, firstname, lastname")
      .eq("is_deleted", false)
      .order("lastname")
      .order("firstname")
      .order("empno"),
    admin
      .from("job")
      .select("jobcode, jobdesc")
      .eq("is_deleted", false)
      .order("jobdesc"),
    admin
      .from("department")
      .select("deptcode, deptname")
      .eq("is_deleted", false)
      .order("deptname"),
  ]);

  if (historyError) {
    throw new Error(`Unable to load job history: ${historyError.message}`);
  }
  if (employeeError) {
    throw new Error(`Unable to load employee options: ${employeeError.message}`);
  }
  if (jobError) {
    throw new Error(`Unable to load job options: ${jobError.message}`);
  }
  if (departmentError) {
    throw new Error(
      `Unable to load department options: ${departmentError.message}`,
    );
  }

  const employeesByNumber = new Map(
    (employeeRows ?? []).map((employee) => [
      employee.empno,
      [employee.firstname, employee.lastname].filter(Boolean).join(" ") ||
        employee.empno,
    ]),
  );
  const jobsByCode = new Map(
    (jobRows ?? []).map((job) => [job.jobcode, job.jobdesc]),
  );
  const departmentsByCode = new Map(
    (departmentRows ?? []).map((department) => [
      department.deptcode,
      department.deptname,
    ]),
  );

  const records: JobHistoryRecord[] = (historyRows ?? []).map((row) => ({
    empno: row.empno,
    employeeName: employeesByNumber.get(row.empno) ?? row.empno,
    jobcode: row.jobcode,
    jobdesc: jobsByCode.get(row.jobcode) ?? null,
    effdate: row.effdate,
    salary: row.salary === null ? null : String(row.salary),
    deptcode: row.deptcode,
    deptname: row.deptcode
      ? departmentsByCode.get(row.deptcode) ?? null
      : null,
  }));
  const employees: JobHistoryEmployeeOption[] = (employeeRows ?? []).map(
    (employee) => ({
      empno: employee.empno,
      name:
        [employee.firstname, employee.lastname].filter(Boolean).join(" ") ||
        employee.empno,
    }),
  );
  const jobs: JobHistoryJobOption[] = (jobRows ?? []).map((job) => ({
    jobcode: job.jobcode,
    jobdesc: job.jobdesc,
  }));
  const departments: JobHistoryDepartmentOption[] = (
    departmentRows ?? []
  ).map((department) => ({
    deptcode: department.deptcode,
    deptname: department.deptname,
  }));

  return (
    <main className="min-h-screen bg-[#f3f6fc] text-[#172a24]">
      <DashboardSidebar
        access={access}
        currentPath="/dashboard/human_resources"
      />
      <JobHistoryList
        canAdd={permissions.has("job_history_add")}
        canEdit={permissions.has("job_history_edit")}
        canDelete={permissions.has("job_history_delete")}
        departments={departments}
        employees={employees}
        jobs={jobs}
        records={records}
      />
    </main>
  );
}
