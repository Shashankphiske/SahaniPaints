# Site Colors, Areas & Color Mapping Specification

## Overview
The Site Colors module manages the color catalog, room/surface areas, and project-specific area-to-color assignments with work stage tracking.

---

## Pages & Components
- **Colors Master:** `src/components/masters/ColorsPage.tsx` (Route: `/masters/colors`)
- **Areas Master:** `src/components/masters/AreasPage.tsx` (Route: `/masters/areas`)
- **Site Colors Page:** `src/components/masters/SiteColorsPage.tsx` (Route: `/masters/site-colors`)
- **Project Detail Tab:** **Area Status** tab inside `ProjectsPage.tsx`

---

## Features
1. **Colors (`/masters/colors`):**
   - Backed by `/v1/colors`.
   - Fields: `name` and optional `shade` (`@@unique([name, shade])`).
2. **Areas (`/masters/areas`):**
   - Backed by `/v1/areas`.
   - Fields: `name` (unique, e.g., `Living Room`, `Master Bedroom`, `Exterior`).
3. **Project Area Colors (`/masters/site-colors` & Project Area Status tab):**
   - Backed by `/v1/project-area-colors`.
   - Links `projectId`, `areaId`, `colorId`, optional `description`, and `stage` (default `"Putty"`, updated as painting progresses through stages).
   - Enforces unique `(projectId, areaId, colorId)` combinations.

