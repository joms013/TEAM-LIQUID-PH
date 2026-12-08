"use server";

import { revalidatePath } from "next/cache";
import {
  getDashboardAccess,
  hasModuleAccess,
} from "@/lib/dashboard-access";
import {
  getSalesPermissions,
  type SalesPermissionCode,
} from "@/lib/sales-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type SaleDetailMutationResult =
  | { success: true }
  | { success: false; error: string };

type SaleDetailFields = {
  prodcode: string;
  quantity: number;
};

type SaleUnitPriceResult =
  | { success: true; unitprice: number }
  | { success: true; unitprice: null }
  | { success: false; error: string };

const TRANSACTION_NUMBER = /^TR\d{6}$/;
const PRODUCT_CODE = /^[A-Z]{2}\d{4}$/;
const QUANTITY = /^\d{1,8}(?:\.\d{1,2})?$/;
const PAYMENT_BALANCE_ERROR =
  "Sale line item changes cannot reduce the total below payments already recorded.";

function getSaleDetailError(message: string, fallback: string): string {
  return message === PAYMENT_BALANCE_ERROR ? message : fallback;
}

async function mayManageSaleDetail(
  permission: SalesPermissionCode,
): Promise<boolean> {
  const access = await getDashboardAccess();
  if (!hasModuleAccess(access, "sales")) return false;
  const permissions = await getSalesPermissions(access);
  return permissions.has(permission);
}

function readSaleDetailFields(formData: FormData): SaleDetailFields | string {
  const prodcode = String(formData.get("prodcode") ?? "").trim().toUpperCase();
  const quantityValue = String(formData.get("quantity") ?? "").trim();

  if (!PRODUCT_CODE.test(prodcode)) return "Choose a valid product.";
  if (!QUANTITY.test(quantityValue) || Number(quantityValue) <= 0) {
    return "Enter a quantity greater than zero with up to two decimal places.";
  }

  return { prodcode, quantity: Number(quantityValue) };
}

async function getUnitPriceForSale(
  transno: string,
  prodcode: string,
): Promise<SaleUnitPriceResult> {
  const admin = createSupabaseAdminClient();
  const { data: sale, error: saleError } = await admin
    .from("sales")
    .select("salesdate")
    .eq("transno", transno)
    .eq("is_deleted", false)
    .maybeSingle();

  if (saleError) {
    return { success: false, error: "Unable to verify this sale." };
  }
  if (!sale) {
    return { success: false, error: "This sale is inactive or no longer exists." };
  }

  const { data: product, error: productError } = await admin
    .from("product")
    .select("prodcode")
    .eq("prodcode", prodcode)
    .eq("is_deleted", false)
    .maybeSingle();

  if (productError) {
    return { success: false, error: "Unable to verify the selected product." };
  }
  if (!product) {
    return {
      success: false,
      error: "The selected product is inactive or no longer exists.",
    };
  }
  if (!sale.salesdate) return { success: true, unitprice: null };

  const { data, error } = await admin.rpc("price_as_of_date", {
    p_prodcode: prodcode,
    p_as_of_date: sale.salesdate,
  });
  if (error) {
    return { success: false, error: "Unable to load the product price." };
  }
  if (data === null) return { success: true, unitprice: null };

  const unitprice = Number(data);
  if (!Number.isFinite(unitprice) || unitprice <= 0) {
    return { success: false, error: "The historical product price is invalid." };
  }

  return { success: true, unitprice };
}

function revalidateSale(transno: string) {
  revalidatePath("/dashboard/sales");
  revalidatePath(`/dashboard/sales/${encodeURIComponent(transno)}`);
}

export async function createSaleDetail(
  transno: string,
  formData: FormData,
): Promise<SaleDetailMutationResult> {
  if (!(await mayManageSaleDetail("sale_detail_add"))) {
    return {
      success: false,
      error: "You do not have permission to add sale details.",
    };
  }
  if (!TRANSACTION_NUMBER.test(transno)) {
    return { success: false, error: "Choose a valid sale." };
  }

  const fields = readSaleDetailFields(formData);
  if (typeof fields === "string") return { success: false, error: fields };

  const price = await getUnitPriceForSale(transno, fields.prodcode);
  if (!price.success) return price;
  if (price.unitprice === null) {
    return {
      success: false,
      error: "No price history exists for this product on the sale date.",
    };
  }

  const admin = createSupabaseAdminClient();
  const { data: existing, error: existingError } = await admin
    .from("salesdetail")
    .select("is_deleted")
    .eq("transno", transno)
    .eq("prodcode", fields.prodcode)
    .maybeSingle();

  if (existingError) {
    return { success: false, error: "Unable to check existing sale details." };
  }
  if (existing && !existing.is_deleted) {
    return {
      success: false,
      error: "This product is already on the sale. Edit its quantity instead.",
    };
  }

  const values = { ...fields, unitprice: price.unitprice };
  const { error } = existing
    ? await admin
        .from("salesdetail")
        .update({ ...values, is_deleted: false })
        .eq("transno", transno)
        .eq("prodcode", fields.prodcode)
        .eq("is_deleted", true)
    : await admin
        .from("salesdetail")
        .insert({ transno, ...values });

  if (error) {
    if (error.code === "23505") {
      return {
        success: false,
        error: "This product is already on the sale. Edit its quantity instead.",
      };
    }
    return {
      success: false,
      error: getSaleDetailError(error.message, "Unable to add this sale detail."),
    };
  }

  revalidateSale(transno);
  return { success: true };
}

export async function updateSaleDetail(
  transno: string,
  originalProdcode: string,
  formData: FormData,
): Promise<SaleDetailMutationResult> {
  if (!(await mayManageSaleDetail("sale_detail_edit"))) {
    return {
      success: false,
      error: "You do not have permission to edit sale details.",
    };
  }
  if (
    !TRANSACTION_NUMBER.test(transno) ||
    !PRODUCT_CODE.test(originalProdcode)
  ) {
    return { success: false, error: "Choose a valid sale detail." };
  }

  const fields = readSaleDetailFields(formData);
  if (typeof fields === "string") return { success: false, error: fields };

  const admin = createSupabaseAdminClient();
  const { data: existing, error: existingError } = await admin
    .from("salesdetail")
    .select("unitprice")
    .eq("transno", transno)
    .eq("prodcode", originalProdcode)
    .eq("is_deleted", false)
    .maybeSingle();

  if (existingError) {
    return { success: false, error: "Unable to load this sale detail." };
  }
  if (!existing) {
    return {
      success: false,
      error: "This sale detail is inactive or no longer exists.",
    };
  }

  const storedUnitPrice =
    existing.unitprice === null ? null : Number(existing.unitprice);
  let unitprice: number | null =
    fields.prodcode === originalProdcode &&
    storedUnitPrice !== null &&
    Number.isFinite(storedUnitPrice) &&
    storedUnitPrice > 0
      ? storedUnitPrice
      : null;

  if (unitprice === null) {
    const price = await getUnitPriceForSale(transno, fields.prodcode);
    if (!price.success) return price;
    unitprice = price.unitprice;
  }

  if (unitprice === null) {
    return {
      success: false,
      error: "No price history exists for this product on the sale date.",
    };
  }

  const { data, error } = await admin
    .from("salesdetail")
    .update({ ...fields, unitprice })
    .eq("transno", transno)
    .eq("prodcode", originalProdcode)
    .eq("is_deleted", false)
    .select("prodcode")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      return {
        success: false,
        error: "This product is already on the sale.",
      };
    }
    return {
      success: false,
      error: getSaleDetailError(error.message, "Unable to save this sale detail."),
    };
  }
  if (!data) {
    return {
      success: false,
      error: "This sale detail is inactive or no longer exists.",
    };
  }

  revalidateSale(transno);
  return { success: true };
}

export async function deleteSaleDetail(
  transno: string,
  prodcode: string,
): Promise<SaleDetailMutationResult> {
  if (!(await mayManageSaleDetail("sale_detail_delete"))) {
    return {
      success: false,
      error: "You do not have permission to delete sale details.",
    };
  }
  if (!TRANSACTION_NUMBER.test(transno) || !PRODUCT_CODE.test(prodcode)) {
    return { success: false, error: "Choose a valid sale detail." };
  }

  const admin = createSupabaseAdminClient();
  const { data: sale, error: saleError } = await admin
    .from("sales")
    .select("transno")
    .eq("transno", transno)
    .eq("is_deleted", false)
    .maybeSingle();

  if (saleError) {
    return { success: false, error: "Unable to verify this sale." };
  }
  if (!sale) {
    return {
      success: false,
      error: "This sale is inactive or no longer exists.",
    };
  }

  const { data, error } = await admin
    .from("salesdetail")
    .update({ is_deleted: true })
    .eq("transno", transno)
    .eq("prodcode", prodcode)
    .eq("is_deleted", false)
    .select("prodcode")
    .maybeSingle();

  if (error) {
    return {
      success: false,
      error: getSaleDetailError(
        error.message,
        "Unable to delete this sale detail.",
      ),
    };
  }
  if (!data) {
    return {
      success: false,
      error: "This sale detail is inactive or no longer exists.",
    };
  }

  revalidateSale(transno);
  return { success: true };
}
