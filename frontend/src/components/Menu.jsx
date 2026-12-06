import React, { useEffect, useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import {
  Star,
  MapPin,
  Sparkles,
  ArrowLeft,
  Send,
  Search as SearchIcon,
  Leaf,
  Plus,
  Flame,
} from "lucide-react";
import { getMenus } from "../redux/actions/menuActions";
import Fooditem from "./Fooditem";
import Loader from "./layout/Loader";
import Message from "./Message";
import api from "../utils/api";
import { getFallbackFoodImage } from "../utils/imageFallback";

const Menu = () => {
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { menus = [], loading, error } = useSelector((state) => state.menus);
  const { isAuthenticated, user } = useSelector((state) => state.user);

  const [storeInfo, setStoreInfo] = useState(null);
  const [reviewsData, setReviewsData] = useState(null);
  const [activeTab, setActiveTab] = useState("menu");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [dishQuery, setDishQuery] = useState("");
  const [vegDishesOnly, setVegDishesOnly] = useState(false);
  const [highProteinOnly, setHighProteinOnly] = useState(false);
  const [lightCalorieOnly, setLightCalorieOnly] = useState(false);

  // Review submission state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    dispatch(getMenus(id));

    let active = true;
    Promise.all([
      api.get(`/v1/eats/stores/${id}`),
      api.get(`/v1/ai/stores/${id}/reviews`),
    ])
      .then(([storeRes, revRes]) => {
        if (!active) return;
        setStoreInfo(storeRes.data.data);
        setReviewsData(revRes.data);
      })
      .catch(() => {
        // Non-blocking: menu grid still renders
      });

    return () => {
      active = false;
    };
  }, [dispatch, id]);

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      toast.info("Please sign in to post a review");
      navigate("/users/login");
      return;
    }
    if (!comment.trim()) {
      toast.warning("Write a short review comment first");
      return;
    }

    setSubmittingReview(true);
    try {
      const { data } = await api.put(`/v1/ai/stores/${id}/review`, {
        rating,
        Comment: comment.trim(),
      });
      toast.success("Review published & AI summary updated");
      setComment("");
      setStoreInfo(data.restaurant);
      setReviewsData((prev) => ({
        ...prev,
        ratings: data.restaurant.ratings,
        numOfReviews: data.restaurant.numOfReviews,
        reviewSentiment: data.restaurant.reviewSentiment,
        reviewSummaryBullets: data.restaurant.reviewSummaryBullets || [],
        reviewTopMentions: data.restaurant.reviewTopMentions || [],
        reviews: data.reviews || [],
      }));
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to publish review");
    } finally {
      setSubmittingReview(false);
    }
  };

  const categories = menus.map((m) => m.category).filter(Boolean);
  const queryLow = dishQuery.trim().toLowerCase();

  const nonVegRegex = /\b(chicken|mutton|lamb|fish|prawn|shrimp|egg|keema|beef|pork|sushi|salmon|crab|zinger|wings)\b/i;

  const visibleCategories = menus
    .filter((m) => selectedCategory === "ALL" || m.category === selectedCategory)
    .map((m) => ({
      ...m,
      items: (m.items || []).filter((item) => {
        if (!item) return false;
        if (
          queryLow &&
          !item.name?.toLowerCase().includes(queryLow) &&
          !(item.aiDescription || item.description || "")
            .toLowerCase()
            .includes(queryLow)
        ) {
          return false;
        }
        if (vegDishesOnly && !storeInfo?.isVeg) {
          const text = `${item.name} ${item.description || ""}`;
          const explicitVeg = /\b(pure\s*veg|veg|vegetarian|paneer|aloo|gobi|mushroom|dal|palak|chana|sabzi|chaat)\b/i.test(text) && !/\bnon[\s-]*veg\b/i.test(text);
          if (!explicitVeg && nonVegRegex.test(text)) {
            return false;
          }
        }
        if (highProteinOnly && Number(item.nutrition?.proteinG || 0) < 20) {
          return false;
        }
        if (
          lightCalorieOnly &&
          (Number(item.nutrition?.calories || 0) <= 0 || Number(item.nutrition?.calories || 9999) > 380)
        ) {
          return false;
        }
        return true;
      }),
    }))
    .filter((m) => m.items.length > 0);

  return (
    <div>
      <div style={{ marginBottom: "14px", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
        <Link to="/" className="oi-btn oi-btn-outline oi-btn-sm">
          <ArrowLeft size={14} /> Back to Restaurants
        </Link>

        {user?.role === "admin" && (
          <Link to="/admin" className="oi-btn oi-btn-dark oi-btn-sm">
            <Plus size={14} /> Manage Menu in Admin Console
          </Link>
        )}
      </div>

      {/* Store Hero Banner */}
      {storeInfo && (
        <section className="oi-store-banner">
          <div className="oi-store-banner-left">
            <img
              src={storeInfo.images?.[0]?.url || getFallbackFoodImage(storeInfo.name, "restaurant")}
              alt={storeInfo.name}
              className="oi-store-thumb"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = getFallbackFoodImage(storeInfo.name, "restaurant");
              }}
            />
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <h1 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "1.65rem" }}>
                  {storeInfo.name}
                </h1>
                {storeInfo.isVeg && (
                  <span className="oi-badge oi-badge-veg">
                    <Leaf size={12} /> Pure Veg
                  </span>
                )}
              </div>
              <p style={{ margin: "6px 0 0", color: "var(--ink-secondary)", fontSize: "0.88rem" }}>
                <MapPin size={14} style={{ verticalAlign: "-2px", marginRight: "4px" }} />
                {storeInfo.address}
              </p>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            <div style={{ textAlign: "right" }}>
              <div className="oi-rating-badge" style={{ fontSize: "0.9rem", padding: "5px 10px" }}>
                <Star size={14} fill="currentColor" />
                {Number(storeInfo.ratings || 0).toFixed(1)}
              </div>
              <div style={{ fontSize: "0.78rem", color: "var(--ink-muted)", marginTop: "4px" }}>
                {storeInfo.numOfReviews || 0} verified reviews
              </div>
            </div>

            {storeInfo.reviewSentiment && (
              <span className="oi-badge oi-badge-brand">
                <Sparkles size={12} />
                AI: {storeInfo.reviewSentiment}
              </span>
            )}
          </div>
        </section>
      )}

      {/* Tabs */}
      <div className="oi-tabs" role="tablist">
        <button
          type="button"
          className={`oi-tab ${activeTab === "menu" ? "active" : ""}`}
          onClick={() => setActiveTab("menu")}
        >
          Full Menu
        </button>
        <button
          type="button"
          className={`oi-tab ${activeTab === "reviews" ? "active" : ""}`}
          onClick={() => setActiveTab("reviews")}
        >
          Reviews &amp; AI Insights ({reviewsData?.numOfReviews ?? storeInfo?.numOfReviews ?? 0})
        </button>
      </div>

      {activeTab === "menu" ? (
        <>
          {/* Category Pills & Dish Search */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              flexWrap: "wrap",
              marginBottom: "22px",
            }}
          >
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <button
                type="button"
                className={`oi-filter-chip ${selectedCategory === "ALL" ? "active" : ""}`}
                onClick={() => setSelectedCategory("ALL")}
              >
                All Categories
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={selectedCategory === cat}
                  className={`oi-filter-chip ${selectedCategory === cat ? "active" : ""}`}
                  onClick={() =>
                    setSelectedCategory((prev) => (prev === cat ? "ALL" : cat))
                  }
                >
                  {cat}
                </button>
              ))}
            </div>

            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
              <button
                type="button"
                aria-pressed={vegDishesOnly}
                className={`oi-filter-chip ${vegDishesOnly ? "active-veg" : ""}`}
                onClick={() => setVegDishesOnly((p) => !p)}
              >
                <Leaf size={14} /> Veg Picks
              </button>
              <button
                type="button"
                aria-pressed={highProteinOnly}
                className={`oi-filter-chip ${highProteinOnly ? "active" : ""}`}
                onClick={() => setHighProteinOnly((p) => !p)}
              >
                <Flame size={14} /> High Protein (20g+)
              </button>
              <button
                type="button"
                aria-pressed={lightCalorieOnly}
                className={`oi-filter-chip ${lightCalorieOnly ? "active" : ""}`}
                onClick={() => setLightCalorieOnly((p) => !p)}
              >
                Light (&lt;380 kcal)
              </button>
              <div style={{ position: "relative" }}>
                <SearchIcon
                  size={15}
                  style={{
                    position: "absolute",
                    left: "10px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "var(--ink-muted)",
                  }}
                />
                <input
                  type="search"
                  className="oi-input"
                  style={{ paddingLeft: "32px", width: "210px" }}
                  placeholder="Filter dishes..."
                  value={dishQuery}
                  onChange={(e) => setDishQuery(e.target.value)}
                />
              </div>
            </div>
          </div>

          {loading ? (
            <Loader grid />
          ) : error ? (
            <Message variant="danger">{error}</Message>
          ) : visibleCategories.length > 0 ? (
            visibleCategories.map((menu) => (
              <section key={menu._id || menu.category} style={{ marginBottom: "34px" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    gap: "10px",
                    borderBottom: "1px solid var(--border)",
                    paddingBottom: "8px",
                    marginBottom: "16px",
                  }}
                >
                  <h2 style={{ margin: 0, fontSize: "1.25rem" }}>{menu.category}</h2>
                  <span style={{ color: "var(--ink-muted)", fontSize: "0.84rem" }}>
                    ({menu.items.length})
                  </span>
                </div>

                <div className="oi-dish-grid">
                  {menu.items.map((fooditem) => (
                    <Fooditem
                      key={fooditem._id}
                      fooditem={fooditem}
                      restaurant={id}
                    />
                  ))}
                </div>
              </section>
            ))
          ) : (
            <Message variant="info">No dishes match your filter in this menu.</Message>
          )}
        </>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))",
            gap: "22px",
            alignItems: "start",
          }}
        >
          {/* Left: AI Insights + Write Review */}
          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div className="oi-panel">
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
                <Sparkles size={18} color="var(--brand)" />
                <h3 style={{ margin: 0, fontSize: "1.05rem" }}>AI Review Intelligence</h3>
              </div>

              {reviewsData?.reviewSentiment ? (
                <>
                  <div style={{ marginBottom: "10px" }}>
                    Overall Sentiment:{" "}
                    <span className="oi-badge oi-badge-brand" style={{ textTransform: "capitalize" }}>
                      {reviewsData.reviewSentiment}
                    </span>
                  </div>
                  <ul style={{ margin: "0 0 12px 18px", padding: 0, color: "var(--ink-secondary)", fontSize: "0.9rem" }}>
                    {(reviewsData.reviewSummaryBullets || []).map((pt, idx) => (
                      <li key={idx} style={{ marginBottom: "6px" }}>
                        {pt}
                      </li>
                    ))}
                  </ul>
                  <div className="oi-tag-row">
                    {(reviewsData.reviewTopMentions || []).map((tag, idx) => (
                      <span key={idx} className="oi-badge oi-badge-neutral">
                        #{tag}
                      </span>
                    ))}
                  </div>
                </>
              ) : (
                <p style={{ margin: 0, color: "var(--ink-muted)", fontSize: "0.9rem" }}>
                  No AI summary yet. Submit the first review to generate one.
                </p>
              )}
            </div>

            <form className="oi-panel" onSubmit={handleReviewSubmit}>
              <h3 style={{ margin: "0 0 12px", fontSize: "1.05rem" }}>Leave a Review</h3>

              <div className="oi-field">
                <label htmlFor="rating_select">Rating</label>
                <select
                  id="rating_select"
                  className="oi-select"
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                >
                  <option value={5}>5 ★ (Exceptional)</option>
                  <option value={4}>4 ★ (Very Good)</option>
                  <option value={3}>3 ★ (Good)</option>
                  <option value={2}>2 ★ (Fair)</option>
                  <option value={1}>1 ★ (Poor)</option>
                </select>
              </div>

              <div className="oi-field">
                <label htmlFor="review_comment">Your Feedback</label>
                <textarea
                  id="review_comment"
                  rows={3}
                  className="oi-textarea"
                  placeholder="Share taste, portion size, packaging, or delivery notes..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  required
                />
              </div>

              <button
                type="submit"
                className="oi-btn oi-btn-primary"
                disabled={submittingReview}
              >
                <Send size={14} />
                {submittingReview ? "Analyzing & Posting..." : "Submit Review"}
              </button>
            </form>
          </div>

          {/* Right: Customer Reviews Feed */}
          <div className="oi-panel">
            <h3 style={{ margin: "0 0 14px", fontSize: "1.05rem" }}>
              Customer Reviews ({reviewsData?.reviews?.length || 0})
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "12px", maxHeight: "520px", overflowY: "auto" }}>
              {(reviewsData?.reviews || []).slice(0, 30).map((rev, idx) => (
                <div
                  key={rev._id || idx}
                  style={{
                    paddingBottom: "12px",
                    borderBottom: "1px solid var(--border)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong style={{ fontSize: "0.9rem" }}>{rev.name}</strong>
                    <span className="oi-rating-badge">
                      <Star size={11} fill="currentColor" /> {rev.rating}
                    </span>
                  </div>
                  <p style={{ margin: "6px 0 0", fontSize: "0.86rem", color: "var(--ink-secondary)" }}>
                    {rev.Comment}
                  </p>
                </div>
              ))}
              {(!reviewsData?.reviews || reviewsData.reviews.length === 0) && (
                <p style={{ color: "var(--ink-muted)", fontSize: "0.88rem" }}>
                  No customer reviews yet.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Menu;
