# Kayal Samayal — Known Issues & Required Actions

1. **Google Apps Script `KEY_SECRET` / `KEY_ID` & Latest Deployment**:
   - **Severity**: High
   - **Impact**: Live `?action=health` previously returned `"hasKeySecret": false`. Until `KEY_ID`, `KEY_SECRET`, and `SERVER_AUTH_SECRET` are set in Script Properties and `Code.gs` is deployed as a **New version**, Razorpay order persistence to `Orders` and `Order Items` will be rejected by Apps Script.
   - **Required Action**: Set Script Properties and deploy a New version in Google Apps Script.

2. **Resend Delivery Event Lookup**:
   - **Severity**: Low
   - **Impact**: `GET /emails/:id` returns HTTP `401` because `EMAIL_API_KEY` is scoped to send-only.
   - **Required Action**: Verify `delivered` status directly in the Resend Dashboard → **Emails** tab.
