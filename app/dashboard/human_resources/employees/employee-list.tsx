"use client";

import { ArrowLeft, Search, Users } from "lucide-react";
import { useState } from "react";

export type EmployeeRecord = {
  empno: string;
  firstname: string | null;
  lastname: string | null;
  gender: "M" | "F" | null;
  hiredate: string | null;
  jobcode: string | null;
  jobdesc: string | null;
  deptcode: string | null;
  deptname: string | null;
};

type GenderFilter = "all" | "M" | "F";

export function EmployeeList({ employees }: { employees: EmployeeRecord[] }) {
  const [query, setQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [genderFilter, setGenderFilter] = useState<GenderFilter>("all");
  const normalizedQuery = query.trim().toLowerCase();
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
  const visibleEmployees = employees.filter((employee) => {
    const matchesDepartment =
      departmentFilter === "all" || employee.deptcode === departmentFilter;
    const matchesGender =
      genderFilter === "all" || employee.gender === genderFilter;
    const searchableFields = [
      employee.empno,
      employee.firstname,
      employee.lastname,
      employee.jobcode,
      employee.jobdesc,
      employee.deptcode,
      employee.deptname,
    ];
    const matchesQuery = searchableFields
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(normalizedQuery);
    return matchesDepartment && matchesGender && matchesQuery;
  });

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
            Browse current employees by name, job, or department.
          </p>
        </div>
        <p className="text-sm font-semibold text-[#55657d]">
          {visibleEmployees.length} of {employees.length} employees
        </p>
      </header>

      <section aria-label="Employee list">
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <label className="user-search">
            <Search aria-hidden="true" className="text-[#829087]" size={18} />
            <span className="sr-only">
              Search employees by number, name, job, or department
            </span>
            <input
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search employees"
              type="search"
              value={query}
            />
          </label>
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
                <th scope="col">Job title</th>
                <th scope="col">Department</th>
                <th scope="col">Gender</th>
                <th scope="col">Hire date</th>
              </tr>
            </thead>
            <tbody>
              {visibleEmployees.map((employee) => (
                <tr key={employee.empno}>
                  <td>
                    <span className="block font-semibold text-[#172a24]">
                      {[employee.firstname, employee.lastname]
                        .filter(Boolean)
                        .join(" ") || "Unnamed employee"}
                    </span>
                    <span className="mt-1 block text-xs text-[#69766f]">
                      {employee.empno}
                    </span>
                  </td>
                  <td>{employee.jobdesc || "Not assigned"}</td>
                  <td>
                    {employee.deptname || employee.deptcode || "Not assigned"}
                  </td>
                  <td>
                    {employee.gender === "F"
                      ? "Female"
                      : employee.gender === "M"
                        ? "Male"
                        : "Not provided"}
                  </td>
                  <td>{employee.hiredate || "Not recorded"}</td>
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
                    {[employee.firstname, employee.lastname]
                      .filter(Boolean)
                      .join(" ") || "Unnamed employee"}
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
                <div>
                  <dt className="text-xs text-[#69766f]">Job title</dt>
                  <dd className="mt-1 font-medium text-[#172a24]">
                    {employee.jobdesc || "Not assigned"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#69766f]">Department</dt>
                  <dd className="mt-1 font-medium text-[#172a24]">
                    {employee.deptname || employee.deptcode || "Not assigned"}
                  </dd>
                </div>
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
              </dl>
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
    </section>
  );
}
