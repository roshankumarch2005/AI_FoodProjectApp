const express = require("express");
const path = require("path");
const cookieParser = require("cookie-parser");
const fileUpload = require("express-fileupload");
const cors = require("cors");

const aiRoutes = require("./routes/ai.routes");
const docsRoutes = require("./routes/docs.routes");
const errorMiddleware = require("./middlewares/errors");
const { createRateLimiter } = require("./middlewares/rateLimiter");
const { telemetryMiddleware } = require("./middlewares/telemetry");

const app = express();
app.disable("x-powered-by");

const allowedOrigins = Array.from(
  new Set(
    [
      "http://localhost:5173",
      "https://ai-food-project-app-smoky.vercel.app",
      ...(process.env.FRONTEND_URL || "").split(",").map((v) => v.trim()),
    ].filter(Boolean)
  )
);

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cookieParser());
app.use(fileUpload());
app.use(telemetryMiddleware);

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: "Too many auth requests, please try again later.",
});

const aiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 50,
  message: "Too many AI requests, please slow down a bit.",
});

// Import all routes
const foodRouter = require("./routes/foodItem");
const restaurant = require("./routes/restaurant");
const menuRouter = require("./routes/menu");
const coupon = require("./routes/couponRoutes");
const order = require("./routes/order");
const auth = require("./routes/auth");
const payment = require("./routes/payment");
const cart = require("./routes/cart");

app.use("/api/v1/eats", foodRouter);
app.use("/api/v1/eats/menus", menuRouter);
app.use("/api/v1/eats/stores", restaurant);
app.use("/api/v1/eats/orders", order);
app.use("/api/v1/users", authLimiter, auth);
app.use("/api/v1", payment);
app.use("/api/v1/coupon", coupon);
app.use("/api/v1/eats/cart", cart);
app.use("/api/v1/ai", aiLimiter, aiRoutes);
app.use("/api/docs", docsRoutes);

app.set("view engine", "pug");
app.set("views", path.join(__dirname, "view"));

app.get("/", (req, res) => {
  res.status(200).json({ status: "ok", message: "OrderIt API is running" });
});

app.get("/api/v1/health", (req, res) => {
  res.status(200).json({ status: "ok", service: "orderit-backend" });
});

app.all("*", (req, res) => {
  res.status(404).json({
    status: "fail",
    message: `Can't find ${req.originalUrl} on this server !`,
  });
});

app.use(errorMiddleware);

module.exports = app;
