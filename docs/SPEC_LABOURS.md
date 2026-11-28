# SPEC_LABOURS.md — Labour Module

## 1. Overview

The Labour module manages the daily-wage workers (painters, helpers, etc.) employed on painting projects. It covers the master list of labours, their attendance tracking, wage calculations, and payment records.

Key components:
- `LaboursPage` — master list
- `LabourDashboard` — per-labour detail tabs
- `LabourAttendancePage` — daily attendance marking interface
- `LabourDailyLogPage` — log view for a specific day

---

## 2. LaboursPage (`components/masters/LaboursPage.tsx`)

### Purpose
Displays the full list of labours registered in the system.

### Layout
Uses `MasterPageLayout` with a list/table on the left. Clicking a labour opens their `LabourDashboard` on the right (or as a detail panel).

### Table Columns
| Column      | Visible To |
|-------------|------------|
| Name        | All users  |
| Wage Type   | All users  |
| Daily Wage  | Admin only |
| Phone       | All users  |
| Tuesday Diary Amount | Admin only |

Non-admin users see the labour list but wage-related columns are hidden — the cells show a dash or are simply absent from the table.

### Add Labour
A "Add Labour" button opens `MasterForm` pre-configured for labour creation.

**Labour fields in `MasterForm`**:
- `name` — full name
- `phone` — contact number
- `wageType` — dropdown: `DAILY`, `WEEKLY`, `MONTHLY`
- `dailyWage` — numeric amount (admin only field)
- `tuesdayDiaryAmount` — optional weekly Tuesday payment amount (admin only)
- Address / notes (optional)

---

## 3. Labour Wage Types

| Wage Type  | Meaning |
|------------|---------|
| `DAILY`    | Paid based on the number of work days / shifts attended |
| `WEEKLY`   | Paid a fixed amount each week (may use tuesdayDiaryAmount) |
| `MONTHLY`  | Paid a fixed monthly salary |

The `wageType` determines how the total pay is calculated in the LabourDashboard.

---

## 4. LabourDashboard (`components/masters/LabourDashboard.tsx`)

Clicking a labour in `LaboursPage` opens their personal dashboard with **3 tabs**:

---

### Tab 1 — Overview

**Purpose**: Summary statistics for this labour.

**What it shows**:
- Labour name, phone, wage type
- Total attendance days / shifts recorded
- Total calculated pay (admin sees the amount; non-admin sees this hidden)
- Current month / year stats

**Pay Calculation**:
- For `DAILY` wage: total pay = sum of `(workDayValue × dailyWage)` across all attendance records
- For `WEEKLY`: uses tuesdayDiaryAmount × number of weeks
- For `MONTHLY`: flat monthly amount

---

### Tab 2 — Attendance Ledger

**Purpose**: Full history of attendance records for this labour.

**What it shows**: A table of all `labour_attendance` records for this labour, with columns:
- **Date** — the date of attendance
- **Project** — which project the labour worked on that day
- **Shift** — the shift type worked
- **Work Day Value** — numeric fraction representing how much of a day was worked

**Shift Types and Work Day Values**:

| Shift  | Description            | Work Day Value |
|--------|------------------------|----------------|
| `DAY`  | Daytime shift only     | 0.5 (half day) or 1.0 |
| `NIGHT`| Night shift only       | 0.5 or 1.0 |
| `BOTH` | Day + Night (full day) | 1.0 |

The exact `workDayValue` for each shift is determined at attendance marking time and may vary based on business rules (e.g., a DAY-only shift might be 0.5 of a full day).

**Filtering**: The ledger can be filtered by month/year or by project.

---

### Tab 3 — Payments

**Purpose**: History of payments made to this labour.

**Admin only**: This tab is hidden from non-admin users.

**What it shows**: Table of `labour_payment` records with:
- Date
- Amount
- Payment mode (CASH, UPI, etc.)
- Notes

**Add Payment**: An "Add Payment" button (admin only) opens a form to record a new payment to this labour.

---

## 5. LabourAttendancePage (`pages/LabourAttendancePage.tsx`)

### Purpose
A dedicated page (accessible from the sidebar) for marking attendance for all labours on a given day.

### How It Works
- The page shows the current date by default; the admin/supervisor can change the date
- Lists all active labours
- For each labour, the user selects:
  - **Project** — which project the labour worked on (dropdown)
  - **Shift** — DAY / NIGHT / BOTH (dropdown)
  - A checkbox or toggle to mark the labour as "present"
- Submitting creates/updates `labour_attendance` records

### Who Can Use It
Any user with the appropriate access (typically admin and supervisor). The attendance marking itself does not require admin; it is a data entry function.

---

## 6. LabourDailyLogPage (`pages/LabourDailyLogPage.tsx`)

### Purpose
A read-only (or summary) view of which labours attended on a specific date, what project they worked on, and their shift.

### How It Works
- Date picker to select a day
- Table of attendance records for that day: labour name, project, shift, work day value
- Useful for quick reference — "who was on site on this date?"
- May also be used to review and edit same-day entries if needed

---

## 7. tuesdayDiaryAmount and Weekly Diary

The `tuesdayDiaryAmount` field on a labour record specifies a fixed weekly payment amount. When set, the labour appears in the **WeeklyDiaryPage** (Mangalwar Payment Book). See `SPEC_WEEKLY_DIARY.md` and `SPEC_PAYMENTS.md` for full details.

---

## 8. Data Endpoints

| Operation                | Endpoint                     |
|--------------------------|------------------------------|
| List labours             | `GET /v1/labours`            |
| Get one labour           | `GET /v1/labours/:id`        |
| Create labour            | `POST /v1/labours`           |
| Update labour            | `PATCH /v1/labours/:id`      |
| List attendance          | `GET /v1/labour-attendance?labourId=:id` |
| Mark attendance          | `POST /v1/labour-attendance` |
| List labour payments     | `GET /v1/labour-payments?labourId=:id` |
| Add labour payment       | `POST /v1/labour-payments`   |
