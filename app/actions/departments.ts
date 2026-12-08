"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getDashboardAccess, hasModuleAccess } from "@/lib/dashboard-access";
import {
  getHumanResourcesPermissions,
  type DepartmentPermissionCode,
} from "@/lib/human-resources-permissions";

export type DepartmentMutationResult = { error?: string; success?: string };

const departmentPath = "/dashboard/human_resources";

async function mayManageDepartment(
  permission: DepartmentPermissionCode,
): Promise<boolean> {
  const access = await getDashboardAccess();
  if (!hasModuleAccess(access, "human_resources")) return false;
  const permissions = await getHumanResourcesPermissions(access);
  return permissions.has(permission);
}

function readDepartmentCode(formData: FormData): string | null {
  const deptcode = String(formData.get("deptcode") ?? "")
    .trim()
    .toUpperCase();
  return /^[A-Z0-9]{1,3}$/.test(deptcode) ? deptcode : null;
}

function readDepartmentName(formData: FormData): string | null {
  const deptname = String(formData.get("deptname") ?? "").trim();
  return deptname.length >= 1 && deptname.length <= 20 ? deptname : null;
}

export async function createDepartment(
  formData: FormData,
): Promise<DepartmentMutationResult> {
  if (!(await mayManageDepartment("department_add"))) {
    return { error: "You do not have permission to add departments." };
  }

  const deptcode = readDepartmentCode(formData);
  if (!deptcode) {
    return { error: "Enter a department code of 1 to 3 letters or numbers." };
  }
  const deptname = readDepartmentName(formData);
  if (!deptname) {
    return { error: "Enter a department name between 1 and 20 characters." };
  }

  const { error } = await createSupabaseAdminClient()
    .from("department")
    .insert({ deptcode, deptname });

  if (error) {
    if (error.code === "23505") {
      return { error: "That department code is already in use." };
    }
    return { error: "Unable to add this department." };
  }

  revalidatePath(departmentPath);
  return { success: `Department ${deptcode} added.` };
}

export async function updateDepartment(
  deptcode: string,
  formData: FormData,
): Promise<DepartmentMutationResult> {
  if (!(await mayManageDepartment("department_edit"))) {
    return { error: "You do not have permission to edit departments." };
  }
  if (!/^[A-Za-z0-9]{1,3}$/.test(deptcode)) {
    return { error: "Choose a valid department." };
  }

  const deptname = readDepartmentName(formData);
  if (!deptname) {
    return { error: "Enter a department name between 1 and 20 characters." };
  }

  const { data, error } = await createSupabaseAdminClient()
    .from("department")
    .update({ deptname })
    .eq("deptcode", deptcode)
    .eq("is_deleted", false)
    .select("deptcode")
    .maybeSingle();

  if (error) return { error: "Unable to save this department." };
  if (!data) return { error: "This department is inactive or no longer exists." };

  revalidatePath(departmentPath);
  return { success: "Department changes saved." };
}

export async function deleteDepartment(
  deptcode: string,
): Promise<DepartmentMutationResult> {
  if (!(await mayManageDepartment("department_delete"))) {
    return { error: "You do not have permission to delete departments." };
  }
  if (!/^[A-Za-z0-9]{1,3}$/.test(deptcode)) {
    return { error: "Choose a valid department." };
  }

  const { data, error } = await createSupabaseAdminClient()
    .from("department")
    .update({ is_deleted: true })
    .eq("deptcode", deptcode)
    .eq("is_deleted", false)
    .select("deptcode")
    .maybeSingle();

  if (error) {
    if (error.code === "P0001") {
      return {
        error:
          "This department has active job-history records and cannot be deactivated.",
      };
    }
    return { error: "Unable to delete this department." };
  }
  if (!data) return { error: "This department is inactive or no longer exists." };

  revalidatePath(departmentPath);
  return { success: `Department ${deptcode} moved to inactive.` };
}

export async function restoreDepartment(
  deptcode: string,
): Promise<DepartmentMutationResult> {
  if (!(await mayManageDepartment("department_delete"))) {
    return { error: "You do not have permission to restore departments." };
  }
  if (!/^[A-Za-z0-9]{1,3}$/.test(deptcode)) {
    return { error: "Choose a valid department." };
  }

  const { data, error } = await createSupabaseAdminClient()
    .from("department")
    .update({ is_deleted: false })
    .eq("deptcode", deptcode)
    .eq("is_deleted", true)
    .select("deptcode")
    .maybeSingle();

  if (error) return { error: "Unable to restore this department." };
  if (!data) return { error: "This department is already active or no longer exists." };

  revalidatePath(departmentPath);
  return { success: `Department ${deptcode} restored.` };
}
