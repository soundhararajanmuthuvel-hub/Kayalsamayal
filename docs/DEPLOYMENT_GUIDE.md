# Kayal Samayal — Deployment Guide

## 1. Vercel Environment Variables
Configure the following in **Vercel → Project Settings → Environment Variables** (names only; never commit values):
- `NEXT_PUBLIC_KAYAL_API_URL`
- `NEXT_PUBLIC_KAYAL_SAMAYAL_API_URL`
- `RAZORPAY_KEY_ID`
- `NEXT_PUBLIC_RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`
- `SERVER_AUTH_SECRET`
- `EMAIL_API_KEY`
- `ORDER_EMAIL_FROM` (`Kayal Samayal <orders@kayalsamayal.in>`)
- `ORDER_EMAIL_REPLY_TO` (`kayalsamayaloffical@gmail.com`)

## 2. Google Apps Script Deployment
1. Open **Google Sheets → Extensions → Apps Script**.
2. Paste `google-apps-script/Code.gs`.
3. In **Project Settings → Script Properties**, set:
   - `KEY_ID`
   - `KEY_SECRET`
   - `SERVER_AUTH_SECRET`
   - `SPREADSHEET_ID`
4. Click **Deploy → Manage deployments → Edit → New version → Deploy**.

## 3. Rollback Procedure
- **Vercel**: Promote the previous working deployment in **Vercel → Deployments**.
- **Apps Script**: Select the previous version in **Deploy → Manage deployments**.
