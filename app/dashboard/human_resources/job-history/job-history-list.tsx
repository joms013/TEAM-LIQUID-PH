"use client";

import {
  ArrowLeft,
  Check,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  createJobHistory,
  deleteJobHistory,
  updateJobHistory,
  type JobHistoryKey,
  type JobHistoryMutationResult,
} from "@/app/actions/job-history";

export type JobHistoryRecord = JobHistoryKey & {
  employeeName: string;
  jobdesc: string | null;
  salary: string | null;
  deptcode: string | null;
  deptname: string | null;
};

export type JobHistoryEmployeeOption = {
  empno: string;
  name: string;
};

export type JobHistoryJobOption = {
  jobcode: string;
  jobdesc: string | null;
};

export type JobHistoryDepartmentOption = {
  deptcode: string;
  deptname: string | null;
};

type JobHistoryDialog = "create" | JobHistoryRecord | null;

export function JobHistoryList({
  records,
  employees,
  jobs,
  departments,
  canAdd,
  canEdit,
  canDelete,
}: {
  records: JobHistoryRecord[];
  employees: JobHistoryEmployeeOption[];
  jobs: JobHistoryJobOption[];
  departments: JobHistoryDepartmentOption[];
  canAdd: boolean;
  canEdit: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<JobHistoryDialog>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedback, setFeedback] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);
  const [isPending, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isCreate = dialog === "create";
  const selectedRecord =
    dialog !== null && dialog !== "create" ? dialog : null;

  useEffect(() => {
    if (dialog) dialogRef.current?.showModal();
  }, [dialog]);

  const normalizedQuery = query.trim().toLowerCase();
  const visibleRecords = records.filter((record) =>
    [
      record.empno,
      record.employeeName,
      record.jobcode,
      record.jobdesc,
      record.deptcode,
      record.deptname,
      record.effdate,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(normalizedQuery),
  );
  const canCreate = canAdd && employees.length > 0 && jobs.length > 0;

  function openDialog(nextDialog: JobHistoryDialog) {
    setErrorMessage("");
    setDialog(nextDialog);
  }

  function submitJobHistory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialog) return;

    const formData = new FormData(event.currentTarget);
    setErrorMessage("");
    setFeedback(null);
    startTransition(async () => {
      const result: JobHistoryMutationResult =
        dialog === "create"
          ? await createJobHistory(formData)
          : await updateJobHistory(
              {
                empno: dialog.empno,
                jobcode: dialog.jobcode,
                effdate: dialog.effdate,
              },
              formData,
            );
      if (result.error) {
        setErrorMessage(result.error);
        return;
      }
      setDialog(null);
      setFeedback({ message: result.success ?? "", isError: false });
      router.refresh();
    });
  }

  function removeJobHistory(record: JobHistoryRecord) {
    const description = `${record.employeeName} — ${record.jobdesc || record.jobcode} (${record.effdate})`;
    if (
      !window.confirm(
        `Delete this job-history entry for ${description}? The change will be recorded and can no longer affect the current assignment.`,
      )
    ) {
      return;
    }

    setFeedback(null);
    startTransition(async () => {
      const key: JobHistoryKey = {
        empno: record.empno,
        jobcode: record.jobcode,
        effdate: record.effdate,
      };
      const result = await deleteJobHistory(key);
      if (result.error) {
        setFeedback({ message: result.error, isError: true });
        return;
      }
      setFeedback({ message: result.success ?? "", isError: false });
      router.refresh();
    });
  }

  function formatSalary(salary: string | null): string {
    if (salary === null || salary === "") return "Not recorded";
    const amount = Number(salary);
    if (!Number.isFinite(amount)) return salary;
    return new Intl.NumberFormat("en-PH", {
      style: "currency",
      currency: "PHP",
      minimumFractionDigits: 2,
    }).format(amount);
  }

  return (
    <section className="users-main">
      <div className="mb-7 flex flex-wrap items-center gap-3">
        <a
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#315b48] no-underline hover:underline"
          href="/dashboard"
        >
          <ArrowLeft aria-hidden="true" size={16} />
          All modules
        </a>
        <a
          className="user-action-button"
          href="/dashboard/human_resources/employees"
        >
          Employees
        </a>
        <a className="user-action-button" href="/dashboard/human_resources">
          Departments
        </a>
      </div>

      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-[#668171]">
            Human resources
          </p>
          <h1 className="font-[Newsreader,Georgia,serif] text-4xl leading-tight text-[#172a24]">
            Job history
          </h1>
          <p className="mt-2 text-sm text-[#69766f]">
            Manage employee promotions, transfers, effective dates, and salary.
          </p>
        </div>
        <p className="text-sm font-semibold text-[#55657d]">
          {visibleRecords.length} of {records.length} entries
        </p>
        {canAdd && (
          <button
            className="user-primary-button"
            disabled={!canCreate || isPending}
            onClick={() => openDialog("create")}
            type="button"
          >
            <Plus aria-hidden="true" size={17} />
            Add entry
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

      {canAdd && !canCreate && (
        <p className="mb-4 text-sm text-[#69766f]" role="status">
          Add an active employee and job before creating a job-history entry.
        </p>
      )}

      <section aria-label="Job history entries">
        <label className="user-search mb-4">
          <Search aria-hidden="true" className="text-[#829087]" size={18} />
          <span className="sr-only">
            Search by employee, job, department, or effective date
          </span>
          <input
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search job history"
            type="search"
            value={query}
          />
        </label>

        <div className="user-table-shell">
          <table className="user-table">
            <thead>
              <tr>
                <th scope="col">Employee</th>
                <th scope="col">Job</th>
                <th scope="col">Department</th>
                <th scope="col">Effective date</th>
                <th scope="col">Salary</th>
                {(canEdit || canDelete) && (
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {visibleRecords.map((record) => (
                <tr key={`${record.empno}-${record.jobcode}-${record.effdate}`}>
                  <td>
                    <span className="block font-semibold text-[#172a24]">
                      {record.employeeName}
                    </span>
                    <span className="mt-1 block text-xs text-[#69766f]">
                      {record.empno}
                    </span>
                  </td>
                  <td>{record.jobdesc || record.jobcode}</td>
                  <td>{record.deptname || record.deptcode || "Not assigned"}</td>
                  <td>{record.effdate}</td>
                  <td>{formatSalary(record.salary)}</td>
                  {(canEdit || canDelete) && (
                    <td className="text-right">
                      <div className="inline-flex flex-wrap justify-end gap-2">
                        {canEdit && (
                          <button
                            aria-label={`Edit history for ${record.employeeName} effective ${record.effdate}`}
                            className="user-action-button"
                            disabled={isPending}
                            onClick={() => openDialog(record)}
                            type="button"
                          >
                            <Pencil aria-hidden="true" size={15} />
                            <span>Edit</span>
                          </button>
                        )}
                        {canDelete && (
                          <button
                            aria-label={`Delete history for ${record.employeeName} effective ${record.effdate}`}
                            className="user-action-button"
                            disabled={isPending}
                            onClick={() => removeJobHistory(record)}
                            type="button"
                          >
                            <Trash2 aria-hidden="true" size={15} />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>

          {visibleRecords.map((record) => (
            <article
              className="user-mobile-card"
              key={`mobile-${record.empno}-${record.jobcode}-${record.effdate}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate font-semibold text-[#172a24]">
                    {record.employeeName}
                  </h2>
                  <p className="mt-1 text-xs text-[#69766f]">{record.empno}</p>
                </div>
                <Users
                  aria-hidden="true"
                  className="shrink-0 text-[#829087]"
                  size={20}
                />
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-xs text-[#69766f]">Job</dt>
                  <dd className="mt-1 font-medium text-[#172a24]">
                    {record.jobdesc || record.jobcode}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#69766f]">Department</dt>
                  <dd className="mt-1 font-medium text-[#172a24]">
                    {record.deptname || record.deptcode || "Not assigned"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#69766f]">Effective date</dt>
                  <dd className="mt-1 font-medium text-[#172a24]">
                    {record.effdate}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#69766f]">Salary</dt>
                  <dd className="mt-1 font-medium text-[#172a24]">
                    {formatSalary(record.salary)}
                  </dd>
                </div>
              </dl>
              {(canEdit || canDelete) && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {canEdit && (
                    <button
                      aria-label={`Edit history for ${record.employeeName} effective ${record.effdate}`}
                      className="user-action-button"
                      disabled={isPending}
                      onClick={() => openDialog(record)}
                      type="button"
                    >
                      <Pencil aria-hidden="true" size={15} />
                      <span>Edit</span>
                    </button>
                  )}
                  {canDelete && (
                    <button
                      aria-label={`Delete history for ${record.employeeName} effective ${record.effdate}`}
                      className="user-action-button"
                      disabled={isPending}
                      onClick={() => removeJobHistory(record)}
                      type="button"
                    >
                      <Trash2 aria-hidden="true" size={15} />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              )}
            </article>
          ))}

          {visibleRecords.length === 0 && (
            <div className="user-empty-state">
              <Users
                aria-hidden="true"
                className="mx-auto text-[#8fa59a]"
                size={30}
              />
              <h2 className="mt-3 font-semibold text-[#172a24]">
                No job-history entries found
              </h2>
              <p className="mt-1 text-sm text-[#69766f]">
                {records.length === 0
                  ? "Employee promotions and transfers will appear here."
                  : "Try a different search."}
              </p>
            </div>
          )}
        </div>
      </section>

      {dialog && (
        <dialog
          aria-labelledby="job-history-dialog-title"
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
                id="job-history-dialog-title"
              >
                {isCreate ? "Add job-history entry" : "Edit job-history entry"}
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
              key={
                selectedRecord
                  ? `${selectedRecord.empno}-${selectedRecord.jobcode}-${selectedRecord.effdate}`
                  : "create"
              }
              onSubmit={submitJobHistory}
            >
              {isCreate ? (
                <label className="user-field">
                  <span>Employee</span>
                  <select name="empno" required>
                    <option value="">Choose an employee</option>
                    {employees.map((employee) => (
                      <option key={employee.empno} value={employee.empno}>
                        {employee.name} ({employee.empno})
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <label className="user-field">
                  <span>Employee</span>
                  <input readOnly value={`${dialog.employeeName} (${dialog.empno})`} />
                  <input name="empno" type="hidden" value={dialog.empno} />
                </label>
              )}
              <label className="user-field">
                <span>Job</span>
                <select
                  defaultValue={selectedRecord?.jobcode ?? ""}
                  name="jobcode"
                  required
                >
                  <option value="">Choose a job</option>
                  {jobs.map((job) => (
                    <option key={job.jobcode} value={job.jobcode}>
                      {job.jobdesc || job.jobcode}
                    </option>
                  ))}
                </select>
              </label>
              <label className="user-field">
                <span>Department</span>
                <select
                  defaultValue={selectedRecord?.deptcode ?? ""}
                  name="deptcode"
                >
                  <option value="">No department</option>
                  {departments.map((department) => (
                    <option
                      key={department.deptcode}
                      value={department.deptcode}
                    >
                      {department.deptname || department.deptcode}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="user-field">
                  <span>Effective date</span>
                  <input
                    defaultValue={selectedRecord?.effdate ?? ""}
                    name="effdate"
                    required
                    type="date"
                  />
                </label>
                <label className="user-field">
                  <span>Salary</span>
                  <input
                    defaultValue={selectedRecord?.salary ?? ""}
                    max="99999999.99"
                    min="0"
                    name="salary"
                    required
                    step="0.01"
                    type="number"
                  />
                </label>
              </div>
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
                      ? "Add entry"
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
