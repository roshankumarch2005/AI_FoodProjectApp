const Coupon = require("../models/couponModel");
const ErrorHandler = require("../utils/errorHandler");
const catchAsync = require("../middlewares/catchAsyncErrors");
const {
  calculateCouponDiscount,
  calculateDeliveryFee,
  roundCurrency,
} = require("../utils/pricing");

exports.createCoupon = catchAsync(async (req, res, next) => {
  const payload = {
    ...req.body,
    couponName: (req.body.couponName || "").trim().toUpperCase(),
  };
  const coupon = await Coupon.create(payload);
  res.status(201).json({
    status: "success",
    data: coupon,
  });
});

exports.getCoupon = catchAsync(async (req, res) => {
  const onlyActive = req.query.active === "true";
  const filter = onlyActive ? { expire: { $gt: new Date() } } : {};
  const coupons = await Coupon.find(filter).sort({ minAmount: 1 });

  res.status(200).json({
    status: "success",
    data: coupons,
  });
});

exports.updateCoupon = catchAsync(async (req, res, next) => {
  const payload = { ...req.body };
  if (payload.couponName) {
    payload.couponName = payload.couponName.trim().toUpperCase();
  }

  const coupon = await Coupon.findByIdAndUpdate(req.params.couponId, payload, {
    new: true,
    runValidators: true,
  });

  if (!coupon) {
    return next(new ErrorHandler("No Coupon found with that ID", 404));
  }

  res.status(200).json({
    status: "success",
    data: coupon,
  });
});

exports.deleteCoupon = catchAsync(async (req, res, next) => {
  const coupon = await Coupon.findByIdAndDelete(req.params.couponId);
  if (!coupon) {
    return next(new ErrorHandler("No coupon found with given Id", 404));
  }

  res.status(204).json({
    status: "success",
  });
});

exports.couponValidate = catchAsync(async (req, res, next) => {
  const { couponCode, cartItemsTotalAmount } = req.body;
  const normalizedCode = (couponCode || "").trim().toUpperCase();

  if (!normalizedCode) {
    return next(new ErrorHandler("Coupon code is required.", 400));
  }

  const coupon = await Coupon.findOne({ couponName: normalizedCode });
  if (!coupon) {
    return next(new ErrorHandler("Invalid coupon code.", 404));
  }

  const subtotal = Number(cartItemsTotalAmount) || 0;
  const result = calculateCouponDiscount(coupon, subtotal);
  const deliveryCharge = calculateDeliveryFee(subtotal);
  const payableTotal = roundCurrency(result.finalSubtotal + deliveryCharge);

  res.status(200).json({
    status: "success",
    valid: result.valid,
    discountAmount: result.discountAmount,
    finalSubtotal: result.finalSubtotal,
    deliveryCharge,
    payableTotal,
    message: result.message,
    data: [
      {
        couponName: coupon.couponName,
        subTitle: coupon.subTitle,
        details: coupon.details,
        minAmount: coupon.minAmount,
        discount: coupon.discount,
        maxDiscount: coupon.maxDiscount,
        valid: result.valid,
        discountAmount: result.discountAmount,
        finalTotal: result.finalSubtotal,
        deliveryCharge,
        payableTotal,
        message: result.message,
      },
    ],
  });
});
