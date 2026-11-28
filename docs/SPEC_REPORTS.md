# Reports & Business Intelligence Specification

## Overview
The Reports page (`src/pages/ReportsPage.tsx`, route `/reports`) provides **Admin-only** financial and operational analytics across four report tabs with date-range filtering.

---

## Access Control
- Route wrapped in `<AdminProtected>` (`ProtectedRoute roles={["ADMIN"]}`).
- Backend endpoints (`/v1/reports/projects`, `/payments`, `/interiors`, `/products`) also enforce `ADMIN` role and return `403` for non-admins.

---

## Date Range Filtering (`ReportsPage.tsx`)
- Collapsible filter panel with **Start Date**, **End Date**, **Apply**, and **Reset** (all-time) buttons.
- Quick date presets:
  - **This Month** (`month`)
  - **This Quarter** (`quarter`)
  - **This Year** (`year`)

---

## Report Tabs
1. **Projects (`ProjectsReportTab.tsx`):** Fetches `/v1/reports/projects` — displays project valuations, paid amounts, dues, and status breakdowns.
2. **Payments (`PaymentsReportTab.tsx`):** Fetches `/v1/reports/payments` — displays incoming vs. outgoing payment trends and mode breakdowns.
3. **Interiors (`InteriorsReportTab.tsx`):** Fetches `/v1/reports/interiors` — displays projects and commissions grouped by interior designer.
4. **Products (`ProductsReportTab.tsx`):** Fetches `/v1/reports/products` — displays product usage and allocation analytics.

