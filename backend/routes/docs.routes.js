const express = require("express");
const router = express.Router();

const OPENAPI_SPEC = {
  openapi: "3.0.3",
  info: {
    title: "OrderIt API",
    version: "2.0.0",
    description:
      "REST & SSE API for OrderIt food delivery, geospatial discovery, combinatorial feast optimization, Groq review/dish AI, and Stripe checkout.",
  },
  servers: [{ url: "/api/v1" }],
  paths: {
    "/health": {
      get: { summary: "Service health probe", tags: ["System"] },
    },
    "/eats/stores": {
      get: {
        summary: "List restaurants with Haversine distance & delivery ETA",
        tags: ["Restaurants"],
        parameters: [
          { name: "keyword", in: "query", schema: { type: "string" } },
          { name: "lat", in: "query", schema: { type: "number" } },
          { name: "lng", in: "query", schema: { type: "number" } },
          { name: "sortBy", in: "query", schema: { type: "string", enum: ["ratings", "reviews", "distance"] } },
        ],
      },
    },
    "/eats/stores/{storeId}/menus": {
      get: { summary: "Get full categorized menu for a restaurant", tags: ["Menus"] },
    },
    "/eats/stores/{storeId}/menus/pairings": {
      get: { summary: "Suggest complementary dish pairings based on cart items", tags: ["Menus"] },
    },
    "/ai/recommend": {
      post: { summary: "Natural-language dish concierge with allergen & budget constraints", tags: ["AI & Optimization"] },
    },
    "/ai/feast-plan": {
      post: { summary: "Multi-course group meal & coupon combo optimizer", tags: ["AI & Optimization"] },
    },
    "/ai/copilot/stream": {
      post: { summary: "Streaming SSE dining copilot executing live database tools", tags: ["AI & Optimization"] },
    },
    "/ai/compare": {
      get: { summary: "Side-by-side restaurant comparison matrix & winner verdict", tags: ["AI & Optimization"] },
    },
    "/ai/admin/menu-insights": {
      get: { summary: "Admin low-stock inventory radar and missing course gap insights", tags: ["Admin"] },
    },
    "/users/favorites/toggle": {
      post: { summary: "Save or unsave favorite restaurant or dish", tags: ["Auth & Preferences"] },
    },
    "/ai/stores/{id}/reviews": {
      get: { summary: "Fetch restaurant customer reviews and AI takeaways", tags: ["Reviews"] },
    },
    "/ai/stores/{id}/review": {
      put: { summary: "Submit customer review and update AI sentiment summary", tags: ["Reviews"] },
    },
    "/eats/cart/add-bundle": {
      post: { summary: "Atomically replace cart with a curated Feast Planner combo", tags: ["Cart"] },
    },
    "/coupon/validate": {
      post: { summary: "Server-side promo code validation and net total breakdown", tags: ["Coupons"] },
    },
    "/payment/process": {
      post: { summary: "Server-computed Stripe Checkout session with dynamic coupon discounts", tags: ["Checkout"] },
    },
    "/eats/orders/{id}/stream": {
      get: { summary: "Server-Sent Events (SSE) live order status stream", tags: ["Orders"] },
    },
    "/eats/orders/{id}/advance-demo": {
      post: { summary: "Demo helper: advance order one kitchen stage and broadcast via SSE", tags: ["Orders"] },
    },
    "/eats/orders/admin/telemetry": {
      get: { summary: "Admin runtime latency, SSE connections, and error metrics", tags: ["Admin"] },
    },
  },
};

router.get("/openapi.json", (req, res) => {
  res.json(OPENAPI_SPEC);
});

router.get("/", (req, res) => {
  res.type("html").send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>OrderIt API Docs (OpenAPI 3.0)</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 960px; margin: 32px auto; padding: 0 20px; background: #f8fafc; color: #0f172a; }
    h1 { margin: 0 0 6px; }
    .sub { color: #475569; margin: 0 0 24px; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px 18px; margin-bottom: 12px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    .method { font-weight: 800; font-size: 12px; padding: 4px 9px; border-radius: 6px; background: #e23744; color: #fff; min-width: 58px; text-align: center; display: inline-block; }
    .method.GET { background: #0284c7; }
    .method.PUT, .method.PATCH { background: #d97706; }
    code { font-size: 14px; font-weight: 600; }
    .tag { font-size: 12px; padding: 3px 8px; border-radius: 999px; background: #f1f5f9; color: #334155; font-weight: 600; }
  </style>
</head>
<body>
  <h1>OrderIt OpenAPI 3.0 Reference</h1>
  <p class="sub">Interactive schema JSON available at <a href="/api/docs/openapi.json">/api/docs/openapi.json</a></p>
  <div id="list"></div>
  <script>
    fetch('/api/docs/openapi.json').then(r => r.json()).then(spec => {
      const el = document.getElementById('list');
      for (const [path, ops] of Object.entries(spec.paths)) {
        for (const [method, info] of Object.entries(ops)) {
          const m = method.toUpperCase();
          el.innerHTML += '<div class="card"><div><span class="method ' + m + '">' + m + '</span> <code>/api/v1' + path + '</code><div style="margin-top:6px;color:#475569;font-size:13px">' + info.summary + '</div></div><span class="tag">' + (info.tags?.[0] || 'API') + '</span></div>';
        }
      }
    });
  </script>
</body>
</html>`);
});

module.exports = router;
