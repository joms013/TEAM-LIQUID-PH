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

const PAYMENT_BALANCE_ERROR =
  "Sale line item changes cannot reduce the total below payments already recorded.";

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

function getSaleDetailError(message: string, fallback: string): string {
  return message === PAYMENT_BALANCE_ERROR ? message : fallback;
}

async function getSaleDetailActor(
  permission: SalesPermissionCode,
): Promise<string | null> {
  const access = await getDashboardAccess();
  if (!hasModuleAccess(access, "sales")) return null;
  const permissions = await getSalesPermissions(access);
  return permissions.has(permission) ? access.email || access.userId : null;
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
  revalidatePath("/dashboard/customer");
  revalidatePath(`/dashboard/sales/${encodeURIComponent(transno)}`);
}

export async function createSaleDetail(
  transno: string,
  formData: FormData,
): Promise<SaleDetailMutationResult> {
  if (!(await getSaleDetailActor("sale_detail_add"))) {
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
  if (existing?.is_deleted) {
    return {
      success: false,
      error:
        "This sale detail is inactive. Sale Detail delete permission is required to restore it.",
    };
  }

  const price = await getUnitPriceForSale(transno, fields.prodcode);
  if (!price.success) return price;
  if (price.unitprice === null) {
    return {
      success: false,
      error: "No price history exists for this product on the sale date.",
    };
  }

  const values = { ...fields, unitprice: price.unitprice };
  const { error } = await admin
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
  if (!(await getSaleDetailActor("sale_detail_edit"))) {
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
  const actor = await getSaleDetailActor("sale_detail_delete");
  if (!actor) {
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

  const { data, error } = await admin.rpc("set_sale_detail_status", {
    p_transno: transno,
    p_prodcode: prodcode,
    p_is_deleted: true,
    p_actor: actor,
  });

  if (error) {
    return {
      success: false,
      error: getSaleDetailStatusError(
        error.code,
        error.message,
        true,
      ),
    };
  }
  if (data !== prodcode) {
    return {
      success: false,
      error: "This sale detail is inactive or no longer exists.",
    };
  }

  revalidateSale(transno);
  return { success: true };
}

export async function restoreSaleDetail(
  transno: string,
  prodcode: string,
): Promise<SaleDetailMutationResult> {
  const actor = await getSaleDetailActor("sale_detail_delete");
  if (!actor) {
    return {
      success: false,
      error: "You do not have permission to restore sale details.",
    };
  }
  if (!TRANSACTION_NUMBER.test(transno) || !PRODUCT_CODE.test(prodcode)) {
    return { success: false, error: "Choose a valid sale detail." };
  }

  const { data, error } = await createSupabaseAdminClient().rpc(
    "set_sale_detail_status",
    {
      p_transno: transno,
      p_prodcode: prodcode,
      p_is_deleted: false,
      p_actor: actor,
    },
  );

  if (error) {
    return {
      success: false,
      error: getSaleDetailStatusError(error.code, error.message, false),
    };
  }
  if (data !== prodcode) {
    return {
      success: false,
      error: "This sale detail is already active or no longer exists.",
    };
  }

  revalidateSale(transno);
  return { success: true };
}

function getSaleDetailStatusError(
  code: string,
  message: string,
  isDelete: boolean,
): string {
  if (code === "P0002") {
    return isDelete
      ? "This sale detail is already inactive or no longer exists."
      : "This sale detail is already active or no longer exists.";
  }
  if (message === PAYMENT_BALANCE_ERROR) return message;
  if (message === "This sale is inactive or no longer exists.") return message;
  if (message === "The selected product is inactive or no longer exists.") {
    return message;
  }
  return isDelete
    ? "Unable to delete this sale detail."
    : "Unable to restore this sale detail.";
}
