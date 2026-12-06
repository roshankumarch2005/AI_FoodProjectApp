import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  X,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  ArrowRight,
  Truck,
  Tag,
} from "lucide-react";
import { closeCartDrawer } from "../../redux/slices/cartSlice";
import {
  addItemToCart,
  removeItemFromCart,
  updateCartQuantity,
} from "../../redux/actions/cartActions";
import api from "../../utils/api";
import { getFallbackFoodImage } from "../../utils/imageFallback";

const FREE_DELIVERY_THRESHOLD = 499;

const CartDrawer = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { cartItems = [], restaurant, drawerOpen } = useSelector((state) => state.cart);
  const [pairings, setPairings] = useState([]);

  const validItems = cartItems.filter((item) => item?.foodItem?._id);
  const cartFoodIds = validItems.map((i) => i.foodItem._id).join(",");
  const storeId = restaurant?._id || "";

  useEffect(() => {
    if (!drawerOpen || !storeId || !cartFoodIds) return;

    let active = true;
    api
      .get(`/v1/eats/stores/${storeId}/menus/pairings`, {
        params: { cartFoodIds },
      })
      .then(({ data }) => {
        if (active) setPairings(data?.pairings || []);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [drawerOpen, storeId, cartFoodIds]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") dispatch(closeCartDrawer());
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen, dispatch]);

  if (!drawerOpen) return null;

  const subtotal = validItems.reduce(
    (sum, item) => sum + (Number(item.foodItem.price) || 0) * (Number(item.quantity) || 0),
    0
  );
  const totalUnits = validItems.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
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
  const remainingFree = Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal);
  const progress = Math.min(100, (subtotal / FREE_DELIVERY_THRESHOLD) * 100);

  return (
    <div
      className="oi-drawer-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) dispatch(closeCartDrawer());
      }}
    >
      <aside className="oi-drawer" aria-label="Shopping Cart Drawer">
        <div className="oi-drawer-head">
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <ShoppingBag size={18} color="var(--brand)" />
            <strong style={{ fontSize: "1.05rem" }}>Your Cart ({totalUnits})</strong>
          </div>
          <button
            type="button"
            className="oi-btn oi-btn-outline oi-btn-sm"
            onClick={() => dispatch(closeCartDrawer())}
            aria-label="Close cart"
          >
            <X size={15} />
          </button>
        </div>

        <div className="oi-drawer-body">
          {validItems.length === 0 ? (
            <div style={{ textAlign: "center", padding: "48px 16px" }}>
              <ShoppingBag size={36} color="var(--brand)" style={{ marginBottom: "10px" }} />
              <h3 style={{ margin: "0 0 6px" }}>Cart is empty</h3>
              <p style={{ margin: "0 0 18px", fontSize: "0.88rem", color: "var(--ink-muted)" }}>
                Add individual dishes or build a multi-course feast bundle.
              </p>
              <button
                type="button"
                className="oi-btn oi-btn-primary oi-btn-sm"
                onClick={() => {
                  dispatch(closeCartDrawer());
                  navigate("/planner");
                }}
              >
                Try Feast Planner
              </button>
            </div>
          ) : (
            <>
              <div style={{ marginBottom: "12px", fontSize: "0.85rem", color: "var(--ink-secondary)" }}>
                Kitchen: <strong style={{ color: "var(--ink)" }}>{restaurant?.name}</strong>
              </div>

              {/* Free Delivery Progress */}
              <div style={{ background: "var(--surface-subtle)", padding: "10px 12px", borderRadius: "10px", marginBottom: "14px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.8rem", fontWeight: 600 }}>
                  <Truck size={14} color={remainingFree === 0 ? "var(--veg)" : "var(--brand)"} />
                  {remainingFree === 0 ? (
                    <span style={{ color: "var(--veg)" }}>Unlocked Free Delivery!</span>
                  ) : (
                    <span>Add ₹{remainingFree.toFixed(0)} more for Free Delivery</span>
                  )}
                </div>
                <div className="oi-progress-track">
                  <div className="oi-progress-fill" style={{ width: `${progress}%` }} />
                </div>
              </div>

              {validItems.map((item) => {
                const food = item.foodItem;
                return (
                  <div
                    key={item._id || food._id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      padding: "10px 0",
                      borderBottom: "1px solid var(--border)",
                    }}
                  >
                    <img
                      src={food.images?.[0]?.url || getFallbackFoodImage(food.name)}
                      alt={food.name}
                      style={{ width: "48px", height: "48px", borderRadius: "8px", objectFit: "cover" }}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = getFallbackFoodImage(food.name);
                      }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: "0.88rem" }}>{food.name}</div>
                      <div style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }}>
                        ₹{food.price} × {item.quantity} = ₹{(food.price * item.quantity).toFixed(0)}
                      </div>
                    </div>
                    <div className="oi-qty-stepper">
                      <button
                        type="button"
                        onClick={() =>
                          item.quantity > 1
                            ? dispatch(updateCartQuantity(food._id, item.quantity - 1))
                            : dispatch(removeItemFromCart(food._id))
                        }
                      >
                        <Minus size={12} />
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() =>
                          item.quantity + 1 <= food.stock
                            ? dispatch(updateCartQuantity(food._id, item.quantity + 1))
                            : toast.error("Max stock reached")
                        }
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                    <button
                      type="button"
                      className="oi-btn oi-btn-danger oi-btn-sm"
                      style={{ padding: "6px 8px" }}
                      onClick={() => dispatch(removeItemFromCart(food._id))}
                      aria-label="Remove item"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })}

              {/* Smart Complementary Pairings */}
              {pairings.length > 0 && (
                <div style={{ marginTop: "18px" }}>
                  <div style={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--ink-secondary)", marginBottom: "8px", textTransform: "uppercase" }}>
                    Complete Your Meal
                  </div>
                  <div style={{ display: "grid", gap: "8px" }}>
                    {pairings.map((p) => (
                      <div
                        key={p._id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                          padding: "8px 10px",
                          background: "var(--surface-subtle)",
                          borderRadius: "10px",
                        }}
                      >
                        <img
                          src={p.images?.[0]?.url || getFallbackFoodImage(p.name)}
                          alt={p.name}
                          style={{ width: "40px", height: "40px", borderRadius: "8px", objectFit: "cover" }}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = getFallbackFoodImage(p.name);
                          }}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: "0.84rem" }}>{p.name}</div>
                          <div style={{ fontSize: "0.74rem", color: "var(--ink-muted)" }}>
                            ₹{p.price} · {p.pairingReason}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="oi-btn oi-btn-outline oi-btn-sm"
                          onClick={() => dispatch(addItemToCart(p._id, storeId, 1))}
                        >
                          <Plus size={13} /> Add
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {validItems.length > 0 && (
          <div className="oi-drawer-foot">
            {mealMacros.calories > 0 && (
              <div style={{ fontSize: "0.75rem", color: "var(--ink-secondary)", marginBottom: "8px", fontWeight: 600 }}>
                Meal Macros: <strong>{mealMacros.calories} kcal</strong> · {mealMacros.proteinG}g P · {mealMacros.carbsG}g C · {mealMacros.fatG}g F
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, fontSize: "1.02rem", marginBottom: "10px" }}>
              <span>Subtotal</span>
              <span>₹{subtotal.toFixed(2)}</span>
            </div>
            <button
              type="button"
              className="oi-btn oi-btn-primary"
              style={{ width: "100%" }}
              onClick={() => {
                dispatch(closeCartDrawer());
                navigate("/cart");
              }}
            >
              <Tag size={15} /> Apply Promo &amp; Checkout <ArrowRight size={15} />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};

export default CartDrawer;
