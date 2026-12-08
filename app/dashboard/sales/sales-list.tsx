"use client";

import {
  ArrowLeft,
  Plus,
  ReceiptText,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  createSaleHeader,
  deleteSaleHeader,
  restoreSaleHeader,
  type SaleMutationResult,
  type SaleStatusMutationResult,
} from "@/app/actions/sales";
import { formatBalance } from "@/lib/sales-balances";

export type SaleRecord = {
  transno: string;
  salesdate: string | null;
  custno: string;
  customerName: string | null;
  empno: string;
  salespersonName: string | null;
  balance: number | null;
  is_deleted: boolean;
  stamp: string | null;
};

export type SalespersonOption = {
  empno: string;
  name: string;
};

type CustomerOption = {
  custno: string;
  custname: string | null;
};

export function SalesList({
  sales,
  customers,
  salespeople,
  canAdd,
  canViewDetails,
  canViewBalances,
  canChangeStatus,
  today,
}: {
  sales: SaleRecord[];
  customers: CustomerOption[];
  salespeople: SalespersonOption[];
  canAdd: boolean;
  canViewDetails: boolean;
  canViewBalances: boolean;
  canChangeStatus: boolean;
  today: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "active" | "inactive" | "all"
  >("active");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedback, setFeedback] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);
  const [isPending, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (dialogOpen) dialogRef.current?.showModal();
  }, [dialogOpen]);

  const normalizedQuery = query.trim().toLowerCase();
  const statusSales = sales.filter((sale) => {
    if (!canChangeStatus || statusFilter === "active") return !sale.is_deleted;
    if (statusFilter === "inactive") return sale.is_deleted;
    return true;
  });
  const visibleSales = statusSales.filter((sale) =>
    [
      sale.transno,
      sale.salesdate ?? "",
      formatSalesDate(sale.salesdate),
      sale.custno,
      sale.customerName ?? "",
      sale.empno,
      sale.salespersonName ?? "",
    ]
      .join(" ")
      .toLowerCase()
      .includes(normalizedQuery),
  );

  function submitSale(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setErrorMessage("");
    startTransition(async () => {
      const result: SaleMutationResult = await createSaleHeader(formData);
      if (!result.success) {
        setErrorMessage(result.error);
        return;
      }

      setDialogOpen(false);
      setFeedback({
        message: `Sale ${result.transno} created.`,
        isError: false,
      });
      router.refresh();
    });
  }

  function openCreateDialog() {
    setErrorMessage("");
    setDialogOpen(true);
  }

  function changeSaleStatus(sale: SaleRecord, restore: boolean) {
    if (
      !restore &&
      !window.confirm(`Move sale ${sale.transno} to inactive sales?`)
    ) {
      return;
    }

    setFeedback(null);
    startTransition(async () => {
      const result: SaleStatusMutationResult = restore
        ? await restoreSaleHeader(sale.transno)
        : await deleteSaleHeader(sale.transno);
      if (!result.success) {
        setFeedback({ message: result.error, isError: true });
        return;
      }

      setFeedback({ message: result.message, isError: false });
      router.refresh();
    });
  }

  return (
    <section className="users-main">
      <a
        className="mb-7 inline-flex items-center gap-2 text-sm font-semibold text-[#315b48] no-underline hover:underline"
        href="/dashboard"
      >
        <ArrowLeft aria-hidden="true" size={16} />
        All modules
      </a>

      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-[#668171]">
            Sales management
          </p>
          <h1 className="font-[Newsreader,Georgia,serif] text-4xl leading-tight text-[#172a24]">
            Sales
          </h1>
          <p className="mt-2 text-sm text-[#69766f]">
            Review transactions and create sale headers.
            {canViewBalances &&
              " Balances use active payments; incomplete totals show as unavailable."}
          </p>
        </div>
        <p className="text-sm font-semibold text-[#55657d]">
          {visibleSales.length} of {statusSales.length} sales
        </p>
        {canAdd && (
          <button
            className="user-primary-button"
            onClick={openCreateDialog}
            type="button"
          >
            <Plus aria-hidden="true" size={17} />
            New Sale
          </button>
        )}
      </header>

      {feedback && (
        <p
          aria-live={feedback.isError ? "assertive" : "polite"}
          className={`mb-4 text-sm ${feedback.isError ? "text-red-700" : "text-[#315b48]"}`}
          role={feedback.isError ? "alert" : "status"}
        >
          {feedback.message}
        </p>
      )}

      <section aria-label="Sales list">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          {canChangeStatus && (
            <div
              aria-label="Filter sales by status"
              className="user-filter-group"
              role="group"
            >
              {(["active", "inactive", "all"] as const).map((status) => {
                const count = sales.filter((sale) =>
                  status === "all" ? true : sale.is_deleted === (status === "inactive"),
                ).length;
                const label =
                  status === "active"
                    ? "Active"
                    : status === "inactive"
                      ? "Inactive"
                      : "All";
                return (
                  <button
                    aria-pressed={statusFilter === status}
                    className={`user-filter ${statusFilter === status ? "user-filter-selected" : ""}`}
                    key={status}
                    onClick={() => setStatusFilter(status)}
                    type="button"
                  >
                    <span>{label}</span>
                    <span className="user-filter-count">{count}</span>
                  </button>
                );
              })}
            </div>
          )}
          <label className="user-search">
            <Search aria-hidden="true" className="text-[#829087]" size={18} />
            <span className="sr-only">
              Search sales by transaction, date, customer, or salesperson
            </span>
            <input
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search sales"
              type="search"
              value={query}
            />
          </label>
        </div>

        <div className="user-table-shell">
          <table className="user-table">
            <thead>
              <tr>
                <th scope="col">Transaction</th>
                <th scope="col">Customer</th>
                <th scope="col">Salesperson</th>
                {canViewBalances && <th scope="col">Balance</th>}
                {canChangeStatus && <th scope="col">Status</th>}
                {canChangeStatus && <th scope="col">Stamp</th>}
                {canChangeStatus && (
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {visibleSales.map((sale) => (
                <tr key={sale.transno}>
                  <td>
                    {canViewDetails && !sale.is_deleted ? (
                      <a
                        className="block font-semibold text-[#315b48] no-underline hover:underline"
                        href={`/dashboard/sales/${encodeURIComponent(sale.transno)}`}
                      >
                        {sale.transno}
                      </a>
                    ) : (
                      <span className="block font-semibold text-[#172a24]">
                        {sale.transno}
                      </span>
                    )}
                    <span className="mt-1 block text-xs text-[#69766f]">
                      {formatSalesDate(sale.salesdate)}
                    </span>
                  </td>
                  <td>
                    <span className="block font-medium text-[#172a24]">
                      {sale.customerName || "Unknown customer"}
                    </span>
                    <span className="mt-1 block text-xs text-[#69766f]">
                      {sale.custno}
                    </span>
                  </td>
                  <td>
                    <span className="block font-medium text-[#172a24]">
                      {sale.salespersonName || "Unknown salesperson"}
                    </span>
                    <span className="mt-1 block text-xs text-[#69766f]">
                      {sale.empno}
                    </span>
                  </td>
                  {canViewBalances && (
                    <td className="font-semibold text-[#172a24]">
                      {sale.is_deleted ? "—" : formatBalance(sale.balance)}
                    </td>
                  )}
                  {canChangeStatus && (
                    <td>{sale.is_deleted ? "Inactive" : "Active"}</td>
                  )}
                  {canChangeStatus && (
                    <td className="text-xs text-[#69766f]">{sale.stamp || "—"}</td>
                  )}
                  {canChangeStatus && (
                    <td className="text-right">
                      <button
                        aria-label={`${sale.is_deleted ? "Restore" : "Deactivate"} sale ${sale.transno}`}
                        className="user-action-button"
                        disabled={isPending}
                        onClick={() =>
                          changeSaleStatus(sale, sale.is_deleted)
                        }
                        type="button"
                      >
                        {sale.is_deleted ? (
                          <RotateCcw aria-hidden="true" size={15} />
                        ) : (
                          <Trash2 aria-hidden="true" size={15} />
                        )}
                        <span>{sale.is_deleted ? "Restore" : "Deactivate"}</span>
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>

          {visibleSales.map((sale) => (
            <article className="user-mobile-card" key={`mobile-${sale.transno}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-[#172a24]">
                    {canViewDetails && !sale.is_deleted ? (
                      <a
                        className="text-[#315b48] no-underline hover:underline"
                        href={`/dashboard/sales/${encodeURIComponent(sale.transno)}`}
                      >
                        {sale.transno}
                      </a>
                    ) : (
                      sale.transno
                    )}
                  </h2>
                  <p className="mt-1 text-xs text-[#69766f]">
                    {formatSalesDate(sale.salesdate)}
                  </p>
                </div>
                <ReceiptText
                  aria-hidden="true"
                  className="shrink-0 text-[#829087]"
                  size={20}
                />
              </div>
              <dl className="mt-3 grid gap-3 text-sm">
                <div>
                  <dt className="text-xs text-[#69766f]">Customer</dt>
                  <dd className="mt-1 font-medium text-[#172a24]">
                    {sale.customerName || "Unknown customer"}{" "}
                    <span className="text-xs text-[#69766f]">({sale.custno})</span>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#69766f]">Salesperson</dt>
                  <dd className="mt-1 font-medium text-[#172a24]">
                    {sale.salespersonName || "Unknown salesperson"}{" "}
                    <span className="text-xs text-[#69766f]">({sale.empno})</span>
                  </dd>
                </div>
                {canViewBalances && (
                  <div>
                    <dt className="text-xs text-[#69766f]">Balance</dt>
                    <dd className="mt-1 font-semibold text-[#172a24]">
                      {sale.is_deleted ? "—" : formatBalance(sale.balance)}
                    </dd>
                  </div>
                )}
                {canChangeStatus && (
                  <>
                    <div>
                      <dt className="text-xs text-[#69766f]">Status</dt>
                      <dd className="mt-1 font-medium text-[#172a24]">
                        {sale.is_deleted ? "Inactive" : "Active"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#69766f]">Stamp</dt>
                      <dd className="mt-1 text-xs text-[#69766f]">
                        {sale.stamp || "—"}
                      </dd>
                    </div>
                  </>
                )}
              </dl>
              {canChangeStatus && (
                <button
                  aria-label={`${sale.is_deleted ? "Restore" : "Deactivate"} sale ${sale.transno}`}
                  className="user-action-button mt-3"
                  disabled={isPending}
                  onClick={() => changeSaleStatus(sale, sale.is_deleted)}
                  type="button"
                >
                  {sale.is_deleted ? (
                    <RotateCcw aria-hidden="true" size={15} />
                  ) : (
                    <Trash2 aria-hidden="true" size={15} />
                  )}
                  <span>{sale.is_deleted ? "Restore" : "Deactivate"}</span>
                </button>
              )}
            </article>
          ))}

          {visibleSales.length === 0 && (
            <div className="user-empty-state">
              <ReceiptText
                aria-hidden="true"
                className="mx-auto text-[#8fa59a]"
                size={30}
              />
              <h2 className="mt-3 font-semibold text-[#172a24]">
                No sales found
              </h2>
              <p className="mt-1 text-sm text-[#69766f]">
                {normalizedQuery
                  ? "Try another transaction, customer, salesperson, or date."
                  : statusFilter === "inactive"
                    ? "Inactive sale transactions will appear here."
                    : statusFilter === "all"
                      ? "No sale transactions are available."
                      : "Sale transactions will appear here when available."}
              </p>
            </div>
          )}
        </div>
      </section>

      {dialogOpen && (
        <dialog
          aria-labelledby="sale-dialog-title"
          className="user-dialog"
          onClick={(event) => {
            if (event.target === event.currentTarget) setDialogOpen(false);
          }}
          onClose={() => setDialogOpen(false)}
          ref={dialogRef}
        >
          <div className="user-dialog-content">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#668171]">
                  Sales header
                </p>
                <h2
                  className="mt-1 font-[Newsreader,Georgia,serif] text-3xl text-[#172a24]"
                  id="sale-dialog-title"
                >
                  New Sale
                </h2>
              </div>
              <button
                aria-label="Close dialog"
                className="user-icon-button"
                onClick={() => setDialogOpen(false)}
                type="button"
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>

            <form
              className="mt-5 space-y-4"
              key={dialogOpen ? "new-sale" : "closed"}
              onSubmit={submitSale}
            >
              <label className="user-field">
                <span>Transaction number</span>
                <input readOnly value="Assigned automatically on save" />
              </label>
              <label className="user-field">
                <span>Sale date</span>
                <input defaultValue={today} name="salesdate" required type="date" />
              </label>
              <label className="user-field">
                <span>Customer</span>
                <select defaultValue="" name="custno" required>
                  <option disabled value="">
                    Select a customer
                  </option>
                  {customers.map((customer) => (
                    <option key={customer.custno} value={customer.custno}>
                      {customer.custname || customer.custno} ({customer.custno})
                    </option>
                  ))}
                </select>
              </label>
              <label className="user-field">
                <span>Salesperson</span>
                <select defaultValue="" name="empno" required>
                  <option disabled value="">
                    Select a salesperson
                  </option>
                  {salespeople.map((salesperson) => (
                    <option key={salesperson.empno} value={salesperson.empno}>
                      {salesperson.name} ({salesperson.empno})
                    </option>
                  ))}
                </select>
              </label>
              {(customers.length === 0 || salespeople.length === 0) && (
                <p className="user-form-error">
                  Add an active customer and salesperson before creating a sale.
                </p>
              )}
              {errorMessage && (
                <p aria-live="polite" className="user-form-error" role="alert">
                  {errorMessage}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  className="user-secondary-button"
                  onClick={() => setDialogOpen(false)}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="user-primary-button"
                  disabled={
                    isPending || customers.length === 0 || salespeople.length === 0
                  }
                  type="submit"
                >
                  <Plus aria-hidden="true" size={17} />
                  {isPending ? "Saving..." : "Create Sale"}
                </button>
              </div>
            </form>
          </div>
        </dialog>
      )}
    </section>
  );
}

function formatSalesDate(value: string | null): string {
  if (!value) return "Date not set";

  const date = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return "Date not set";

  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}
