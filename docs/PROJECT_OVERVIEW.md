# Kayal Samayal — Project Overview

- **Website**: https://www.kayalsamayal.in
- **Repository**: https://github.com/soundhararajanmuthuvel-hub/Kayalsamayal (`main` branch)

## Architecture & Technology Stack
- **Frontend & API**: Next.js 16 (App Router), React, TypeScript, Tailwind CSS
- **Hosting**: Vercel
- **Database**: Google Sheets (`Products`, `Orders`, `Order Items`, `Coupons`, `Settings`, `Reviews`) via Google Apps Script Web App (`Code.gs`)
- **Payments**: Razorpay Online Payment (UPI, Cards, NetBanking, Wallets) — Cash on Delivery (COD) is disabled for new orders
- **Transactional Email**: Resend REST API (`orders@kayalsamayal.in`, reply-to `kayalsamayaloffical@gmail.com`)

## Key Features
- Storefront with product catalog, category pages, search, cart, and editorial brand storytelling
- Server-verified Razorpay checkout with coupon validation and automatic order confirmation email
- 1080px PNG Digital Order Receipt with Web Share API and PNG download fallback
- Admin ERP (`/admin`) for managing products, orders, coupons, customers, settings, social media links, and manual email resends
