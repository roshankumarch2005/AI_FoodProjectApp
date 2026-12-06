# OrderIt — AI Food Discovery & Restaurant Commerce Platform

Full-stack food ordering, discovery, and operations platform built with MERN, Redux Toolkit, Stripe Checkout, Cloudinary, and Groq AI (`llama-3.1-8b-instant`).

## Live Deployment

- **Frontend (Vercel):** [https://ai-food-project-app-smoky.vercel.app/](https://ai-food-project-app-smoky.vercel.app/)
- **Backend (Render):** [https://ai-food-backend-mzbk.onrender.com/](https://ai-food-backend-mzbk.onrender.com/)

## Core Capabilities

- **Customer AI Craving Concierge (`POST /api/v1/ai/recommend`):** Parses natural-language cravings (dietary preference, spice level, allergen exclusions, price ceiling, meal timing) via Groq JSON mode with deterministic fallback scoring across live menus and restaurants.
- **Live Customer Reviews & AI Sentiment (`GET/PUT /api/v1/ai/stores/:id/review(s)`):** Verified review feed and interactive submission that refreshes restaurant sentiment, summary takeaways, and top customer mentions.
- **AI Dish Metadata & Catalog Enrichment (`Fooditem.jsx`, `AdminDashboard.jsx`):** Customer-visible dietary tags, allergen warnings, serving sizes, and best meal timings on menu cards plus one-click admin AI generation and batch enrichment.
- **Hardened Stripe Checkout & Promo Coupons (`paymentController.js`, `couponController.js`):** Server-authoritative cart pricing from MongoDB, stock validation, conditional free delivery (`₹499+`), admin-protected coupon management, promo validation with dynamic Stripe Coupons, and idempotent order creation (`PaymentIntent` dedupe + `isNew` stock guard).
- **Security & Access Control:** JWT authentication with Bearer/cookie support, role-based authorization (`admin` vs `user`), order ownership enforcement (`getSingleOrder`), security headers, and per-IP rate limiting on auth and AI endpoints.
- **Operations Console (`/admin`):** Lazy-loaded admin dashboard for live order status progression (`Processing → Confirmed → Preparing → Out for Delivery → Delivered`), restaurant management, AI dish/review studio, and coupon management.

## Environment Setup

Copy the example templates before running locally:

```bash
cp backend/config/config.env.example backend/config/config.env
cp frontend/.env.example frontend/.env
```

See [config.env.example](backend/config/config.env.example) and [frontend/.env.example](frontend/.env.example) for required variables (`DB_LOCAL_URI`, `JWT_SECRET`, `STRIPE_*`, `CLOUDINARY_*`, `GROQ_API_KEY`, `EMAIL_*`, `VITE_API_URL`).

## Local Development & Tests

```bash
# 1. Start backend & run automated tests
cd backend
npm install
npm test
npm run dev

# 2. Start frontend
cd ../frontend
npm install
npm run lint
npm run build
npm run dev
```
