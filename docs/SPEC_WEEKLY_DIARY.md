# Weekly Diary (Mangalwar Payment Book) Specification

## Overview
The Weekly Diary page (`src/components/payments/WeeklyDiaryPage.tsx`, route `/weekly-diary`) is an **Admin-only** tool for managing weekly Tuesday payouts to labours and contractors.

---

## Access Control
- Route wrapped in `<AdminProtected>` (`ProtectedRoute roles={["ADMIN"]}`).
- Also checks `isAdmin = user?.role === "ADMIN"` inside the component.

---

## Core Concepts & Helpers
- **Tuesday Anchoring:**
  - `getMostRecentTuesday(fromDate)` calculates the most recent Tuesday relative to the selected/current date.
  - `getPreviousTuesday(tuesdayStr)` steps back 7 days to compare or copy from the previous Tuesday's diary.
- **Participants:**
  - **Labours:** Displays labours (with `type`: `WEEKLY` or `MONTHLY`, `paymentPerDay`, `tuesdayPaymentAmount`, `phonenumber`) and tracks entered payout `amount` and `received` status.
  - **Contractors:** Displays contractors (with `type`: `WEEKLY` or `MONTHLY`, `phonenumber`) and tracks entered payout `amount` and `received` status.

---

## Features
- **Diary Entry & Payout Recording:** Enter and submit weekly payments for labours (`/v1/labour-payments`) and contractors (`/v1/contractor-payments`) for the selected Tuesday.
- **History View (`DiaryEntry`):** Groups historical payments by date (`YYYY-MM-DD`), calculating `totalLabour`, `totalContractor`, and `grandTotal` for each Tuesday.
- **Copy Previous Week:** Supports copying amounts from the previous Tuesday to speed up recurring weekly payouts.
- **Drill-down:** Clicking a labour or contractor opens `LabourDashboard` or `ContractorDashboard` in a modal/view.
- **Realtime Updates:** Subscribes to Supabase realtime updates (`@/lib/realtime`).

