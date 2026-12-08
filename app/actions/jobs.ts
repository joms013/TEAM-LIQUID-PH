"use server";

import { revalidatePath } from "next/cache";
import { getDashboardAccess, hasModuleAccess } from "@/lib/dashboard-access";
import {
  getHumanResourcesPermissions,
  type JobPermissionCode,
} from "@/lib/human-resources-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type JobMutationResult = { error?: string; success?: string };

const jobPath = "/dashboard/human_resources/jobs";

async function mayManageJob(permission: JobPermissionCode): Promise<boolean> {
  const access = await getDashboardAccess();
  if (!hasModuleAccess(access, "human_resources")) return false;
  const permissions = await getHumanResourcesPermissions(access);
  return permissions.has(permission);
}

function readJobCode(formData: FormData): string | null {
  const jobcode = String(formData.get("jobcode") ?? "")
    .trim()
    .toUpperCase();
  return /^[A-Z0-9]{1,4}$/.test(jobcode) ? jobcode : null;
}

function readJobDescription(formData: FormData): string | null {
  const jobdesc = String(formData.get("jobdesc") ?? "").trim();
  return jobdesc.length >= 1 && jobdesc.length <= 20 ? jobdesc : null;
}

export async function createJob(
  formData: FormData,
): Promise<JobMutationResult> {
  if (!(await mayManageJob("job_add"))) {
    return { error: "You do not have permission to add jobs." };
  }

  const jobcode = readJobCode(formData);
  if (!jobcode) {
    return { error: "Enter a job code of 1 to 4 letters or numbers." };
  }
  const jobdesc = readJobDescription(formData);
  if (!jobdesc) {
    return { error: "Enter a job title between 1 and 20 characters." };
  }

  const { error } = await createSupabaseAdminClient()
    .from("job")
    .insert({ jobcode, jobdesc });

  if (error) {
    if (error.code === "23505") {
      return { error: "That job code is already in use." };
    }
    return { error: "Unable to add this job." };
  }

  revalidatePath(jobPath);
  return { success: `Job ${jobcode} added.` };
}

export async function updateJob(
  jobcode: string,
  formData: FormData,
): Promise<JobMutationResult> {
  if (!(await mayManageJob("job_edit"))) {
    return { error: "You do not have permission to edit jobs." };
  }
  if (!/^[A-Za-z0-9]{1,4}$/.test(jobcode)) {
    return { error: "Choose a valid job." };
  }

  const jobdesc = readJobDescription(formData);
  if (!jobdesc) {
    return { error: "Enter a job title between 1 and 20 characters." };
  }

  const { data, error } = await createSupabaseAdminClient()
    .from("job")
    .update({ jobdesc })
    .eq("jobcode", jobcode)
    .eq("is_deleted", false)
    .select("jobcode")
    .maybeSingle();

  if (error) return { error: "Unable to save this job." };
  if (!data) return { error: "This job is inactive or no longer exists." };

  revalidatePath(jobPath);
  return { success: "Job changes saved." };
}

export async function deleteJob(jobcode: string): Promise<JobMutationResult> {
  if (!(await mayManageJob("job_delete"))) {
    return { error: "You do not have permission to delete jobs." };
  }
  if (!/^[A-Za-z0-9]{1,4}$/.test(jobcode)) {
    return { error: "Choose a valid job." };
  }

  const { data, error } = await createSupabaseAdminClient()
    .from("job")
    .update({ is_deleted: true })
    .eq("jobcode", jobcode)
    .eq("is_deleted", false)
    .select("jobcode")
    .maybeSingle();

  if (error) {
    if (error.code === "P0001") {
      return {
        error:
          "This job has active job-history records and cannot be deactivated.",
      };
    }
    return { error: "Unable to delete this job." };
  }
  if (!data) return { error: "This job is inactive or no longer exists." };

  revalidatePath(jobPath);
  return { success: `Job ${jobcode} moved to inactive.` };
}

export async function restoreJob(jobcode: string): Promise<JobMutationResult> {
  if (!(await mayManageJob("job_delete"))) {
    return { error: "You do not have permission to restore jobs." };
  }
  if (!/^[A-Za-z0-9]{1,4}$/.test(jobcode)) {
    return { error: "Choose a valid job." };
  }

  const { data, error } = await createSupabaseAdminClient()
    .from("job")
    .update({ is_deleted: false })
    .eq("jobcode", jobcode)
    .eq("is_deleted", true)
    .select("jobcode")
    .maybeSingle();

  if (error) return { error: "Unable to restore this job." };
  if (!data) return { error: "This job is already active or no longer exists." };

  revalidatePath(jobPath);
  return { success: `Job ${jobcode} restored.` };
}
