"use client";

import {
  ArrowLeft,
  Briefcase,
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
  createJob,
  deleteJob,
  restoreJob,
  updateJob,
  type JobMutationResult,
} from "@/app/actions/jobs";

export type JobRecord = {
  jobcode: string;
  jobdesc: string | null;
  is_deleted: boolean;
};

type JobStatusFilter = "active" | "inactive" | "all";

export function JobList({
  jobs,
  canAdd,
  canEdit,
  canDelete,
}: {
  jobs: JobRecord[];
  canAdd: boolean;
  canEdit: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<JobStatusFilter>("active");
  const [dialog, setDialog] = useState<"create" | JobRecord | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedback, setFeedback] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);
  const [isPending, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isCreate = dialog === "create";
  const selectedJob = dialog !== null && dialog !== "create" ? dialog : null;

  useEffect(() => {
    if (dialog) dialogRef.current?.showModal();
  }, [dialog]);

  const normalizedQuery = query.trim().toLowerCase();
  const statusJobs = jobs.filter((job) => {
    if (!canDelete || statusFilter === "active") return !job.is_deleted;
    if (statusFilter === "inactive") return job.is_deleted;
    return true;
  });
  const visibleJobs = statusJobs.filter((job) =>
    `${job.jobcode} ${job.jobdesc ?? ""}`
      .toLowerCase()
      .includes(normalizedQuery),
  );
  const statusCounts = {
    active: jobs.filter((job) => !job.is_deleted).length,
    inactive: jobs.filter((job) => job.is_deleted).length,
    all: jobs.length,
  };

  function submitJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialog) return;

    const formData = new FormData(event.currentTarget);
    setErrorMessage("");
    startTransition(async () => {
      const result: JobMutationResult =
        dialog === "create"
          ? await createJob(formData)
          : await updateJob(dialog.jobcode, formData);
      if (result.error) {
        setErrorMessage(result.error);
        return;
      }
      setDialog(null);
      setFeedback({ message: result.success ?? "", isError: false });
      router.refresh();
    });
  }

  function openDialog(nextDialog: "create" | JobRecord) {
    setErrorMessage("");
    setDialog(nextDialog);
  }

  function changeJobStatus(job: JobRecord, restore: boolean) {
    const label = job.jobdesc || job.jobcode;
    if (!restore && !window.confirm(`Move ${label} to inactive jobs?`)) {
      return;
    }

    setFeedback(null);
    startTransition(async () => {
      const result: JobMutationResult = restore
        ? await restoreJob(job.jobcode)
        : await deleteJob(job.jobcode);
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
        <a
          className="user-action-button"
          href="/dashboard/human_resources"
        >
          Departments
        </a>
      </div>

      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-[#668171]">
            Human resources
          </p>
          <h1 className="font-[Newsreader,Georgia,serif] text-4xl leading-tight text-[#172a24]">
            Jobs
          </h1>
          <p className="mt-2 text-sm text-[#69766f]">
            Manage job codes and titles.
          </p>
        </div>
        <p className="text-sm font-semibold text-[#55657d]">
          {visibleJobs.length} of {statusJobs.length} jobs
        </p>
        {canAdd && (
          <button
            className="user-primary-button"
            onClick={() => openDialog("create")}
            type="button"
          >
            <Plus aria-hidden="true" size={17} />
            Add job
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
          aria-label="Filter jobs by status"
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

      <section aria-label="Job list">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <label className="user-search">
            <Search aria-hidden="true" className="text-[#829087]" size={18} />
            <span className="sr-only">Search jobs by code or title</span>
            <input
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search jobs"
              type="search"
              value={query}
            />
          </label>
        </div>

        <div className="user-table-shell">
          <table className="user-table">
            <thead>
              <tr>
                <th scope="col">Job code</th>
                <th scope="col">Job title</th>
                {(canEdit || canDelete) && (
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {visibleJobs.map((job) => (
                <tr key={job.jobcode}>
                  <td>
                    <span className="font-semibold text-[#172a24]">
                      {job.jobcode}
                    </span>
                  </td>
                  <td>
                    <span className="font-semibold text-[#172a24]">
                      {job.jobdesc || "Untitled job"}
                    </span>
                    {job.is_deleted && (
                      <span className="ml-2 text-xs font-medium text-[#8c4b35]">
                        Inactive
                      </span>
                    )}
                  </td>
                  {(canEdit || canDelete) && (
                    <td className="text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        {canEdit && !job.is_deleted && (
                          <button
                            aria-label={`Edit ${job.jobdesc || job.jobcode}`}
                            className="user-action-button"
                            onClick={() => openDialog(job)}
                            type="button"
                          >
                            <Pencil aria-hidden="true" size={15} />
                            <span>Edit</span>
                          </button>
                        )}
                        {canDelete && (
                          <button
                            aria-label={`${job.is_deleted ? "Restore" : "Delete"} ${job.jobdesc || job.jobcode}`}
                            className="user-action-button"
                            disabled={isPending}
                            onClick={() => changeJobStatus(job, job.is_deleted)}
                            type="button"
                          >
                            {job.is_deleted ? (
                              <RotateCcw aria-hidden="true" size={15} />
                            ) : (
                              <Trash2 aria-hidden="true" size={15} />
                            )}
                            <span>{job.is_deleted ? "Restore" : "Delete"}</span>
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>

          {visibleJobs.map((job) => (
            <article className="user-mobile-card" key={`mobile-${job.jobcode}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate font-semibold text-[#172a24]">
                    {job.jobdesc || "Untitled job"}
                  </h2>
                  <p className="mt-1 text-xs text-[#69766f]">{job.jobcode}</p>
                  {job.is_deleted && (
                    <span className="mt-1 block text-xs font-medium text-[#8c4b35]">
                      Inactive
                    </span>
                  )}
                </div>
                <Briefcase
                  aria-hidden="true"
                  className="shrink-0 text-[#829087]"
                  size={20}
                />
              </div>
              {(canEdit || canDelete) && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {canEdit && !job.is_deleted && (
                    <button
                      aria-label={`Edit ${job.jobdesc || job.jobcode}`}
                      className="user-action-button"
                      onClick={() => openDialog(job)}
                      type="button"
                    >
                      <Pencil aria-hidden="true" size={15} />
                      <span>Edit</span>
                    </button>
                  )}
                  {canDelete && (
                    <button
                      aria-label={`${job.is_deleted ? "Restore" : "Delete"} ${job.jobdesc || job.jobcode}`}
                      className="user-action-button"
                      disabled={isPending}
                      onClick={() => changeJobStatus(job, job.is_deleted)}
                      type="button"
                    >
                      {job.is_deleted ? (
                        <RotateCcw aria-hidden="true" size={15} />
                      ) : (
                        <Trash2 aria-hidden="true" size={15} />
                      )}
                      <span>{job.is_deleted ? "Restore" : "Delete"}</span>
                    </button>
                  )}
                </div>
              )}
            </article>
          ))}

          {visibleJobs.length === 0 && (
            <div className="user-empty-state">
              <Briefcase
                aria-hidden="true"
                className="mx-auto text-[#8fa59a]"
                size={30}
              />
              <h2 className="mt-3 font-semibold text-[#172a24]">
                No jobs found
              </h2>
              <p className="mt-1 text-sm text-[#69766f]">
                {normalizedQuery || statusFilter !== "active"
                  ? "Try a different search or status filter."
                  : "Job records will appear here when available."}
              </p>
            </div>
          )}
        </div>
      </section>

      {dialog && (
        <dialog
          aria-labelledby="job-dialog-title"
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
                id="job-dialog-title"
              >
                {isCreate ? "Add job" : "Edit job"}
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
              key={selectedJob?.jobcode ?? "create"}
              onSubmit={submitJob}
            >
              <label className="user-field">
                <span>Job code</span>
                {isCreate ? (
                  <input
                    autoCapitalize="characters"
                    autoFocus
                    maxLength={4}
                    name="jobcode"
                    pattern="[A-Za-z0-9]{1,4}"
                    required
                  />
                ) : (
                  <input readOnly value={selectedJob?.jobcode ?? ""} />
                )}
              </label>
              <label className="user-field">
                <span>Job title</span>
                <input
                  autoFocus={!isCreate}
                  defaultValue={selectedJob?.jobdesc ?? ""}
                  maxLength={20}
                  name="jobdesc"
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
                      ? "Add job"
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
