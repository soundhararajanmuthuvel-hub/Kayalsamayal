# Kayal Samayal — Admin User Guide

## 1. Admin Login
- Visit `/admin/login` and sign in with your configured admin credentials.

## 2. Product Management (`/admin/products`)
- **Sync Sheet**: Fetches live product records from Google Sheets `Products` tab (auto-syncs every 30s).
- **Edit**: Update product name, category, tier, selling price, MRP, stock, and active status.
- **Delete**: Unused products can be permanently deleted; products with order history are deactivated (`Active = FALSE`) to preserve records.

## 3. Order Management (`/admin/orders`)
- View live orders synced from Google Sheets `Orders` tab.
- Update order status, tracking number, and courier details.
- **Resend Email**: Manually resend order confirmation email via `/api/admin/orders/resend-email`.

## 4. Coupon Management (`/admin/coupons`)
- Create, edit, activate/deactivate, or delete coupons.
- Unused coupons (`Used Count = 0`) are permanently deleted; used coupons (`Used Count > 0`) are deactivated (`Active = FALSE`) to preserve order history.

## 5. Settings (`/admin/settings`)
- Configure store name, WhatsApp support number, shipping charge, free shipping threshold, Instagram/YouTube URLs, and Video Gallery JSON.
