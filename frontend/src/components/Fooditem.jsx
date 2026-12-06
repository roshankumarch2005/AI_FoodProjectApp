import React from "react";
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
} from "lucide-react";
import {
  addItemToCart,
  updateCartQuantity,
  removeItemFromCart,
} from "../redux/actions/cartActions";
import api from "../utils/api";
import { getMenus } from "../redux/actions/menuActions";
import { getFallbackFoodImage } from "../utils/imageFallback";

const Fooditem = ({ fooditem, restaurant }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { user } = useSelector((state) => state.user);
  const isAuthenticated = Boolean(user);
  const { cartItems = [] } = useSelector((state) => state.cart);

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

  return (
    <article className="oi-dish-card">
      <img
        className="oi-dish-img"
        src={fooditem.images?.[0]?.url || getFallbackFoodImage(fooditem.name)}
        alt={fooditem.name}
        loading="lazy"
        onError={(e) => {
          e.currentTarget.onerror = null;
          e.currentTarget.src = getFallbackFoodImage(fooditem.name);
        }}
      />

      <div className="oi-dish-body">
        <div className="oi-dish-title-row">
          <h4 className="oi-dish-title">{fooditem.name}</h4>
          <span className="oi-dish-price">
            <IndianRupee size={13} style={{ verticalAlign: "-1px" }} />
            {fooditem.price}
          </span>
        </div>

        <p className="oi-dish-desc" title={desc}>
          {desc}
        </p>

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
    </article>
  );
};

export default Fooditem;
