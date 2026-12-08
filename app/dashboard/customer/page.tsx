import { redirect } from "next/navigation";
import { CustomerList, type CustomerRecord } from "@/app/dashboard/customer/customer-list";
import { DashboardSidebar } from "@/app/dashboard/dashboard-sidebar";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getDashboardAccess, hasModuleAccess } from "@/lib/dashboard-access";
import { getCustomerPermissions } from "@/lib/customer-permissions";
import { getSalesPermissions } from "@/lib/sales-permissions";
import { parseCustomerBalanceSummaries } from "@/lib/sales-balances";

export const dynamic = "force-dynamic";

export default async function CustomerPage() {
  const access = await getDashboardAccess();
  if (!hasModuleAccess(access, "customer")) redirect("/dashboard");

  const permissions = await getCustomerPermissions(access);
  const canDelete = permissions.has("customer_delete");
  const canViewBalances =
    hasModuleAccess(access, "sales") &&
    (await getSalesPermissions(access)).has("sale_detail_view");
  const admin = createSupabaseAdminClient();
  let customerQuery = admin
    .from("customer")
    .select("custno, custname, address, payterm, is_deleted")
    .order("custno");
  if (!canDelete) customerQuery = customerQuery.eq("is_deleted", false);

  const result = await customerQuery;
  const { data, error } = result;

  if (error) throw new Error(`Unable to load customers: ${error.message}`);

  const balanceByCustomer = new Map<string, number | null>();
  if (canViewBalances) {
    const { data: balances, error: balancesError } = await admin.rpc(
      "customer_balance_summary",
      { p_custnos: (data ?? []).map((customer) => customer.custno) },
    );
    if (balancesError) {
      throw new Error(
        `Unable to load customer balances: ${balancesError.message}`,
      );
    }
    for (const balance of parseCustomerBalanceSummaries(balances)) {
      balanceByCustomer.set(balance.custno, balance.balance);
    }
  }

  const customers = (data ?? []).map((customer) => {
    const balance = balanceByCustomer.get(customer.custno);
    if (canViewBalances && balance === undefined) {
      throw new Error(`Customer balance is missing for ${customer.custno}.`);
    }
    return {
      ...customer,
      balance: canViewBalances ? balance ?? null : null,
    };
  });

  return (
    <main className="min-h-screen bg-[#f3f6fc] text-[#172a24]">
      <DashboardSidebar access={access} currentPath="/dashboard/customer" />
      <CustomerList
        canAdd={permissions.has("customer_add")}
        canEdit={permissions.has("customer_edit")}
        canDelete={canDelete}
        showBalances={canViewBalances}
        customers={customers as CustomerRecord[]}
      />
    </main>
  );
}