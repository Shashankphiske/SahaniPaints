# SPEC_OVERVIEW.md — Frontend Architecture Overview

## 1. Technology Stack

### Core Framework
- **React 18** with **TypeScript** for type-safe component development
- **Vite** as the build tool and dev server — provides fast HMR (hot module replacement) during development and optimized production bundles
- The project is bootstrapped as a standard Vite + React + TypeScript template

### Styling
- **Tailwind CSS** — utility-first CSS framework used throughout. All layout, spacing, color, and typography are expressed via Tailwind utility classes. No separate CSS modules or global stylesheets are used for component styling.
- **shadcn/ui** — a component library built on top of Radix UI primitives, styled with Tailwind. Components like `Button`, `Card`, `Dialog`, `Table`, `Tabs`, `Select`, `Input`, `Badge`, `Popover`, etc. are sourced from shadcn/ui. These components are copied into the `src/components/ui/` folder and can be customized directly.

### Data Fetching
- **TanStack Query** (also known as React Query, `@tanstack/react-query`) is the exclusive data-fetching and server-state management layer. Every API call — whether a read (`useQuery`) or a write (`useMutation`) — goes through TanStack Query. This provides automatic caching, background refetching, loading/error states, and invalidation. No Redux or Zustand is used for server state.
- The `QueryClient` is set up at the app root and wraps the entire component tree via `QueryClientProvider`.

### Routing
- **React Router v6** (or v6+) manages client-side navigation. Routes are declared in `main.tsx` or `App.tsx` using `<BrowserRouter>`, `<Routes>`, and `<Route>`. Nested routes handle sub-views like master dashboards.
- `ProtectedRoute` components wrap routes that require authentication or specific roles.

### HTTP Client
- Axios or the native `fetch` API is used for HTTP calls, centralized in `src/api.ts` (and potentially split into domain-specific API files).

---

## 2. API Base URL Detection

The base URL for all API calls is determined at runtime in `src/api.ts`:

```
Development (localhost): http://localhost:3000
Production (any other host): https://your-render-url.onrender.com
```

The detection logic checks `window.location.hostname`. If it is `"localhost"` or `"127.0.0.1"`, the development URL is used; otherwise the production Render URL is used. This means no environment-variable swapping is required between builds — the same production bundle auto-detects which backend to call.

All API modules import the base URL from this single `api.ts` file, so changing the production URL in one place updates the entire app.

---

## 3. Deployment

- **Frontend**: Deployed on **Netlify** at `https://sahanipaints.netlify.app`. Netlify handles the build (runs `vite build`) and serves the `dist/` folder. A `_redirects` or `netlify.toml` file configures the SPA fallback so React Router handles 404s instead of Netlify.
- **Backend**: Deployed on **Render** (a cloud platform). The backend is a Node.js/Express server (or similar) that exposes a REST API consumed by this frontend.
- In development, both the Vite dev server and the backend run locally (backend on port 3000).

---

## 4. Authentication & Sessions

Authentication is cookie-based. The backend sets an **httpOnly cookie** on successful login. All subsequent API requests include this cookie automatically (the axios/fetch instance is configured with `credentials: "include"` or `withCredentials: true`). The frontend never manually stores a token in `localStorage` or `sessionStorage`.

The `AuthContext` and `useAuth()` hook expose the currently-logged-in user's data to any component in the tree. See `SPEC_AUTH.md` for full detail.

---

## 5. Folder Structure

```
frontend/
├── public/                   # Static assets served as-is
├── src/
│   ├── api.ts                # Base URL + shared axios/fetch instance
│   ├── main.tsx              # App entry point, QueryClientProvider, BrowserRouter
│   ├── App.tsx               # Route definitions
│   ├── types/                # Shared TypeScript interfaces and enums
│   ├── context/
│   │   └── AuthContext.tsx   # AuthProvider, useAuth hook
│   ├── hooks/                # Custom React hooks
│   ├── lib/                  # Utility functions (cn, formatters, etc.)
│   ├── components/
│   │   ├── ui/               # shadcn/ui primitive components
│   │   ├── common/           # Shared app components (ProtectedRoute, NavLink, etc.)
│   │   ├── layout/           # App shell (AppSidebar, DashboardLayout, GlobalSearchBar)
│   │   ├── dashboard/        # Dashboard-specific widgets
│   │   │   ├── CashFlowWidget.tsx
│   │   │   ├── DashboardCardDetailsModal.tsx
│   │   │   ├── InquirySection.tsx
│   │   │   ├── LowMaterialsSection.tsx
│   │   │   ├── ProjectSection.tsx
│   │   │   └── TaskSection.tsx
│   │   ├── masters/          # Master data pages and dashboards
│   │   │   ├── AreasPage.tsx
│   │   │   ├── BrandsPage.tsx
│   │   │   ├── ColorsPage.tsx
│   │   │   ├── ContractorDashboard.tsx
│   │   │   ├── ContractorsPage.tsx
│   │   │   ├── CustomerDashboard.tsx
│   │   │   ├── CustomersPage.tsx
│   │   │   ├── DataTable.tsx
│   │   │   ├── InteriorDashboard.tsx
│   │   │   ├── InteriorsPage.tsx
│   │   │   ├── LabourDashboard.tsx
│   │   │   ├── LaboursPage.tsx
│   │   │   ├── MasterForm.tsx
│   │   │   ├── MasterPageLayout.tsx
│   │   │   ├── ProductsPage.tsx
│   │   │   ├── SalesAssociateDashboard.tsx
│   │   │   ├── SalesAssociatePage.tsx
│   │   │   ├── SiteColorsPage.tsx
│   │   │   └── StoresPage.tsx
│   │   ├── materials/        # Material tracking pages
│   │   │   ├── MaterialLogsPage.tsx
│   │   │   ├── MaterialRequestsPage.tsx
│   │   │   └── WastageMaterialLogsPage.tsx
│   │   ├── payments/         # Payment pages
│   │   │   ├── ContractorPaymentsPage.tsx
│   │   │   ├── PaymentsPage.tsx
│   │   │   └── WeeklyDiaryPage.tsx
│   │   └── reports/          # Report tabs
│   │       ├── InteriorsReportTab.tsx
│   │       ├── PaymentsReportTab.tsx
│   │       ├── ProductsReportTab.tsx
│   │       └── ProjectsReportTab.tsx
│   └── pages/                # Top-level route page components
│       ├── LoginPage.tsx
│       ├── Index.tsx          # Main dashboard
│       ├── ProjectsPage.tsx
│       ├── TasksPage.tsx
│       ├── ReportsPage.tsx
│       ├── SettingsPage.tsx
│       ├── ChangePasswordPage.tsx
│       ├── ForgotPasswordPage.tsx
│       ├── LabourAttendancePage.tsx
│       └── LabourDailyLogPage.tsx
├── docs/                     # This documentation folder
├── index.html
├── vite.config.ts
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```

---

## 6. Component Conventions

- **Page components** (in `pages/`) are responsible for data fetching at the top level using `useQuery`. They pass data down as props to child components.
- **Master pages** (`components/masters/`) follow a consistent layout pattern using `MasterPageLayout`, which renders a list/table on the left and a dashboard/detail panel on the right (or as a drawer/modal).
- **`DataTable`** is a reusable table component used across master pages. It accepts columns and data props.
- **`MasterForm`** is a generic form component for creating/editing master records (customers, interiors, labours, contractors, etc.).
- **TanStack Query keys** follow a consistent naming convention per domain (e.g., `["projects"]`, `["labours"]`, `["tasks"]`) so cache invalidations are predictable.
- **Role-based rendering** is done inline in JSX using `isAdmin` from `useAuth()`. There is no routing-level role guard for most financial fields — the data is simply not rendered in the UI.

---

## 7. State Management Philosophy

- **Server state** (data from the API) is managed entirely by TanStack Query. Components never manually store API data in `useState` unless transforming it for local UI purposes.
- **UI state** (open/closed modals, selected tab, form input values) is managed with `useState` and `useReducer` locally within components.
- **Auth state** is global context (AuthContext), set once on login and cleared on logout.
- There is no global Redux store or Zustand store.

---

## 8. Pagination & Searchable Dropdown Conventions

### List / Table Pagination (`limit: 20` + `LoadMoreFooter`)
- All paginated list views (`useMasterData` and `useInfiniteQuery` pages) fetch **20 rows per batch** (`limit: 20`) using cursor pagination (`lastId`, `lastCreatedAt`).
- Tables render a shared `<LoadMoreFooter>` (`src/components/ui/LoadMoreFooter.tsx`) showing `<loaded> of <total> <items> loaded` and a down-arrow **Load more** button that triggers `fetchNextPage()` for the next 20 rows.
- Applied across Master pages (`MasterPageLayout`), `ProjectsPage`, `MaterialLogsPage`, `MaterialRequestsPage`, `WastageMaterialLogsPage`, `PaymentsPage`, `ContractorPaymentsPage`, and `LabourAttendancePage`.

### Searchable Dropdowns (`SearchableSelect`)
- `src/components/ui/SearchableSelect.tsx` renders a **centered modal card** via `createPortal(..., document.body)` instead of an inline dropdown.
- Shows **20 rows** initially (`PAGE_SIZE = 20`), with a footer showing `X of <total> shown` and a down-arrow **Load more** button wired to both local slicing and backend `fetchNextPage()` (`hasMoreBackend` / `onLoadMore`).
- Typing filters cached options locally; pressing **Enter** triggers backend search (`onEnter` -> `forceServerSearch`), and clearing/closing resets any active server search.
- Options with multiple `variants` (e.g. products with multiple pack sizes) prompt a **"Choose Pack Size"** step inside the modal before closing.
- Native `pointerdown`, `focusin`, `focusout`, `wheel`, and `touchmove` listeners on the portal root isolate it from parent Radix `<Dialog>` scroll-locks and focus traps.
