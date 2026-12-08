import { redirect } from "next/navigation";
import { DashboardSidebar } from "@/app/dashboard/dashboard-sidebar";
import {
  SalesList,
  type SaleRecord,
  type SalespersonOption,
} from "@/app/dashboard/sales/sales-list";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getDashboardAccess, hasModuleAccess } from "@/lib/dashboard-access";
import { getSalesPermissions } from "@/lib/sales-permissions";

export const dynamic = "force-dynamic";

type CustomerRow = {
  custno: string;
  custname: string | null;
  is_deleted: boolean;
};

type EmployeeRow = {
  empno: string;
  firstname: string | null;
  lastname: string | null;
  sepdate: string | null;
  is_deleted: boolean;
};

export default async function SalesPage() {
  const access = await getDashboardAccess();
  if (!hasModuleAccess(access, "sales")) redirect("/dashboard");

  const permissions = await getSalesPermissions(access);
  const admin = createSupabaseAdminClient();
  const today = new Date().toISOString().slice(0, 10);
  const [salesResult, customersResult, employeesResult] = await Promise.all([
    admin
      .from("sales")
      .select("transno, salesdate, custno, empno")
      .eq("is_deleted", false)
      .order("salesdate", { ascending: false })
      .order("transno", { ascending: false }),
    admin
      .from("customer")
      .select("custno, custname, is_deleted")
      .order("custname")
      .order("custno"),
    admin
      .from("employee")
      .select("empno, firstname, lastname, sepdate, is_deleted")
      .order("lastname")
      .order("firstname")
      .order("empno"),
  ]);

  if (salesResult.error) {
    throw new Error(`Unable to load sales: ${salesResult.error.message}`);
  }
  if (customersResult.error) {
    throw new Error(
      `Unable to load sale customer names: ${customersResult.error.message}`,
    );
  }
  if (employeesResult.error) {
    throw new Error(
      `Unable to load sale salesperson names: ${employeesResult.error.message}`,
    );
  }

  const customers = (customersResult.data ?? []) as CustomerRow[];
  const employees = (employeesResult.data ?? []) as EmployeeRow[];
  const customerNameByNumber = new Map(
    customers.map((customer) => [customer.custno, customer.custname]),
  );
  const employeeByNumber = new Map(
    employees.map((employee) => [employee.empno, employee]),
  );

  const sales: SaleRecord[] = (salesResult.data ?? []).map((sale) => {
    const employee = employeeByNumber.get(sale.empno);
    const salespersonName = [employee?.firstname, employee?.lastname]
      .filter(Boolean)
      .join(" ");

    return {
      transno: sale.transno,
      salesdate: sale.salesdate,
      custno: sale.custno,
      customerName: customerNameByNumber.get(sale.custno) ?? null,
      empno: sale.empno,
      salespersonName: salespersonName || null,
    };
  });

  const customerOptions = customers
    .filter((customer) => !customer.is_deleted)
    .map((customer) => ({
      custno: customer.custno,
      custname: customer.custname,
    }));
  const salespersonOptions: SalespersonOption[] = employees
    .filter(
      (employee) =>
        !employee.is_deleted && (!employee.sepdate || employee.sepdate > today),
    )
    .map((employee) => ({
      empno: employee.empno,
      name:
        [employee.firstname, employee.lastname].filter(Boolean).join(" ") ||
        employee.empno,
    }));

  return (
    <main className="min-h-screen bg-[#f3f6fc] text-[#172a24]">
      <DashboardSidebar access={access} currentPath="/dashboard/sales" />
      <SalesList
        canAdd={permissions.has("sale_add")}
        canViewDetails={permissions.has("sale_detail_view")}
        customers={customerOptions}
        sales={sales}
        salespeople={salespersonOptions}
        today={today}
      />
    </main>
  );
}
