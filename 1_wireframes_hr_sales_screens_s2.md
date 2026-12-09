# Sprint 2 — Wireframes: HR & Sales Screens

**Project:** Hope, Inc. ERP (Team Liquid PH)  
**Sprint:** S2 (Sprint 2)  
**Role:** UI/UX Designer  
**Assigned Designer:** Alvair Bales  
**Application Reference:** `hope page erp (1).html`  
**Status:** Completed

---

## 1. Sprint 2 Scope & Module Overview

Building on the Sprint 1 Customer and Product foundations, Sprint 2 covers the **Human Resources** (`Employees`, `Jobs`, `Departments`, and child `Job History`) and **Sales** (`Sales` transactions and child `Sale Lines`) modules. These screens allow Hope, Inc. staff to manage workforce assignments, salary histories, customer orders, and effective-dated line item pricing.

---

## 2. Information Architecture & Screen Inventory

| Screen ID | Screen Name | Trigger / Entry Point | Primary User Actions |
| :--- | :--- | :--- | :--- |
| `HR-01` | **HR Directory (Tabbed Sub-Views)** | Sidebar → `Human resources` | Switch sub-tabs (`Employees` / `Jobs` / `Departments`), Search, Sort, Filter status, Add, Edit, Delete, Open History |
| `HR-02` | **Add / Edit Employee Modal (`520px`)** | Click `+ Add new` or `Edit` on `Employees` | Auto-fill Emp No (`00001+`), enter Last/First Name, Gender, Birth/Hire/Separation dates |
| `HR-03` | **Employee Job History Modal (`900px`)** | Click `History` button on an Employee row | View chronological job, department, and salary progression; Add/Edit/Delete history rows |
| `SALE-01` | **Sales Transactions List** | Sidebar → `Sales` | Browse transactions sorted newest-first, view calculated `Total`, Search, Add/Edit/Delete, Open Lines |
| `SALE-02` | **Add / Edit Sale Modal (`520px`)** | Click `+ Add new` or `Edit` on `Sales` | Verify auto-generated Trans No (`TR000001+`), set Sales Date, pick Customer & Salesperson |
| `SALE-03` | **Sale Line Items Modal (`900px`)** | Click `Lines` button on any Sales row | Add/Edit/Delete products and quantities; auto-compute historical Unit Price & Line Amount |

---

## 3. Low-Fidelity Wireframe Layouts

### `HR-01`: Human Resources Sub-Navigation & Employee Table

```text
+---------------------------------------------------------------------------------------+
| [Sidebar: 268px] |  Human resources                                                   |
|  Hope, Inc. ERP  |  Employees, jobs and departments.                                  |
|  - Home          |                                                                    |
|  - Customers     |  (• Employees)   (• Jobs)   (• Departments)                        |
|  - Products      |                                                                    |
|  > HR            |  [Active | Inactive | All]         [Search employees... (x)] [+Add] |
|  - Sales         |  +---------------------------------------------------------------+ |
|  - Reports       |  | Emp no ^ | Last  | First | G | Hire date  | Sep date | Act   | |
|  - Users (Admin) |  +---------------------------------------------------------------+ |
|                  |  | 00001    | Smith | John  | M | 2010-05-11 | —        | [H][E]| |
|  [User Card]     |  | 00015    | Zulue | Maggi | F | 2010-07-05 | 2011-03  | [H][E]| |
|  [Sign out]      |  +---------------------------------------------------------------+ |
+---------------------------------------------------------------------------------------+
```

### `SALE-03`: Sale Line Items Modal (`900px`)

```text
+---------------------------------------------------------------------------------------+
|  Sale lines                                                                  [Close]  |
|  For TR000001                                                                         |
|                                                                                       |
|  [Active | Inactive | All]                    [Search sale lines... (x)]  [+ Add new] |
|  +----------------------------------------------------------------------------------+ |
|  | Product                   | Quantity | Unit price | Amount    | Actions          | |
|  +----------------------------------------------------------------------------------+ |
|  | AK0002 — Micro Innov.. Kb | 10       | $8.37      | $83.70    | [Edit] [Delete]  | |
|  | MD0001 — ASUS VS228H-P..   | 10       | $119.68    | $1,196.80 | [Edit] [Delete]  | |
|  +----------------------------------------------------------------------------------+ |
+---------------------------------------------------------------------------------------+
```

---

## 4. Field Specifications & Computed Rules

| Module / Field | Input Type / Source | Constraints & Business Rules |
| :--- | :--- | :--- |
| Employee: `no` | Text (Max 5) | Required, Unique, Pattern `^\d{5}$`, auto-incremented on Add, locked on Edit |
| Employee: `sep` | Date (`YYYY-MM-DD`) | Optional separation date; empty renders as `—` and counts employee as Active on Home & Reports |
| Job History: `(emp, date)` | Composite Key | Unique combination of Employee + Effective Date; locks both fields on Edit |
| Sales: `no` | Text (Upper, Max 8) | Required, Unique, Pattern `^TR\d{6}$`, auto-incremented (`TR000125+`), locked on Edit |
| Sales: `Total` | Computed Column | Sum of `qty * price(line.prod, sale.date)` across all active lines for the transaction |
| Sale Lines: `(trans, prod)` | Composite Key | Prevents duplicate product rows within the same transaction (`Edit that row instead`) |