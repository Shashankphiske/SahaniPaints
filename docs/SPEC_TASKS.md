# Tasks Specification

## Overview
The Tasks module tracks project-linked work items across the dashboard widget and the dedicated Tasks page.

---

## Pages & Components
- **Dashboard Widget:** `src/components/dashboard/TaskSection.tsx`
- **Tasks Page:** `src/pages/TasksPage.tsx` (Route: `/tasks`)

---

## Task Data Model
- `title` (required, unique per `projectId`)
- `description` (optional)
- `projectId` (required link to a project)
- `taskDate` (target/due date)
- `priority`: `HIGH` | `MODERATE` | `LOW`
- `status`: `TODO` | `INPROGRESS` | `COMPLETED`

---

## Dashboard Widget (`TaskSection.tsx`)
- Displays active tasks (tasks not marked `COMPLETED`).
- **Text Wrapping:** Long task titles/headings wrap cleanly onto new lines rather than truncating with `...`, ensuring the full task heading is always readable on the card.
- Shows project name badge, priority badge, and due date.
- Supports quick status updates, editing, and creating new tasks.

---

## Tasks Page (`TasksPage.tsx`)
- Full task management view with filtering by status, priority, and project.
- Supports creating, editing, updating status, and deleting tasks via `/v1/tasks`.

