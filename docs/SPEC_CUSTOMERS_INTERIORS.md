# Customers & Interiors Specification

## Overview
The Customers and Interiors pages manage client profiles and interior designer partners, along with drill-down dashboards showing their associated projects and financial summaries.

---

## Pages & Components
- **Customers List:** `src/components/masters/CustomersPage.tsx` (Route: `/customers`)
- **Customer Detail:** `src/components/masters/CustomerDashboard.tsx`
- **Interiors List:** `src/components/masters/InteriorsPage.tsx` (Route: `/masters/interiors`)
- **Interior Detail:** `src/components/masters/InteriorDashboard.tsx`

---

## Customers (`CustomersPage.tsx` & `CustomerDashboard.tsx`)
- **Fields:** `name` (unique, required), `email`, `phonenumber`, `alternatePhonenumber`, `address`.
- **CustomerDashboard:**
  - Lists all projects belonging to the selected customer.
  - Shows project valuation, paid amount, and pending due (**Admin only** via `isAdmin` check).

---

## Interiors (`InteriorsPage.tsx` & `InteriorDashboard.tsx`)
- **Fields:** `name` (unique, required), `email`, `phonenumber`, `alternatePhonenumber`, `address`, `commissionFeePercentage` (**Admin only**).
- **InteriorDashboard:**
  - Lists all projects referred/managed by the interior designer.
  - Displays commission percentage and estimated/earned commission (**Admin only** via `isAdmin` check).
