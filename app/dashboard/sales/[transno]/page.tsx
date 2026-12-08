import { notFound, redirect } from "next/navigation";
import { DashboardSidebar } from "@/app/dashboard/dashboard-sidebar";
import {
  SalesDetailList,
  type SaleDetailRecord,
  type SaleDetailProduct,
} from "@/app/dashboard/sales/[transno]/sales-detail-list";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getDashboardAccess, hasModuleAccess } from "@/lib/dashboard-access";
import { getSalesPermissions } from "@/lib/sales-permissions";

export const dynamic = "force-dynamic";

type PaymentRow = {
  orno: string;
  paydate: string | null;
  amount: number | string | null;
};

type ProductRow = {
  prodcode: string;
  description: string | null;
  unit: string | null;
  is_deleted: boolean;
};

export default async function SaleDetailPage({
  params,
}: {
  params: Promise<{ transno: string }>;
}) {
  const { transno } = await params;
  if (!/^TR\d{6}$/.test(transno)) notFound();

  const access = await getDashboardAccess();
  if (!hasModuleAccess(access, "sales")) redirect("/dashboard");

  const permissions = await getSalesPermissions(access);
  if (!permissions.has("sale_detail_view")) redirect("/dashboard/sales");
  const canChangeDetailStatus = permissions.has("sale_detail_delete");

  const admin = createSupabaseAdminClient();
  const { data: sale, error: saleError } = await admin
    .from("sales")
    .select("transno, salesdate, custno, empno")
    .eq("transno", transno)
    .eq("is_deleted", false)
    .maybeSingle();

  if (saleError) throw new Error(`Unable to load sale: ${saleError.message}`);
  if (!sale) notFound();

  let detailsQuery = admin
    .from("salesdetail")
    .select("transno, prodcode, quantity, unitprice, is_deleted, stamp")
    .eq("transno", transno);
  if (!canChangeDetailStatus) {
    detailsQuery = detailsQuery.eq("is_deleted", false);
  }

  const [
    detailsResult,
    paymentsResult,
    productsResult,
    customerResult,
    employeeResult,
  ] = await Promise.all([
    detailsQuery.order("prodcode"),
    admin
      .from("payment")
      .select("orno, paydate, amount")
      .eq("transno", transno)
      .eq("is_deleted", false)
      .order("paydate", { ascending: false })
      .order("orno", { ascending: false }),
    admin
      .from("product")
      .select("prodcode, description, unit, is_deleted")
      .order("description")
      .order("prodcode"),
    admin
      .from("customer")
      .select("custname")
      .eq("custno", sale.custno)
      .maybeSingle(),
    admin
      .from("employee")
      .select("firstname, lastname")
      .eq("empno", sale.empno)
      .maybeSingle(),
  ]);

  if (detailsResult.error) {
    throw new Error(`Unable to load sale details: ${detailsResult.error.message}`);
  }
  if (paymentsResult.error) {
    throw new Error(`Unable to load sale payments: ${paymentsResult.error.message}`);
  }
  if (productsResult.error) {
    throw new Error(`Unable to load products: ${productsResult.error.message}`);
  }
  if (customerResult.error) {
    throw new Error(`Unable to load sale customer: ${customerResult.error.message}`);
  }
  if (employeeResult.error) {
    throw new Error(
      `Unable to load sale salesperson: ${employeeResult.error.message}`,
    );
  }

  const productRows = (productsResult.data ?? []) as ProductRow[];
  const productByCode = new Map(
    productRows.map((product) => [product.prodcode, product]),
  );
  const activeProducts = productRows.filter((product) => !product.is_deleted);
  const productCodes = activeProducts.map((product) => product.prodcode);
  const priceByProduct = new Map<string, number>();
  const resolvedPriceCodes = new Set<string>();

  if (sale.salesdate && productCodes.length > 0) {
    const { data: priceRows, error: priceError } = await admin
      .from("pricehist")
      .select("prodcode, effdate, unitprice")
      .in("prodcode", productCodes)
      .eq("is_deleted", false)
      .lte("effdate", sale.salesdate)
      .order("effdate", { ascending: false });

    if (priceError) {
      throw new Error(
        `Unable to load historical product prices: ${priceError.message}`,
      );
    }

    for (const price of priceRows ?? []) {
      if (resolvedPriceCodes.has(price.prodcode)) continue;
      resolvedPriceCodes.add(price.prodcode);
      if (price.unitprice === null) continue;

      const unitprice = Number(price.unitprice);
      if (Number.isFinite(unitprice) && unitprice > 0) {
        priceByProduct.set(price.prodcode, unitprice);
      }
    }
  }

  const products: SaleDetailProduct[] = activeProducts.map((product) => ({
    prodcode: product.prodcode,
    description: product.description,
    unit: product.unit,
    unitprice: priceByProduct.get(product.prodcode) ?? null,
  }));
  const details: SaleDetailRecord[] = (detailsResult.data ?? []).map((detail) => {
    const product = productByCode.get(detail.prodcode);
    return {
      prodcode: detail.prodcode,
      description: product?.description ?? null,
      unit: product?.unit ?? null,
      quantity: Number(detail.quantity),
      unitprice:
        detail.unitprice === null ? null : Number(detail.unitprice),
      is_deleted: canChangeDetailStatus ? detail.is_deleted : false,
      stamp: canChangeDetailStatus ? detail.stamp : null,
    };
  });
  const payments: PaymentRow[] = (paymentsResult.data ?? []).map((payment) => ({
    orno: payment.orno,
    paydate: payment.paydate,
    amount: payment.amount,
  }));
  const salespersonName = [
    employeeResult.data?.firstname,
    employeeResult.data?.lastname,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <main className="min-h-screen bg-[#f3f6fc] text-[#172a24]">
      <DashboardSidebar
        access={access}
        currentPath="/dashboard/sales"
      />
      <SalesDetailList
        canAdd={permissions.has("sale_detail_add")}
        canDelete={canChangeDetailStatus}
        canEdit={permissions.has("sale_detail_edit")}
        canRecordPayment={permissions.has("sale_edit")}
        customerName={customerResult.data?.custname ?? sale.custno}
        products={products}
        saleDate={sale.salesdate}
        salespersonName={salespersonName || sale.empno}
        transno={sale.transno}
        details={details}
        payments={payments.map((payment) => ({
          ...payment,
          amount: payment.amount === null ? null : Number(payment.amount),
        }))}
        paymentDate={new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Manila",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date())}
      />
    </main>
  );
}
