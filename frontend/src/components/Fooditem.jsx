import React, { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  IndianRupee,
  Plus,
  Minus,
  Trash2,
  AlertTriangle,
  Clock,
  Users,
  Heart,
  Flame,
} from "lucide-react";
import {
  addItemToCart,
  updateCartQuantity,
  removeItemFromCart,
} from "../redux/actions/cartActions";
import { toggleFavoriteItem } from "../redux/actions/userActions";
import api from "../utils/api";
import { getMenus } from "../redux/actions/menuActions";
import { getFallbackFoodImage } from "../utils/imageFallback";
import DishModal from "./DishModal";

const Fooditem = ({ fooditem, restaurant }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [showModal, setShowModal] = useState(false);

  const { user, guestFavoriteDishes = [] } = useSelector((state) => state.user);
  const isAuthenticated = Boolean(user);
  const { cartItems = [] } = useSelector((state) => state.cart);

  const favDishIds = isAuthenticated
    ? (user?.favoriteDishes || []).map((id) => String(id?._id || id))
    : guestFavoriteDishes;
  const isFavorited = favDishIds.includes(String(fooditem._id));

  const cartItem = cartItems.find(
    (item) => item.foodItem?._id === fooditem._id
  );
  const quantity = cartItem ? cartItem.quantity : 0;

  const decreaseQty = () => {
    if (quantity > 1) {
      dispatch(updateCartQuantity(fooditem._id, quantity - 1));
    } else {
      dispatch(removeItemFromCart(fooditem._id));
    }
  };

  const increaseQty = () => {
    if (quantity < fooditem.stock) {
      dispatch(updateCartQuantity(fooditem._id, quantity + 1));
    } else {
      toast.error("Exceeded available stock");
    }
  };

  const addToCartHandler = () => {
    if (!isAuthenticated) {
      toast.info("Please sign in to order");
      navigate("/users/login");
      return;
    }
    dispatch(addItemToCart(fooditem._id, restaurant, 1));
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${fooditem.name}"?`)) return;
    try {
      await api.delete(`/v1/eats/item/${fooditem._id}`);
      toast.success("Dish deleted");
      if (restaurant) {
        dispatch(getMenus(restaurant));
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Unable to delete dish");
    }
  };

  const desc = fooditem.aiDescription || fooditem.description;
  const tags = (fooditem.aiTags || []).slice(0, 3);
  const allergens = fooditem.aiAllergens || [];
  const nutrition = fooditem.nutrition || {};

  return (
    <article className="oi-dish-card">
      <img
        className="oi-dish-img"
        style={{ cursor: "pointer" }}
        src={fooditem.images?.[0]?.url || getFallbackFoodImage(fooditem.name)}
        alt={fooditem.name}
        loading="lazy"
        onClick={() => setShowModal(true)}
        onError={(e) => {
          e.currentTarget.onerror = null;
          e.currentTarget.src = getFallbackFoodImage(fooditem.name);
        }}
      />

      <div className="oi-dish-body">
        <div className="oi-dish-title-row">
          <h4
            className="oi-dish-title"
            style={{ cursor: "pointer" }}
            onClick={() => setShowModal(true)}
          >
            {fooditem.name}
          </h4>
          <span className="oi-dish-price">
            <IndianRupee size={13} style={{ verticalAlign: "-1px" }} />
            {fooditem.price}
          </span>
        </div>

        <p className="oi-dish-desc" title={desc}>
          {desc}
        </p>

        {nutrition.calories > 0 && (
          <div style={{ fontSize: "0.75rem", color: "var(--ink-secondary)", fontWeight: 600, display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "3px" }}>
              <Flame size={11} color="var(--brand)" /> {nutrition.calories} kcal
            </span>
            <span>· {nutrition.proteinG || 0}g protein</span>
            <button
              type="button"
              style={{
                background: "none",
                border: "none",
                padding: 0,
                color: "var(--brand)",
                fontWeight: 700,
                fontSize: "0.75rem",
                cursor: "pointer",
              }}
              onClick={() => setShowModal(true)}
            >
              Nutrition &amp; Spice
            </button>
          </div>
        )}

        {/* Customer-visible AI Tags, Serving & Best Timing */}
        {(tags.length > 0 || fooditem.aiServes || fooditem.aiBestFor?.length > 0) && (
          <div className="oi-tag-row">
            {tags.map((tag, idx) => (
              <span key={idx} className="oi-badge oi-badge-brand">
                {tag}
              </span>
            ))}
            {fooditem.aiServes && (
              <span className="oi-badge oi-badge-neutral">
                <Users size={11} /> Serves {fooditem.aiServes}
              </span>
            )}
            {fooditem.aiBestFor?.[0] && (
              <span className="oi-badge oi-badge-neutral">
                <Clock size={11} /> {fooditem.aiBestFor[0]}
              </span>
            )}
          </div>
        )}

        {allergens.length > 0 && (
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              fontSize: "0.75rem",
              fontWeight: 600,
              color: "var(--amber)",
            }}
          >
            <AlertTriangle size={12} />
            Allergens: {allergens.join(", ")}
          </div>
        )}

        <div className="oi-dish-actions">
          <span
            className={`oi-badge ${
              fooditem.stock > 0 ? "oi-badge-veg" : "oi-badge-nonveg"
            }`}
          >
            {fooditem.stock > 0 ? `In Stock (${fooditem.stock})` : "Sold Out"}
          </span>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <button
              type="button"
              className={`oi-btn oi-btn-sm ${isFavorited ? "oi-btn-primary" : "oi-btn-outline"}`}
              style={{ padding: "5px 8px" }}
              onClick={() => dispatch(toggleFavoriteItem("dish", fooditem._id))}
              aria-label={isFavorited ? "Remove dish from favorites" : "Save dish"}
              title={isFavorited ? "Saved in favorites" : "Save dish"}
            >
              <Heart size={13} fill={isFavorited ? "currentColor" : "none"} />
            </button>

            {quantity === 0 ? (
              user?.role !== "admin" && (
                <button
                  type="button"
                  className="oi-btn oi-btn-primary oi-btn-sm"
                  disabled={fooditem.stock === 0}
                  onClick={addToCartHandler}
                >
                  <Plus size={14} /> Add
                </button>
              )
            ) : (
              <div className="oi-qty-stepper">
                <button
                  type="button"
                  onClick={decreaseQty}
                  aria-label="Decrease quantity"
                >
                  <Minus size={13} />
                </button>
                <span>{quantity}</span>
                <button
                  type="button"
                  onClick={increaseQty}
                  aria-label="Increase quantity"
                >
                  <Plus size={13} />
                </button>
              </div>
            )}

            {isAuthenticated && user?.role === "admin" && (
              <button
                type="button"
                className="oi-btn oi-btn-danger oi-btn-sm"
                onClick={handleDelete}
                title="Delete dish"
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
        </div>
      </div>

      {showModal && (
        <DishModal
          fooditem={fooditem}
          restaurantId={restaurant}
          onClose={() => setShowModal(false)}
        />
      )}
    </article>
  );
};

export default Fooditem;
