import { redirect } from "next/navigation";
import {
  EmployeeList,
  type EmployeeRecord,
} from "@/app/dashboard/human_resources/employees/employee-list";
import { DashboardSidebar } from "@/app/dashboard/dashboard-sidebar";
import { getDashboardAccess, hasModuleAccess } from "@/lib/dashboard-access";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function EmployeesPage() {
  const access = await getDashboardAccess();
  if (!hasModuleAccess(access, "human_resources")) redirect("/dashboard");

  const admin = createSupabaseAdminClient();
  const { data: currentEmployees, error: currentEmployeesError } = await admin
    .from("employee_current_job")
    .select("empno, firstname, lastname, jobcode, jobdesc, deptcode, deptname")
    .order("lastname")
    .order("firstname")
    .order("empno");

  if (currentEmployeesError) {
    throw new Error(
      `Unable to load current employees: ${currentEmployeesError.message}`,
    );
  }

  const employeeNumbers = (currentEmployees ?? []).map(
    (employee) => employee.empno,
  );
  const employeeDetailsByNumber = new Map<
    string,
    { gender: "M" | "F" | null; hiredate: string | null }
  >();

  if (employeeNumbers.length > 0) {
    const { data: employeeDetails, error: employeeDetailsError } = await admin
      .from("employee")
      .select("empno, gender, hiredate")
      .in("empno", employeeNumbers);

    if (employeeDetailsError) {
      throw new Error(
        `Unable to load employee details: ${employeeDetailsError.message}`,
      );
    }

    for (const employee of employeeDetails ?? []) {
      employeeDetailsByNumber.set(employee.empno, {
        gender: employee.gender,
        hiredate: employee.hiredate,
      });
    }
  }

  const employees = (currentEmployees ?? []).map((employee) => ({
    ...employee,
    gender: employeeDetailsByNumber.get(employee.empno)?.gender ?? null,
    hiredate: employeeDetailsByNumber.get(employee.empno)?.hiredate ?? null,
  }));

  return (
    <main className="min-h-screen bg-[#f3f6fc] text-[#172a24]">
      <DashboardSidebar
        access={access}
        currentPath="/dashboard/human_resources"
      />
      <EmployeeList employees={employees as EmployeeRecord[]} />
    </main>
  );
}
