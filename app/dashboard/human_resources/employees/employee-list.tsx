"use client";

import {
  ArrowLeft,
  Check,
  Pencil,
  Plus,
  RotateCcw,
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
  createEmployee,
  deleteEmployee,
  restoreEmployee,
  updateEmployee,
  type EmployeeMutationResult,
} from "@/app/actions/employees";

export type EmployeeRecord = {
  empno: string;
  firstname: string | null;
  lastname: string | null;
  gender: "M" | "F" | null;
  birthdate: string | null;
  hiredate: string | null;
  sepdate: string | null;
  is_deleted: boolean;
  employmentStatus: "current" | "separated";
  jobcode: string | null;
  jobdesc: string | null;
  deptcode: string | null;
  deptname: string | null;
};

type GenderFilter = "all" | "M" | "F";
type EmploymentFilter = "all" | "current" | "separated";
type RecordFilter = "active" | "archived" | "all";

export function EmployeeList({
  employees,
  canAdd,
  canEdit,
  canDelete,
  canViewJobHistory,
}: {
  employees: EmployeeRecord[];
  canAdd: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canViewJobHistory: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [genderFilter, setGenderFilter] = useState<GenderFilter>("all");
  const [employmentFilter, setEmploymentFilter] =
    useState<EmploymentFilter>("current");
  const [recordFilter, setRecordFilter] = useState<RecordFilter>("active");
  const [dialog, setDialog] = useState<"create" | EmployeeRecord | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isCreate = dialog === "create";
  const selectedEmployee =
    dialog !== null && dialog !== "create" ? dialog : null;

  useEffect(() => {
    if (dialog) dialogRef.current?.showModal();
  }, [dialog]);

  const normalizedQuery = query.trim().toLowerCase();
  const recordEmployees = employees.filter((employee) => {
    if (!canDelete || recordFilter === "active") return !employee.is_deleted;
    if (recordFilter === "archived") return employee.is_deleted;
    return true;
  });
  const filteredByEmployment = recordEmployees.filter(
    (employee) =>
      employmentFilter === "all" ||
      employee.employmentStatus === employmentFilter,
  );
  const departments = Array.from(
    new Map(
      employees.flatMap((employee) =>
        employee.deptcode
          ? [[
              employee.deptcode,
              employee.deptname || employee.deptcode,
            ] as const]
          : [],
      ),
    ),
  ).sort((first, second) => first[1].localeCompare(second[1]));
  const visibleEmployees = filteredByEmployment.filter((employee) => {
    const matchesDepartment =
      !canViewJobHistory ||
      departmentFilter === "all" ||
      employee.deptcode === departmentFilter;
    const matchesGender =
      genderFilter === "all" || employee.gender === genderFilter;
    const searchableFields = [
      employee.empno,
      employee.firstname,
      employee.lastname,
      ...(canViewJobHistory
        ? [
            employee.jobcode,
            employee.jobdesc,
            employee.deptcode,
            employee.deptname,
          ]
        : []),
      employee.sepdate,
      employee.employmentStatus,
    ];
    const matchesQuery = searchableFields
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(normalizedQuery);
    return matchesDepartment && matchesGender && matchesQuery;
  });

  function openDialog(nextDialog: "create" | EmployeeRecord) {
    setErrorMessage("");
    setDialog(nextDialog);
  }

  function submitEmployee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialog) return;

    const formData = new FormData(event.currentTarget);
    setErrorMessage("");
    startTransition(async () => {
      const result: EmployeeMutationResult =
        dialog === "create"
          ? await createEmployee(formData)
          : await updateEmployee(dialog.empno, formData);
      if (result.error) {
        setFeedback(null);
        setErrorMessage(result.error);
        return;
      }
      setDialog(null);
      setFeedback(result.success ?? "");
      router.refresh();
    });
  }

  function changeEmployeeRecordStatus(
    employee: EmployeeRecord,
    restore: boolean,
  ) {
    const employeeName =
      [employee.firstname, employee.lastname].filter(Boolean).join(" ") ||
      employee.empno;
    if (
      !restore &&
      !window.confirm(
        `Archive ${employeeName}? You can restore this record later.`,
      )
    ) {
      return;
    }

    startTransition(async () => {
      const result: EmployeeMutationResult = restore
        ? await restoreEmployee(employee.empno)
        : await deleteEmployee(employee.empno);
      if (result.error) {
        setFeedback(null);
        setErrorMessage(result.error);
        return;
      }
      setErrorMessage("");
      setFeedback(result.success ?? "");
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
        <a className="user-action-button" href="/dashboard/human_resources">
          Departments
        </a>
        {canViewJobHistory && (
          <a
            className="user-action-button"
            href="/dashboard/human_resources/job-history"
          >
            Job history
          </a>
        )}
      </div>

      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-[#668171]">
            Human resources
          </p>
          <h1 className="font-[Newsreader,Georgia,serif] text-4xl leading-tight text-[#172a24]">
            Employees
          </h1>
          <p className="mt-2 text-sm text-[#69766f]">
            Review employees, separation dates, and archived records.
          </p>
        </div>
        <p className="text-sm font-semibold text-[#55657d]">
          {visibleEmployees.length} of {filteredByEmployment.length} employees
        </p>
        {canAdd && (
          <button
            className="user-primary-button"
            disabled={isPending}
            onClick={() => openDialog("create")}
            type="button"
          >
            <Plus aria-hidden="true" size={17} />
            Add employee
          </button>
        )}
      </header>

      {feedback && (
        <p
          aria-live="polite"
          className="mb-4 text-sm text-[#315b48]"
          role="status"
        >
          {feedback}
        </p>
      )}
      {errorMessage && !dialog && (
        <p aria-live="polite" className="user-form-error mb-4" role="alert">
          {errorMessage}
        </p>
      )}

      <section aria-label="Employee list">
        <div className="mb-4 flex flex-wrap items-end gap-3">
          {canDelete && (
            <label className="user-field w-full max-w-[190px]">
              <span>Record status</span>
              <select
                onChange={(event) => {
                  const value = event.target.value;
                  setRecordFilter(
                    value === "archived" || value === "all" ? value : "active",
                  );
                }}
                value={recordFilter}
              >
                <option value="active">Active records</option>
                <option value="archived">Archived records</option>
                <option value="all">All records</option>
              </select>
            </label>
          )}
          <label className="user-field w-full max-w-[190px]">
            <span>Employment status</span>
            <select
              onChange={(event) => {
                const value = event.target.value;
                setEmploymentFilter(
                  value === "separated" || value === "all"
                    ? value
                    : "current",
                );
              }}
              value={employmentFilter}
            >
              <option value="current">Current employees</option>
              <option value="separated">Separated employees</option>
              <option value="all">All employment statuses</option>
            </select>
          </label>
          <label className="user-search">
            <Search aria-hidden="true" className="text-[#829087]" size={18} />
            <span className="sr-only">
              {canViewJobHistory
                ? "Search employees by number, name, job, department, or status"
                : "Search employees by number, name, or status"}
            </span>
            <input
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search employees"
              type="search"
              value={query}
            />
          </label>
          {canViewJobHistory && (
            <label className="user-field w-full max-w-[220px]">
              <span>Department</span>
              <select
                onChange={(event) => setDepartmentFilter(event.target.value)}
                value={departmentFilter}
              >
                <option value="all">All departments</option>
                {departments.map(([deptcode, deptname]) => (
                  <option key={deptcode} value={deptcode}>
                    {deptname}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="user-field w-full max-w-[180px]">
            <span>Gender</span>
            <select
              onChange={(event) => {
                const value = event.target.value;
                setGenderFilter(
                  value === "M" || value === "F" ? value : "all",
                );
              }}
              value={genderFilter}
            >
              <option value="all">All genders</option>
              <option value="F">Female</option>
              <option value="M">Male</option>
            </select>
          </label>
        </div>

        <div className="user-table-shell">
          <table className="user-table">
            <thead>
              <tr>
                <th scope="col">Employee</th>
                {canViewJobHistory && (
                  <>
                    <th scope="col">Job title</th>
                    <th scope="col">Department</th>
                  </>
                )}
                <th scope="col">Gender</th>
                <th scope="col">Hire date</th>
                <th scope="col">Employment</th>
                {(canEdit || canDelete) && (
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {visibleEmployees.map((employee) => (
                <tr key={employee.empno}>
                  <td>
                    <a
                      className="block font-semibold text-[#172a24] no-underline hover:underline"
                      href={`/dashboard/human_resources/employees/${encodeURIComponent(employee.empno)}`}
                    >
                      {[employee.firstname, employee.lastname]
                        .filter(Boolean)
                        .join(" ") || "Unnamed employee"}
                    </a>
                    <span className="mt-1 block text-xs text-[#69766f]">
                      {employee.empno}
                    </span>
                  </td>
                  {canViewJobHistory && (
                    <>
                      <td>{employee.jobdesc || "Not assigned"}</td>
                      <td>
                        {employee.deptname ||
                          employee.deptcode ||
                          "Not assigned"}
                      </td>
                    </>
                  )}
                  <td>
                    {employee.gender === "F"
                      ? "Female"
                      : employee.gender === "M"
                        ? "Male"
                        : "Not provided"}
                  </td>
                  <td>{employee.hiredate || "Not recorded"}</td>
                  <td>
                    <span className="block">
                      {employee.employmentStatus === "separated"
                        ? "Separated"
                        : "Current"}
                    </span>
                    {employee.sepdate && (
                      <span className="mt-1 block text-xs text-[#69766f]">
                        Separation: {employee.sepdate}
                      </span>
                    )}
                    {employee.is_deleted && (
                      <span className="mt-1 block text-xs font-semibold text-[#8a4b36]">
                        Archived
                      </span>
                    )}
                  </td>
                  {(canEdit || canDelete) && (
                    <td className="text-right">
                      <div className="inline-flex flex-wrap justify-end gap-2">
                        {canEdit && !employee.is_deleted && (
                          <button
                            aria-label={`Edit ${employee.firstname || ""} ${employee.lastname || employee.empno}`.trim()}
                            className="user-action-button"
                            disabled={isPending}
                            onClick={() => openDialog(employee)}
                            type="button"
                          >
                            <Pencil aria-hidden="true" size={15} />
                            <span>Edit</span>
                          </button>
                        )}
                        {canDelete && (
                          <button
                            aria-label={`${employee.is_deleted ? "Restore" : "Archive"} ${employee.firstname || ""} ${employee.lastname || employee.empno}`.trim()}
                            className="user-action-button"
                            disabled={isPending}
                            onClick={() =>
                              changeEmployeeRecordStatus(
                                employee,
                                employee.is_deleted,
                              )
                            }
                            type="button"
                          >
                            {employee.is_deleted ? (
                              <RotateCcw aria-hidden="true" size={15} />
                            ) : (
                              <Trash2 aria-hidden="true" size={15} />
                            )}
                            <span>
                              {employee.is_deleted ? "Restore" : "Archive"}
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

          {visibleEmployees.map((employee) => (
            <article
              className="user-mobile-card"
              key={`mobile-${employee.empno}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate font-semibold text-[#172a24]">
                    <a
                      className="text-inherit no-underline hover:underline"
                      href={`/dashboard/human_resources/employees/${encodeURIComponent(employee.empno)}`}
                    >
                    {[employee.firstname, employee.lastname]
                      .filter(Boolean)
                      .join(" ") || "Unnamed employee"}
                    </a>
                  </h2>
                  <p className="mt-1 text-xs text-[#69766f]">
                    {employee.empno}
                  </p>
                </div>
                <Users
                  aria-hidden="true"
                  className="shrink-0 text-[#829087]"
                  size={20}
                />
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                {canViewJobHistory && (
                  <>
                    <div>
                      <dt className="text-xs text-[#69766f]">Job title</dt>
                      <dd className="mt-1 font-medium text-[#172a24]">
                        {employee.jobdesc || "Not assigned"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#69766f]">Department</dt>
                      <dd className="mt-1 font-medium text-[#172a24]">
                        {employee.deptname ||
                          employee.deptcode ||
                          "Not assigned"}
                      </dd>
                    </div>
                  </>
                )}
                <div>
                  <dt className="text-xs text-[#69766f]">Gender</dt>
                  <dd className="mt-1 font-medium text-[#172a24]">
                    {employee.gender === "F"
                      ? "Female"
                      : employee.gender === "M"
                        ? "Male"
                        : "Not provided"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#69766f]">Hire date</dt>
                  <dd className="mt-1 font-medium text-[#172a24]">
                    {employee.hiredate || "Not recorded"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#69766f]">Employment</dt>
                  <dd className="mt-1 font-medium text-[#172a24]">
                    {employee.employmentStatus === "separated"
                      ? `Separated${employee.sepdate ? ` on ${employee.sepdate}` : ""}`
                      : "Current"}
                  </dd>
                </div>
              </dl>
              {employee.is_deleted && (
                <p className="mt-3 text-xs font-semibold text-[#8a4b36]">
                  Archived record
                </p>
              )}
              {(canEdit || canDelete) && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {canEdit && !employee.is_deleted && (
                    <button
                      aria-label={`Edit ${employee.firstname || ""} ${employee.lastname || employee.empno}`.trim()}
                      className="user-action-button"
                      disabled={isPending}
                      onClick={() => openDialog(employee)}
                      type="button"
                    >
                      <Pencil aria-hidden="true" size={15} />
                      <span>Edit</span>
                    </button>
                  )}
                  {canDelete && (
                    <button
                      aria-label={`${employee.is_deleted ? "Restore" : "Archive"} ${employee.firstname || ""} ${employee.lastname || employee.empno}`.trim()}
                      className="user-action-button"
                      disabled={isPending}
                      onClick={() =>
                        changeEmployeeRecordStatus(
                          employee,
                          employee.is_deleted,
                        )
                      }
                      type="button"
                    >
                      {employee.is_deleted ? (
                        <RotateCcw aria-hidden="true" size={15} />
                      ) : (
                        <Trash2 aria-hidden="true" size={15} />
                      )}
                      <span>
                        {employee.is_deleted ? "Restore" : "Archive"}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </article>
          ))}

          {visibleEmployees.length === 0 && (
            <div className="user-empty-state">
              <Users
                aria-hidden="true"
                className="mx-auto text-[#8fa59a]"
                size={30}
              />
              <h2 className="mt-3 font-semibold text-[#172a24]">
                No employees found
              </h2>
              <p className="mt-1 text-sm text-[#69766f]">
                {employees.length === 0
                  ? "Current employee records will appear here when available."
                  : "Try a different search or filter."}
              </p>
            </div>
          )}
        </div>
      </section>

      {dialog && (
        <dialog
          aria-labelledby="employee-dialog-title"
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
                id="employee-dialog-title"
              >
                {isCreate ? "Add employee" : "Edit employee"}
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
              key={selectedEmployee?.empno ?? "create"}
              onSubmit={submitEmployee}
            >
              <label className="user-field">
                <span>Employee number</span>
                <input
                  readOnly
                  value={
                    selectedEmployee?.empno ?? "Assigned automatically on save"
                  }
                />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="user-field">
                  <span>First name</span>
                  <input
                    autoFocus
                    defaultValue={selectedEmployee?.firstname ?? ""}
                    maxLength={15}
                    name="firstname"
                    required
                  />
                </label>
                <label className="user-field">
                  <span>Last name</span>
                  <input
                    defaultValue={selectedEmployee?.lastname ?? ""}
                    maxLength={15}
                    name="lastname"
                    required
                  />
                </label>
              </div>
              <label className="user-field">
                <span>Gender</span>
                <select
                  defaultValue={selectedEmployee?.gender ?? ""}
                  name="gender"
                >
                  <option value="">Not specified</option>
                  <option value="F">Female</option>
                  <option value="M">Male</option>
                </select>
              </label>
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="user-field">
                  <span>Birth date</span>
                  <input
                    defaultValue={selectedEmployee?.birthdate ?? ""}
                    name="birthdate"
                    type="date"
                  />
                </label>
                <label className="user-field">
                  <span>Hire date</span>
                  <input
                    defaultValue={selectedEmployee?.hiredate ?? ""}
                    name="hiredate"
                    type="date"
                  />
                </label>
                <label className="user-field">
                  <span>Separation date</span>
                  <input
                    defaultValue={selectedEmployee?.sepdate ?? ""}
                    name="sepdate"
                    type="date"
                  />
                </label>
              </div>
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
                      ? "Add employee"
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
