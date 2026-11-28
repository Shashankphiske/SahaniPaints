# SPEC_AUTH.md — Authentication & Authorization

## 1. Overview

The application uses a **session-cookie-based authentication** model. When a user logs in successfully, the backend sets an `httpOnly` cookie on the response. The browser stores and automatically sends this cookie with every subsequent request to the same origin, so the frontend never has to manually attach tokens.

---

## 2. LoginPage (`pages/LoginPage.tsx`)

### Purpose
The login page is the entry point for unauthenticated users. All protected routes redirect here if no active session is detected.

### UI Elements
- **Username field** — text input
- **Password field** — password input (characters hidden)
- **Login button** — submits the form
- **Forgot Password link** — navigates to `ForgotPasswordPage`

### Login Flow
1. User fills in username and password and clicks Login.
2. The form calls the login API endpoint (`POST /v1/auth/login`) via a TanStack Query `useMutation`.
3. On success, the backend sets the `httpOnly` session cookie and returns the user object.
4. The `AuthContext` stores the returned user object in React state.
5. React Router redirects the user to the main dashboard (`/`).
6. On failure (wrong credentials, locked account, etc.), an error message is displayed inline.

### Redirect Behavior
- If the user is already logged in (session cookie valid), visiting `/login` redirects them to `/`.
- After logout, the user is sent back to `/login`.

---

## 3. AuthContext & `useAuth()` Hook

### Location
`src/context/AuthContext.tsx`

### What It Provides
The `AuthContext` is a React context that wraps the entire app (placed at or near the root in `main.tsx`/`App.tsx`). Any component can call `useAuth()` to access:

```typescript
interface User {
  id: string | number;
  role: "ADMIN" | "USER" | "SUPERVISOR" | "SALES_ASSOCIATE" | "INTERIOR";
  access: string[];   // array of page/feature keys the user is allowed to see
  username: string;
}

interface AuthContextValue {
  user: User | null;
  isAdmin: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}
```

### Session Persistence
- On app load, `AuthContext` calls a "me" or "session check" API endpoint (e.g., `GET /v1/auth/me`) to restore session from the existing cookie.
- If the cookie is valid, the backend returns the user object and the context stores it.
- If the cookie is expired or absent, the context sets `user` to `null`, and `ProtectedRoute` redirects to login.
- This means a page refresh does not log the user out — the session persists as long as the cookie is valid.

### `isAdmin` Computed Value
```typescript
const isAdmin = user?.role === "ADMIN";
```
This boolean is derived from `user.role` and is the primary guard used throughout the UI to show or hide financial data, admin-only tabs, and admin-only pages.

---

## 4. Role System

The application defines five roles:

| Role             | Description |
|------------------|-------------|
| `ADMIN`          | Full access to all data including financial figures, reports, wages, commissions, and all management features. |
| `USER`           | General access; financial data hidden. |
| `SUPERVISOR`     | Oversees projects; financial data hidden. |
| `SALES_ASSOCIATE`| Sales-focused role; financial data hidden. |
| `INTERIOR`       | Interior designer role; commission details hidden. |

### `isAdmin` Guard Pattern
The most common pattern in the codebase is a simple inline conditional in JSX:

```tsx
{isAdmin && <PaymentsTab />}
{isAdmin && <span>{labour.dailyWage}</span>}
{isAdmin ? formatCurrency(value) : "—"}
```

Non-admin users see placeholder dashes, zeros, or hidden sections — not error messages.

### `access[]` Array
The `access` array on the user object is a list of string keys representing which pages or sections the user has been granted access to. This allows finer-grained control beyond just the role — an admin can grant a non-admin user access to specific modules. `ProtectedRoute` checks this array for page-level access.

---

## 5. ProtectedRoute Component

### Location
`src/components/common/ProtectedRoute.tsx`

### Purpose
Wraps any route that requires authentication or specific access. It checks:
1. Is there a logged-in user (`user !== null`)? If not, redirect to `/login`.
2. Does the user's `access[]` array include the required key for this route? If not, show an "Access Denied" message or redirect.

### Usage in Router
```tsx
<Route path="/reports" element={
  <ProtectedRoute requiredAccess="reports">
    <ReportsPage />
  </ProtectedRoute>
} />
```

The `requiredAccess` prop (a string key) is checked against `user.access`. Admins typically have all keys in their access array by default.

---

## 6. ForgotPasswordPage (`pages/ForgotPasswordPage.tsx`)

### Purpose
Allows a user to request a password reset if they have forgotten their password.

### Flow
1. User enters their username or email.
2. The form submits to a backend endpoint (`POST /v1/auth/forgot-password` or similar).
3. The backend sends a reset link or OTP to the user's registered email/phone.
4. A success message is shown, telling the user to check their email.

---

## 7. ChangePasswordPage (`pages/ChangePasswordPage.tsx`)

### Purpose
Allows a logged-in user to change their own password, or allows a user arriving from a password reset link to set a new password.

### Flow
1. User enters their current password (or a reset token from the URL).
2. User enters and confirms the new password.
3. Form validates that both new password fields match.
4. Submits to `POST /v1/auth/change-password` or similar.
5. On success, the user is redirected to login (or stays logged in, depending on backend behavior).

---

## 8. Logout

The `LogoutDialog` component (in `components/common/`) shows a confirmation dialog before logging out. On confirmation:
1. `logout()` from `useAuth()` is called.
2. This calls `POST /v1/auth/logout` on the backend, which clears the session cookie.
3. The `AuthContext` sets `user` to `null`.
4. React Router redirects to `/login`.

---

## 9. SettingsPage — User & Authorization Management

### Location
`pages/SettingsPage.tsx`

### Purpose
Admin-only page for managing users — creating new user accounts, updating roles, and managing the `access[]` array for each user.

### Features
- List of all users with their role and access permissions
- Create new user (admin sets username, temporary password, role, and access keys)
- Edit user role or access
- Reset another user's password (admin privilege)

---

## 10. Session Security Notes

- Cookies are `httpOnly` (not accessible from JavaScript, preventing XSS token theft).
- Cookies are `Secure` in production (only sent over HTTPS).
- The backend manages cookie expiry (typically a sliding session).
- The frontend has no access to the raw session token — it only knows whether a session exists by whether the "me" endpoint returns a user object.
