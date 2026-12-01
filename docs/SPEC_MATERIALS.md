# Materials, Requests & Wastage Specification

## Overview
The Materials module provides three dedicated pages for tracking material consumption, site low-stock requests, and material wastage across projects.

---

## Pages & Components
1. **Material Usage Logs:** `src/components/materials/MaterialLogsPage.tsx` (Route: `/material-usage`)
2. **Material Requests:** `src/components/materials/MaterialRequestsPage.tsx` (Route: `/material-requests`)
3. **Material Wastage Logs:** `src/components/materials/WastageMaterialLogsPage.tsx` (Route: `/material-wastage`)
4. **Dashboard Widget:** `src/components/dashboard/LowMaterialsSection.tsx`

---

## 1. Material Usage Logs (`/material-usage`)
- Backed by `/v1/project-material-logs`.
- Tracks daily quantities of products consumed on a project (`date`, `projectId`, `productId`, `quantity`).
- Supports filtering by project/date and adding, editing, or deleting usage logs.

---

## 2. Material Requests (`/material-requests`)
- Backed by `/v1/low-materials`.
- Tracks low-material requests raised from project sites (`projectId`, `material`, `quantity`, `date`, `approved`, `delivered`).
- Excludes `[WASTAGE]` entries (which are handled by the Wastage page).
- Provides action buttons to toggle **Approved** (`approved: true`) and **Delivered** (`delivered: true`) status.
- Also surfaced on the main dashboard via `LowMaterialsSection.tsx`.

---

## 3. Material Wastage Logs (`/material-wastage`)
- Backed by `/v1/wastage-materials`.
- Tracks wasted materials per project with parsed fields:
  - `projectName`, `material`, `color`, `shade`, `quantity`, `remarks`, `date`.
- Supports filtering by project and searching across material, color, shade, and remarks.



---

## Updates (20-Row Pagination & Searchable Dropdowns)

- **Material Usage Logs (`MaterialLogsPage`)**, **Material Requests (`MaterialRequestsPage`)**, and **Wastage Material Logs (`WastageMaterialLogsPage`)** all fetch **20 rows per batch** (`limit: 20`) via cursor pagination (`useInfiniteQuery` / `useMasterData`) and render `<LoadMoreFooter>` with a down-arrow **Load more** button at the bottom of each table.
- All project and product dropdowns use the centered `SearchableSelect` modal with 20-row pagination, Enter-to-search backend queries, and an in-modal **"Choose Pack Size"** prompt for multi-size products.
