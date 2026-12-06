# OrderIt | Food Discovery, Feast Optimization & Delivery Platform

Full-stack food commerce and discovery application built with React, Redux Toolkit, Node.js/Express, MongoDB (`2dsphere` GeoJSON), Stripe Checkout, Cloudinary, Leaflet Maps, Server-Sent Events (SSE), and Groq (`llama-3.1-8b-instant`).

## Live Deployment

- **Frontend (Vercel):** [https://ai-food-project-app-smoky.vercel.app/](https://ai-food-project-app-smoky.vercel.app/)
- **Backend (Render):** [https://ai-food-backend-mzbk.onrender.com/](https://ai-food-backend-mzbk.onrender.com/)
- **API Docs (OpenAPI 3.0):** `/api/docs` (JSON spec at `/api/docs/openapi.json`)

## Architecture & Signature Features

- **Combinatorial Group Feast Optimizer (`POST /api/v1/ai/feast-plan`, `POST /api/v1/eats/cart/add-bundle`):** Solves balanced multi-course combos (Starter, Main, Side, Dessert) per single restaurant for `1–6` guests within a net rupee budget, accounting for dietary rules, allergen exclusions, active promo coupons (`WELCOME20`, `FEAST25`, `SNACK15`), and the `₹499` free-delivery threshold, with one-click atomic cart loading.
- **Geospatial Discovery & Interactive Map (`geo.js`, `RestaurantMap.jsx`):** Normalizes GeoJSON `[lng, lat]` coordinates, calculates live Haversine distance (`km`) and estimated delivery ETA per neighborhood hub or browser GPS, supports nearest/fastest sorting, and plots interactive restaurant pins via Leaflet + OpenStreetMap.
- **Real-Time Order Tracking via Server-Sent Events (`GET /api/v1/eats/orders/:id/stream`):** Push-based SSE stream with JWT authentication, owner/admin authorization, keepalive heartbeats, per-stage `statusHistory` timestamps, and an interactive kitchen progression demo control.
- **Slide-Out Cart Drawer & Complementary Pairings (`GET /api/v1/eats/stores/:storeId/menus/pairings`):** Instant cart drawer with live stock-checked quantity steppers, free-delivery meter, and smart course-complement upsells based on items already in your cart.
- **Natural-Language Dish Finder & Live Review Highlights (`POST /api/v1/ai/recommend`, `PUT /api/v1/ai/stores/:id/review`):** Extracts structured craving constraints (`maxPrice`, dietary, excluded allergens, spice, meal timing) via Groq JSON mode with deterministic fallback scoring, plus verified customer review publishing and AI sentiment/bullet extraction.
- **Hardened Stripe Checkout & Admin Operations Console (`/admin`):** Server-authoritative MongoDB cart pricing, dynamic Stripe Coupon discounts, idempotent `PaymentIntent` order creation, `this.isNew` stock decrement guard, IDOR protection, per-IP rate limiting, and runtime API telemetry (`/api/v1/eats/orders/admin/telemetry`).

## Environment Setup

```bash
cp backend/config/config.env.example backend/config/config.env
cp frontend/.env.example frontend/.env
```

See [config.env.example](backend/config/config.env.example) and [frontend/.env.example](frontend/.env.example) for required environment keys.

## Local Development & Automated Tests

```bash
# Backend tests & server
cd backend
npm install
npm test
npm run dev

# Frontend lint, production build & dev server
cd ../frontend
npm install
npm run lint
npm run build
npm run dev
```
