# Kayal Samayal — Test Report

| Test Case | Result | Notes |
|---|---|---|
| TypeScript (`npx tsc --noEmit`) | PASS | Exited with code 0 |
| Production Build (`npm run build`) | PASS | 75 static/dynamic routes built |
| Razorpay Live API Auth (`GET /v1/orders?count=1`) | PASS | HTTP 200 |
| Resend API Email Acceptance (`POST /emails`) | PASS | HTTP 200 |
| Apps Script `GET ?action=products` | PASS | Returned 35 products |
| Apps Script `GET ?action=admin_get_coupons` | PASS | Returned live coupons |
| Apps Script Invalid Auth Rejection | PASS | Rejected with `Unauthorized` |
| COD Order Creation (`POST /api/orders/cod`) | PASS (Disabled) | Returns HTTP 410 |
