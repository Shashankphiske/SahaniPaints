# Contractors & Work Logs Specification

## Overview
The Contractors module manages external painting/interior contractors, their square-footage work logs per project, and their outgoing payment records.

---

## Pages & Components
- **Contractors List:** `src/components/masters/ContractorsPage.tsx` (Route: `/masters/contractors`)
- **Contractor Detail View:** `src/components/masters/ContractorDashboard.tsx`
- **Contractor Payments Page:** `src/components/payments/ContractorPaymentsPage.tsx` (Route: `/contractor-payments`, **Admin-only**)

---

## `ContractorsPage.tsx`
- Uses `MasterPageLayout` and `DataTable` backed by `useMasterData<Contractor>("contractors")`.
- Displays contractor list: name, phone number, email, address, and type (`WEEKLY` / `MONTHLY`).
- Clicking a contractor row opens `ContractorDashboard`.
- Supports Create, Edit (via `MasterForm`), and Delete.

---

## `ContractorDashboard.tsx` (3 Tabs)

### 1. Overview Tab
- Shows contractor profile details and summary metrics:
  - Total work logged (sq. ft)
  - Total billed amount (`sqFt * pricePerSqFt`)
  - Total paid & balance (visible to **Admin only** via `isAdmin` guard)

### 2. Work Logs Tab
- Lists `contractor_work_logs` filtered to this contractor:
  - Date, Project name, Area (`sqFt`), Rate (`pricePerSqFt`, **Admin only**), Subtotal (`sqFt * pricePerSqFt`, **Admin only**), Material, Remarks.
- Allows adding/editing/deleting work logs.

### 3. Payments Tab (**Admin only**)
- Hidden from non-admin users (`isAdmin` check).
- Lists `contractor_payments` for this contractor (`amount`, `type`, `paymentMode`, `paymentDate`, `remarks`, optional `projectId`).
- Supports recording and deleting contractor payments.
