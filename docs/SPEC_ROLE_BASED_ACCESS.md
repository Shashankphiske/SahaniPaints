# Role-Based Access Control (Frontend) Specification

## Overview
The frontend enforces role-based access at both the **route level** (`AdminProtected`) and the **component/UI level** (`isAdmin = user?.role === "ADMIN"`), ensuring non-admin users (`USER`, `SUPERVISOR`, `SALES_ASSOCIATE`, `INTERIOR`) cannot view financial figures or admin-only tools.

---

## Route-Level Protection (`src/App.tsx`)
Routes wrapped in `<AdminProtected>` (`<ProtectedRoute roles={["ADMIN"]}>`) are accessible **only** to `ADMIN` users:
- `/payments` (`PaymentsPage`)
- `/contractor-payments` (`ContractorPaymentsPage`)
- `/weekly-diary` (`WeeklyDiaryPage`)
- `/activity-logs` (`ActivityLogsPage`)
- `/reports` (`ReportsPage`)

All other protected routes use `<Protected>` (`<ProtectedRoute>`), which requires an authenticated session.

---

## Component-Level `isAdmin` Guards

| Area | What `ADMIN` Sees | What Non-`ADMIN` Sees |
|---|---|---|
| **Dashboard (`Index.tsx`)** | All 4 stat cards (Running Projects, Total Value, Revenue Received, Revenue Due) + `CashFlowWidget` | Only Running Projects count (financial cards zeroed/hidden); `CashFlowWidget` hidden |
| **Projects (`ProjectsPage.tsx`)** | Project prices, agreedPrice, totalAmount, paid, due, Quotation prices, **Payments** tab, **P&L** tab | Financial columns/cards hidden; **Payments** and **P&L** tabs hidden; Quotation prices hidden |
| **Labours (`LaboursPage` / `LabourDashboard`)** | `paymentPerDay`, `tuesdayPaymentAmount`, calculated pay, **Payments** tab | Wage columns & calculated pay hidden; **Payments** tab hidden |
| **Contractors (`ContractorsPage` / `ContractorDashboard`)** | `pricePerSqFt`, subtotal (`sqFt × rate`), **Payments** tab | Rate/subtotal columns hidden; **Payments** tab hidden |
| **Customers (`CustomerDashboard`)** | Total valuation, paid, due summary | Financial summary hidden |
| **Interiors (`InteriorDashboard`)** | `commissionFeePercentage` & commission amounts | Commission fields hidden |
| **Products (`ProductsPage`)** | Product `price` | Price hidden where gated |

