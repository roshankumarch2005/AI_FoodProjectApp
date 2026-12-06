import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  Star,
  MapPin,
  MessageSquareText,
  ChevronDown,
  ChevronUp,
  Trash2,
  Leaf,
  Utensils,
  Clock,
  Navigation,
  Heart,
  ArrowLeftRight,
} from "lucide-react";
import { deleteRestaurant } from "../redux/actions/restaurantAction";
import { toggleFavoriteItem } from "../redux/actions/userActions";
import { getFallbackFoodImage } from "../utils/imageFallback";

const SENTIMENT_META = {
  positive: { label: "Great Customer Feedback", cls: "oi-badge-veg" },
  negative: { label: "Mixed to Low Reviews", cls: "oi-badge-nonveg" },
  mixed: { label: "Mixed Reviews", cls: "oi-badge-warn" },
};

const Restaurant = ({ restaurant, compareSelected = false, onToggleCompare }) => {
  const dispatch = useDispatch();
  const [showHighlights, setShowHighlights] = useState(false);

  const {
    isAuthenticated,
    user,
    guestFavoriteRestaurants = [],
  } = useSelector((state) => state.user || {});

  const favoriteIds = isAuthenticated
    ? (user?.favoriteRestaurants || []).map((id) => String(id?._id || id))
    : guestFavoriteRestaurants;
  const isFavorited = favoriteIds.includes(String(restaurant._id));

  const handleToggleFavorite = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dispatch(toggleFavoriteItem("restaurant", restaurant._id));
  };

  const handleDelete = (e) => {
    e.preventDefault();
    if (!window.confirm(`Delete "${restaurant.name}"?`)) return;
    dispatch(deleteRestaurant(restaurant._id));
  };

  const sentimentInfo = SENTIMENT_META[restaurant.reviewSentiment] || null;
  const ratingText = Number(restaurant.ratings || 0).toFixed(1);

  return (
    <article className="oi-rest-card">
      <Link
        to={`/eats/stores/${restaurant._id}/menus`}
        className="oi-rest-media"
      >
        <img
          src={restaurant.images?.[0]?.url || getFallbackFoodImage(restaurant.name, "restaurant")}
          alt={restaurant.name}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = getFallbackFoodImage(restaurant.name, "restaurant");
          }}
        />
        <div className="oi-media-badges">
          <span
            className={`oi-badge ${
              restaurant.isVeg ? "oi-badge-veg" : "oi-badge-neutral"
            }`}
          >
            {restaurant.isVeg ? <Leaf size={12} /> : <Utensils size={12} />}
            {restaurant.isVeg ? "Pure Veg" : "Multi-Cuisine"}
          </span>

          <span className="oi-rating-badge">
            <Star size={12} fill="currentColor" />
            {ratingText}
          </span>
        </div>
      </Link>

      <div className="oi-rest-body">
        <div className="oi-rest-top">
          <Link to={`/eats/stores/${restaurant._id}/menus`}>
            <h3 className="oi-rest-title">{restaurant.name}</h3>
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
            <span
              style={{
                fontSize: "0.78rem",
                color: "var(--ink-muted)",
                whiteSpace: "nowrap",
              }}
            >
              {restaurant.numOfReviews || 0} reviews
            </span>
            <button
              type="button"
              className={`oi-btn oi-btn-sm ${isFavorited ? "oi-btn-primary" : "oi-btn-outline"}`}
              style={{ padding: "5px 8px" }}
              onClick={handleToggleFavorite}
              aria-label={isFavorited ? "Remove from saved favorites" : "Save restaurant"}
              title={isFavorited ? "Saved in favorites" : "Save to favorites"}
            >
              <Heart size={13} fill={isFavorited ? "currentColor" : "none"} />
            </button>
          </div>
        </div>

        {/* Live Geo Distance, ETA & Starting Price */}
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", fontSize: "0.78rem", color: "var(--ink-secondary)", fontWeight: 600 }}>
          {restaurant.etaMinutes != null && (
            <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
              <Clock size={12} color="var(--brand)" /> {restaurant.etaMinutes} min
            </span>
          )}
          {restaurant.distanceKm != null && (
            <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
              <Navigation size={11} /> {restaurant.distanceKm} km
            </span>
          )}
          {restaurant.startingPrice != null && (
            <span>· From ₹{restaurant.startingPrice}</span>
          )}
        </div>

        <p className="oi-rest-address">
          <MapPin
            size={13}
            style={{ verticalAlign: "-2px", marginRight: "4px" }}
          />
          {restaurant.address}
        </p>

        {sentimentInfo && (
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <span className={`oi-badge ${sentimentInfo.cls}`}>
              <MessageSquareText size={11} />
              {sentimentInfo.label}
            </span>
          </div>
        )}

        {showHighlights && (
          <div className="oi-review-drawer">
            <div style={{ fontWeight: 700, marginBottom: "4px" }}>
              Review Highlights
            </div>
            <ul>
              {(restaurant.reviewSummaryBullets || []).map((point, index) => (
                <li key={index}>{point}</li>
              ))}
            </ul>
            {(restaurant.reviewTopMentions || []).length > 0 && (
              <div className="oi-tag-row">
                {restaurant.reviewTopMentions.map((tag, index) => (
                  <span key={index} className="oi-badge oi-badge-brand">
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="oi-rest-footer">
          {restaurant.reviewSentiment ? (
            <button
              type="button"
              className="oi-btn oi-btn-outline oi-btn-sm"
              onClick={() => setShowHighlights((prev) => !prev)}
            >
              <MessageSquareText size={13} />
              {showHighlights ? "Hide Highlights" : "Review Highlights"}
              {showHighlights ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          ) : (
            <span style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }}>
              No summary yet
            </span>
          )}

          <div style={{ display: "flex", gap: "6px", alignItems: "center", flexWrap: "wrap" }}>
            {onToggleCompare && (
              <button
                type="button"
                className={`oi-btn oi-btn-sm ${compareSelected ? "oi-btn-dark" : "oi-btn-outline"}`}
                onClick={() => onToggleCompare(restaurant._id)}
                title="Compare up to 3 restaurants side by side"
              >
                <ArrowLeftRight size={12} />
                {compareSelected ? "Selected" : "Compare"}
              </button>
            )}
            <Link
              to={`/eats/stores/${restaurant._id}/menus`}
              className="oi-btn oi-btn-primary oi-btn-sm"
            >
              View Menu
            </Link>

            {isAuthenticated && user?.role === "admin" && (
              <button
                type="button"
                className="oi-btn oi-btn-danger oi-btn-sm"
                onClick={handleDelete}
                title="Delete restaurant"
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

export default Restaurant;
