const Order = require("../models/order");
const Cart = require("../models/cartModel");
const User = require("../models/user");
const jwt = require("jsonwebtoken");
const { ObjectId } = require("mongodb");
const ErrorHandler = require("../utils/errorHandler");
const catchAsyncErrors = require("../middlewares/catchAsyncErrors");
const orderEvents = require("../utils/orderEvents");
const { getTelemetrySnapshot } = require("../middlewares/telemetry");
const { loadEnv } = require("../utils/env");

loadEnv();

let stripeClient = null;
function getStripe() {
  if (!stripeClient) {
    const Stripe = require("stripe");
    stripeClient = Stripe(process.env.STRIPE_SECRET_KEY || "sk_test_dummy");
  }
  return stripeClient;
}

// Create a new order (idempotent per Stripe PaymentIntent) => /api/v1/eats/orders/new
exports.newOrder = catchAsyncErrors(async (req, res, next) => {
  const { session_id } = req.body;
  if (!session_id) {
    return next(new ErrorHandler("Stripe session ID is required", 400));
  }

  const session = await getStripe().checkout.sessions.retrieve(session_id, {
    expand: ["customer"],
  });

  if (session.payment_status !== "paid") {
    return next(new ErrorHandler("Payment has not been completed", 400));
  }

  if (
    session.metadata?.userId &&
    String(session.metadata.userId) !== String(req.user._id)
  ) {
    return next(
      new ErrorHandler("Forbidden: Checkout session does not belong to you", 403)
    );
  }

  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id || session.id;

  const existingOrder = await Order.findOne({ "paymentInfo.id": paymentIntentId });
  if (existingOrder) {
    return res.status(200).json({
      success: true,
      order: existingOrder,
    });
  }

  const cart = await Cart.findOne({ user: req.user._id })
    .populate({
      path: "items.foodItem",
      select: "name price images",
    })
    .populate({
      path: "restaurant",
      select: "name",
    });

  if (!cart || !cart.items.length) {
    return next(new ErrorHandler("Cart not found or empty", 404));
  }

  const addr = session.shipping_details?.address || {};
  const deliveryInfo = {
    address: [addr.line1, addr.line2].filter(Boolean).join(" ") || "N/A",
    city: addr.city || "N/A",
    phoneNo: session.customer_details?.phone || req.user.phoneNumber || "N/A",
    postalCode: addr.postal_code || "N/A",
    country: addr.country || "IN",
  };

  const orderItems = cart.items.map((item) => ({
    name: item.foodItem.name,
    quantity: item.quantity,
    image: item.foodItem.images?.[0]?.url || "/images/placeholder.png",
    price: item.foodItem.price,
    fooditem: item.foodItem._id,
  }));

  const paymentInfo = {
    id: paymentIntentId,
    status: session.payment_status,
  };

  const itemsSubtotal = orderItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  const discountAmount = Number(session.metadata?.discountAmount || 0);
  const couponCode = session.metadata?.couponCode || "";
  const deliveryNotes = session.metadata?.deliveryNotes || "";
  const deliveryCharge = +(session.shipping_cost?.amount_subtotal || 0) / 100;
  const finalTotal = +(session.amount_total || 0) / 100;

  const order = await Order.create({
    orderItems,
    deliveryInfo,
    deliveryNotes,
    paymentInfo,
    couponCode,
    discountAmount,
    deliveryCharge,
    itemsPrice: itemsSubtotal,
    finalTotal,
    user: req.user._id,
    restaurant: cart.restaurant?._id,
    paidAt: Date.now(),
  });

  await Cart.findOneAndDelete({ user: req.user._id });

  res.status(200).json({
    success: true,
    order,
  });
});

// Get single order (owner or admin only) => /api/v1/eats/orders/:id
exports.getSingleOrder = catchAsyncErrors(async (req, res, next) => {
  const order = await Order.findById(req.params.id)
    .populate("user", "name email")
    .populate("restaurant")
    .exec();

  if (!order) {
    return next(new ErrorHandler("No Order found with this ID", 404));
  }

  const ownerId = order.user?._id ? order.user._id : order.user;
  if (
    String(ownerId) !== String(req.user._id) &&
    req.user.role !== "admin"
  ) {
    return next(
      new ErrorHandler("You are not authorized to view this order", 403)
    );
  }

  res.status(200).json({
    success: true,
    order,
  });
});

// Get logged in user orders => /api/v1/eats/orders/me/myOrders
exports.myOrders = catchAsyncErrors(async (req, res) => {
  const userId = new ObjectId(req.user.id);
  const orders = await Order.find({ user: userId })
    .sort({ createdAt: -1 })
    .populate("user", "name email")
    .populate("restaurant")
    .exec();

  res.status(200).json({
    success: true,
    orders,
  });
});

// Get all orders - ADMIN => /api/v1/eats/orders/admin/all
exports.allOrders = catchAsyncErrors(async (req, res) => {
  const orders = await Order.find()
    .sort({ createdAt: -1 })
    .populate("user", "name email")
    .populate("restaurant", "name");

  const totalAmount = orders.reduce(
    (sum, order) => sum + (order.finalTotal || 0),
    0
  );

  res.status(200).json({
    success: true,
    totalAmount,
    count: orders.length,
    orders,
  });
});

// Update order status - ADMIN => /api/v1/eats/orders/admin/:id/status
exports.updateOrderStatus = catchAsyncErrors(async (req, res, next) => {
  const { status } = req.body;
  const validStatuses = Order.ORDER_STATUSES || [
    "Processing",
    "Confirmed",
    "Preparing",
    "Out for Delivery",
    "Delivered",
    "Cancelled",
  ];

  if (!status || !validStatuses.includes(status)) {
    return next(
      new ErrorHandler(
        `Invalid status. Expected one of: ${validStatuses.join(", ")}`,
        400
      )
    );
  }

  const order = await Order.findById(req.params.id);
  if (!order) {
    return next(new ErrorHandler("No Order found with this ID", 404));
  }

  order.orderStatus = status;
  order.statusHistory = order.statusHistory || [];
  order.statusHistory.push({ status, at: new Date() });

  if (status === "Delivered" && !order.deliveredAt) {
    order.deliveredAt = new Date();
  }

  await order.save();
  orderEvents.emitOrderUpdate(order);

  res.status(200).json({
    success: true,
    order,
  });
});

/**
 * Live Server-Sent Events (SSE) stream for order progress updates.
 * Accepts JWT via ?token=..., Authorization header, or jwt cookie so browser EventSource works natively.
 */
exports.streamOrderStatus = async (req, res, next) => {
  try {
    let token = null;
    if (req.headers.authorization?.startsWith("Bearer")) {
      token = req.headers.authorization.split(" ")[1];
    } else if (req.query?.token) {
      token = String(req.query.token);
    } else if (req.cookies?.jwt) {
      token = req.cookies.jwt;
    }

    if (!token) {
      return next(new ErrorHandler("Authentication required for live order stream", 401));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const currentUser = await User.findById(decoded.id);
    if (!currentUser) {
      return next(new ErrorHandler("User no longer exists", 401));
    }

    const order = await Order.findById(req.params.id).select("user orderStatus statusHistory deliveredAt");
    if (!order) {
      return next(new ErrorHandler("Order not found", 404));
    }

    if (
      String(order.user) !== String(currentUser._id) &&
      currentUser.role !== "admin"
    ) {
      return next(new ErrorHandler("Forbidden: Cannot stream another user's order", 403));
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const sendEvent = (payload) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    orderEvents.activeStreams += 1;
    sendEvent({
      orderId: String(order._id),
      orderStatus: order.orderStatus,
      statusHistory: order.statusHistory || [],
      deliveredAt: order.deliveredAt || null,
      connectedAt: new Date().toISOString(),
    });

    const channel = orderEvents.channel(order._id);
    const onUpdate = (payload) => sendEvent(payload);
    orderEvents.on(channel, onUpdate);

    const heartbeat = setInterval(() => {
      res.write(": ping\n\n");
    }, 25000);
    if (typeof heartbeat.unref === "function") {
      heartbeat.unref();
    }

    req.on("close", () => {
      clearInterval(heartbeat);
      orderEvents.off(channel, onUpdate);
      orderEvents.activeStreams = Math.max(0, orderEvents.activeStreams - 1);
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * Interactive kitchen progression helper (owner or admin) so live SSE updates can be previewed cleanly.
 */
exports.advanceOrderDemo = catchAsyncErrors(async (req, res, next) => {
  const FLOW = ["Processing", "Confirmed", "Preparing", "Out for Delivery", "Delivered"];
  const order = await Order.findById(req.params.id);
  if (!order) {
    return next(new ErrorHandler("No Order found with this ID", 404));
  }

  if (
    String(order.user) !== String(req.user._id) &&
    req.user.role !== "admin"
  ) {
    return next(new ErrorHandler("Forbidden", 403));
  }

  const idx = FLOW.indexOf(order.orderStatus);
  if (idx === -1 || idx >= FLOW.length - 1) {
    return res.status(200).json({ success: true, order });
  }

  const nextStatus = FLOW[idx + 1];
  order.orderStatus = nextStatus;
  order.statusHistory = order.statusHistory || [];
  order.statusHistory.push({ status: nextStatus, at: new Date() });
  if (nextStatus === "Delivered") {
    order.deliveredAt = new Date();
  }

  await order.save();
  orderEvents.emitOrderUpdate(order);

  res.status(200).json({ success: true, order });
});

exports.getAdminTelemetry = catchAsyncErrors(async (req, res) => {
  res.status(200).json({
    success: true,
    telemetry: getTelemetrySnapshot(orderEvents.activeStreams),
  });
});
