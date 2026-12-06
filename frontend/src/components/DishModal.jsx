import React, { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  X,
  Plus,
  Minus,
  AlertTriangle,
  Users,
  Clock,
  Flame,
} from "lucide-react";
import { addItemToCart } from "../redux/actions/cartActions";
import { getFallbackFoodImage } from "../utils/imageFallback";

const DishModal = ({ fooditem, restaurantId, onClose }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.user);

  const [qty, setQty] = useState(1);
  const [spiceChoice, setSpiceChoice] = useState("Medium");

  if (!fooditem) return null;

  const nutrition = fooditem.nutrition || {};
  const allergens = fooditem.aiAllergens || [];

  const handleAdd = () => {
    if (!user) {
      toast.info("Please sign in to add items");
      onClose();
      navigate("/users/login");
      return;
    }
    dispatch(addItemToCart(fooditem._id, restaurantId, qty));
    onClose();
  };

  return (
    <div
      className="oi-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="oi-modal-card" role="dialog" aria-modal="true">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "14px" }}>
          <div>
            <h2 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "1.45rem" }}>
              {fooditem.name}
            </h2>
            <div style={{ fontWeight: 800, color: "var(--brand)", fontSize: "1.1rem", marginTop: "4px" }}>
              ₹{fooditem.price}
            </div>
          </div>

          <button
            type="button"
            className="oi-btn oi-btn-outline oi-btn-sm"
            onClick={onClose}
            aria-label="Close dish details"
          >
            <X size={16} />
          </button>
        </div>

        <img
          src={fooditem.images?.[0]?.url || getFallbackFoodImage(fooditem.name)}
          alt={fooditem.name}
          style={{ width: "100%", height: "230px", objectFit: "cover", borderRadius: "14px", marginBottom: "14px" }}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = getFallbackFoodImage(fooditem.name);
          }}
        />

        <p style={{ margin: "0 0 12px", color: "var(--ink-secondary)", fontSize: "0.92rem", lineHeight: 1.55 }}>
          {fooditem.aiDescription || fooditem.description}
        </p>

        <div className="oi-tag-row" style={{ marginBottom: "12px" }}>
          {(fooditem.aiTags || []).map((t, i) => (
            <span key={i} className="oi-badge oi-badge-brand">{t}</span>
          ))}
          {fooditem.aiServes && (
            <span className="oi-badge oi-badge-neutral">
              <Users size={11} /> Serves {fooditem.aiServes}
            </span>
          )}
          {(fooditem.aiBestFor || []).map((b, i) => (
            <span key={`bf-${i}`} className="oi-badge oi-badge-neutral">
              <Clock size={11} /> {b}
            </span>
          ))}
        </div>

        {allergens.length > 0 && (
          <div style={{ background: "var(--amber-soft)", color: "var(--amber)", padding: "8px 12px", borderRadius: "10px", fontSize: "0.84rem", fontWeight: 700, marginBottom: "14px", display: "flex", alignItems: "center", gap: "8px" }}>
            <AlertTriangle size={15} /> Contains Allergens: {allergens.join(", ")}
          </div>
        )}

        {/* Nutrition Macros Panel */}
        {nutrition.calories > 0 && (
          <div style={{ marginBottom: "16px" }}>
            <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--ink-muted)", textTransform: "uppercase" }}>
              Estimated Nutrition per Serving
            </div>
            <div className="oi-macro-grid">
              <div className="oi-macro-box">
                <div className="oi-macro-val">{nutrition.calories}</div>
                <div className="oi-macro-lbl">kcal</div>
              </div>
              <div className="oi-macro-box">
                <div className="oi-macro-val" style={{ color: "var(--veg)" }}>{nutrition.proteinG}g</div>
                <div className="oi-macro-lbl">Protein</div>
              </div>
              <div className="oi-macro-box">
                <div className="oi-macro-val">{nutrition.carbsG}g</div>
                <div className="oi-macro-lbl">Carbs</div>
              </div>
              <div className="oi-macro-box">
                <div className="oi-macro-val">{nutrition.fatG}g</div>
                <div className="oi-macro-lbl">Fat</div>
              </div>
            </div>
          </div>
        )}

        {/* Spice Customization */}
        <div style={{ marginBottom: "18px" }}>
          <div style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--ink-secondary)", marginBottom: "6px" }}>
            <Flame size={13} style={{ verticalAlign: "-2px", marginRight: "4px" }} />
            Spice Preference
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            {["Mild", "Medium", "Extra Spicy"].map((level) => (
              <button
                key={level}
                type="button"
                className={`oi-filter-chip ${spiceChoice === level ? "active" : ""}`}
                onClick={() => setSpiceChoice(level)}
              >
                {level}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", borderTop: "1px solid var(--border)", paddingTop: "14px" }}>
          <div className="oi-qty-stepper">
            <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))}>
              <Minus size={14} />
            </button>
            <span>{qty}</span>
            <button
              type="button"
              onClick={() =>
                setQty((q) => (q + 1 <= fooditem.stock ? q + 1 : q))
              }
            >
              <Plus size={14} />
            </button>
          </div>

          <button
            type="button"
            className="oi-btn oi-btn-primary"
            style={{ flex: 1 }}
            disabled={fooditem.stock === 0}
            onClick={handleAdd}
          >
            {fooditem.stock === 0
              ? "Sold Out"
              : `Add to Cart · ₹${(fooditem.price * qty).toFixed(0)}`}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DishModal;
