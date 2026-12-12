# Kayal Samayal — Security Audit & Remediation Report

## 1. Admin Authentication (High → Remediated)
- **Root Cause**: `src/lib/admin-auth.ts` previously validated `NEXT_PUBLIC_ADMIN_PASSWORD` / hardcoded fallback `"admin@kayal2026"` in browser JS and stored auth state only in `localStorage`. `/api/admin/*` routes had no session check.
- **Fix**:
  - Created `src/lib/admin-session.ts` with HMAC-SHA256 signed `HttpOnly` cookie (`kayal_admin_session`, 8h TTL, `SameSite=Lax`, `Secure` in production) using `SERVER_AUTH_SECRET`, plus brute-force rate limiting (5 failed attempts / 15 min).
  - Created `src/app/api/admin/auth/route.ts` (`POST` login against server-side `ADMIN_USERNAME`/`ADMIN_PASSWORD`, `GET` session check, `DELETE` logout).
  - Protected `/api/admin/orders`, `/api/admin/products`, `/api/admin/coupons`, and `/api/admin/orders/resend-email` with `requireAdminSession(req)` returning `401 Unauthorized`.

## 2. Resend Email Endpoint Security (High → Remediated)
- **Root Cause**: `/api/admin/orders/resend-email` previously accepted `customerEmail`, `items`, `grandTotal`, and `paymentStatus` from the client without an admin session check.
- **Fix**: Requires `requireAdminSession(req)`, accepts only `orderId`, fetches the authoritative order from Google Sheets (`?action=order&id=...`), verifies `Paid` / `Signature Verified === "Yes"`, and logs `[ADMIN_RESEND_EMAIL]`.

## 3. COD Removal (Medium → Remediated)
- **Fix**: `/api/orders/cod` returns HTTP `410 Gone`; `Code.gs` rejects new COD orders and defaults `cod_enabled` to `"false"`; `TrustAssuranceStrip` and `email.ts` COD wording removed; historical COD orders preserved.

## 4. Remaining Blocked Checks
- Live Google Apps Script `KEY_ID` / `KEY_SECRET` / `SERVER_AUTH_SECRET` Script Properties & New version deployment must be completed in Google Apps Script.
- Resend delivery event lookup (`GET /emails/:id`) requires dashboard access (send-only `EMAIL_API_KEY`).
