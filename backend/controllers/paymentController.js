const catchAsyncErrors = require("../middlewares/catchAsyncErrors");
const Cart = require("../models/cartModel");
const Coupon = require("../models/couponModel");
const ErrorHandler = require("../utils/errorHandler");
const { loadEnv } = require("../utils/env");
const {
  calculateCouponDiscount,
  calculateDeliveryFee,
  roundCurrency,
} = require("../utils/pricing");

loadEnv();

let stripeClient = null;
function getStripe() {
  if (!stripeClient) {
    const Stripe = require("stripe");
    stripeClient = Stripe(process.env.STRIPE_SECRET_KEY || "sk_test_dummy");
  }
  return stripeClient;
}

function isHttpUrl(url) {
  return typeof url === "string" && /^https?:\/\//i.test(url);
}

function resolveFrontendUrl(req) {
  const configured = (process.env.FRONTEND_URL || "")
    .split(",")
    .map((v) => v.trim().replace(/\/$/, ""))
    .filter(Boolean);

  const allowList = new Set([
    "http://localhost:5173",
    "https://ai-food-project-app-smoky.vercel.app",
    ...configured,
  ]);

  const requestOrigin = (req.headers.origin || "").trim().replace(/\/$/, "");
  if (requestOrigin && allowList.has(requestOrigin)) {
    return requestOrigin;
  }

  return (
    configured.find((u) => u.startsWith("https://")) ||
    configured[0] ||
    "http://localhost:5173"
  );
}

exports.processPayment = catchAsyncErrors(async (req, res, next) => {
  // Always calculate prices from server-side Cart + FoodItem documents in MongoDB
  const cart = await Cart.findOne({ user: req.user._id }).populate({
    path: "items.foodItem",
    select: "name price images stock",
  });

  if (!cart || !cart.items.length) {
    return next(new ErrorHandler("Your cart is empty", 400));
  }

  let itemsSubtotal = 0;
  const lineItems = [];

  for (const cartItem of cart.items) {
    const food = cartItem.foodItem;
    if (!food) {
      return next(
        new ErrorHandler("One of the items in your cart no longer exists", 404)
      );
    }

    if (food.stock < cartItem.quantity) {
      return next(
        new ErrorHandler(
          `Insufficient stock for '${food.name}' (${food.stock} left)`,
          400
        )
      );
    }

    const unitPrice = Number(food.price);
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      return next(new ErrorHandler(`Invalid price for '${food.name}'`, 400));
    }

    itemsSubtotal += unitPrice * cartItem.quantity;

    const imageUrl = food.images?.[0]?.url;
    lineItems.push({
      price_data: {
        currency: "inr",
        product_data: {
          name: food.name,
          ...(isHttpUrl(imageUrl) ? { images: [imageUrl] } : {}),
        },
        unit_amount: Math.round(unitPrice * 100),
      },
      quantity: cartItem.quantity,
    });
  }

  itemsSubtotal = roundCurrency(itemsSubtotal);
  const deliveryFee = calculateDeliveryFee(itemsSubtotal);

  let appliedCouponCode = "";
  let discountAmount = 0;
  const discounts = [];

  const requestedCoupon = (req.body?.couponCode || "").trim().toUpperCase();
  if (requestedCoupon) {
    const coupon = await Coupon.findOne({ couponName: requestedCoupon });
    if (!coupon) {
      return next(new ErrorHandler("Invalid coupon code.", 404));
    }

    const discountResult = calculateCouponDiscount(coupon, itemsSubtotal);
    if (!discountResult.valid) {
      return next(new ErrorHandler(discountResult.message, 400));
    }

    appliedCouponCode = coupon.couponName;
    discountAmount = discountResult.discountAmount;

    if (discountAmount > 0) {
      const stripeCoupon = await getStripe().coupons.create({
        amount_off: Math.round(discountAmount * 100),
        currency: "inr",
        duration: "once",
        name: `${coupon.couponName} (${coupon.discount}% OFF)`,
      });
      discounts.push({ coupon: stripeCoupon.id });
    }
  }

  const deliveryNotes = String(req.body?.deliveryNotes || "").trim().slice(0, 250);
  const frontendUrl = resolveFrontendUrl(req);

  const session = await getStripe().checkout.sessions.create({
    customer_email: req.user.email,
    phone_number_collection: {
      enabled: true,
    },
    line_items: lineItems,
    ...(discounts.length ? { discounts } : {}),
    mode: "payment",
    shipping_address_collection: {
      allowed_countries: ["US", "IN"],
    },
    shipping_options: [
      {
        shipping_rate_data: {
          display_name:
            deliveryFee === 0 ? "Free Delivery (Orders ₹499+)" : "Standard Delivery",
          type: "fixed_amount",
          fixed_amount: {
            amount: Math.round(deliveryFee * 100),
            currency: "inr",
          },
          delivery_estimate: {
            minimum: { unit: "hour", value: 1 },
            maximum: { unit: "hour", value: 2 },
          },
        },
      },
    ],
    metadata: {
      userId: String(req.user._id),
      couponCode: appliedCouponCode,
      discountAmount: String(discountAmount),
      deliveryNotes,
    },
    success_url: `${frontendUrl}/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${frontendUrl}/cart`,
  });

  res.status(200).json({ url: session.url });
});

// Send stripe API Key => /api/v1/stripeapi
exports.sendStripApi = catchAsyncErrors(async (req, res) => {
  res.status(200).json({
    stripeApiKey: process.env.STRIPE_API_KEY,
  });
});
