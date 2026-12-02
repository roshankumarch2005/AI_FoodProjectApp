# OrderIt — AI Food Ordering & Restaurant Platform

Full-stack food commerce and discovery application built during my **Full Stack Internship at Webstack Academy**. Combines MERN workflows, Redux Toolkit state management, Stripe checkout, Cloudinary uploads, and Groq LLM (`llama-3.1-8b-instant`) AI menu & review intelligence.

## Live Deployment

- **Frontend (Vercel):** [https://ai-food-project-app-smoky.vercel.app/](https://ai-food-project-app-smoky.vercel.app/)
- **Backend (Render):** [https://ai-food-backend-mzbk.onrender.com/](https://ai-food-backend-mzbk.onrender.com/)

## Key Features

- **Authentication & Role Workflows (`auth.js`, `authController.js`)** — JWT login/signup with Bcrypt password hashing and email utilities.
- **Restaurant, Menu, Cart & Order Management (`restaurant.js`, `menu.js`, `cart.js`, `order.js`, `couponRoutes.js`)** — Browse restaurants, filter menus, apply coupons, manage persistent carts, and track orders via Redux Toolkit (`@reduxjs/toolkit`).
- **Stripe Payment Processing (`payment.js`, `paymentController.js`)** — Integrated Stripe Elements & React Stripe JS checkout flow.
- **AI Review Intelligence (`ai.routes.js`, `aiReviewAnalyzer.js`)** — Analyzes customer reviews via Groq (`llama-3.1-8b-instant`) to extract overall `sentiment`, concise `summaryBullets`, and frequent `topMentions`.
- **AI Dish Metadata Generation (`ai.controller.js`, `ai.service.js`)** — Generates structured dish descriptions, tags, allergens, serving size, and meal-timing recommendations (`bestFor`).

## Tech Stack

- **Frontend (`frontend/`):** React 18, Vite, Redux Toolkit, Axios, React Router, `@stripe/react-stripe-js`, React Bootstrap
- **Backend (`backend/`):** Node.js, Express 4, MongoDB, Mongoose, JWT Auth, Cloudinary (`multer-storage-cloudinary`), Stripe SDK, Nodemailer
- **AI Integration:** Groq Chat Completions API (`llama-3.1-8b-instant`) via Axios

## Getting Started

```bash
# 1. Start backend
cd backend
npm install
npm start

# 2. Start frontend
cd ../frontend
npm install
npm run dev
```
