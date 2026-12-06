import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import {
  Leaf,
  Star,
  MessageSquareText,
  ArrowRight,
  Plus,
  X,
  IndianRupee,
  ShieldCheck,
  Search as SearchIcon,
  SlidersHorizontal,
  Utensils,
} from "lucide-react";
import {
  toggleVegOnly,
} from "../redux/slices/restaurantSlice";
import { getRestaurants } from "../redux/actions/restaurantAction";
import { addItemToCart } from "../redux/actions/cartActions";
import api from "../utils/api";
import { getFallbackFoodImage } from "../utils/imageFallback";
import Restaurant from "./Restaurant";
import Loader from "./layout/Loader";
import Message from "./Message";
import CountRestaurant from "./CountRestaurant";

const DISH_PRESETS = [
  "Spicy biryani under ₹260",
  "Pure veg snacks under ₹180",
  "Nut-free dessert or sweet",
  "Crispy dinner under ₹300",
];

const HomeContent = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { keyword } = useParams();

  const {
    loading: restaurantsLoading,
    error: restaurantsError,
    restaurants = [],
    showVegOnly,
  } = useSelector((state) => state.restaurants);

  const { isAuthenticated, user } = useSelector((state) => state.user);

  const [sortByRating, setSortByRating] = useState(false);
  const [minRating35, setMinRating35] = useState(false);
  const [positiveOnly, setPositiveOnly] = useState(false);

  // Smart dish search state
  const [cravingQuery, setCravingQuery] = useState("");
  const [matchingDishes, setMatchingDishes] = useState(false);
  const [matchResult, setMatchResult] = useState(null);

  useEffect(() => {
    if (restaurantsError) {
      toast.error(restaurantsError);
      return;
    }
    dispatch(getRestaurants(keyword));
  }, [dispatch, restaurantsError, keyword]);

  const runDishFinder = async (queryText) => {
    const q = (queryText ?? cravingQuery).trim();
    if (!q) {
      toast.info("Describe a dish or budget, e.g. 'spicy veg snacks under ₹200'");
      return;
    }
    setCravingQuery(q);
    setMatchingDishes(true);
    try {
      const { data } = await api.post("/v1/ai/recommend", {
        query: q,
        vegOnly: showVegOnly,
      });
      setMatchResult(data);
    } catch (err) {
      toast.error(err.response?.data?.message || "Dish finder unavailable");
    } finally {
      setMatchingDishes(false);
    }
  };

  const hasActiveFilter = showVegOnly || minRating35 || positiveOnly || sortByRating;

  const resetAllFilters = () => {
    if (showVegOnly) dispatch(toggleVegOnly());
    setMinRating35(false);
    setPositiveOnly(false);
    setSortByRating(false);
  };

  const filteredBase = restaurants.filter((rest) => {
    if (showVegOnly && !rest.isVeg) return false;
    if (minRating35 && Number(rest.ratings || 0) < 3.5) return false;
    if (positiveOnly && rest.reviewSentiment !== "positive") return false;
    return true;
  });

  const filteredRestaurants = sortByRating
    ? [...filteredBase].sort(
        (a, b) => (Number(b.ratings) || 0) - (Number(a.ratings) || 0)
      )
    : filteredBase;

  const vegCount = restaurants.filter((r) => r.isVeg).length;

  const quickAddRec = (rec) => {
    if (!isAuthenticated) {
      toast.info("Sign in to add items to your cart");
      navigate("/users/login");
      return;
    }
    dispatch(addItemToCart(rec.dish._id, rec.restaurant._id, 1));
  };

  return (
    <div>
      {/* Clean Light Culinary Discovery Banner */}
      <section className="oi-discover-banner">
        <div>
          <div className="oi-banner-kicker">
            <Utensils size={13} />
            Local Kitchens | Instant Dish Search
          </div>

          <h1 className="oi-banner-title">
            Craving something specific? Find the exact dish.
          </h1>

          <p className="oi-banner-sub">
            Search naturally by taste, budget, diet, or allergen exclusions and match live menu
            dishes across nearby kitchens in seconds.
          </p>

          <form
            className="oi-smart-bar"
            onSubmit={(e) => {
              e.preventDefault();
              runDishFinder(cravingQuery);
            }}
          >
            <input
              type="text"
              className="oi-smart-input"
              placeholder="Try 'spicy biryani under ₹260' or 'pure veg nut free'..."
              value={cravingQuery}
              onChange={(e) => setCravingQuery(e.target.value)}
              aria-label="Find dishes by craving"
            />
            <button
              type="submit"
              className="oi-btn oi-btn-primary"
              disabled={matchingDishes}
            >
              <SearchIcon size={16} />
              {matchingDishes ? "Searching..." : "Find Dishes"}
            </button>
          </form>

          <div className="oi-preset-row">
            {DISH_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className="oi-preset-chip"
                onClick={() => runDishFinder(preset)}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="oi-banner-stats">
          <div className="oi-stat-tile">
            <div className="oi-stat-value">{restaurants.length || 8}</div>
            <div className="oi-stat-label">Verified Kitchens</div>
          </div>
          <div className="oi-stat-tile">
            <div className="oi-stat-value" style={{ color: "var(--veg)" }}>
              {vegCount} Pure Veg
            </div>
            <div className="oi-stat-label">Dedicated Veg Menus</div>
          </div>
          <div className="oi-stat-tile">
            <div className="oi-stat-value" style={{ color: "var(--brand)" }}>
              Free ₹499+
            </div>
            <div className="oi-stat-label">Zero Delivery Fee</div>
          </div>
          <div className="oi-stat-tile">
            <div className="oi-stat-value">WELCOME20</div>
            <div className="oi-stat-label">20% Off Promo Active</div>
          </div>
        </div>
      </section>

      {/* Matched Dishes Output */}
      {matchResult && (
        <section className="oi-matches-panel" aria-live="polite">
          <div className="oi-matches-head">
            <div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  fontWeight: 800,
                  fontSize: "1.08rem",
                }}
              >
                <SlidersHorizontal size={18} color="var(--brand)" />
                Matched Dishes ({matchResult.recommendations?.length || 0})
              </div>
              <p style={{ margin: "4px 0 0", color: "var(--ink-secondary)", fontSize: "0.9rem" }}>
                {matchResult.summary}
              </p>
            </div>

            <button
              type="button"
              className="oi-btn oi-btn-outline oi-btn-sm"
              onClick={() => setMatchResult(null)}
            >
              <X size={14} /> Close
            </button>
          </div>

          {matchResult.recommendations?.length > 0 ? (
            <div className="oi-rec-grid">
              {matchResult.recommendations.map((rec) => (
                <div key={`${rec.restaurant._id}-${rec.dish._id}`} className="oi-rec-card">
                  <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                    <img
                      src={rec.dish.images?.[0]?.url || getFallbackFoodImage(rec.dish.name)}
                      alt={rec.dish.name}
                      style={{
                        width: "60px",
                        height: "60px",
                        borderRadius: "10px",
                        objectFit: "cover",
                        flexShrink: 0,
                      }}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = getFallbackFoodImage(rec.dish.name);
                      }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: "0.95rem" }}>
                        {rec.dish.name}
                      </div>
                      <Link
                        to={`/eats/stores/${rec.restaurant._id}/menus`}
                        style={{ fontSize: "0.8rem", color: "var(--brand-hover)", fontWeight: 600 }}
                      >
                        {rec.restaurant.name} · {rec.category}
                      </Link>
                    </div>
                    <div style={{ fontWeight: 800, display: "inline-flex", alignItems: "center" }}>
                      <IndianRupee size={13} />
                      {rec.dish.price}
                    </div>
                  </div>

                  {rec.matchReasons?.length > 0 && (
                    <div className="oi-tag-row">
                      {rec.matchReasons.map((reason, idx) => (
                        <span key={idx} className="oi-badge oi-badge-brand">
                          {reason}
                        </span>
                      ))}
                    </div>
                  )}

                  {rec.dish.aiAllergens?.length > 0 && (
                    <div style={{ fontSize: "0.75rem", color: "var(--amber)", fontWeight: 600 }}>
                      Allergens: {rec.dish.aiAllergens.join(", ")}
                    </div>
                  )}

                  <div style={{ display: "flex", gap: "8px", marginTop: "auto" }}>
                    <button
                      type="button"
                      className="oi-btn oi-btn-primary oi-btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => quickAddRec(rec)}
                    >
                      <Plus size={14} /> Add to Cart
                    </button>
                    <Link
                      to={`/eats/stores/${rec.restaurant._id}/menus`}
                      className="oi-btn oi-btn-outline oi-btn-sm"
                    >
                      Menu <ArrowRight size={13} />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Message variant="info">
              No dishes matched all constraints. Try increasing your budget or clearing Pure Veg.
            </Message>
          )}
        </section>
      )}

      {/* Search banner when filtering via navbar */}
      {keyword && (
        <div
          className="oi-panel"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "20px",
            padding: "12px 18px",
          }}
        >
          <span>
            Showing results for <strong>&ldquo;{keyword}&rdquo;</strong>
          </span>
          <button
            type="button"
            className="oi-btn oi-btn-outline oi-btn-sm"
            onClick={() => navigate("/")}
          >
            Clear Search
          </button>
        </div>
      )}

      {/* Restaurant Toolbar */}
      <div className="oi-toolbar">
        <CountRestaurant visibleCount={filteredRestaurants.length} />

        <div className="oi-filters">
          <button
            type="button"
            aria-pressed={showVegOnly}
            className={`oi-filter-chip ${showVegOnly ? "active-veg" : ""}`}
            onClick={() => dispatch(toggleVegOnly())}
          >
            <Leaf size={14} />
            Pure Veg
          </button>

          <button
            type="button"
            aria-pressed={minRating35}
            className={`oi-filter-chip ${minRating35 ? "active" : ""}`}
            onClick={() => setMinRating35((prev) => !prev)}
          >
            <Star size={14} />
            Rating 3.5+
          </button>

          <button
            type="button"
            aria-pressed={positiveOnly}
            className={`oi-filter-chip ${positiveOnly ? "active" : ""}`}
            onClick={() => setPositiveOnly((prev) => !prev)}
          >
            <MessageSquareText size={14} />
            Great Reviews
          </button>

          <button
            type="button"
            aria-pressed={sortByRating}
            className={`oi-filter-chip ${sortByRating ? "active" : ""}`}
            onClick={() => setSortByRating((prev) => !prev)}
          >
            <SlidersHorizontal size={14} />
            Sort: Highest Rated
          </button>

          {hasActiveFilter && (
            <button
              type="button"
              className="oi-btn oi-btn-outline oi-btn-sm"
              onClick={resetAllFilters}
            >
              <X size={13} /> Reset
            </button>
          )}

          {user?.role === "admin" && (
            <Link to="/admin" className="oi-btn oi-btn-dark oi-btn-sm">
              <ShieldCheck size={14} /> Manage Console
            </Link>
          )}
        </div>
      </div>

      {/* Restaurants Grid */}
      {restaurantsLoading ? (
        <Loader grid />
      ) : restaurantsError ? (
        <Message variant="danger">{restaurantsError}</Message>
      ) : filteredRestaurants.length > 0 ? (
        <section className="oi-rest-grid">
          {filteredRestaurants.map((restaurant) => (
            <Restaurant key={restaurant._id} restaurant={restaurant} />
          ))}
        </section>
      ) : (
        <Message variant="info">
          No restaurants match these filters right now. Try resetting filters or search.
        </Message>
      )}
    </div>
  );
};

const Home = () => {
  const location = useLocation();
  const { keyword } = useParams();
  return (
    <HomeContent
      key={`${location.state?.resetKey || "base"}-${keyword || ""}`}
    />
  );
};

export default Home;
