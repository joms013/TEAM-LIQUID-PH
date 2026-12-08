import { notFound, redirect } from "next/navigation";
import {
  EmployeeProfile,
  type EmployeeCurrentJob,
  type EmployeeJobTimelineEntry,
} from "@/app/dashboard/human_resources/employees/employee-profile";
import { DashboardSidebar } from "@/app/dashboard/dashboard-sidebar";
import { getDashboardAccess, hasModuleAccess } from "@/lib/dashboard-access";
import {
  getEmployeePermissions,
  getJobHistoryPermissions,
} from "@/lib/human-resources-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function EmployeeProfilePage({
  params,
}: {
  params: Promise<{ empno: string }>;
}) {
  const { empno } = await params;
  if (!/^[A-Za-z0-9]{1,5}$/.test(empno)) notFound();

  const access = await getDashboardAccess();
  if (!hasModuleAccess(access, "human_resources")) redirect("/dashboard");

  const [employeePermissions, jobHistoryPermissions] = await Promise.all([
    getEmployeePermissions(access),
    getJobHistoryPermissions(access),
  ]);
  const canViewArchived = employeePermissions.has("employee_delete");
  const canViewJobHistory = jobHistoryPermissions.has("job_history_view");
  const admin = createSupabaseAdminClient();
  let employeeQuery = admin
    .from("employee")
    .select(
      "empno, firstname, lastname, gender, birthdate, hiredate, sepdate, is_deleted",
    )
    .eq("empno", empno);
  if (!canViewArchived) employeeQuery = employeeQuery.eq("is_deleted", false);

  const { data: employee, error: employeeError } =
    await employeeQuery.maybeSingle();
  if (employeeError) {
    throw new Error(`Unable to load employee profile: ${employeeError.message}`);
  }
  if (!employee) notFound();

  let currentJobRow: {
    jobdesc: string | null;
    deptcode: string | null;
    deptname: string | null;
    effective_since: string | null;
  } | null = null;
  if (canViewJobHistory) {
    const { data, error } = await admin
      .from("employee_current_job")
      .select("jobdesc, deptcode, deptname, effective_since")
      .eq("empno", empno)
      .maybeSingle();
    if (error) {
      throw new Error(
        `Unable to load current employee assignment: ${error.message}`,
      );
    }
    currentJobRow = data;
  }

  let timeline: EmployeeJobTimelineEntry[] = [];
  if (canViewJobHistory) {
    const { data: historyRows, error: historyError } = await admin
      .from("jobhistory")
      .select("jobcode, effdate, salary, deptcode")
      .eq("empno", empno)
      .eq("is_deleted", false)
      .order("effdate", { ascending: true });

    if (historyError) {
      throw new Error(
        `Unable to load employee job history: ${historyError.message}`,
      );
    }

    const jobCodes = Array.from(
      new Set((historyRows ?? []).map((entry) => entry.jobcode)),
    );
    const departmentCodes = Array.from(
      new Set(
        (historyRows ?? [])
          .map((entry) => entry.deptcode)
          .filter((code): code is string => Boolean(code)),
      ),
    );
    const jobsByCode = new Map<string, string | null>();
    const departmentsByCode = new Map<string, string | null>();

    if (jobCodes.length > 0) {
      const { data: jobs, error: jobsError } = await admin
        .from("job")
        .select("jobcode, jobdesc")
        .in("jobcode", jobCodes);
      if (jobsError) {
        throw new Error(`Unable to load job titles: ${jobsError.message}`);
      }
      for (const job of jobs ?? []) {
        jobsByCode.set(job.jobcode, job.jobdesc);
      }
    }

    if (departmentCodes.length > 0) {
      const { data: departments, error: departmentsError } = await admin
        .from("department")
        .select("deptcode, deptname")
        .in("deptcode", departmentCodes);
      if (departmentsError) {
        throw new Error(
          `Unable to load department names: ${departmentsError.message}`,
        );
      }
      for (const department of departments ?? []) {
        departmentsByCode.set(department.deptcode, department.deptname);
      }
    }

    const today = new Date().toISOString().slice(0, 10);
    const isSeparated =
      employee.sepdate !== null && employee.sepdate <= today;
    timeline = (historyRows ?? []).map((entry) => ({
      jobcode: entry.jobcode,
      jobdesc: jobsByCode.get(entry.jobcode) ?? null,
      deptcode: entry.deptcode,
      deptname: entry.deptcode
        ? departmentsByCode.get(entry.deptcode) ?? null
        : null,
      effdate: entry.effdate,
      salary: entry.salary === null ? null : String(entry.salary),
      status:
        entry.effdate > today
          ? "upcoming"
          : currentJobRow?.effective_since === entry.effdate && !isSeparated
            ? "current"
            : "previous",
    }));
  }

  const today = new Date().toISOString().slice(0, 10);
  const employmentStatus =
    employee.sepdate && employee.sepdate <= today ? "separated" : "current";
  const currentJob: EmployeeCurrentJob | null = currentJobRow
    ? {
        jobdesc: currentJobRow.jobdesc,
        deptname: currentJobRow.deptname,
        deptcode: currentJobRow.deptcode,
        effective_since: currentJobRow.effective_since,
      }
    : null;

  return (
    <main className="min-h-screen bg-[#f3f6fc] text-[#172a24]">
      <DashboardSidebar
        access={access}
        currentPath="/dashboard/human_resources"
      />
      <EmployeeProfile
        canViewBirthdate={
          employeePermissions.has("employee_edit") || canViewArchived
        }
        canViewJobHistory={canViewJobHistory}
        currentJob={currentJob}
        employee={employee}
        employmentStatus={employmentStatus}
        timeline={timeline}
      />
    </main>
  );
}
