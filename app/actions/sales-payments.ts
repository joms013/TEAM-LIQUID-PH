"use server";

import { revalidatePath } from "next/cache";
import { getDashboardAccess, hasModuleAccess } from "@/lib/dashboard-access";
import { getSalesPermissions } from "@/lib/sales-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type SalePaymentMutationResult =
  | { success: true; orno: string }
  | { success: false; error: string };

const TRANSACTION_NUMBER = /^TR\d{6}$/;
const PAYMENT_AMOUNT = /^\d{1,8}(?:\.\d{1,2})?$/;
const PAYMENT_DATE = /^\d{4}-\d{2}-\d{2}$/;
const PAYMENT_ERRORS: Record<string, string> = {
  "Payment exceeds the outstanding balance.":
    "Payment exceeds the current outstanding balance. Refresh and try again.",
  "This sale has no outstanding balance.":
    "This sale has no outstanding balance.",
  "This sale has line items without a unit price.":
    "Add a valid unit price to every line item before recording a payment.",
  "This sale has no payable line items.":
    "Add line items to this sale before recording a payment.",
  "This sale is inactive or no longer exists.":
    "This sale is inactive or no longer exists.",
};

function isValidPaymentDate(value: string): boolean {
  if (!PAYMENT_DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export async function recordSalePayment(
  transno: string,
  formData: FormData,
): Promise<SalePaymentMutationResult> {
  const access = await getDashboardAccess();
  if (!hasModuleAccess(access, "sales")) {
    return {
      success: false,
      error: "You do not have access to sales.",
    };
  }

  const permissions = await getSalesPermissions(access);
  if (!permissions.has("sale_edit")) {
    return {
      success: false,
      error: "You do not have permission to record payments.",
    };
  }

  if (!TRANSACTION_NUMBER.test(transno)) {
    return { success: false, error: "Choose a valid sale." };
  }

  const paydate = String(formData.get("paydate") ?? "").trim();
  const amountValue = String(formData.get("amount") ?? "").trim();
  if (!isValidPaymentDate(paydate)) {
    return { success: false, error: "Enter a valid payment date." };
  }
  if (!PAYMENT_AMOUNT.test(amountValue) || Number(amountValue) <= 0) {
    return {
      success: false,
      error: "Enter an amount greater than zero with up to two decimal places.",
    };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("record_sale_payment", {
    p_transno: transno,
    p_paydate: paydate,
    p_amount: Number(amountValue),
    p_actor: access.email,
  });

  if (error) {
    return {
      success: false,
      error:
        PAYMENT_ERRORS[error.message] ??
        "Unable to record payment. Refresh the page and try again.",
    };
  }
  if (typeof data !== "string" || !/^OR\d{6}$/.test(data)) {
    return {
      success: false,
      error: "The payment was saved, but its receipt number could not be verified.",
    };
  }

  revalidatePath("/dashboard/sales");
  revalidatePath("/dashboard/customer");
  revalidatePath(`/dashboard/sales/${encodeURIComponent(transno)}`);
  return { success: true, orno: data };
}
