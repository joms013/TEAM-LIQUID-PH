"use server";

import { revalidatePath } from "next/cache";
import { getDashboardAccess, hasModuleAccess } from "@/lib/dashboard-access";
import {
  getEmployeePermissions,
  type EmployeePermissionCode,
} from "@/lib/human-resources-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type EmployeeMutationResult = { error?: string; success?: string };

type EmployeeFields = {
  firstname: string;
  lastname: string;
  gender: "M" | "F" | null;
  birthdate: string | null;
  hiredate: string | null;
  sepdate: string | null;
};

const employeePath = "/dashboard/human_resources/employees";

async function mayManageEmployee(
  permission: EmployeePermissionCode,
): Promise<boolean> {
  const access = await getDashboardAccess();
  if (!hasModuleAccess(access, "human_resources")) return false;
  const permissions = await getEmployeePermissions(access);
  return permissions.has(permission);
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.valueOf()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function readEmployeeFields(formData: FormData): EmployeeFields | string {
  const firstname = String(formData.get("firstname") ?? "").trim();
  const lastname = String(formData.get("lastname") ?? "").trim();
  const gender = String(formData.get("gender") ?? "");
  const birthdate = String(formData.get("birthdate") ?? "").trim();
  const hiredate = String(formData.get("hiredate") ?? "").trim();
  const sepdate = String(formData.get("sepdate") ?? "").trim();

  if (firstname.length < 1 || firstname.length > 15) {
    return "Enter a first name between 1 and 15 characters.";
  }
  if (lastname.length < 1 || lastname.length > 15) {
    return "Enter a last name between 1 and 15 characters.";
  }
  if (gender !== "" && gender !== "M" && gender !== "F") {
    return "Choose a valid gender.";
  }
  if (birthdate && !isValidDate(birthdate)) {
    return "Enter a valid birth date.";
  }
  if (hiredate && !isValidDate(hiredate)) {
    return "Enter a valid hire date.";
  }
  if (sepdate && !isValidDate(sepdate)) {
    return "Enter a valid separation date.";
  }

  return {
    firstname,
    lastname,
    gender: gender === "" ? null : gender,
    birthdate: birthdate || null,
    hiredate: hiredate || null,
    sepdate: sepdate || null,
  };
}

async function nextEmployeeNumber(): Promise<string | null> {
  const { data, error } = await createSupabaseAdminClient()
    .from("employee")
    .select("empno");
  if (error) {
    throw new Error(`Unable to assign an employee number: ${error.message}`);
  }

  const usedNumbers = new Set((data ?? []).map((employee) => employee.empno));
  let highestNumber = 0;
  for (const employee of data ?? []) {
    if (/^\d{1,5}$/.test(employee.empno)) {
      highestNumber = Math.max(highestNumber, Number(employee.empno));
    }
  }

  for (let number = highestNumber + 1; number <= 99999; number += 1) {
    const candidate = String(number).padStart(5, "0");
    if (!usedNumbers.has(candidate)) return candidate;
  }

  return null;
}

export async function createEmployee(
  formData: FormData,
): Promise<EmployeeMutationResult> {
  if (!(await mayManageEmployee("employee_add"))) {
    return { error: "You do not have permission to add employees." };
  }

  const fields = readEmployeeFields(formData);
  if (typeof fields === "string") return { error: fields };

  const admin = createSupabaseAdminClient();
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const empno = await nextEmployeeNumber();
    if (!empno) return { error: "No employee numbers are available." };

    const { error } = await admin.from("employee").insert({ empno, ...fields });
    if (!error) {
      revalidatePath(employeePath);
      return { success: `Employee ${empno} added.` };
    }
    if (error.code !== "23505") {
      return { error: "Unable to add this employee." };
    }
  }

  return {
    error: "An employee number was assigned at the same time. Please submit again.",
  };
}

export async function updateEmployee(
  empno: string,
  formData: FormData,
): Promise<EmployeeMutationResult> {
  if (!(await mayManageEmployee("employee_edit"))) {
    return { error: "You do not have permission to edit employees." };
  }
  if (!/^[A-Za-z0-9]{1,5}$/.test(empno)) {
    return { error: "Choose a valid employee." };
  }

  const fields = readEmployeeFields(formData);
  if (typeof fields === "string") return { error: fields };

  const { data, error } = await createSupabaseAdminClient()
    .from("employee")
    .update(fields)
    .eq("empno", empno)
    .eq("is_deleted", false)
    .select("empno")
    .maybeSingle();

  if (error) return { error: "Unable to save this employee." };
  if (!data) return { error: "This employee is inactive or no longer exists." };

  revalidatePath(employeePath);
  return { success: "Employee changes saved." };
}

export async function deleteEmployee(
  empno: string,
): Promise<EmployeeMutationResult> {
  if (!(await mayManageEmployee("employee_delete"))) {
    return { error: "You do not have permission to archive employees." };
  }
  if (!/^[A-Za-z0-9]{1,5}$/.test(empno)) {
    return { error: "Choose a valid employee." };
  }

  const { data, error } = await createSupabaseAdminClient()
    .from("employee")
    .update({ is_deleted: true })
    .eq("empno", empno)
    .eq("is_deleted", false)
    .select("empno")
    .maybeSingle();

  if (error) {
    if (error.code === "P0001") {
      return {
        error:
          "This employee has active job-history or sales records and cannot be archived.",
      };
    }
    return { error: "Unable to archive this employee." };
  }
  if (!data) {
    return { error: "This employee is already archived or no longer exists." };
  }

  revalidatePath(employeePath);
  return { success: `Employee ${empno} archived.` };
}

export async function restoreEmployee(
  empno: string,
): Promise<EmployeeMutationResult> {
  if (!(await mayManageEmployee("employee_delete"))) {
    return { error: "You do not have permission to restore employees." };
  }
  if (!/^[A-Za-z0-9]{1,5}$/.test(empno)) {
    return { error: "Choose a valid employee." };
  }

  const { data, error } = await createSupabaseAdminClient()
    .from("employee")
    .update({ is_deleted: false })
    .eq("empno", empno)
    .eq("is_deleted", true)
    .select("empno")
    .maybeSingle();

  if (error) return { error: "Unable to restore this employee." };
  if (!data) {
    return { error: "This employee is already active or no longer exists." };
  }

  revalidatePath(employeePath);
  return { success: `Employee ${empno} restored.` };
}
