import {
  ArrowLeft,
  BriefcaseBusiness,
  CalendarDays,
  CircleDollarSign,
  MapPin,
  UserRound,
} from "lucide-react";

export type EmployeeProfileData = {
  empno: string;
  firstname: string | null;
  lastname: string | null;
  gender: "M" | "F" | null;
  birthdate: string | null;
  hiredate: string | null;
  sepdate: string | null;
  is_deleted: boolean;
};

export type EmployeeCurrentJob = {
  jobdesc: string | null;
  deptname: string | null;
  deptcode: string | null;
  effective_since: string | null;
};

export type EmployeeJobTimelineEntry = {
  jobcode: string;
  jobdesc: string | null;
  deptcode: string | null;
  deptname: string | null;
  effdate: string;
  salary: string | null;
  status: "previous" | "current" | "upcoming";
};

function formatDate(value: string | null): string {
  if (!value) return "Not recorded";
  return new Intl.DateTimeFormat("en-PH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00.000Z`));
}

function formatSalary(value: string | null): string {
  if (value === null || value === "") return "Not recorded";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value;
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  }).format(amount);
}

export function EmployeeProfile({
  employee,
  currentJob,
  timeline,
  canViewJobHistory,
  canViewBirthdate,
  employmentStatus,
}: {
  employee: EmployeeProfileData;
  currentJob: EmployeeCurrentJob | null;
  timeline: EmployeeJobTimelineEntry[];
  canViewJobHistory: boolean;
  canViewBirthdate: boolean;
  employmentStatus: "current" | "separated";
}) {
  const fullName =
    [employee.firstname, employee.lastname].filter(Boolean).join(" ") ||
    "Unnamed employee";

  return (
    <section className="users-main">
      <a
        className="mb-7 inline-flex items-center gap-2 text-sm font-semibold text-[#315b48] no-underline hover:underline"
        href="/dashboard/human_resources/employees"
      >
        <ArrowLeft aria-hidden="true" size={16} />
        Back to employees
      </a>

      <header className="mb-8 flex flex-wrap items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-[#dce9df] text-[#315b48]">
            <UserRound aria-hidden="true" size={30} />
          </span>
          <div>
            <p className="mb-1 text-xs font-bold uppercase tracking-[0.12em] text-[#668171]">
              Employee profile
            </p>
            <h1 className="font-[Newsreader,Georgia,serif] text-4xl leading-tight text-[#172a24]">
              {fullName}
            </h1>
            <p className="mt-1 text-sm text-[#69766f]">
              Employee number {employee.empno}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="rounded-full bg-[#e8f1eb] px-3 py-1.5 text-sm font-semibold text-[#315b48]">
            {employmentStatus === "separated" ? "Separated" : "Current"}
          </span>
          {employee.is_deleted && (
            <span className="rounded-full bg-[#f7e9e3] px-3 py-1.5 text-sm font-semibold text-[#8a4b36]">
              Archived
            </span>
          )}
        </div>
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section
          aria-labelledby="employee-details-heading"
          className="border-t-4 border-[#315b48] bg-white p-6 shadow-sm sm:p-8"
        >
          <h2
            className="font-[Newsreader,Georgia,serif] text-2xl text-[#172a24]"
            id="employee-details-heading"
          >
            Employee details
          </h2>
          <dl className="mt-6 grid gap-5 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-[#69766f]">
                Gender
              </dt>
              <dd className="mt-1 font-medium text-[#172a24]">
                {employee.gender === "F"
                  ? "Female"
                  : employee.gender === "M"
                    ? "Male"
                    : "Not provided"}
              </dd>
            </div>
            {canViewBirthdate && (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-[#69766f]">
                  Birth date
                </dt>
                <dd className="mt-1 font-medium text-[#172a24]">
                  {formatDate(employee.birthdate)}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-[#69766f]">
                Hire date
              </dt>
              <dd className="mt-1 font-medium text-[#172a24]">
                {formatDate(employee.hiredate)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-[#69766f]">
                Separation date
              </dt>
              <dd className="mt-1 font-medium text-[#172a24]">
                {formatDate(employee.sepdate)}
              </dd>
            </div>
          </dl>

          {canViewJobHistory && (
            <div className="mt-8 border-t border-[#e4e9e3] pt-6">
              <h3 className="flex items-center gap-2 font-semibold text-[#172a24]">
                <BriefcaseBusiness
                  aria-hidden="true"
                  className="text-[#668171]"
                  size={18}
                />
                Current assignment
              </h3>
              {currentJob ? (
                <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#69766f]">
                      Job
                    </dt>
                    <dd className="mt-1 font-medium text-[#172a24]">
                      {currentJob.jobdesc || "Not assigned"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#69766f]">
                      Department
                    </dt>
                    <dd className="mt-1 flex items-center gap-1 font-medium text-[#172a24]">
                      <MapPin aria-hidden="true" size={14} />
                      {currentJob.deptname ||
                        currentJob.deptcode ||
                        "Not assigned"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#69766f]">
                      Effective since
                    </dt>
                    <dd className="mt-1 flex items-center gap-1 font-medium text-[#172a24]">
                      <CalendarDays aria-hidden="true" size={14} />
                      {formatDate(currentJob.effective_since)}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-3 text-sm text-[#69766f]">
                  No current job assignment is recorded.
                </p>
              )}
            </div>
          )}
        </section>

        <section
          aria-labelledby="job-timeline-heading"
          className="border-t-4 border-[#829087] bg-white p-6 shadow-sm sm:p-8"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#668171]">
                Career history
              </p>
              <h2
                className="mt-1 font-[Newsreader,Georgia,serif] text-2xl text-[#172a24]"
                id="job-timeline-heading"
              >
                Job timeline
              </h2>
            </div>
            {canViewJobHistory && (
              <a
                className="user-action-button"
                href="/dashboard/human_resources/job-history"
              >
                Manage history
              </a>
            )}
          </div>

          {!canViewJobHistory ? (
            <p className="mt-6 rounded-lg bg-[#f7f8f5] p-4 text-sm text-[#69766f]">
              You do not have permission to view this employee&apos;s job
              history.
            </p>
          ) : timeline.length === 0 ? (
            <p className="mt-6 rounded-lg bg-[#f7f8f5] p-4 text-sm text-[#69766f]">
              No job-history entries are available for this employee.
            </p>
          ) : (
            <ol className="mt-7">
              {timeline.map((entry) => (
                <li
                  className="relative border-l border-[#dce3dc] pb-7 pl-6 last:border-transparent last:pb-0"
                  key={`${entry.jobcode}-${entry.effdate}`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[7px] top-1 size-3 rounded-full ring-4 ring-white ${
                      entry.status === "current"
                        ? "bg-[#315b48]"
                        : entry.status === "upcoming"
                          ? "bg-[#d58b39]"
                          : "bg-[#9aa79f]"
                    }`}
                  />
                  <article>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold text-[#172a24]">
                          {entry.jobdesc || entry.jobcode}
                        </h3>
                        <p className="mt-1 text-sm text-[#69766f]">
                          {entry.deptname ||
                            entry.deptcode ||
                            "No department assigned"}
                        </p>
                      </div>
                      <span className="rounded-full bg-[#f3f6fc] px-2.5 py-1 text-xs font-semibold capitalize text-[#55657d]">
                        {entry.status}
                      </span>
                    </div>
                    <p className="mt-2 flex items-center gap-1 text-sm text-[#69766f]">
                      <CalendarDays aria-hidden="true" size={14} />
                      Effective {formatDate(entry.effdate)}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-sm font-medium text-[#315b48]">
                      <CircleDollarSign aria-hidden="true" size={14} />
                      {formatSalary(entry.salary)}
                    </p>
                  </article>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </section>
  );
}
