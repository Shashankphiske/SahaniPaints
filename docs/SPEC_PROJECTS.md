# SPEC_PROJECTS.md — Projects Module

## 1. Overview

The Projects module is the central feature of the application. It manages painting projects from creation through completion, tracking everything from customer and contractor details to materials used, payments received, and profit/loss.

The main entry point is `pages/ProjectsPage.tsx`.

---

## 2. ProjectsPage Layout

### View Toggle
The projects list supports two display modes:
- **Card Grid View** — project summary cards arranged in a responsive grid. Each card shows the project name, customer, status badge, project date, and (for admins) the agreed price.
- **Table View** — a tabular list using `DataTable` with sortable columns for name, customer, status, date, and financial totals.

A toggle button (icon-based) in the top-right of the page switches between views. The selected view may be persisted in `localStorage`.

### Filtering & Search
- Filter by **status**: All, Running, Completed, On Hold, Cancelled, Inquiry
- Search by project name or customer name via the global search bar or a local filter input

### Create New Project
A "New Project" button opens the `CreateProjectForm` as a dialog or slide-over panel.

---

## 3. CreateProjectForm

This form collects the following fields when creating or editing a project:

| Field           | Type / Options                                           | Notes |
|-----------------|----------------------------------------------------------|-------|
| `name`          | Text input                                               | Project name / title |
| `customer`      | Searchable dropdown (from customers master list)         | Required |
| `interior`      | Searchable dropdown (from interiors master list)         | Optional — the referring interior designer |
| `status`        | Dropdown: INQUIRY, RUNNING, ON_HOLD, COMPLETED, CANCELLED | Default: INQUIRY |
| `projectDate`   | Date picker                                              | Date the project starts or was created |
| `totalAmount`   | Number input                                             | Estimated total cost |
| `agreedPrice`   | Number input                                             | Final agreed price with the customer |
| `discount`      | Number input                                             | Discount amount or percentage |
| `discountType`  | Dropdown: FIXED / PERCENTAGE                             | Determines how discount is applied |
| `tax`           | Number input                                             | Tax amount or percentage |

Admin-only fields (like `agreedPrice`, `totalAmount`, `discount`, `tax`) may be hidden from non-admin users in the form.

After submission, the query cache for `["projects"]` is invalidated so the list refreshes automatically.

---

## 4. ProjectDetailView

Clicking on any project opens the `ProjectDetailView`, which displays all information about that project organized into **10 tabs**.

---

### Tab 1 — Overview

**Purpose**: Shows core project information and allows basic edits.

**What it shows**:
- Project name, status badge, project date
- Customer name and contact details
- Interior designer assigned (if any)
- Supervisor assigned to the project — a dropdown to assign/change the supervisor (a user with `SUPERVISOR` role)
- Notes or description field

**Edit behavior**: Fields may be edited inline or via an edit form. Changes trigger a `PATCH /v1/projects/:id` mutation.

---

### Tab 2 — Products

**Purpose**: Manages the materials allocated to this project (called `project_products`).

**What it shows**: A table of allocated products (materials/paints) for the project, with columns:
- Product name (the paint/material)
- Area (which part of the project — e.g., "Living Room", "Bedroom")
- Unit (measurement unit)
- Rate (price per unit — admin sees this)
- Litres Used (or quantity consumed)

**Actions**:
- Add a product allocation row (select product, area, enter quantity and rate)
- Edit or delete existing rows

---

### Tab 3 — Quotation

**Purpose**: Shows the computed cost quotation for the project, derived from the allocated products.

**How it's computed**:
- For each `project_product`, the subtotal = area coverage × rate
- All subtotals are summed to get the total quoted amount
- Discount and tax are applied on top

**Admin visibility**: Admin users see all prices and totals. Non-admin users see the product list but prices may be hidden or shown as dashes.

**Export**: The quotation may be exported as a PDF for sharing with the customer.

---

### Tab 4 — Payments

**Purpose**: The payment ledger for this project — all money received from the customer (incoming) and any project-related disbursements (outgoing).

**Admin only**: This entire tab is hidden from non-admin users.

**What it shows**:
- Table of payment entries with columns: date, type (INCOMING/OUTGOING), amount, payment mode, description/notes
- Running total of received and outstanding balance

**Actions**:
- Add a new payment entry (date, type, amount, mode, notes)
- Delete an entry

---

### Tab 5 — P&L (Profit & Loss)

**Purpose**: Shows the financial performance of the project — revenue vs. costs.

**Admin only**: This tab is hidden from non-admin users.

**What it shows**:
- Revenue: `agreedPrice` or total payments received
- Costs: sum of labour payments, contractor payments, and material costs attributed to this project
- Gross profit = Revenue − Costs
- Profit margin percentage

---

### Tab 6 — Material Requests

**Purpose**: Lists material shortage requests (`low_materials`) raised for this project. Workers on-site can flag when a material is running low.

**What it shows**:
- Table of requests with: material description, quantity needed, date raised, approved status, delivered status

**Actions**:
- **Approve button** — marks the request as approved (supervisor/admin action)
- **Deliver button** — marks the request as delivered (once the material has been sent to site)

These buttons update the `approved` and `delivered` boolean fields on the `low_materials` record.

---

### Tab 7 — Area Status

**Purpose**: Tracks which color or paint has been applied in which area of the project, and what stage the painting is at.

**Data model**: `project_area_colors` — each record links a project, an area (e.g., "Master Bedroom"), a color, and a stage.

**Stages** (examples):
- Putty
- Primer
- First Coat
- Final Coat

**What it shows**:
- Table with columns: Area name, Color applied, Stage, Date updated
- Visual progress indicator per area

**Actions**:
- Add a new area-color-stage record
- Update the stage for an existing area

---

### Tab 8 — Labour Crew

**Purpose**: Shows which labours are attached to this project, based on attendance records.

**How it works**: Labours are linked to projects through their attendance records (`labour_attendance`). This tab aggregates all attendance records for this project and lists the unique labours present.

**What it shows**:
- Labour name, attendance count, total shifts worked on this project
- Admin sees wages/pay totals

---

### Tab 9 — Contractor Logs

**Purpose**: Shows work log entries from contractors working on this project.

**Data**: `contractor_work_logs` filtered by this project.

**What it shows**:
- Table with: contractor name, date, square feet completed, rate per sq ft, subtotal (sqFt × rate)
- Admin sees financial totals; non-admin may see only physical progress

---

### Tab 10 — Material Used

**Purpose**: Shows a log of materials consumed on this project over time.

**Data**: `project_material_logs` filtered by this project.

**What it shows**:
- Table with: date, product/material name, quantity used
- Useful for reconciling allocated vs. actually consumed materials

---

## 5. Project Status Flow

```
INQUIRY → RUNNING → COMPLETED
                 ↘ ON_HOLD
                 ↘ CANCELLED
```

Status changes are made via the Overview tab's status dropdown or inline in the project list.


---

## Updates (Pagination, Searchable Dropdowns & Cost Formula)

- **Projects Table Pagination**: Fetches 20 projects per batch via `useMasterData("projects")` with `<LoadMoreFooter>` below the table to load the next 20 rows.
- **Searchable Dropdowns**: Customer, Interior Designer, Supervisor, Product, Contractor, and Area selectors use the centered `SearchableSelect` modal with 20-row pagination, Enter-to-search backend queries, and an in-modal **"Choose Pack Size"** prompt for multi-size products.
- **Profit / Loss Material Cost**: `ProfitLossTab` calculates each material log's cost as `qty * unitPrice` (since `product.price` is already the per-pack price), matching `MaterialLogsPage` and `MaterialUsedTab`.
