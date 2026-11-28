# SPEC_DASHBOARD.md — Main Dashboard

## 1. Overview

The main dashboard is the home page rendered by `pages/Index.tsx`. It is what users see immediately after logging in. The dashboard provides a high-level snapshot of the business: running projects, revenue, tasks, cash flow, inquiries, and material alerts. Layout and data visibility adapt based on the user's role.

---

## 2. Layout

The dashboard uses `DashboardLayout` (from `components/layout/DashboardLayout.tsx`) which provides the sidebar and top bar shell. The main content area of the dashboard is divided into:

1. **Stat Cards Row** — 4 summary cards at the top
2. **Main Grid** — a responsive grid with the following widgets:
   - `ProjectSection` — running projects list
   - `TaskSection` — active tasks list
   - `CashFlowWidget` — admin-only financial cash flow tracker
   - `InquirySection` — open inquiries list
   - `LowMaterialsSection` — pending material requests

---

## 3. Stat Cards

There are four summary cards displayed in a horizontal row at the top of the dashboard.

### Card 1 — Running Projects
- **What it shows**: Count of projects with status `RUNNING` (or equivalent active status)
- **Visible to**: All users (admin and non-admin)
- **Click behavior**: Opens `DashboardCardDetailsModal` listing all running projects by name and status

### Card 2 — Total Value
- **What it shows**: Sum of `agreedPrice` (or `totalAmount`) across all active projects
- **Visible to**: Admin sees the actual value. Non-admin sees `0` or `₹0`
- **Click behavior**: Opens `DashboardCardDetailsModal` listing projects with their total value (admin only)

### Card 3 — Revenue Received
- **What it shows**: Sum of all incoming project payments (`project_payments` with `type = INCOMING`) across all projects
- **Visible to**: Admin only (non-admin sees `0`)
- **Click behavior**: Opens `DashboardCardDetailsModal` listing payments received

### Card 4 — Revenue Due
- **What it shows**: Total outstanding amount owed by customers across all projects. Calculated as `max(0, agreedPrice - paid)` aggregated across all active projects
- **Visible to**: Admin only (non-admin sees `0`)
- **Click behavior**: Opens `DashboardCardDetailsModal` listing projects with their outstanding dues

### Non-Admin Behavior
Non-admin users see the financial cards (Total Value, Revenue Received, Revenue Due) with a value of `0` or `₹0`. The cards are still rendered; they just display zero instead of real financial data. The Running Projects card always shows real data for all users.

---

## 4. DashboardCardDetailsModal (`components/dashboard/DashboardCardDetailsModal.tsx`)

### Purpose
A modal dialog (using shadcn/ui `Dialog`) that opens when the user clicks on any stat card. It shows a list of items related to the clicked card.

### Content by Card
- **Running Projects**: List of project names with their current status badge
- **Total Value**: List of projects with agreed price / total amount (admin only)
- **Revenue Received**: List of projects with total received amount
- **Revenue Due**: List of projects with outstanding due amount

### UI
- Modal title matches the card title
- Scrollable list inside the modal
- Each row shows the item name and relevant numeric value
- Close button at top right

---

## 5. ProjectSection (`components/dashboard/ProjectSection.tsx`)

### Purpose
Displays a compact list of running projects on the dashboard.

### Data
- Fetches projects with an active/running status (e.g., `GET /v1/projects?status=RUNNING`)
- Shows project name, customer name, and status badge

### UI
- Card with a "Running Projects" heading
- Each project is a row or mini-card with the project name and customer
- Clicking a project navigates to the project detail view on `ProjectsPage`

---

## 6. TaskSection (`components/dashboard/TaskSection.tsx`)

### Purpose
Shows a list of active tasks — tasks that are not yet `COMPLETED` or `CANCELLED`.

### Data
- Fetches tasks where status is not `COMPLETED` or `CANCELLED`
- Sorted by due date or priority

### Task Card Display
Each task card shows:
- **Title** — the full task title text. If the title is long, it wraps to multiple lines. There is no text truncation or ellipsis — the full heading is always visible
- **Project badge** — if the task is linked to a project, a badge shows the project name
- **Priority badge** — colored badge (e.g., HIGH = red, MEDIUM = yellow, LOW = green)
- **Due date** — displayed as a formatted date string

### UI Notes
- Task titles wrap naturally to new lines rather than being cut off
- The cards stack vertically in a scrollable section
- Clicking a task may open the task detail or navigate to `TasksPage`

---

## 7. CashFlowWidget (`components/dashboard/CashFlowWidget.tsx`)

### Purpose
Admin-only widget showing weekly cash flow — money coming in, going out, and the net result — plus a list of upcoming customer payment dues.

### Visibility
Only rendered when `isAdmin` is true. Non-admin users do not see this widget at all.

### Weekly Date Picker
- The widget has a date range picker that defaults to the **current Monday–Sunday week**
- The user can navigate to previous or future weeks
- All cash flow totals are recalculated whenever the date range changes

### Incoming Cash Flow
- Source: `project_payments` records where `type = "INCOMING"` and `paymentDate` falls within the selected week
- Represents money received from customers

### Outgoing Cash Flow
- Source: Three types of outgoing payments summed together:
  1. `labour_payments` — payments made to labours in that week
  2. `contractor_payments` — payments made to contractors in that week
  3. `project_payments` where `type = "OUTGOING"` — any project-level outgoing entries in that week
- Represents money paid out by the business

### Net Cash Flow
- `Net = Incoming - Outgoing`
- Displayed with color coding: green if positive, red if negative

### Upcoming Dues Section
- Lists customer projects where:
  - Project status is **not** `COMPLETED`
  - The outstanding due (`due = max(0, agreedPrice || totalAmount || 0) - paid`) is greater than zero
- Sorted by due amount descending (highest due first)
- **Excludes** contractor and labour dues — only customer-owed amounts
- **Excludes** `COMPLETED` projects
- Each row shows: project name, customer name, and due amount

---

## 8. InquirySection (`components/dashboard/InquirySection.tsx`)

### Purpose
Shows a list of open/pending customer inquiries on the dashboard.

### Data
- Fetches inquiries where `status = "OPEN"`
- Displays the most recent or most urgent inquiries

### Each Inquiry Shows
- Inquiry requester name
- Phone number
- Status badge
- Follow-up date (if set)
- Short description or address

### UI
- Compact list in a card
- Clicking an inquiry may open an inquiry detail modal or navigate to an inquiry management page

---

## 9. LowMaterialsSection (`components/dashboard/LowMaterialsSection.tsx`)

### Purpose
Shows pending material requests (items flagged as "low") that need attention — either approval or delivery.

### Data
- Fetches `low_materials` records where `approved = false` or `delivered = false`
- These are requests raised from project sites when a material is running low

### Each Row Shows
- Material name / description
- Quantity requested
- Project it was raised from
- Approval status and delivery status

### Quick Actions
- Approve button — marks the material request as approved
- Deliver button — marks the material request as delivered

---

## 10. Sidebar Navigation

The `AppSidebar` component provides navigation links to all major sections:
- Dashboard (home)
- Projects
- Tasks
- Masters (Customers, Interiors, Labours, Contractors, Products, etc.)
- Materials
- Payments
- Reports (admin only link)
- Settings

The `GlobalSearchBar` in the top bar allows searching across projects, tasks, customers, and other entities.
