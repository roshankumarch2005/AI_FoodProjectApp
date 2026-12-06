import React, { Suspense, lazy, useEffect, useState } from "react";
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
  MapPin,
  LocateFixed,
  Map as MapIcon,
  LayoutGrid,
  Clock,
  Navigation,
  Sliders,
  Heart,
  ArrowLeftRight,
} from "lucide-react";
import { toggleVegOnly } from "../redux/slices/restaurantSlice";
import { getRestaurants } from "../redux/actions/restaurantAction";
import { addItemToCart } from "../redux/actions/cartActions";
import api from "../utils/api";
import { getFallbackFoodImage } from "../utils/imageFallback";
import Restaurant from "./Restaurant";
import CompareModal from "./CompareModal";
import Loader from "./layout/Loader";
import Message from "./Message";
import CountRestaurant from "./CountRestaurant";

const RestaurantMap = lazy(() => import("./RestaurantMap"));

const DISH_PRESETS = [
  "Spicy biryani under ₹260",
  "Pure veg snacks under ₹180",
  "Nut-free dessert or sweet",
  "Crispy dinner under ₹300",
];

const LOCATION_HUBS = [
  { id: "mg-road", label: "MG Road, Bengaluru", lat: 12.9756, lng: 77.6066 },
  { id: "koramangala", label: "Koramangala", lat: 12.9352, lng: 77.6245 },
  { id: "indiranagar", label: "Indiranagar", lat: 12.9784, lng: 77.6408 },
  { id: "hsr", label: "HSR Layout", lat: 12.9121, lng: 77.6387 },
  { id: "mumbai", label: "Mumbai Central", lat: 19.076, lng: 72.8777 },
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

  const {
    isAuthenticated,
    user,
    guestFavoriteRestaurants = [],
  } = useSelector((state) => state.user);

  const [selectedHub, setSelectedHub] = useState(LOCATION_HUBS[0]);
  const [viewMode, setViewMode] = useState("grid");
  const [sortBy, setSortBy] = useState("none"); // "none" | "ratings" | "distance"
  const [minRating35, setMinRating35] = useState(false);
  const [fastDelivery, setFastDelivery] = useState(false);
  const [positiveOnly, setPositiveOnly] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [compareIds, setCompareIds] = useState([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  // Smart dish search state
  const [cravingQuery, setCravingQuery] = useState("");
  const [matchingDishes, setMatchingDishes] = useState(false);
  const [matchResult, setMatchResult] = useState(null);

  useEffect(() => {
    if (restaurantsError) {
      toast.error(restaurantsError);
      return;
    }
    dispatch(
      getRestaurants({
        keyword,
        lat: selectedHub.lat,
        lng: selectedHub.lng,
      })
    );
  }, [dispatch, restaurantsError, keyword, selectedHub]);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by your browser");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setSelectedHub({
          id: "gps",
          label: "Current GPS Location",
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        toast.success("Updated delivery distances to your GPS location");
      },
      () => {
        toast.warning("Location permission denied; pick a neighborhood hub instead");
      },
      { timeout: 6000 }
    );
  };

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

  const hasActiveFilter =
    showVegOnly ||
    minRating35 ||
    fastDelivery ||
    positiveOnly ||
    favoritesOnly ||
    sortBy !== "none";

  const resetAllFilters = () => {
    if (showVegOnly) dispatch(toggleVegOnly());
    setMinRating35(false);
    setFastDelivery(false);
    setPositiveOnly(false);
    setFavoritesOnly(false);
    setSortBy("none");
  };

  const favoriteSet = new Set(
    (isAuthenticated
      ? (user?.favoriteRestaurants || []).map((id) => String(id?._id || id))
      : guestFavoriteRestaurants) || []
  );

  const handleToggleCompare = (restId) => {
    setCompareIds((prev) => {
      if (prev.includes(restId)) {
        return prev.filter((id) => id !== restId);
      }
      if (prev.length >= 3) {
        toast.info("You can compare up to 3 kitchens at a time");
        return prev;
      }
      return [...prev, restId];
    });
  };

  const filteredBase = restaurants.filter((rest) => {
    if (showVegOnly && !rest.isVeg) return false;
    if (minRating35 && Number(rest.ratings || 0) < 3.5) return false;
    if (fastDelivery && Number(rest.etaMinutes || 99) > 25) return false;
    if (positiveOnly && rest.reviewSentiment !== "positive") return false;
    if (favoritesOnly && !favoriteSet.has(String(rest._id))) return false;
    return true;
  });

  const filteredRestaurants =
    sortBy === "ratings"
      ? [...filteredBase].sort(
          (a, b) => (Number(b.ratings) || 0) - (Number(a.ratings) || 0)
        )
      : sortBy === "distance"
        ? [...filteredBase].sort(
            (a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999)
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
      {/* Clean Location Selector Strip */}
      <div className="oi-location-bar">
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <MapPin size={16} color="var(--brand)" />
          <span style={{ fontSize: "0.84rem", fontWeight: 700, color: "var(--ink)" }}>
            Delivering to:
          </span>
          {LOCATION_HUBS.map((hub) => (
            <button
              key={hub.id}
              type="button"
              className={`oi-preset-chip ${selectedHub.id === hub.id ? "active" : ""}`}
              style={
                selectedHub.id === hub.id
                  ? { background: "var(--brand)", color: "#fff", borderColor: "var(--brand)" }
                  : undefined
              }
              onClick={() => setSelectedHub(hub)}
            >
              {hub.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="oi-btn oi-btn-outline oi-btn-sm"
          onClick={handleUseGps}
        >
          <LocateFixed size={14} /> Use My GPS
        </button>
      </div>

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
            Search naturally by taste, budget, diet, or allergen exclusions, or launch the{" "}
            <Link to="/planner" style={{ color: "var(--brand)", fontWeight: 700, textDecoration: "underline" }}>
              Group Feast Optimizer
            </Link>{" "}
            to build multi-course combos.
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
          <Link to="/planner" className="oi-stat-tile" style={{ display: "block" }}>
            <div className="oi-stat-value" style={{ color: "var(--brand)", display: "flex", alignItems: "center", gap: "6px" }}>
              <Sliders size={17} /> Feast Builder
            </div>
            <div className="oi-stat-label">Multi-course coupon combos</div>
          </Link>
          <div className="oi-stat-tile">
            <div className="oi-stat-value">Free ₹499+</div>
            <div className="oi-stat-label">Use WELCOME20 / FEAST25</div>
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
            aria-pressed={fastDelivery}
            className={`oi-filter-chip ${fastDelivery ? "active" : ""}`}
            onClick={() => setFastDelivery((prev) => !prev)}
          >
            <Clock size={14} />
            Under 25 min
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
            aria-pressed={favoritesOnly}
            className={`oi-filter-chip ${favoritesOnly ? "active" : ""}`}
            onClick={() => setFavoritesOnly((prev) => !prev)}
          >
            <Heart size={14} />
            Favorites
          </button>

          <button
            type="button"
            aria-pressed={sortBy === "distance"}
            className={`oi-filter-chip ${sortBy === "distance" ? "active" : ""}`}
            onClick={() =>
              setSortBy((prev) => (prev === "distance" ? "none" : "distance"))
            }
          >
            <Navigation size={14} />
            Nearest
          </button>

          <button
            type="button"
            aria-pressed={sortBy === "ratings"}
            className={`oi-filter-chip ${sortBy === "ratings" ? "active" : ""}`}
            onClick={() =>
              setSortBy((prev) => (prev === "ratings" ? "none" : "ratings"))
            }
          >
            <SlidersHorizontal size={14} />
            Top Rated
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

          {/* Grid / Map View Toggle */}
          <div className="oi-tabs" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`oi-tab ${viewMode === "grid" ? "active" : ""}`}
              style={{ padding: "6px 12px", display: "inline-flex", alignItems: "center", gap: "5px" }}
              onClick={() => setViewMode("grid")}
            >
              <LayoutGrid size={14} /> Grid
            </button>
            <button
              type="button"
              className={`oi-tab ${viewMode === "map" ? "active" : ""}`}
              style={{ padding: "6px 12px", display: "inline-flex", alignItems: "center", gap: "5px" }}
              onClick={() => setViewMode("map")}
            >
              <MapIcon size={14} /> Map
            </button>
          </div>

          {user?.role === "admin" && (
            <Link to="/admin" className="oi-btn oi-btn-dark oi-btn-sm">
              <ShieldCheck size={14} /> Console
            </Link>
          )}
        </div>
      </div>

      {/* Restaurants Grid or Interactive Map */}
      {restaurantsLoading ? (
        <Loader grid />
      ) : restaurantsError ? (
        <Message variant="danger">{restaurantsError}</Message>
      ) : viewMode === "map" ? (
        <Suspense fallback={<Loader />}>
          <RestaurantMap
            restaurants={filteredRestaurants}
            referencePoint={selectedHub}
          />
        </Suspense>
      ) : filteredRestaurants.length > 0 ? (
        <section className="oi-rest-grid">
          {filteredRestaurants.map((restaurant) => (
            <Restaurant
              key={restaurant._id}
              restaurant={restaurant}
              compareSelected={compareIds.includes(restaurant._id)}
              onToggleCompare={handleToggleCompare}
            />
          ))}
        </section>
      ) : (
        <Message variant="info">
          No restaurants match these filters right now. Try resetting filters or switching neighborhood.
        </Message>
      )}

      {compareIds.length > 0 && (
        <div className="oi-compare-bar oi-no-print">
          <ArrowLeftRight size={16} color="var(--brand)" />
          <span style={{ fontSize: "0.86rem", fontWeight: 700 }}>
            {compareIds.length} kitchen{compareIds.length > 1 ? "s" : ""} selected
          </span>
          <button
            type="button"
            className="oi-btn oi-btn-primary oi-btn-sm"
            disabled={compareIds.length < 2}
            onClick={() => setShowCompareModal(true)}
          >
            {compareIds.length < 2 ? "Pick 1 more to Compare" : `Compare Now (${compareIds.length})`}
          </button>
          <button
            type="button"
            className="oi-btn oi-btn-outline oi-btn-sm"
            onClick={() => setCompareIds([])}
            aria-label="Clear comparison"
          >
            Clear
          </button>
        </div>
      )}

      {showCompareModal && (
        <CompareModal
          restaurantIds={compareIds}
          referencePoint={selectedHub}
          onClose={() => setShowCompareModal(false)}
        />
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
