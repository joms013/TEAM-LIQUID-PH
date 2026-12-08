"use server";

import { revalidatePath } from "next/cache";
import { getDashboardAccess, hasModuleAccess } from "@/lib/dashboard-access";
import { getSalesPermissions } from "@/lib/sales-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type SaleMutationResult =
  | { success: true; transno: string }
  | { success: false; error: string };

export type SaleStatusMutationResult =
  | { success: true; message: string }
  | { success: false; error: string };

const CUSTOMER_NUMBER = /^C\d{4}$/;
const EMPLOYEE_NUMBER = /^\d{5}$/;
const SALES_DATE = /^\d{4}-\d{2}-\d{2}$/;
const TRANSACTION_NUMBER = /^TR\d{6}$/;

export async function createSaleHeader(
  formData: FormData,
): Promise<SaleMutationResult> {
  const access = await getDashboardAccess();
  if (!hasModuleAccess(access, "sales")) {
    return { success: false, error: "You do not have access to sales." };
  }
  const permissions = await getSalesPermissions(access);
  if (!permissions.has("sale_add")) {
    return {
      success: false,
      error: "You do not have permission to create sales.",
    };
  }

  const custno = String(formData.get("custno") ?? "").trim().toUpperCase();
  const empno = String(formData.get("empno") ?? "").trim();
  const salesdate = String(formData.get("salesdate") ?? "").trim();

  if (!CUSTOMER_NUMBER.test(custno)) {
    return { success: false, error: "Choose a valid customer." };
  }
  if (!EMPLOYEE_NUMBER.test(empno)) {
    return { success: false, error: "Choose a valid salesperson." };
  }
  if (!isValidSalesDate(salesdate)) {
    return { success: false, error: "Enter a valid sale date." };
  }

  const admin = createSupabaseAdminClient();
  const [customerResult, employeeResult] = await Promise.all([
    admin
      .from("customer")
      .select("custno")
      .eq("custno", custno)
      .eq("is_deleted", false)
      .maybeSingle(),
    admin
      .from("employee")
      .select("empno, sepdate")
      .eq("empno", empno)
      .eq("is_deleted", false)
      .maybeSingle(),
  ]);

  if (customerResult.error) {
    return {
      success: false,
      error: "Unable to verify the selected customer.",
    };
  }
  if (!customerResult.data) {
    return {
      success: false,
      error: "The selected customer is inactive or no longer exists.",
    };
  }
  if (employeeResult.error) {
    return {
      success: false,
      error: "Unable to verify the selected salesperson.",
    };
  }
  const today = new Date().toISOString().slice(0, 10);
  if (
    !employeeResult.data ||
    (employeeResult.data.sepdate && employeeResult.data.sepdate <= today)
  ) {
    return {
      success: false,
      error: "The selected salesperson is inactive or no longer exists.",
    };
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { data: transno, error: numberError } = await admin.rpc(
      "next_sales_transno",
    );
    if (numberError || typeof transno !== "string") {
      return {
        success: false,
        error: "Unable to generate a sale transaction number.",
      };
    }

    const { error } = await admin
      .from("sales")
      .insert({ transno, salesdate, custno, empno });

    if (!error) {
      revalidatePath("/dashboard/sales");
      return { success: true, transno };
    }
    if (error.code !== "23505") {
      return { success: false, error: "Unable to create this sale." };
    }
  }

  return {
    success: false,
    error: "A sale was created at the same time. Please submit again.",
  };
}

async function setSaleStatus(
  transno: string,
  isDeleted: boolean,
): Promise<SaleStatusMutationResult> {
  const access = await getDashboardAccess();
  if (!hasModuleAccess(access, "sales")) {
    return { success: false, error: "You do not have access to sales." };
  }
  const permissions = await getSalesPermissions(access);
  if (!permissions.has("sale_delete")) {
    return {
      success: false,
      error: "You do not have permission to change sale status.",
    };
  }
  if (!TRANSACTION_NUMBER.test(transno)) {
    return { success: false, error: "Choose a valid sale." };
  }

  const { data, error } = await createSupabaseAdminClient().rpc(
    "set_sale_status",
    {
      p_transno: transno,
      p_is_deleted: isDeleted,
      p_actor: access.email || access.userId,
    },
  );
  if (error) {
    if (
      error.code === "P0001" &&
      error.message ===
        "Restore the linked customer and employee before restoring this sale."
    ) {
      return { success: false, error: error.message };
    }
    if (
      error.code === "P0001" &&
      error.message.startsWith("Cannot delete sales row")
    ) {
      return {
        success: false,
        error: "This sale has active line items or payments and cannot be deactivated.",
      };
    }
    if (error.code === "P0002") {
      return {
        success: false,
        error: isDeleted
          ? "This sale is already inactive or no longer exists."
          : "This sale is already active or no longer exists.",
      };
    }
    return { success: false, error: "Unable to update this sale's status." };
  }
  if (data !== transno) {
    return {
      success: false,
      error: "The sale status was updated, but the transaction could not be verified.",
    };
  }

  revalidatePath("/dashboard/sales");
  revalidatePath("/dashboard/customer");
  revalidatePath(`/dashboard/sales/${encodeURIComponent(transno)}`);
  return {
    success: true,
    message: isDeleted
      ? `Sale ${transno} moved to inactive.`
      : `Sale ${transno} restored.`,
  };
}

export async function deleteSaleHeader(
  transno: string,
): Promise<SaleStatusMutationResult> {
  return setSaleStatus(transno, true);
}

export async function restoreSaleHeader(
  transno: string,
): Promise<SaleStatusMutationResult> {
  return setSaleStatus(transno, false);
}

function isValidSalesDate(value: string): boolean {
  if (!SALES_DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
