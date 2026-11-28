# Products & Brands Specification

## Overview
The Products and Brands pages manage the paint/material catalog, pack sizes, pricing, coverage rates, and token eligibility.

---

## Pages & Components
- **Brands Page:** `src/components/masters/BrandsPage.tsx` (Route: `/masters/brands`)
- **Products Page:** `src/components/masters/ProductsPage.tsx` (Route: `/masters/products`)
- **Shared Form:** `src/components/masters/MasterForm.tsx`

---

## Brands (`BrandsPage.tsx`)
- Uses `MasterPageLayout` and `useMasterData<Brand>("brands")`.
- Fields: `name` (required, unique), `description` (optional).
- Supports Create, Edit, and Delete.

---

## Products (`ProductsPage.tsx`)
- Uses `MasterPageLayout` and `useMasterData<Product>("products")`.
- Supports filtering by brand.
- **Product Fields (`MasterForm`):**
  - `name` (required)
  - `brandId` (brand selector)
  - `size` (pack size dropdown/input, e.g., `1ltr`, `4ltr`, `10ltr`, `20ltr`; default `1ltr`)
  - `price` (numeric price — hidden from non-admins where financial columns are gated)
  - `coverageSqFt` (optional coverage per sq.ft)
  - `coverageRnFt` (optional coverage per rn.ft)
  - `hasToken` (boolean toggle indicating whether the product has a painter token)
- **Uniqueness:** `[name, size]` is unique on the backend, allowing multiple pack sizes of the same product name.
- **Dropdown Display:** In project product selectors, products are displayed with both their `name` and `size` (e.g., `Apex Ultima (4ltr)`) so pack variations are clearly distinguishable.
