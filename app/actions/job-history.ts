"use server";

import { revalidatePath } from "next/cache";
import { getDashboardAccess, hasModuleAccess } from "@/lib/dashboard-access";
import {
  getJobHistoryPermissions,
  type JobHistoryPermissionCode,
} from "@/lib/human-resources-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type JobHistoryMutationResult = { error?: string; success?: string };

export type JobHistoryKey = {
  empno: string;
  jobcode: string;
  effdate: string;
};

type JobHistoryFields = {
  jobcode: string;
  effdate: string;
  salary: string;
  deptcode: string | null;
};

const jobHistoryPath = "/dashboard/human_resources/job-history";
const employeePath = "/dashboard/human_resources/employees";

async function mayManageJobHistory(
  permission: JobHistoryPermissionCode,
): Promise<boolean> {
  const access = await getDashboardAccess();
  if (!hasModuleAccess(access, "human_resources")) return false;
  const permissions = await getJobHistoryPermissions(access);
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

function readJobHistoryFields(
  formData: FormData,
): JobHistoryFields | string {
  const jobcode = String(formData.get("jobcode") ?? "").trim();
  const effdate = String(formData.get("effdate") ?? "").trim();
  const salary = String(formData.get("salary") ?? "").trim();
  const deptcode = String(formData.get("deptcode") ?? "").trim();

  if (!/^[A-Za-z0-9]{1,4}$/.test(jobcode)) {
    return "Choose a valid job.";
  }
  if (!isValidDate(effdate)) return "Enter a valid effective date.";
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(salary)) {
    return "Enter a salary from 0 to 99,999,999.99 with up to 2 decimal places.";
  }
  if (deptcode && !/^[A-Za-z0-9]{1,4}$/.test(deptcode)) {
    return "Choose a valid department.";
  }

  return {
    jobcode,
    effdate,
    salary,
    deptcode: deptcode || null,
  };
}

function isValidJobHistoryKey(
  key: JobHistoryKey | null | undefined,
): key is JobHistoryKey {
  return (
    key !== null &&
    typeof key === "object" &&
    typeof key.empno === "string" &&
    /^[A-Za-z0-9]{1,5}$/.test(key.empno) &&
    typeof key.jobcode === "string" &&
    /^[A-Za-z0-9]{1,4}$/.test(key.jobcode) &&
    typeof key.effdate === "string" &&
    isValidDate(key.effdate)
  );
}

async function validateReferences(
  empno: string,
  fields: JobHistoryFields,
): Promise<string | null> {
  const admin = createSupabaseAdminClient();
  const [employeeResult, jobResult] = await Promise.all([
    admin
      .from("employee")
      .select("empno")
      .eq("empno", empno)
      .eq("is_deleted", false)
      .maybeSingle(),
    admin
      .from("job")
      .select("jobcode")
      .eq("jobcode", fields.jobcode)
      .eq("is_deleted", false)
      .maybeSingle(),
  ]);

  if (employeeResult.error) return "Unable to verify the selected employee.";
  if (jobResult.error) return "Unable to verify the selected job.";
  if (!employeeResult.data) return "Choose an active employee.";
  if (!jobResult.data) return "Choose an active job.";

  if (fields.deptcode) {
    const { data, error } = await admin
      .from("department")
      .select("deptcode")
      .eq("deptcode", fields.deptcode)
      .eq("is_deleted", false)
      .maybeSingle();
    if (error) return "Unable to verify the selected department.";
    if (!data) return "Choose an active department.";
  }

  return null;
}

function mutationError(code: string): string {
  if (code === "23505") {
    return "An active job-history entry already exists for this employee on that effective date.";
  }
  if (code === "23503") {
    return "The selected employee, job, or department no longer exists.";
  }
  return "Unable to save this job-history entry.";
}

export async function createJobHistory(
  formData: FormData,
): Promise<JobHistoryMutationResult> {
  if (!(await mayManageJobHistory("job_history_add"))) {
    return { error: "You do not have permission to add job-history entries." };
  }

  const empno = String(formData.get("empno") ?? "").trim();
  if (!/^[A-Za-z0-9]{1,5}$/.test(empno)) {
    return { error: "Choose a valid employee." };
  }

  const fields = readJobHistoryFields(formData);
  if (typeof fields === "string") return { error: fields };

  const referenceError = await validateReferences(empno, fields);
  if (referenceError) return { error: referenceError };

  const { error } = await createSupabaseAdminClient()
    .from("jobhistory")
    .insert({ empno, ...fields });

  if (error) return { error: mutationError(error.code) };

  revalidatePath(jobHistoryPath);
  revalidatePath(employeePath);
  return { success: "Job-history entry added." };
}

export async function updateJobHistory(
  key: JobHistoryKey,
  formData: FormData,
): Promise<JobHistoryMutationResult> {
  if (!(await mayManageJobHistory("job_history_edit"))) {
    return { error: "You do not have permission to edit job-history entries." };
  }
  if (!isValidJobHistoryKey(key)) {
    return { error: "Choose a valid job-history entry." };
  }

  const fields = readJobHistoryFields(formData);
  if (typeof fields === "string") return { error: fields };

  const referenceError = await validateReferences(key.empno, fields);
  if (referenceError) return { error: referenceError };

  const { data, error } = await createSupabaseAdminClient()
    .from("jobhistory")
    .update(fields)
    .eq("empno", key.empno)
    .eq("jobcode", key.jobcode)
    .eq("effdate", key.effdate)
    .eq("is_deleted", false)
    .select("empno")
    .maybeSingle();

  if (error) return { error: mutationError(error.code) };
  if (!data) return { error: "This job-history entry no longer exists." };

  revalidatePath(jobHistoryPath);
  revalidatePath(employeePath);
  return { success: "Job-history entry updated." };
}

export async function deleteJobHistory(
  key: JobHistoryKey,
): Promise<JobHistoryMutationResult> {
  if (!(await mayManageJobHistory("job_history_delete"))) {
    return { error: "You do not have permission to delete job-history entries." };
  }
  if (!isValidJobHistoryKey(key)) {
    return { error: "Choose a valid job-history entry." };
  }

  const { data, error } = await createSupabaseAdminClient()
    .from("jobhistory")
    .update({ is_deleted: true })
    .eq("empno", key.empno)
    .eq("jobcode", key.jobcode)
    .eq("effdate", key.effdate)
    .eq("is_deleted", false)
    .select("empno")
    .maybeSingle();

  if (error) return { error: "Unable to delete this job-history entry." };
  if (!data) return { error: "This job-history entry no longer exists." };

  revalidatePath(jobHistoryPath);
  revalidatePath(employeePath);
  return { success: "Job-history entry deleted." };
}
