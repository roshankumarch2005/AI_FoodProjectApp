const DELIVERY_FEE_INR = 55;
const FREE_DELIVERY_THRESHOLD_INR = 499;

function roundCurrency(amount) {
  return Math.round((Number(amount) + Number.EPSILON) * 100) / 100;
}

/**
 * Calculate delivery fee in INR; orders at or above the free-delivery threshold ship free.
 */
function calculateDeliveryFee(subtotal) {
  const safeSubtotal = Number(subtotal) || 0;
  if (safeSubtotal <= 0) return 0;
  return safeSubtotal >= FREE_DELIVERY_THRESHOLD_INR ? 0 : DELIVERY_FEE_INR;
}

/**
 * Validate a coupon record against order subtotal and compute exact discount & final subtotal.
 */
function calculateCouponDiscount(coupon, subtotal, now = new Date()) {
  const safeSubtotal = roundCurrency(Math.max(0, Number(subtotal) || 0));

  if (!coupon) {
    return {
      valid: false,
      discountAmount: 0,
      finalSubtotal: safeSubtotal,
      message: "Invalid coupon code.",
    };
  }

  if (coupon.expire && new Date(coupon.expire).getTime() <= now.getTime()) {
    return {
      valid: false,
      discountAmount: 0,
      finalSubtotal: safeSubtotal,
      message: `Coupon ${coupon.couponName} has expired.`,
    };
  }

  const minAmount = Number(coupon.minAmount) || 0;
  if (safeSubtotal < minAmount) {
    const remaining = roundCurrency(minAmount - safeSubtotal);
    return {
      valid: false,
      discountAmount: 0,
      finalSubtotal: safeSubtotal,
      message: `Add ₹${remaining} more to avail ${coupon.couponName}`,
    };
  }

  const rawPercentDiscount = safeSubtotal * ((Number(coupon.discount) || 0) / 100);
  const cappedDiscount =
    coupon.maxDiscount != null && Number(coupon.maxDiscount) > 0
      ? Math.min(rawPercentDiscount, Number(coupon.maxDiscount))
      : rawPercentDiscount;

  const discountAmount = roundCurrency(Math.min(safeSubtotal, Math.max(0, cappedDiscount)));
  const finalSubtotal = roundCurrency(Math.max(0, safeSubtotal - discountAmount));

  return {
    valid: true,
    discountAmount,
    finalSubtotal,
    message: `Saved ₹${discountAmount} with ${coupon.couponName}`,
  };
}

module.exports = {
  DELIVERY_FEE_INR,
  FREE_DELIVERY_THRESHOLD_INR,
  roundCurrency,
  calculateDeliveryFee,
  calculateCouponDiscount,
};
