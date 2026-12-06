import React, { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  Users,
  Wallet,
  Leaf,
  Tag,
  ShoppingBag,
  ArrowRight,
  Sliders,
  Check,
  Star,
} from "lucide-react";
import api from "../../utils/api";
import { addBundleToCart } from "../../redux/actions/cartActions";
import { getFallbackFoodImage } from "../../utils/imageFallback";
import Message from "../Message";

const BUDGET_PRESETS = [450, 650, 900, 1400];
const ALLERGENS = ["Dairy", "Gluten", "Nuts", "Soy"];

const FeastPlanner = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isAuthenticated } = useSelector((state) => state.user);

  const [peopleCount, setPeopleCount] = useState(3);
  const [budgetInr, setBudgetInr] = useState(650);
  const [diet, setDiet] = useState("any");
  const [spicePreference, setSpicePreference] = useState("any");
  const [excludedAllergens, setExcludedAllergens] = useState([]);
  const [loading, setLoading] = useState(false);
  const [plans, setPlans] = useState(null);

  const toggleAllergen = (item) => {
    setExcludedAllergens((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item]
    );
  };

  const generateCombos = async (e) => {
    e?.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post("/v1/ai/feast-plan", {
        peopleCount,
        budgetInr,
        diet,
        spicePreference,
        excludedAllergens,
      });
      setPlans(data.plans || []);
    } catch (err) {
      toast.error(err.response?.data?.message || "Unable to optimize feast plans");
    } finally {
      setLoading(false);
    }
  };

  const loadComboToCart = async (plan) => {
    if (!isAuthenticated) {
      toast.info("Please sign in to load a Feast combo into your cart");
      navigate("/users/login");
      return;
    }

    await dispatch(
      addBundleToCart(
        plan.restaurant._id,
        plan.items.map((item) => ({
          foodItemId: item.foodItemId,
          quantity: item.quantity,
        }))
      )
    );
  };

  return (
    <div>
      <div style={{ marginBottom: "22px" }}>
        <span className="oi-banner-kicker">
          <Sliders size={13} /> Combinatorial Meal &amp; Promo Optimizer
        </span>
        <h1 className="oi-banner-title" style={{ marginBottom: "8px" }}>
          Build a Multi-Course Feast Within Your Budget
        </h1>
        <p className="oi-banner-sub" style={{ marginBottom: 0 }}>
          Set your group size, net budget, dietary rules, and allergen exclusions. Our optimizer
          solves balanced single-restaurant combos while auto-applying the highest-saving active
          promo coupon and free delivery threshold.
        </p>
      </div>

      <form className="oi-panel" onSubmit={generateCombos} style={{ marginBottom: "26px" }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: "18px",
          }}
        >
          <div className="oi-field" style={{ marginBottom: 0 }}>
            <label>
              <Users size={13} style={{ verticalAlign: "-2px", marginRight: "4px" }} />
              Guests ({peopleCount})
            </label>
            <input
              type="range"
              min={1}
              max={6}
              value={peopleCount}
              onChange={(e) => setPeopleCount(Number(e.target.value))}
              style={{ width: "100%", accentColor: "var(--brand)" }}
            />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "var(--ink-muted)" }}>
              <span>1 guest</span>
              <span>6 guests</span>
            </div>
          </div>

          <div className="oi-field" style={{ marginBottom: 0 }}>
            <label>
              <Wallet size={13} style={{ verticalAlign: "-2px", marginRight: "4px" }} />
              Max Net Budget (₹{budgetInr})
            </label>
            <input
              type="range"
              min={300}
              max={1800}
              step={50}
              value={budgetInr}
              onChange={(e) => setBudgetInr(Number(e.target.value))}
              style={{ width: "100%", accentColor: "var(--brand)" }}
            />
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "6px" }}>
              {BUDGET_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  className={`oi-preset-chip ${budgetInr === amt ? "active" : ""}`}
                  style={
                    budgetInr === amt
                      ? { background: "var(--ink)", color: "#fff", borderColor: "var(--ink)" }
                      : undefined
                  }
                  onClick={() => setBudgetInr(amt)}
                >
                  ₹{amt}
                </button>
              ))}
            </div>
          </div>

          <div className="oi-field" style={{ marginBottom: 0 }}>
            <label>Dietary &amp; Spice Preference</label>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <button
                type="button"
                className={`oi-filter-chip ${diet === "veg" ? "active-veg" : ""}`}
                onClick={() => setDiet((d) => (d === "veg" ? "any" : "veg"))}
              >
                <Leaf size={14} /> Pure Veg
              </button>
              <button
                type="button"
                className={`oi-filter-chip ${spicePreference === "spicy" ? "active" : ""}`}
                onClick={() =>
                  setSpicePreference((s) => (s === "spicy" ? "any" : "spicy"))
                }
              >
                Spicy Focus
              </button>
            </div>
          </div>

          <div className="oi-field" style={{ marginBottom: 0 }}>
            <label>Exclude Allergens</label>
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
              {ALLERGENS.map((al) => {
                const selected = excludedAllergens.includes(al);
                return (
                  <button
                    key={al}
                    type="button"
                    className={`oi-filter-chip ${selected ? "active" : ""}`}
                    style={{ padding: "6px 11px", fontSize: "0.78rem" }}
                    onClick={() => toggleAllergen(al)}
                  >
                    {selected && <Check size={12} />} No {al}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div style={{ marginTop: "18px", display: "flex", justifyContent: "flex-end" }}>
          <button type="submit" className="oi-btn oi-btn-primary" disabled={loading}>
            {loading ? "Optimizing Combos..." : "Build Feast Combos"}
            <ArrowRight size={16} />
          </button>
        </div>
      </form>

      {plans && plans.length === 0 && (
        <Message variant="warning">
          No single-restaurant multi-course combo fit ₹{budgetInr} with your current allergen filters.
          Try raising the budget or relaxing exclusions.
        </Message>
      )}

      {plans && plans.length > 0 && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
            gap: "20px",
          }}
        >
          {plans.map((plan) => (
            <article key={plan.restaurant._id} className="oi-panel" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px" }}>
                <div>
                  <Link
                    to={`/eats/stores/${plan.restaurant._id}/menus`}
                    style={{ fontWeight: 800, fontSize: "1.1rem", color: "var(--ink)" }}
                  >
                    {plan.restaurant.name}
                  </Link>
                  <div style={{ fontSize: "0.8rem", color: "var(--ink-muted)", marginTop: "2px" }}>
                    {plan.coursesCount} courses · {plan.totalUnits} total portions
                  </div>
                </div>
                <span className="oi-rating-badge">
                  <Star size={12} fill="currentColor" /> {Number(plan.restaurant.ratings || 0).toFixed(1)}
                </span>
              </div>

              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {plan.bestCoupon && (
                  <span className="oi-badge oi-badge-veg">
                    <Tag size={11} /> Auto-Coupon {plan.bestCoupon.couponName} (-₹{plan.discountAmount})
                  </span>
                )}
                {plan.deliveryCharge === 0 && (
                  <span className="oi-badge oi-badge-brand">Free Delivery</span>
                )}
                <span className="oi-badge oi-badge-neutral">
                  ₹{plan.perPersonCost} / guest
                </span>
              </div>

              <div style={{ borderTop: "1px solid var(--border)", paddingTop: "10px", display: "grid", gap: "8px" }}>
                {plan.items.map((item) => (
                  <div
                    key={item.foodItemId}
                    style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "0.86rem" }}
                  >
                    <img
                      src={item.image || getFallbackFoodImage(item.name)}
                      alt={item.name}
                      style={{ width: "38px", height: "38px", borderRadius: "8px", objectFit: "cover" }}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = getFallbackFoodImage(item.name);
                      }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700 }}>{item.name}</div>
                      <div style={{ fontSize: "0.74rem", color: "var(--ink-muted)", textTransform: "capitalize" }}>
                        {item.course} · Qty {item.quantity}
                      </div>
                    </div>
                    <strong>₹{(item.price * item.quantity).toFixed(0)}</strong>
                  </div>
                ))}
              </div>

              <div style={{ marginTop: "auto", paddingTop: "12px", borderTop: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                <div>
                  <div style={{ fontSize: "0.75rem", color: "var(--ink-muted)" }}>Net Combo Total</div>
                  <div style={{ fontSize: "1.25rem", fontWeight: 800 }}>
                    ₹{plan.netTotal.toFixed(0)}
                  </div>
                </div>

                <button
                  type="button"
                  className="oi-btn oi-btn-primary"
                  onClick={() => loadComboToCart(plan)}
                >
                  <ShoppingBag size={15} /> Load Combo
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

export default FeastPlanner;
