"use client";

import {
  ArrowLeft,
  Building2,
  Check,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  createDepartment,
  deleteDepartment,
  restoreDepartment,
  updateDepartment,
  type DepartmentMutationResult,
} from "@/app/actions/departments";

export type DepartmentRecord = {
  deptcode: string;
  deptname: string | null;
  is_deleted: boolean;
};

type DepartmentStatusFilter = "active" | "inactive" | "all";

export function DepartmentList({
  departments,
  canAdd,
  canEdit,
  canDelete,
}: {
  departments: DepartmentRecord[];
  canAdd: boolean;
  canEdit: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<DepartmentStatusFilter>("active");
  const [dialog, setDialog] = useState<"create" | DepartmentRecord | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedback, setFeedback] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);
  const [isPending, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isCreate = dialog === "create";
  const selectedDepartment =
    dialog !== null && dialog !== "create" ? dialog : null;

  useEffect(() => {
    if (dialog) dialogRef.current?.showModal();
  }, [dialog]);

  const normalizedQuery = query.trim().toLowerCase();
  const statusDepartments = departments.filter((department) => {
    if (!canDelete || statusFilter === "active") return !department.is_deleted;
    if (statusFilter === "inactive") return department.is_deleted;
    return true;
  });
  const visibleDepartments = statusDepartments.filter((department) =>
    `${department.deptcode} ${department.deptname ?? ""}`
      .toLowerCase()
      .includes(normalizedQuery),
  );
  const statusCounts = {
    active: departments.filter((department) => !department.is_deleted).length,
    inactive: departments.filter((department) => department.is_deleted).length,
    all: departments.length,
  };

  function submitDepartment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialog) return;

    const formData = new FormData(event.currentTarget);
    setErrorMessage("");
    startTransition(async () => {
      const result: DepartmentMutationResult =
        dialog === "create"
          ? await createDepartment(formData)
          : await updateDepartment(dialog.deptcode, formData);
      if (result.error) {
        setErrorMessage(result.error);
        return;
      }
      setDialog(null);
      setFeedback({ message: result.success ?? "", isError: false });
      router.refresh();
    });
  }

  function openDialog(nextDialog: "create" | DepartmentRecord) {
    setErrorMessage("");
    setDialog(nextDialog);
  }

  function changeDepartmentStatus(
    department: DepartmentRecord,
    restore: boolean,
  ) {
    const label = department.deptname || department.deptcode;
    if (
      !restore &&
      !window.confirm(`Move ${label} to inactive departments?`)
    ) {
      return;
    }

    setFeedback(null);
    startTransition(async () => {
      const result: DepartmentMutationResult = restore
        ? await restoreDepartment(department.deptcode)
        : await deleteDepartment(department.deptcode);
      if (result.error) {
        setFeedback({ message: result.error, isError: true });
        return;
      }
      setFeedback({ message: result.success ?? "", isError: false });
      router.refresh();
    });
  }

  return (
    <section className="users-main">
      <div className="mb-7 flex flex-wrap items-center gap-4">
        <a
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#315b48] no-underline hover:underline"
          href="/dashboard"
        >
          <ArrowLeft aria-hidden="true" size={16} />
          All modules
        </a>
        <a className="user-action-button" href="/dashboard/human_resources/jobs">
          Jobs
        </a>
        <a
          className="user-action-button"
          href="/dashboard/human_resources/employees"
        >
          Employees
        </a>
      </div>

      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-[#668171]">
            Human resources
          </p>
          <h1 className="font-[Newsreader,Georgia,serif] text-4xl leading-tight text-[#172a24]">
            Departments
          </h1>
          <p className="mt-2 text-sm text-[#69766f]">
            Manage department codes and names.
          </p>
        </div>
        <p className="text-sm font-semibold text-[#55657d]">
          {visibleDepartments.length} of {statusDepartments.length} departments
        </p>
        {canAdd && (
          <button
            className="user-primary-button"
            onClick={() => openDialog("create")}
            type="button"
          >
            <Plus aria-hidden="true" size={17} />
            Add department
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

      {canDelete && (
        <div
          aria-label="Filter departments by status"
          className="user-filter-group mb-4"
          role="group"
        >
          {(
            [
              ["active", "Active"],
              ["inactive", "Inactive"],
              ["all", "All"],
            ] as const
          ).map(([value, label]) => (
            <button
              aria-pressed={statusFilter === value}
              className={`user-filter ${statusFilter === value ? "user-filter-selected" : ""}`}
              key={value}
              onClick={() => setStatusFilter(value)}
              type="button"
            >
              <span>{label}</span>
              <span className="user-filter-count">{statusCounts[value]}</span>
            </button>
          ))}
        </div>
      )}

      <section aria-label="Department list">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <label className="user-search">
            <Search aria-hidden="true" className="text-[#829087]" size={18} />
            <span className="sr-only">
              Search departments by code or name
            </span>
            <input
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search departments"
              type="search"
              value={query}
            />
          </label>
        </div>

        <div className="user-table-shell">
          <table className="user-table">
            <thead>
              <tr>
                <th scope="col">Department code</th>
                <th scope="col">Department name</th>
                {(canEdit || canDelete) && (
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {visibleDepartments.map((department) => (
                <tr key={department.deptcode}>
                  <td>
                    <span className="font-semibold text-[#172a24]">
                      {department.deptcode}
                    </span>
                  </td>
                  <td>
                    <span className="font-semibold text-[#172a24]">
                      {department.deptname || "Unnamed department"}
                    </span>
                    {department.is_deleted && (
                      <span className="ml-2 text-xs font-medium text-[#8c4b35]">
                        Inactive
                      </span>
                    )}
                  </td>
                  {(canEdit || canDelete) && (
                    <td className="text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        {canEdit && !department.is_deleted && (
                          <button
                            aria-label={`Edit ${department.deptname || department.deptcode}`}
                            className="user-action-button"
                            onClick={() => openDialog(department)}
                            type="button"
                          >
                            <Pencil aria-hidden="true" size={15} />
                            <span>Edit</span>
                          </button>
                        )}
                        {canDelete && (
                          <button
                            aria-label={`${department.is_deleted ? "Restore" : "Delete"} ${department.deptname || department.deptcode}`}
                            className="user-action-button"
                            disabled={isPending}
                            onClick={() =>
                              changeDepartmentStatus(
                                department,
                                department.is_deleted,
                              )
                            }
                            type="button"
                          >
                            {department.is_deleted ? (
                              <RotateCcw aria-hidden="true" size={15} />
                            ) : (
                              <Trash2 aria-hidden="true" size={15} />
                            )}
                            <span>
                              {department.is_deleted ? "Restore" : "Delete"}
                            </span>
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>

          {visibleDepartments.map((department) => (
            <article
              className="user-mobile-card"
              key={`mobile-${department.deptcode}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate font-semibold text-[#172a24]">
                    {department.deptname || "Unnamed department"}
                  </h2>
                  <p className="mt-1 text-xs text-[#69766f]">
                    {department.deptcode}
                  </p>
                  {department.is_deleted && (
                    <span className="mt-1 block text-xs font-medium text-[#8c4b35]">
                      Inactive
                    </span>
                  )}
                </div>
                <Building2
                  aria-hidden="true"
                  className="shrink-0 text-[#829087]"
                  size={20}
                />
              </div>
              {(canEdit || canDelete) && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {canEdit && !department.is_deleted && (
                    <button
                      aria-label={`Edit ${department.deptname || department.deptcode}`}
                      className="user-action-button"
                      onClick={() => openDialog(department)}
                      type="button"
                    >
                      <Pencil aria-hidden="true" size={15} />
                      <span>Edit</span>
                    </button>
                  )}
                  {canDelete && (
                    <button
                      aria-label={`${department.is_deleted ? "Restore" : "Delete"} ${department.deptname || department.deptcode}`}
                      className="user-action-button"
                      disabled={isPending}
                      onClick={() =>
                        changeDepartmentStatus(
                          department,
                          department.is_deleted,
                        )
                      }
                      type="button"
                    >
                      {department.is_deleted ? (
                        <RotateCcw aria-hidden="true" size={15} />
                      ) : (
                        <Trash2 aria-hidden="true" size={15} />
                      )}
                      <span>
                        {department.is_deleted ? "Restore" : "Delete"}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </article>
          ))}

          {visibleDepartments.length === 0 && (
            <div className="user-empty-state">
              <Building2
                aria-hidden="true"
                className="mx-auto text-[#8fa59a]"
                size={30}
              />
              <h2 className="mt-3 font-semibold text-[#172a24]">
                No departments found
              </h2>
              <p className="mt-1 text-sm text-[#69766f]">
                {normalizedQuery || statusFilter !== "active"
                  ? "Try a different search or status filter."
                  : "Department records will appear here when available."}
              </p>
            </div>
          )}
        </div>
      </section>

      {dialog && (
        <dialog
          aria-labelledby="department-dialog-title"
          className="user-dialog"
          onClick={(event) => {
            if (event.target === event.currentTarget) setDialog(null);
          }}
          onClose={() => setDialog(null)}
          ref={dialogRef}
        >
          <div className="user-dialog-content">
            <div className="flex items-start justify-between gap-4">
              <h2
                className="font-[Newsreader,Georgia,serif] text-3xl text-[#172a24]"
                id="department-dialog-title"
              >
                {isCreate ? "Add department" : "Edit department"}
              </h2>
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
              key={selectedDepartment?.deptcode ?? "create"}
              onSubmit={submitDepartment}
            >
              <label className="user-field">
                <span>Department code</span>
                {isCreate ? (
                  <input
                    autoCapitalize="characters"
                    autoFocus
                    maxLength={3}
                    name="deptcode"
                    pattern="[A-Za-z0-9]{1,3}"
                    required
                  />
                ) : (
                  <input readOnly value={selectedDepartment?.deptcode ?? ""} />
                )}
              </label>
              <label className="user-field">
                <span>Department name</span>
                <input
                  autoFocus={!isCreate}
                  defaultValue={selectedDepartment?.deptname ?? ""}
                  maxLength={20}
                  name="deptname"
                  required
                />
              </label>
              {errorMessage && (
                <p aria-live="polite" className="user-form-error">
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
                  disabled={isPending}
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
                      ? "Add department"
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
