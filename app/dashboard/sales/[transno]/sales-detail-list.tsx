"use client";

import {
  ArrowLeft,
  Check,
  PackageSearch,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  createSaleDetail,
  deleteSaleDetail,
  restoreSaleDetail,
  updateSaleDetail,
  type SaleDetailMutationResult,
} from "@/app/actions/sales-details";
import {
  recordSalePayment,
  type SalePaymentMutationResult,
} from "@/app/actions/sales-payments";
import { formatBalance } from "@/lib/sales-balances";

export type SaleDetailRecord = {
  prodcode: string;
  description: string | null;
  unit: string | null;
  quantity: number;
  unitprice: number | null;
  is_deleted: boolean;
  stamp: string | null;
};

export type SaleDetailProduct = {
  prodcode: string;
  description: string | null;
  unit: string | null;
  unitprice: number | null;
};

export type SalePaymentRecord = {
  orno: string;
  paydate: string | null;
  amount: number | null;
};

type SaleDetailDialog = "create" | SaleDetailRecord | null;

export function SalesDetailList({
  transno,
  saleDate,
  customerName,
  salespersonName,
  details,
  payments,
  products,
  canAdd,
  canEdit,
  canDelete,
  canRecordPayment,
  paymentDate,
}: {
  transno: string;
  saleDate: string | null;
  customerName: string;
  salespersonName: string;
  details: SaleDetailRecord[];
  payments: SalePaymentRecord[];
  products: SaleDetailProduct[];
  canAdd: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canRecordPayment: boolean;
  paymentDate: string;
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<SaleDetailDialog>(null);
  const [productCode, setProductCode] = useState("");
  const [unitPrice, setUnitPrice] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedback, setFeedback] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);
  const [isPending, startTransition] = useTransition();
  const [paymentError, setPaymentError] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const selectedDetail =
    dialog !== null && dialog !== "create" ? dialog : null;
  const isCreate = dialog === "create";

  useEffect(() => {
    if (dialog) dialogRef.current?.showModal();
  }, [dialog]);

  const usedProductCodes = new Set(
    details
      .filter((detail) => detail.prodcode !== selectedDetail?.prodcode)
      .map((detail) => detail.prodcode),
  );
  const availableProducts = products.filter(
    (product) =>
      !usedProductCodes.has(product.prodcode) ||
      product.prodcode === selectedDetail?.prodcode,
  );
  const activeDetails = details.filter((detail) => !detail.is_deleted);
  const total = activeDetails.reduce(
    (sum, detail) =>
      sum +
      (detail.unitprice === null ? 0 : detail.quantity * detail.unitprice),
    0,
  );
  const hasUnpricedDetails = activeDetails.some(
    (detail) => detail.unitprice === null,
  );
  const amountPaid = payments.reduce(
    (sum, payment) => sum + (payment.amount ?? 0),
    0,
  );
  const balance = total - amountPaid;

  function openCreateDialog() {
    setProductCode("");
    setUnitPrice(null);
    setErrorMessage("");
    setDialog("create");
  }

  function openEditDialog(detail: SaleDetailRecord) {
    setProductCode(detail.prodcode);
    setUnitPrice(
      detail.unitprice ??
        products.find((product) => product.prodcode === detail.prodcode)
          ?.unitprice ??
        null,
    );
    setErrorMessage("");
    setDialog(detail);
  }

  function selectProduct(nextProductCode: string) {
    setProductCode(nextProductCode);
    setErrorMessage("");
    setUnitPrice(
      products.find((product) => product.prodcode === nextProductCode)
        ?.unitprice ?? null,
    );
  }

  function submitDetail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialog) return;

    const formData = new FormData(event.currentTarget);
    setErrorMessage("");
    startTransition(async () => {
      const result: SaleDetailMutationResult =
        isCreate || !selectedDetail
          ? await createSaleDetail(transno, formData)
          : await updateSaleDetail(transno, selectedDetail.prodcode, formData);

      if (!result.success) {
        setErrorMessage(result.error);
        return;
      }

      setDialog(null);
      setFeedback({
        message: isCreate ? "Sale detail added." : "Sale detail updated.",
        isError: false,
      });
      router.refresh();
    });
  }

  function removeDetail(detail: SaleDetailRecord) {
    if (
      !window.confirm(
        `Remove ${detail.description || detail.prodcode} from this sale?`,
      )
    ) {
      return;
    }

    startTransition(async () => {
      const result = await deleteSaleDetail(transno, detail.prodcode);
      if (!result.success) {
        setFeedback({ message: result.error, isError: true });
        return;
      }

      setFeedback({ message: "Sale detail removed.", isError: false });
      router.refresh();
    });
  }

  function restoreDetail(detail: SaleDetailRecord) {
    startTransition(async () => {
      const result = await restoreSaleDetail(transno, detail.prodcode);
      if (!result.success) {
        setFeedback({ message: result.error, isError: true });
        return;
      }

      setFeedback({ message: "Sale detail restored.", isError: false });
      router.refresh();
    });
  }

  function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setPaymentError("");
    startTransition(async () => {
      const result: SalePaymentMutationResult = await recordSalePayment(
        transno,
        formData,
      );
      if (!result.success) {
        setPaymentError(result.error);
        return;
      }

      form.reset();
      setFeedback({
        message: `Payment recorded. Receipt ${result.orno}.`,
        isError: false,
      });
      router.refresh();
    });
  }

  return (
    <section className="users-main">
      <a
        className="mb-7 inline-flex items-center gap-2 text-sm font-semibold text-[#315b48] no-underline hover:underline"
        href="/dashboard/sales"
      >
        <ArrowLeft aria-hidden="true" size={16} />
        Sales
      </a>

      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-[#668171]">
            Sale detail
          </p>
          <h1 className="font-[Newsreader,Georgia,serif] text-4xl leading-tight text-[#172a24]">
            {transno}
          </h1>
          <p className="mt-2 text-sm text-[#69766f]">
            {[
              formatSaleDate(saleDate),
              customerName,
              salespersonName,
            ].join(" · ")}
          </p>
        </div>
        {canAdd && (
          <button
            className="user-primary-button"
            disabled={products.length === 0}
            onClick={openCreateDialog}
            type="button"
          >
            <Plus aria-hidden="true" size={17} />
            Add line item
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

      <section aria-label={`Line items for sale ${transno}`}>
        <div className="user-table-shell">
          <table className="user-table">
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col">Quantity</th>
                <th scope="col">Unit price</th>
                <th scope="col">Line total</th>
                {canDelete && <th scope="col">Status</th>}
                {canDelete && <th scope="col">Stamp</th>}
                {(canEdit || canDelete) && (
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {details.map((detail) => (
                <tr key={detail.prodcode}>
                  <td>
                    <span className="block font-semibold text-[#172a24]">
                      {detail.description || "Unnamed product"}
                    </span>
                    <span className="mt-1 block text-xs text-[#69766f]">
                      {detail.prodcode}
                      {detail.unit ? ` · ${detail.unit}` : ""}
                    </span>
                  </td>
                  <td>{formatQuantity(detail.quantity)}</td>
                  <td>{formatPrice(detail.unitprice)}</td>
                  <td>
                    {detail.unitprice === null
                      ? "Price unavailable"
                      : formatPrice(detail.quantity * detail.unitprice)}
                  </td>
                  {canDelete && (
                    <td>{detail.is_deleted ? "Inactive" : "Active"}</td>
                  )}
                  {canDelete && (
                    <td className="text-xs text-[#69766f]">
                      {detail.stamp || "—"}
                    </td>
                  )}
                  {(canEdit || canDelete) && (
                    <td className="text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        {canEdit && !detail.is_deleted && (
                          <button
                            aria-label={`Edit ${detail.description || detail.prodcode}`}
                            className="user-action-button"
                            onClick={() => openEditDialog(detail)}
                            type="button"
                          >
                            <Pencil aria-hidden="true" size={15} />
                            <span>Edit</span>
                          </button>
                        )}
                        {canDelete &&
                          (detail.is_deleted ? (
                            <button
                              aria-label={`Restore ${detail.description || detail.prodcode}`}
                              className="user-action-button"
                              disabled={isPending}
                              onClick={() => restoreDetail(detail)}
                              type="button"
                            >
                              <RotateCcw aria-hidden="true" size={15} />
                              <span>Restore</span>
                            </button>
                          ) : (
                            <button
                              aria-label={`Remove ${detail.description || detail.prodcode}`}
                              className="user-action-button"
                              disabled={isPending}
                              onClick={() => removeDetail(detail)}
                              type="button"
                            >
                              <Trash2 aria-hidden="true" size={15} />
                              <span>Remove</span>
                            </button>
                          ))}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
            {activeDetails.length > 0 && (
              <tfoot>
                <tr>
                  <th className="text-right" colSpan={3} scope="row">
                    Total
                  </th>
                  <td>
                    {hasUnpricedDetails ? "Price unavailable" : formatPrice(total)}
                  </td>
                  {canDelete && <td colSpan={2} />}
                  {(canEdit || canDelete) && <td />}
                </tr>
              </tfoot>
            )}
          </table>

          {details.length === 0 && (
            <div className="user-empty-state">
              <PackageSearch
                aria-hidden="true"
                className="mx-auto text-[#8fa59a]"
                size={30}
              />
              <h2 className="mt-3 font-semibold text-[#172a24]">
                No line items yet
              </h2>
              <p className="mt-1 text-sm text-[#69766f]">
                Add products to this sale to see their quantity and historical price.
              </p>
            </div>
          )}
        </div>
      </section>

      <section aria-label={`Payments for sale ${transno}`} className="mt-8">
        <div className="mb-4">
          <h2 className="font-[Newsreader,Georgia,serif] text-3xl text-[#172a24]">
            Payments
          </h2>
          <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-[#69766f]">
            <p>
              Sale total:{" "}
              <span className="font-semibold text-[#172a24]">
                {hasUnpricedDetails ? "Price unavailable" : formatPrice(total)}
              </span>
            </p>
            <p>
              Paid:{" "}
              <span className="font-semibold text-[#172a24]">
                {formatPrice(amountPaid)}
              </span>
            </p>
            <p>
              Balance:{" "}
              <span className="font-semibold text-[#172a24]">
                {hasUnpricedDetails ? "Price unavailable" : formatPrice(balance)}
              </span>
            </p>
          </div>
        </div>

        <div className="user-table-shell">
          <table className="user-table">
            <thead>
              <tr>
                <th scope="col">Receipt</th>
                <th scope="col">Payment date</th>
                <th scope="col">Amount</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.orno}>
                  <td className="font-semibold">{payment.orno}</td>
                  <td>{payment.paydate ? formatSaleDate(payment.paydate) : "—"}</td>
                  <td>{formatPrice(payment.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {payments.length === 0 && (
            <div className="user-empty-state">
              <h3 className="font-semibold text-[#172a24]">No payments yet</h3>
              <p className="mt-1 text-sm text-[#69766f]">
                Payments recorded for this sale will appear here.
              </p>
            </div>
          )}
        </div>

        {canRecordPayment && (
          <form
            className="mt-4 flex flex-wrap items-end gap-3"
            onSubmit={submitPayment}
          >
            <label className="user-field min-w-48 flex-1">
              <span>Payment date</span>
              <input defaultValue={paymentDate} name="paydate" required type="date" />
            </label>
            <label className="user-field min-w-40 flex-1">
              <span>Amount</span>
              <input
                max={balance > 0 ? balance.toFixed(2) : undefined}
                min="0.01"
                name="amount"
                required
                step="0.01"
                type="number"
              />
            </label>
            <button
              className="user-primary-button"
              disabled={
                isPending ||
                hasUnpricedDetails ||
                details.length === 0 ||
                balance <= 0
              }
              type="submit"
            >
              {isPending ? "Recording..." : "Record payment"}
            </button>
            {paymentError && (
              <p className="w-full text-sm text-red-700" role="alert">
                {paymentError}
              </p>
            )}
          </form>
        )}
      </section>

      {dialog && (
        <dialog
          aria-labelledby="sale-detail-dialog-title"
          className="user-dialog"
          onClick={(event) => {
            if (event.target === event.currentTarget) setDialog(null);
          }}
          onClose={() => setDialog(null)}
          ref={dialogRef}
        >
          <div className="user-dialog-content">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#668171]">
                  {transno}
                </p>
                <h2
                  className="mt-1 font-[Newsreader,Georgia,serif] text-3xl text-[#172a24]"
                  id="sale-detail-dialog-title"
                >
                  {isCreate ? "Add line item" : "Edit line item"}
                </h2>
              </div>
              <button
                aria-label="Close dialog"
                className="user-icon-button"
                onClick={() => setDialog(null)}
                type="button"
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>

            <form
              className="mt-5 space-y-4"
              key={isCreate ? "create-detail" : selectedDetail?.prodcode}
              onSubmit={submitDetail}
            >
              <label className="user-field">
                <span>Product</span>
                <select
                  onChange={(event) => selectProduct(event.target.value)}
                  required
                  value={productCode}
                >
                  <option disabled value="">
                    Select a product
                  </option>
                  {availableProducts.map((product) => (
                    <option key={product.prodcode} value={product.prodcode}>
                      {product.description || product.prodcode} ({product.prodcode})
                    </option>
                  ))}
                </select>
                <input name="prodcode" type="hidden" value={productCode} />
              </label>
              <label className="user-field">
                <span>Quantity</span>
                <input
                  autoFocus
                  defaultValue={selectedDetail?.quantity ?? "1"}
                  max="99999999.99"
                  min="0.01"
                  name="quantity"
                  required
                  step="0.01"
                  type="number"
                />
              </label>
              <label className="user-field">
                <span>Unit price on {formatSaleDate(saleDate)}</span>
                <input
                  readOnly
                  value={
                    unitPrice === null
                      ? productCode
                        ? "No price history for this date"
                        : "Select a product"
                      : formatPrice(unitPrice)
                  }
                />
              </label>
              {productCode && unitPrice === null && (
                <p className="user-form-error" role="status">
                  This product has no price effective on or before the sale date.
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
                  onClick={() => setDialog(null)}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="user-primary-button"
                  disabled={isPending || !productCode || unitPrice === null}
                  type="submit"
                >
                  {isCreate ? (
                    <Plus aria-hidden="true" size={17} />
                  ) : (
                    <Check aria-hidden="true" size={17} />
                  )}
                  {isPending
                    ? "Saving..."
                    : isCreate
                      ? "Add line item"
                      : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        </dialog>
      )}
    </section>
  );
}

function formatPrice(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "Price unavailable";
  return formatBalance(value);
}

function formatQuantity(value: number): string {
  return value.toLocaleString("en-US", {
    maximumFractionDigits: 2,
  });
}

function formatSaleDate(value: string | null): string {
  if (!value) return "date not set";
  const date = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return "date not set";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}
