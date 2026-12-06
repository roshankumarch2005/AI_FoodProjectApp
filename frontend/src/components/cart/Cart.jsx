import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import {
  IndianRupee,
  Minus,
  Plus,
  Trash2,
  Tag,
  ShoppingBag,
  ArrowRight,
  Truck,
  X,
} from "lucide-react";
import {
  fetchCartItems,
  removeItemFromCart,
  updateCartQuantity,
} from "../../redux/actions/cartActions";
import { payment } from "../../redux/actions/orderActions";
import api from "../../utils/api";
import { getFallbackFoodImage } from "../../utils/imageFallback";

const FREE_DELIVERY_THRESHOLD = 499;
const STANDARD_DELIVERY_FEE = 55;

const Cart = () => {
  const dispatch = useDispatch();
  const { cartItems = [], restaurant, loading } = useSelector((state) => state.cart);
  const { loading: checkoutLoading } = useSelector((state) => state.order);

  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [deliveryNotes, setDeliveryNotes] = useState("");

  useEffect(() => {
    dispatch(fetchCartItems());
    api
      .get("/v1/coupon?active=true")
      .then(({ data }) => setAvailableCoupons(data?.data || []))
      .catch(() => {});
  }, [dispatch]);

  const validItems = cartItems.filter((item) => item?.foodItem?._id);

  const itemsSubtotal = validItems.reduce(
    (sum, item) => sum + (Number(item.foodItem.price) || 0) * (Number(item.quantity) || 0),
    0
  );
  const totalUnits = validItems.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0),
    0
  );
  const mealMacros = validItems.reduce(
    (acc, item) => {
      const q = Number(item.quantity) || 0;
      const n = item.foodItem?.nutrition || {};
      return {
        calories: acc.calories + (Number(n.calories) || 0) * q,
        proteinG: acc.proteinG + (Number(n.proteinG) || 0) * q,
        carbsG: acc.carbsG + (Number(n.carbsG) || 0) * q,
        fatG: acc.fatG + (Number(n.fatG) || 0) * q,
      };
    },
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }
  );

  const deliveryCharge =
    itemsSubtotal === 0
      ? 0
      : itemsSubtotal >= FREE_DELIVERY_THRESHOLD
        ? 0
        : STANDARD_DELIVERY_FEE;

  const freeProgress = Math.min(100, (itemsSubtotal / FREE_DELIVERY_THRESHOLD) * 100);
  const amountForFree = Math.max(0, FREE_DELIVERY_THRESHOLD - itemsSubtotal);

  const validateAndApplyCoupon = async (codeOverride) => {
    const code = (codeOverride ?? couponInput).trim().toUpperCase();
    if (!code) {
      toast.warning("Enter a coupon code");
      return;
    }
    setValidatingCoupon(true);
    try {
      const { data } = await api.post("/v1/coupon/validate", {
        couponCode: code,
        cartItemsTotalAmount: itemsSubtotal,
      });

      if (data.valid) {
        setCouponInput(code);
        setAppliedCoupon({
          couponName: code,
          discountAmount: data.discountAmount,
          message: data.message,
        });
        toast.success(data.message);
      } else {
        toast.warning(data.message || "Coupon requirements not met");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Invalid coupon code");
    } finally {
      setValidatingCoupon(false);
    }
  };

  // Re-clear applied coupon if cart subtotal drops cleanly or user edits
  const discountAmount = appliedCoupon?.discountAmount || 0;
  const cappedDiscount = Math.min(itemsSubtotal, discountAmount);
  const finalTotal = Math.max(0, itemsSubtotal - cappedDiscount + deliveryCharge);

  const decreaseQty = (foodId, quantity) => {
    if (quantity > 1) {
      dispatch(updateCartQuantity(foodId, quantity - 1));
    } else {
      dispatch(removeItemFromCart(foodId));
      toast.info("Item removed from cart");
    }
  };

  const increaseQty = (foodId, quantity, stock) => {
    if (quantity + 1 > stock) {
      toast.error(`Only ${stock} available in stock`);
      return;
    }
    dispatch(updateCartQuantity(foodId, quantity + 1));
  };

  const checkoutHandler = () => {
    const compatItems = validItems.map((item) => {
      const firstUrl = item.foodItem?.images?.[0]?.url || "";
      const hasHttpImg = /^https?:\/\//i.test(firstUrl);
      return {
        ...item,
        foodItem: {
          ...item.foodItem,
          images: hasHttpImg
            ? item.foodItem.images
            : [{ url: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400" }],
        },
      };
    });

    dispatch(
      payment({
        items: compatItems,
        couponCode: appliedCoupon?.couponName || "",
        deliveryNotes,
      })
    );
  };

  if (loading && validItems.length === 0) {
    return <div className="oi-panel">Loading your cart...</div>;
  }

  if (validItems.length === 0) {
    return (
      <div className="oi-panel" style={{ textAlign: "center", padding: "56px 24px", maxWidth: "520px", margin: "24px auto" }}>
        <ShoppingBag size={42} color="var(--brand)" style={{ marginBottom: "12px" }} />
        <h2 style={{ margin: "0 0 8px", fontFamily: "var(--font-display)" }}>Your cart is empty</h2>
        <p style={{ margin: "0 0 22px", color: "var(--ink-secondary)", fontSize: "0.92rem" }}>
          Explore restaurants or ask OrderIt AI to match dishes to your craving.
        </p>
        <Link to="/" className="oi-btn oi-btn-primary">
          Browse Restaurants <ArrowRight size={16} />
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: "18px" }}>
        <h1 style={{ margin: "0 0 4px", fontFamily: "var(--font-display)", fontSize: "1.8rem" }}>
          Your Cart ({totalUnits} {totalUnits === 1 ? "item" : "items"})
        </h1>
        <p style={{ margin: 0, color: "var(--ink-secondary)", fontSize: "0.92rem" }}>
          Ordering from{" "}
          <Link
            to={restaurant?._id ? `/eats/stores/${restaurant._id}/menus` : "/"}
            style={{ color: "var(--brand-hover)", fontWeight: 700 }}
          >
            {restaurant?.name || "Restaurant"}
          </Link>
        </p>
      </div>

      <div className="oi-cart-layout">
        {/* Left: Items & Instructions */}
        <div className="oi-panel">
          {validItems.map((item) => {
            const food = item.foodItem;
            return (
              <div className="oi-cart-row" key={item._id || food._id}>
                <img
                  src={food.images?.[0]?.url || getFallbackFoodImage(food.name)}
                  alt={food.name}
                  style={{
                    width: "70px",
                    height: "70px",
                    borderRadius: "12px",
                    objectFit: "cover",
                    background: "var(--surface-subtle)",
                  }}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = getFallbackFoodImage(food.name);
                  }}
                />

                <div>
                  <div style={{ fontWeight: 700, fontSize: "0.98rem" }}>{food.name}</div>
                  <div style={{ color: "var(--ink-muted)", fontSize: "0.84rem", marginTop: "3px" }}>
                    <IndianRupee size={12} style={{ verticalAlign: "-1px" }} />
                    {food.price} each
                  </div>
                </div>

                <div className="oi-qty-stepper">
                  <button
                    type="button"
                    onClick={() => decreaseQty(food._id, item.quantity)}
                    aria-label="Decrease"
                  >
                    <Minus size={13} />
                  </button>
                  <span>{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => increaseQty(food._id, item.quantity, food.stock)}
                    aria-label="Increase"
                  >
                    <Plus size={13} />
                  </button>
                </div>

                <div style={{ fontWeight: 800, minWidth: "70px", textAlign: "right" }}>
                  <IndianRupee size={13} style={{ verticalAlign: "-1px" }} />
                  {(food.price * item.quantity).toFixed(2)}
                </div>

                <button
                  type="button"
                  className="oi-btn oi-btn-danger oi-btn-sm"
                  onClick={() => {
                    dispatch(removeItemFromCart(food._id));
                    toast.success("Item removed");
                  }}
                  aria-label="Remove item"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            );
          })}

          <div className="oi-field" style={{ marginTop: "18px", marginBottom: 0 }}>
            <label htmlFor="delivery_notes">Delivery Instructions (Optional)</label>
            <textarea
              id="delivery_notes"
              rows={2}
              className="oi-textarea"
              maxLength={250}
              placeholder="e.g. Ring the doorbell once, extra spice packets, no cutlery..."
              value={deliveryNotes}
              onChange={(e) => setDeliveryNotes(e.target.value)}
            />
          </div>
        </div>

        {/* Right: Coupons & Summary */}
        <aside className="oi-panel" style={{ position: "sticky", top: "86px" }}>
          <h3 style={{ margin: "0 0 12px", fontSize: "1.1rem" }}>Order Summary</h3>

          {/* Free delivery meter */}
          <div style={{ background: "var(--surface-subtle)", padding: "10px 12px", borderRadius: "10px", marginBottom: "16px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.82rem", fontWeight: 600 }}>
              <Truck size={15} color={deliveryCharge === 0 ? "var(--veg)" : "var(--brand)"} />
              {deliveryCharge === 0 ? (
                <span style={{ color: "var(--veg)" }}>Unlocked FREE Delivery!</span>
              ) : (
                <span>
                  Add <strong>₹{amountForFree.toFixed(0)}</strong> more for Free Delivery
                </span>
              )}
            </div>
            <div className="oi-progress-track">
              <div className="oi-progress-fill" style={{ width: `${freeProgress}%` }} />
            </div>
          </div>

          {mealMacros.calories > 0 && (
            <div style={{ marginBottom: "14px" }}>
              <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--ink-muted)", textTransform: "uppercase" }}>
                Total Meal Nutrition
              </div>
              <div className="oi-macro-grid">
                <div className="oi-macro-box">
                  <div className="oi-macro-val">{mealMacros.calories}</div>
                  <div className="oi-macro-lbl">kcal</div>
                </div>
                <div className="oi-macro-box">
                  <div className="oi-macro-val" style={{ color: "var(--veg)" }}>{mealMacros.proteinG}g</div>
                  <div className="oi-macro-lbl">Protein</div>
                </div>
                <div className="oi-macro-box">
                  <div className="oi-macro-val">{mealMacros.carbsG}g</div>
                  <div className="oi-macro-lbl">Carbs</div>
                </div>
                <div className="oi-macro-box">
                  <div className="oi-macro-val">{mealMacros.fatG}g</div>
                  <div className="oi-macro-lbl">Fat</div>
                </div>
              </div>
            </div>
          )}

          {/* Promo Coupons */}
          <div style={{ marginBottom: "16px" }}>
            <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.82rem", fontWeight: 700, marginBottom: "6px" }}>
              <Tag size={14} color="var(--brand)" /> Promo Coupon
            </label>

            {appliedCoupon ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "9px 12px",
                  borderRadius: "10px",
                  background: "var(--veg-soft)",
                  color: "var(--veg)",
                  fontSize: "0.85rem",
                  fontWeight: 700,
                }}
              >
                <span>{appliedCoupon.couponName} (-₹{cappedDiscount})</span>
                <button
                  type="button"
                  style={{ border: "none", background: "transparent", cursor: "pointer", color: "inherit" }}
                  onClick={() => {
                    setAppliedCoupon(null);
                    setCouponInput("");
                  }}
                >
                  <X size={15} />
                </button>
              </div>
            ) : (
              <div style={{ display: "flex", gap: "8px" }}>
                <input
                  type="text"
                  className="oi-input"
                  placeholder="Enter code (e.g. WELCOME20)"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                />
                <button
                  type="button"
                  className="oi-btn oi-btn-outline oi-btn-sm"
                  disabled={validatingCoupon}
                  onClick={() => validateAndApplyCoupon()}
                >
                  Apply
                </button>
              </div>
            )}

            {availableCoupons.length > 0 && !appliedCoupon && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "8px" }}>
                {availableCoupons.map((c) => (
                  <button
                    key={c._id}
                    type="button"
                    className="oi-badge oi-badge-brand"
                    style={{ border: "1px solid var(--brand-border)", cursor: "pointer" }}
                    onClick={() => validateAndApplyCoupon(c.couponName)}
                    title={c.details}
                  >
                    {c.couponName} · {c.discount}% off
                  </button>
                ))}
              </div>
            )}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "0.9rem", borderTop: "1px solid var(--border)", paddingTop: "14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--ink-secondary)" }}>Items Subtotal</span>
              <strong>₹{itemsSubtotal.toFixed(2)}</strong>
            </div>

            {cappedDiscount > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", color: "var(--veg)" }}>
                <span>Promo Discount ({appliedCoupon.couponName})</span>
                <strong>-₹{cappedDiscount.toFixed(2)}</strong>
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--ink-secondary)" }}>Delivery Fee</span>
              <strong>{deliveryCharge === 0 ? "FREE" : `₹${deliveryCharge.toFixed(2)}`}</strong>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "1.08rem",
                fontWeight: 800,
                borderTop: "1px solid var(--border)",
                paddingTop: "10px",
                marginTop: "4px",
              }}
            >
              <span>Total Payable</span>
              <span>₹{finalTotal.toFixed(2)}</span>
            </div>
          </div>

          <button
            type="button"
            id="checkout_btn"
            className="oi-btn oi-btn-primary"
            style={{ width: "100%", marginTop: "16px", padding: "12px" }}
            disabled={checkoutLoading}
            onClick={checkoutHandler}
          >
            {checkoutLoading ? "Redirecting to Stripe..." : "Proceed to Checkout"}
            <ArrowRight size={16} />
          </button>
        </aside>
      </div>
    </div>
  );
};

export default Cart;
