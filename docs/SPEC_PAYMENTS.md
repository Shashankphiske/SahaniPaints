# SPEC_PAYMENTS.md — Payments Module

## 1. Overview

The Payments module covers all financial transactions in the system: payments received from customers (project payments), wages paid to labours (labour payments), and amounts paid to contractors. All payment features are **admin-only** — non-admin users cannot view payment data.

The module has three main pages:
1. `PaymentsPage` — project payment ledger
2. `WeeklyDiaryPage` — the "Mangalwar Payment Book" for weekly labour payments
3. `ContractorPaymentsPage` — payment history for contractors

---

## 2. PaymentsPage (`components/payments/PaymentsPage.tsx`)

### Purpose
A global view of all project-related financial transactions — both money received from customers and money paid out in the context of a project.

### Admin-Only Access
This page (and all its data) is accessible only when `isAdmin === true`. Non-admin users are either redirected or shown an access-denied message.

### What It Shows
A table of `project_payments` records across all projects, with columns:
- **Date** — the date of the payment
- **Project** — which project the payment is associated with
- **Customer** — the customer for that project
- **Type** — `INCOMING` (received from customer) or `OUTGOING` (paid out for project)
- **Amount** — the transaction amount in INR
- **Mode** — the payment mode used
- **Notes/Description** — optional memo for the transaction

### Payment Modes
Supported payment modes include:
- `CASH`
- `UPI`
- `CHEQUE`
- `BANK_TRANSFER`
- (Other modes may exist depending on backend enum)

### Filters
- Filter by **project** (select from dropdown)
- Filter by **type** (INCOMING / OUTGOING / All)
- Filter by **date range**

### Add Payment Entry
A "Add Payment" button opens a form with:
- Project (dropdown)
- Date (date picker)
- Type: INCOMING or OUTGOING
- Amount
- Mode (dropdown)
- Notes (optional text)

Submitting calls `POST /v1/project-payments` and invalidates the payments query cache.

### Summary Row
At the bottom of the table (or in a header card), totals are shown:
- Total Incoming in the filtered period
- Total Outgoing in the filtered period
- Net (Incoming − Outgoing)

---

## 3. WeeklyDiaryPage — Mangalwar Payment Book (`components/payments/WeeklyDiaryPage.tsx`)

### Purpose
The "Mangalwar Payment Book" (Mangalwar = Tuesday in Hindi) tracks the weekly cash payments made to labours who have a fixed Tuesday payment amount set. It is named after the tradition of paying certain daily-wage workers every Tuesday.

### Admin-Only Access
This entire page is restricted to admin users.

### Which Labours Appear Here
Only labours who have a `tuesdayDiaryAmount` value set (greater than zero) appear in this diary. This field is configured on the labour's master record. Labours without this field set do not appear.

### What It Shows
- A list of labours with their `tuesdayDiaryAmount` per week
- For each Tuesday in the selected week/period, whether a payment has been recorded
- Running total of payments per labour

### Weekly Navigation
- A date picker or week navigator lets the admin select which week to view
- Defaults to the current week
- Shows the Tuesday date of each week prominently

### Payment Recording Workflow
1. Admin selects the relevant week
2. For each labour shown, the admin records whether the weekly payment was made
3. Recording a payment creates a `labour_payment` record with the `tuesdayDiaryAmount`, the labour's ID, and the date (the Tuesday of that week)
4. Paid vs. unpaid status is visually indicated (checkmark / pending)

### Why It Exists
Some labours work on a weekly payment cycle rather than a per-day basis. The Mangalwar book is a simplified interface specifically for this use case, separate from the general attendance-based payment calculation.

---

## 4. ContractorPaymentsPage (`components/payments/ContractorPaymentsPage.tsx`)

### Purpose
Shows all payment records made to contractors (`contractor_payments`), across all contractors or filtered to one.

### Admin-Only Access
Admin only.

### What It Shows
A table with:
- **Date** — payment date
- **Contractor** — name of the contractor
- **Amount** — amount paid
- **Mode** — payment mode (CASH, UPI, etc.)
- **Notes** — optional description

### Filters
- Filter by contractor (dropdown)
- Filter by date range

### Add Payment
A form to record a new contractor payment:
- Contractor (dropdown)
- Date
- Amount
- Mode
- Notes

Submitting calls `POST /v1/contractor-payments`.

---

## 5. Cash Flow Calculation Logic (from CashFlowWidget)

The CashFlowWidget on the dashboard uses the following logic to compute weekly cash flow. This section documents the calculation for reference:

### Incoming
```
Incoming = SUM of project_payments
           WHERE type = "INCOMING"
           AND paymentDate BETWEEN weekStart AND weekEnd
```

### Outgoing
```
Outgoing = SUM of labour_payments WHERE date BETWEEN weekStart AND weekEnd
         + SUM of contractor_payments WHERE date BETWEEN weekStart AND weekEnd
         + SUM of project_payments WHERE type = "OUTGOING" AND paymentDate BETWEEN weekStart AND weekEnd
```

### Net
```
Net = Incoming - Outgoing
```

A positive net means more cash came in than went out that week. A negative net means the business spent more than it received.

### Upcoming Dues
The dues listed in the CashFlowWidget are computed per project:
```
due = max(0, (agreedPrice OR totalAmount OR 0) - totalPaid)
```
Only projects where `status !== "COMPLETED"` and `due > 0` are included, sorted by `due` descending.

---

## 6. Payment Data Flow Summary

```
Customer pays → project_payment (type=INCOMING)
Business pays labour → labour_payment
Business pays contractor → contractor_payment
Project expense → project_payment (type=OUTGOING)
```

All four feed into the cash flow widget's weekly outgoing/incoming totals.
