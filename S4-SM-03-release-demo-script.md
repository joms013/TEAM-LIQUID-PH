# Sprint 4 Release Checklist & Demo Script (S4-SM-03)

- **Project:** Hope, Inc. ERP System (`joms013/TEAM-LIQUID-PH`)
- **Scrum Master:** Jomar Danielle P. Gonzales
- **Target Release:** Thursday Defense Presentation

## Part A: Pre-Defense Release Checklist
- [ ] All Sprint 1–4 GitHub Issues created and tracked on the project board.
- [ ] Database migrations (`#135`, `#137`) and code fixes (`#136`) merged cleanly into `main`.
- [ ] Pull Request template (`.github/PULL_REQUEST_TEMPLATE.md`) active in repository.
- [ ] Mid-sprint check and impediment log (`S4-SM-02`) documented.
- [ ] Vercel project connected to `joms013/TEAM-LIQUID-PH` (`main` branch) with Supabase `.env` keys configured.
- [ ] Live Vercel URL tested on desktop browser (login, CRUD operations, and report generation verified).
- [ ] Test accounts verified (`Superadmin@hope.com` and role-based staff accounts).

## Part B: Thursday Defense Demo Script (6 Modules)
1. **Introduction & Authentication Module:** Open the live Vercel link, introduce the Hope, Inc. ERP architecture (Next.js + Supabase), and log in as Superadmin to show role-based access control.
2. **Core Operations / Master Data Module:** Demonstrate creating and updating records, highlighting real-time persistence in Supabase.
3. **Transaction / Workflow Module:** Walk through an end-to-end operational transaction (request, approval, and status update).
4. **Finance / Payments & Balances Module:** Show payment tracking, balance calculations, and transaction validation.
5. **Reports & Print/Export Module:** Open the Reports screen, apply date/status filters, and demonstrate the **Print / Save as PDF** functionality.
6. **Audit Logs & User Management Module:** Show the system audit trail logging recent demo actions and user role permissions.
