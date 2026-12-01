const Order = require("../models/order");
const Cart = require("../models/cartModel");
const { ObjectId } = require("mongodb");
const ErrorHandler = require("../utils/errorHandler");
const catchAsyncErrors = require("../middlewares/catchAsyncErrors");
const dotenv = require("dotenv");

dotenv.config({ path: "./config/config.env" });
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);

// Create a new order => /api/v1/eats/orders/new
exports.newOrder = catchAsyncErrors(async (req, res, next) => {
  const { session_id } = req.body;
  if (!session_id) {
    return next(new ErrorHandler("Stripe session ID is required", 400));
  }

  const session = await stripe.checkout.sessions.retrieve(session_id, {
    expand: ["customer"],
  });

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
    id: session.payment_intent,
    status: session.payment_status,
  };

  const order = await Order.create({
    orderItems,
    deliveryInfo,
    paymentInfo,
    deliveryCharge: +(session.shipping_cost?.amount_subtotal || 0) / 100,
    itemsPrice: +(session.amount_subtotal || 0) / 100,
    finalTotal: +(session.amount_total || 0) / 100,
    user: req.user.id,
    restaurant: cart.restaurant._id,
    paidAt: Date.now(),
  });

  await Cart.findOneAndDelete({ user: req.user._id });

  res.status(200).json({
    success: true,
    order,
  });
});

// Get single order => /api/v1/eats/orders/:id
exports.getSingleOrder = catchAsyncErrors(async (req, res, next) => {
  const order = await Order.findById(req.params.id)
    .populate("user", "name email")
    .populate("restaurant")
    .exec();

  if (!order) {
    return next(new ErrorHandler("No Order found with this ID", 404));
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
    .populate("user", "name email")
    .populate("restaurant")
    .exec();

  res.status(200).json({
    success: true,
    orders,
  });
});

// Get all orders - ADMIN => /api/v1/admin/orders/
exports.allOrders = catchAsyncErrors(async (req, res) => {
  const orders = await Order.find();

  const totalAmount = orders.reduce(
    (sum, order) => sum + (order.finalTotal || 0),
    0
  );

  res.status(200).json({
    success: true,
    totalAmount,
    orders,
  });
});
