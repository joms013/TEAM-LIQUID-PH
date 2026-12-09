# Sprint 4 Mid-Sprint Check & Impediment Log (S4-SM-02)

- **Project:** Hope, Inc. ERP System (`joms013/TEAM-LIQUID-PH`)
- **Scrum Master:** Jomar Danielle P. Gonzales
- **Date:** December 8, 2026
- **Sprint Goal:** Finalize UI consistency, resolve remaining bugs/migrations, and deploy live ERP system to Vercel for Thursday defense.

## 1. Mid-Sprint Team Status Summary
- **Khylle Ancheta (Developer):** Completed final bug fixes and code integration (`PR #136` merged to `main`). Preparing `.env.local` keys for Vercel deployment.
- **Gerard Kim Ng (DB Admin):** Completed Sprint 4 database schema migrations and updates (`PR #135` and `PR #137` merged to `main`).
- **Alvair Bales (UI/UX Designer):** Finalizing hi-fi mockups, handoff notes, and final UI consistency pass across all 6 ERP modules.
- **Anjo Labasan (Tester):** Executing end-to-end UAT and regression testing on Sprint 4 features prior to Thursday defense.
- **Jomar Danielle P. Gonzales (Scrum Master):** Completed Sprint 4 backlog tracking on GitHub Issues, standardized `.github/PULL_REQUEST_TEMPLATE.md`, and initiated Vercel cloud deployment.

## 2. Impediment Log
| ID | Impediment / Blocker | Affected Area | Resolution / Action Taken | Status |
| :--- | :--- | :--- | :--- | :--- |
| IMP-01 | Outdated Sprint 1 Pull Request (`#57`) causing potential merge conflicts with `main` | GitHub Repository | Closed outdated `PR #57` and merged latest DB and code PRs (`#135`, `#136`, `#137`). | Resolved |
| IMP-02 | GitHub Mobile App auto-redirect blocking Vercel OAuth installation on mobile | Deployment / DevOps | Disabled supported link auto-open on mobile, completed Vercel GitHub App installation, and configured `team-liquid-ph` import. | Resolved |
| IMP-03 | Production environment variables (`NEXT_PUBLIC_SUPABASE_URL` & `ANON_KEY`) needed for live Vercel build | Deployment / Database | Requested production `.env.local` keys from Developer/DB Admin for injection into Vercel Environment Variables. | In Progress |
