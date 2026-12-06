const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = process.env.JWT_SECRET || "orderit-test-secret-key-123";
process.env.NODE_ENV = "PRODUCTION";
process.env.GROQ_API_KEY = "";

const app = require("../app");
const User = require("../models/user");
const Order = require("../models/order");
const Coupon = require("../models/couponModel");
const Menu = require("../models/menu");
const {
  calculateDeliveryFee,
  calculateCouponDiscount,
} = require("../utils/pricing");
const {
  parseJsonSafely,
  extractIntentFallback,
  scoreCatalogDishes,
} = require("../services/ai.service");
const {
  extractLatLng,
  haversineDistanceKm,
  estimateDeliveryMinutes,
} = require("../utils/geo");
const { buildFeastPlans } = require("../services/feastPlanner.service");

function request(server, method, path, { headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const payload = body !== undefined ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: addr.port,
        path,
        method,
        headers: {
          ...(payload
            ? {
                "Content-Type": "application/json",
                "Content-Length": Buffer.byteLength(payload),
              }
            : {}),
          ...headers,
        },
      },
      (res) => {
        let raw = "";
        res.on("data", (chunk) => {
          raw += chunk;
        });
        res.on("end", () => {
          try {
            resolve({ status: res.statusCode, headers: res.headers, body: raw ? JSON.parse(raw) : null });
          } catch {
            resolve({ status: res.statusCode, headers: res.headers, body: raw });
          }
        });
      }
    );
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function makeToken(id) {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "1h" });
}

test("pricing: delivery fee threshold and coupon math", () => {
  assert.equal(calculateDeliveryFee(0), 0);
  assert.equal(calculateDeliveryFee(250), 55);
  assert.equal(calculateDeliveryFee(499), 0);
  assert.equal(calculateDeliveryFee(800), 0);

  const now = new Date("2026-12-06T12:00:00Z");
  const activeCoupon = {
    couponName: "WELCOME20",
    minAmount: 200,
    discount: 20,
    maxDiscount: 100,
    expire: new Date("2027-01-01T00:00:00Z"),
  };

  const belowMin = calculateCouponDiscount(activeCoupon, 150, now);
  assert.equal(belowMin.valid, false);
  assert.equal(belowMin.discountAmount, 0);
  assert.equal(belowMin.finalSubtotal, 150);

  const validUncapped = calculateCouponDiscount(activeCoupon, 300, now);
  assert.equal(validUncapped.valid, true);
  assert.equal(validUncapped.discountAmount, 60);
  assert.equal(validUncapped.finalSubtotal, 240);

  const validCapped = calculateCouponDiscount(activeCoupon, 1000, now);
  assert.equal(validCapped.valid, true);
  assert.equal(validCapped.discountAmount, 100);
  assert.equal(validCapped.finalSubtotal, 900);

  const expired = calculateCouponDiscount(
    { ...activeCoupon, expire: new Date("2026-01-01T00:00:00Z") },
    500,
    now
  );
  assert.equal(expired.valid, false);
  assert.equal(expired.discountAmount, 0);
});

test("ai.service: JSON parsing, intent extraction, and catalog scoring", () => {
  assert.deepEqual(parseJsonSafely('```json\n{"sentiment":"positive"}\n```'), {
    sentiment: "positive",
  });
  assert.equal(parseJsonSafely("not json"), null);

  const intent = extractIntentFallback("spicy vegetarian biryani under 250 nut free");
  assert.equal(intent.diet, "veg");
  assert.equal(intent.maxPrice, 250);
  assert.equal(intent.spice, "spicy");
  assert.ok(intent.excludedAllergens.includes("nuts"));
  assert.ok(intent.keywords.includes("biryani"));

  const catalog = [
    {
      category: "Biryani",
      restaurant: { _id: "r1", name: "Spice Leaf", isVeg: true, ratings: 4.5, reviewSentiment: "positive" },
      dish: {
        _id: "d1",
        name: "Veg Dum Biryani",
        price: 220,
        stock: 10,
        description: "Spicy aromatic vegetable dum biryani",
        aiAllergens: ["Dairy"],
        aiTags: ["Spicy", "Pure Veg"],
      },
    },
    {
      category: "Biryani",
      restaurant: { _id: "r2", name: "Kebab House", isVeg: false, ratings: 4.2 },
      dish: {
        _id: "d2",
        name: "Chicken Dum Biryani",
        price: 240,
        stock: 10,
        description: "Spicy chicken biryani",
        aiAllergens: [],
      },
    },
    {
      category: "Dessert",
      restaurant: { _id: "r1", name: "Spice Leaf", isVeg: true, ratings: 4.5 },
      dish: {
        _id: "d3",
        name: "Kaju Barfi",
        price: 180,
        stock: 5,
        description: "Cashew sweet",
        aiAllergens: ["Nuts"],
      },
    },
    {
      category: "Biryani",
      restaurant: { _id: "r1", name: "Spice Leaf", isVeg: true, ratings: 4.5 },
      dish: {
        _id: "d4",
        name: "Paneer Biryani",
        price: 210,
        stock: 0,
        description: "Out of stock dish",
        aiAllergens: [],
      },
    },
  ];

  const results = scoreCatalogDishes(catalog, intent, "spicy vegetarian biryani under 250 nut free");
  assert.equal(results.length, 1);
  assert.equal(results[0].dish._id, "d1");
  assert.ok(results[0].matchReasons.length > 0);
});

test("HTTP security: coupon RBAC, order IDOR protection, and AI recommend route", async (t) => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());

  const userAId = "64b000000000000000000001";
  const userBId = "64b000000000000000000002";
  const adminId = "64b000000000000000000003";

  const users = new Map([
    [userAId, { _id: userAId, id: userAId, role: "user", name: "User A", changedPasswordAfter: () => false }],
    [userBId, { _id: userBId, id: userBId, role: "user", name: "User B", changedPasswordAfter: () => false }],
    [adminId, { _id: adminId, id: adminId, role: "admin", name: "Admin", changedPasswordAfter: () => false }],
  ]);

  t.mock.method(User, "findById", async (id) => users.get(String(id)) || null);

  t.mock.method(Order, "findById", () => ({
    populate() { return this; },
    select() {
      return Promise.resolve({
        _id: "64b100000000000000000010",
        user: userAId,
        orderStatus: "Processing",
        statusHistory: [],
      });
    },
    exec: async () => ({
      _id: "64b100000000000000000010",
      user: { _id: userAId, name: "User A", email: "a@example.com" },
      restaurant: { _id: "r1", name: "Empire" },
      orderItems: [],
      finalTotal: 250,
    }),
  }));

  t.mock.method(Coupon, "findOne", async ({ couponName }) =>
    couponName === "WELCOME20"
      ? {
          couponName: "WELCOME20",
          subTitle: "20% off",
          details: "20% off up to ₹100",
          minAmount: 200,
          discount: 20,
          maxDiscount: 100,
          expire: new Date(Date.now() + 86400000),
        }
      : null
  );

  t.mock.method(Menu, "find", () => ({
    populate() { return this; },
    lean: async () => [],
  }));

  // 1. Unauthenticated access blocked
  const unauthCoupon = await request(server, "POST", "/api/v1/coupon", {
    body: { couponName: "HACK90", discount: 90 },
  });
  assert.equal(unauthCoupon.status, 401);

  const unauthPayment = await request(server, "POST", "/api/v1/payment/process", { body: {} });
  assert.equal(unauthPayment.status, 401);

  // 2. Non-admin user blocked from admin coupon & admin order routes
  const userAToken = makeToken(userAId);
  const userBToken = makeToken(userBId);
  const adminToken = makeToken(adminId);

  const forbiddenCoupon = await request(server, "POST", "/api/v1/coupon", {
    headers: { Authorization: `Bearer ${userAToken}` },
    body: { couponName: "HACK90", discount: 90 },
  });
  assert.equal(forbiddenCoupon.status, 403);

  const forbiddenAllOrders = await request(server, "GET", "/api/v1/eats/orders/admin/all", {
    headers: { Authorization: `Bearer ${userAToken}` },
  });
  assert.equal(forbiddenAllOrders.status, 403);

  // 3. IDOR: User B cannot view User A's order; User A and Admin can
  const idorAttempt = await request(server, "GET", "/api/v1/eats/orders/64b100000000000000000010", {
    headers: { Authorization: `Bearer ${userBToken}` },
  });
  assert.equal(idorAttempt.status, 403);

  const ownerFetch = await request(server, "GET", "/api/v1/eats/orders/64b100000000000000000010", {
    headers: { Authorization: `Bearer ${userAToken}` },
  });
  assert.equal(ownerFetch.status, 200);

  const adminFetch = await request(server, "GET", "/api/v1/eats/orders/64b100000000000000000010", {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(adminFetch.status, 200);

  // 4. Coupon validation matches exact couponCode
  const validCouponRes = await request(server, "POST", "/api/v1/coupon/validate", {
    headers: { Authorization: `Bearer ${userAToken}` },
    body: { couponCode: "welcome20", cartItemsTotalAmount: 350 },
  });
  assert.equal(validCouponRes.status, 200);
  assert.equal(validCouponRes.body.valid, true);
  assert.equal(validCouponRes.body.discountAmount, 70);
  assert.equal(validCouponRes.body.deliveryCharge, 55);
  assert.equal(validCouponRes.body.payableTotal, 335);

  const invalidCouponRes = await request(server, "POST", "/api/v1/coupon/validate", {
    headers: { Authorization: `Bearer ${userAToken}` },
    body: { couponCode: "DOESNOTEXIST", cartItemsTotalAmount: 350 },
  });
  assert.equal(invalidCouponRes.status, 404);

  // 5. Health check and AI recommend route respond properly
  const healthRes = await request(server, "GET", "/api/v1/health");
  assert.equal(healthRes.status, 200);
  assert.equal(healthRes.body.status, "ok");

  const aiRecRes = await request(server, "POST", "/api/v1/ai/recommend", {
    body: { query: "veg biryani" },
  });
  assert.equal(aiRecRes.status, 200);
  assert.equal(aiRecRes.body.success, true);
  assert.ok(Array.isArray(aiRecRes.body.recommendations));

  // 6. OpenAPI docs, SSE auth/IDOR guard, and admin telemetry RBAC
  const specRes = await request(server, "GET", "/api/docs/openapi.json");
  assert.equal(specRes.status, 200);
  assert.equal(specRes.body.openapi, "3.0.3");
  assert.ok(specRes.body.paths["/ai/feast-plan"]);

  const streamNoAuth = await request(server, "GET", "/api/v1/eats/orders/64b100000000000000000010/stream");
  assert.equal(streamNoAuth.status, 401);

  const streamIdor = await request(
    server,
    "GET",
    `/api/v1/eats/orders/64b100000000000000000010/stream?token=${userBToken}`
  );
  assert.equal(streamIdor.status, 403);

  const userTelemetry = await request(server, "GET", "/api/v1/eats/orders/admin/telemetry", {
    headers: { Authorization: `Bearer ${userAToken}` },
  });
  assert.equal(userTelemetry.status, 403);

  const adminTelemetry = await request(server, "GET", "/api/v1/eats/orders/admin/telemetry", {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(adminTelemetry.status, 200);
  assert.ok(adminTelemetry.body.telemetry.totalRequests >= 1);
});

test("geo & feastPlanner: coordinate normalization, Haversine ETA, and multi-course combo optimizer", () => {
  // Handles both GeoJSON [lng, lat] and swapped [lat, lng] in India
  assert.deepEqual(extractLatLng([77.6066, 12.9738]), { lat: 12.9738, lng: 77.6066 });
  assert.deepEqual(extractLatLng([12.9753, 77.5847]), { lat: 12.9753, lng: 77.5847 });

  const distKm = haversineDistanceKm(12.9756, 77.6066, 12.9358, 77.615);
  assert.ok(distKm > 4 && distKm < 5);
  assert.ok(estimateDeliveryMinutes(distKm) >= 24);

  const activeCoupons = [
    {
      couponName: "FEAST25",
      minAmount: 499,
      discount: 25,
      maxDiscount: 200,
      expire: new Date(Date.now() + 86400000),
    },
  ];

  const menuCatalogs = [
    {
      restaurant: { _id: "r1", name: "Spice Leaf", isVeg: true, ratings: 4.4 },
      categories: [
        {
          category: "Starter",
          items: [
            { _id: "f1", name: "Paneer Tikka", price: 180, stock: 10, description: "Veg starter", aiAllergens: ["Dairy"] },
          ],
        },
        {
          category: "Main Course",
          items: [
            { _id: "f2", name: "Veg Dum Biryani", price: 240, stock: 10, description: "Veg main", aiAllergens: [] },
          ],
        },
        {
          category: "Bread",
          items: [
            { _id: "f3", name: "Butter Naan", price: 60, stock: 20, description: "Veg bread", aiAllergens: ["Gluten", "Dairy"] },
          ],
        },
        {
          category: "Dessert",
          items: [
            { _id: "f4", name: "Gulab Jamun", price: 90, stock: 10, description: "Sweet dessert", aiAllergens: ["Dairy"] },
          ],
        },
      ],
    },
  ];

  // With subtotal >= 499, FEAST25 + Free Delivery should bring netTotal well below ₹500
  const plans = buildFeastPlans({
    menuCatalogs,
    coupons: activeCoupons,
    peopleCount: 3,
    budgetInr: 500,
    diet: "veg",
    excludedAllergens: [],
  });
  assert.equal(plans.length, 1);
  assert.ok(plans[0].netTotal <= 500);
  assert.ok(plans[0].coursesCount >= 3);
  assert.equal(plans[0].bestCoupon?.couponName, "FEAST25");

  // Excluding Dairy should filter out paneer/naan/gulab jamun cleanly
  const dairyFreePlans = buildFeastPlans({
    menuCatalogs,
    coupons: activeCoupons,
    peopleCount: 2,
    budgetInr: 500,
    diet: "veg",
    excludedAllergens: ["Dairy"],
  });
  assert.equal(dairyFreePlans.length, 0);
});
