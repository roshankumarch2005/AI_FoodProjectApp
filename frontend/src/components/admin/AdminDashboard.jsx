import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import {
  Sparkles,
  Plus,
  Trash2,
  RefreshCw,
  Tag,
  UtensilsCrossed,
  ShoppingBag,
  Store,
  Activity,
  BarChart3,
  AlertTriangle,
} from "lucide-react";
import api from "../../utils/api";
import { getFallbackFoodImage } from "../../utils/imageFallback";
import {
  getRestaurants,
  createRestaurant,
  deleteRestaurant,
  analyzeReviews,
} from "../../redux/actions/restaurantAction";
import {
  getMenus,
  createMenu,
  addItemToMenu,
} from "../../redux/actions/menuActions";
import Message from "../Message";
import Loader from "../layout/Loader";

const ORDER_STATUSES = [
  "Processing",
  "Confirmed",
  "Preparing",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
];

const AdminDashboard = () => {
  const dispatch = useDispatch();
  const { user, isAuthenticated } = useSelector((state) => state.user);
  const { restaurants = [], creating } = useSelector((state) => state.restaurants);
  const { menus = [], menuId } = useSelector((state) => state.menus);

  const [tab, setTab] = useState("orders");
  const [orders, setOrders] = useState([]);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [coupons, setCoupons] = useState([]);
  const [telemetry, setTelemetry] = useState(null);
  const [insights, setInsights] = useState(null);
  const [loadingAdmin, setLoadingAdmin] = useState(true);
  const [enriching, setEnriching] = useState(false);

  // Create restaurant form
  const [restForm, setRestForm] = useState({
    name: "",
    address: "",
    isVeg: false,
    coordinates: "12.9716,77.5946",
    imageUrl: "",
  });

  // Menu & Dish AI studio
  const [selectedStoreId, setSelectedStoreId] = useState("");
  const effectiveStoreId = selectedStoreId || restaurants[0]?._id || "";
  const [newCategory, setNewCategory] = useState("");
  const [dishForm, setDishForm] = useState({
    category: "",
    name: "",
    price: "",
    stock: "25",
    spiceLevel: "Medium",
    imageUrl: "",
    description: "",
    aiTags: [],
    aiAllergens: [],
    aiServes: "",
    aiBestFor: [],
  });
  const [generatingAI, setGeneratingAI] = useState(false);

  // Coupon form
  const [couponForm, setCouponForm] = useState({
    couponName: "",
    subTitle: "",
    discount: "20",
    minAmount: "199",
    maxDiscount: "120",
    details: "",
    expire: "2027-12-31",
  });

  useEffect(() => {
    if (!isAuthenticated || user?.role !== "admin") return;

    dispatch(getRestaurants());

    let active = true;
    Promise.all([
      api.get("/v1/eats/orders/admin/all"),
      api.get("/v1/coupon"),
      api.get("/v1/eats/orders/admin/telemetry"),
      api.get("/v1/ai/admin/menu-insights"),
    ])
      .then(([ordersRes, couponsRes, telRes, insRes]) => {
        if (!active) return;
        setOrders(ordersRes.data.orders || []);
        setTotalRevenue(ordersRes.data.totalAmount || 0);
        setCoupons(couponsRes.data.data || []);
        setTelemetry(telRes.data.telemetry || null);
        setInsights(insRes.data || null);
      })
      .catch((err) => {
        if (active) {
          toast.error(err.response?.data?.message || "Failed to load admin metrics");
        }
      })
      .finally(() => {
        if (active) setLoadingAdmin(false);
      });

    return () => {
      active = false;
    };
  }, [dispatch, isAuthenticated, user?.role]);

  useEffect(() => {
    if (effectiveStoreId) {
      dispatch(getMenus(effectiveStoreId));
    }
  }, [dispatch, effectiveStoreId]);

  if (!isAuthenticated || user?.role !== "admin") {
    return (
      <div className="oi-panel" style={{ maxWidth: "520px", margin: "32px auto" }}>
        <Message variant="danger">
          Admin privileges are required to view the Operations Console.
        </Message>
        <Link to="/" className="oi-btn oi-btn-primary">
          Return Home
        </Link>
      </div>
    );
  }

  const updateStatusHandler = async (orderId, nextStatus) => {
    try {
      const { data } = await api.patch(`/v1/eats/orders/admin/${orderId}/status`, {
        status: nextStatus,
      });
      setOrders((prev) =>
        prev.map((o) => (o._id === orderId ? data.order : o))
      );
      toast.success(`Order updated to ${nextStatus}`);
    } catch (err) {
      toast.error(err.response?.data?.message || "Status update failed");
    }
  };

  const handleCreateRestaurant = async (e) => {
    e.preventDefault();
    const coords = restForm.coordinates
      .split(",")
      .map((n) => parseFloat(n.trim()))
      .filter((n) => !Number.isNaN(n));

    if (coords.length !== 2) {
      toast.error("Enter valid coordinates as lat,lng");
      return;
    }

    const res = await dispatch(
      createRestaurant({
        name: restForm.name,
        address: restForm.address,
        isVeg: restForm.isVeg,
        location: { type: "Point", coordinates: coords },
        images: [{ public_id: "default", url: restForm.imageUrl || getFallbackFoodImage(restForm.name, "restaurant") }],
      })
    );

    if (createRestaurant.fulfilled.match(res)) {
      toast.success("Restaurant added");
      setRestForm({ name: "", address: "", isVeg: false, coordinates: "12.9716,77.5946", imageUrl: "" });
    }
  };

  const handleAnalyzeReviews = async (restaurantId) => {
    const res = await dispatch(analyzeReviews(restaurantId));
    if (analyzeReviews.fulfilled.match(res)) {
      toast.success("AI review analysis updated");
    } else {
      toast.error(res.payload || "Unable to analyze reviews");
    }
  };

  const handleEnrichCatalog = async () => {
    setEnriching(true);
    try {
      const { data } = await api.post("/v1/ai/admin/enrich-missing", { limit: 6 });
      toast.success(
        `Enriched ${data.enrichedCount} dishes (${data.remaining} remaining)`
      );
    } catch (err) {
      toast.error(err.response?.data?.message || "Batch enrichment failed");
    } finally {
      setEnriching(false);
    }
  };

  const handleGenerateDishAI = async () => {
    if (!dishForm.name.trim()) {
      toast.warning("Enter dish name first");
      return;
    }
    setGeneratingAI(true);
    try {
      const { data } = await api.post("/v1/ai/generate-food-ai", {
        name: dishForm.name,
        category: dishForm.category || "Main Course",
        spiceLevel: dishForm.spiceLevel,
        price: Number(dishForm.price) || 150,
      });
      const ai = data.data || {};
      setDishForm((prev) => ({
        ...prev,
        description: ai.description || prev.description,
        aiTags: ai.tags || [],
        aiAllergens: ai.allergens || [],
        aiServes: ai.serves || "",
        aiBestFor: ai.bestFor || [],
      }));
      toast.success("AI dish metadata generated!");
    } catch (err) {
      toast.error(err.response?.data?.message || "AI generation failed");
    } finally {
      setGeneratingAI(false);
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!effectiveStoreId || !newCategory.trim()) return;
    const res = await dispatch(
      createMenu({ restaurantId: effectiveStoreId, category: newCategory.trim() })
    );
    if (createMenu.fulfilled.match(res)) {
      toast.success("Category added");
      setNewCategory("");
      dispatch(getMenus(effectiveStoreId));
    }
  };

  const handleCreateDish = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post("/v1/eats/item", {
        name: dishForm.name,
        price: Number(dishForm.price) || 0,
        stock: Number(dishForm.stock) || 0,
        description: dishForm.description,
        aiDescription: dishForm.description,
        aiTags: dishForm.aiTags,
        aiAllergens: dishForm.aiAllergens,
        aiServes: dishForm.aiServes,
        aiBestFor: dishForm.aiBestFor,
        imageUrl: dishForm.imageUrl || getFallbackFoodImage(dishForm.name),
        restaurant: effectiveStoreId,
      });

      const created = data.data;
      if (created?._id && menuId) {
        await dispatch(
          addItemToMenu({
            menuId,
            category: dishForm.category || "Chef Special",
            foodItemId: created._id,
            restaurantId: effectiveStoreId,
          })
        );
      } else if (created?._id) {
        const res = await dispatch(
          createMenu({
            restaurantId: effectiveStoreId,
            category: dishForm.category || "Chef Special",
          })
        );
        if (res.payload?._id) {
          await dispatch(
            addItemToMenu({
              menuId: res.payload._id,
              category: dishForm.category || "Chef Special",
              foodItemId: created._id,
              restaurantId: effectiveStoreId,
            })
          );
        }
      }

      toast.success("Dish created and added to menu!");
      setDishForm({
        category: dishForm.category,
        name: "",
        price: "",
        stock: "25",
        spiceLevel: "Medium",
        imageUrl: "",
        description: "",
        aiTags: [],
        aiAllergens: [],
        aiServes: "",
        aiBestFor: [],
      });
      dispatch(getMenus(effectiveStoreId));
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to add dish");
    }
  };

  const handleCreateCoupon = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post("/v1/coupon", {
        couponName: couponForm.couponName.trim().toUpperCase(),
        subTitle: couponForm.subTitle,
        discount: Number(couponForm.discount),
        minAmount: Number(couponForm.minAmount),
        maxDiscount: Number(couponForm.maxDiscount),
        details: couponForm.details || couponForm.subTitle,
        expire: couponForm.expire,
      });
      setCoupons((prev) => [...prev, data.data]);
      setCouponForm({
        couponName: "",
        subTitle: "",
        discount: "20",
        minAmount: "199",
        maxDiscount: "120",
        details: "",
        expire: "2027-12-31",
      });
      toast.success("Promo coupon created");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to create coupon");
    }
  };

  const handleDeleteCoupon = async (couponId) => {
    try {
      await api.delete(`/v1/coupon/${couponId}`);
      setCoupons((prev) => prev.filter((c) => c._id !== couponId));
      toast.success("Coupon removed");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete coupon");
    }
  };

  const handleQuickRestock = async (foodId, currentStock) => {
    try {
      const nextStock = Number(currentStock || 0) + 15;
      await api.patch(`/v1/eats/item/${foodId}`, { stock: nextStock });
      toast.success(`Restocked to ${nextStock} units`);
      const { data } = await api.get("/v1/ai/admin/menu-insights");
      setInsights(data);
    } catch (err) {
      toast.error(err.response?.data?.message || "Restock failed");
    }
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "22px" }}>
        <div>
          <h1 style={{ margin: "0 0 4px", fontFamily: "var(--font-display)", fontSize: "1.8rem" }}>
            Operations Console
          </h1>
          <p style={{ margin: 0, color: "var(--ink-secondary)", fontSize: "0.9rem" }}>
            Manage orders, restaurants, Groq AI enrichment, and promo coupons.
          </p>
        </div>

        <button
          type="button"
          className="oi-btn oi-btn-primary oi-btn-sm"
          disabled={enriching}
          onClick={handleEnrichCatalog}
        >
          <Sparkles size={14} />
          {enriching ? "Enriching Batch..." : "AI Enrich Missing Dishes (6)"}
        </button>
      </div>

      {/* KPI Row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "14px", marginBottom: "24px" }}>
        <div className="oi-panel">
          <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--ink-muted)" }}>TOTAL REVENUE</div>
          <div style={{ fontSize: "1.6rem", fontWeight: 800, marginTop: "4px" }}>
            ₹{Number(totalRevenue || 0).toFixed(0)}
          </div>
        </div>
        <div className="oi-panel">
          <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--ink-muted)" }}>TOTAL ORDERS</div>
          <div style={{ fontSize: "1.6rem", fontWeight: 800, marginTop: "4px" }}>{orders.length}</div>
        </div>
        <div className="oi-panel">
          <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--ink-muted)" }}>RESTAURANTS</div>
          <div style={{ fontSize: "1.6rem", fontWeight: 800, marginTop: "4px" }}>{restaurants.length}</div>
        </div>
        <div className="oi-panel">
          <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--ink-muted)" }}>ACTIVE COUPONS</div>
          <div style={{ fontSize: "1.6rem", fontWeight: 800, marginTop: "4px" }}>{coupons.length}</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="oi-tabs">
        <button type="button" className={`oi-tab ${tab === "orders" ? "active" : ""}`} onClick={() => setTab("orders")}>
          <ShoppingBag size={14} style={{ verticalAlign: "-2px", marginRight: "5px" }} /> Orders
        </button>
        <button type="button" className={`oi-tab ${tab === "restaurants" ? "active" : ""}`} onClick={() => setTab("restaurants")}>
          <Store size={14} style={{ verticalAlign: "-2px", marginRight: "5px" }} /> Restaurants
        </button>
        <button type="button" className={`oi-tab ${tab === "dishes" ? "active" : ""}`} onClick={() => setTab("dishes")}>
          <UtensilsCrossed size={14} style={{ verticalAlign: "-2px", marginRight: "5px" }} /> AI Dish Studio
        </button>
        <button type="button" className={`oi-tab ${tab === "coupons" ? "active" : ""}`} onClick={() => setTab("coupons")}>
          <Tag size={14} style={{ verticalAlign: "-2px", marginRight: "5px" }} /> Coupons
        </button>
        <button type="button" className={`oi-tab ${tab === "insights" ? "active" : ""}`} onClick={() => setTab("insights")}>
          <BarChart3 size={14} style={{ verticalAlign: "-2px", marginRight: "5px" }} /> Inventory &amp; Menu AI
        </button>
        <button type="button" className={`oi-tab ${tab === "telemetry" ? "active" : ""}`} onClick={() => setTab("telemetry")}>
          <Activity size={14} style={{ verticalAlign: "-2px", marginRight: "5px" }} /> Telemetry
        </button>
      </div>

      {loadingAdmin && tab === "orders" ? (
        <Loader />
      ) : tab === "orders" ? (
        <div className="oi-panel" style={{ padding: 0 }}>
          <div className="oi-table-wrap">
            <table className="oi-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Restaurant</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order._id}>
                    <td>
                      <Link to={`/eats/orders/${order._id}`} style={{ fontWeight: 700, color: "var(--brand-hover)" }}>
                        #{order._id.slice(-7).toUpperCase()}
                      </Link>
                    </td>
                    <td>{order.user?.name || "Customer"}</td>
                    <td>{order.restaurant?.name || "Kitchen"}</td>
                    <td>₹{Number(order.finalTotal || 0).toFixed(2)}</td>
                    <td>
                      <select
                        className="oi-select"
                        style={{ minWidth: "155px", padding: "6px 10px" }}
                        value={order.orderStatus}
                        onChange={(e) => updateStatusHandler(order._id, e.target.value)}
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
                {orders.length === 0 && (
                  <tr>
                    <td colSpan={5}>No orders yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === "restaurants" ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))", gap: "20px", alignItems: "start" }}>
          <form className="oi-panel" onSubmit={handleCreateRestaurant}>
            <h3 style={{ margin: "0 0 14px" }}>Add Restaurant</h3>
            <div className="oi-field">
              <label>Name</label>
              <input className="oi-input" value={restForm.name} onChange={(e) => setRestForm({ ...restForm, name: e.target.value })} required />
            </div>
            <div className="oi-field">
              <label>Address</label>
              <input className="oi-input" value={restForm.address} onChange={(e) => setRestForm({ ...restForm, address: e.target.value })} required />
            </div>
            <div className="oi-field">
              <label>Coordinates (lat, lng)</label>
              <input className="oi-input" value={restForm.coordinates} onChange={(e) => setRestForm({ ...restForm, coordinates: e.target.value })} required />
            </div>
            <div className="oi-field">
              <label>Image URL</label>
              <input className="oi-input" value={restForm.imageUrl} onChange={(e) => setRestForm({ ...restForm, imageUrl: e.target.value })} placeholder="https://..." />
            </div>
            <div className="oi-field">
              <label style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                <input type="checkbox" checked={restForm.isVeg} onChange={(e) => setRestForm({ ...restForm, isVeg: e.target.checked })} />
                Pure Vegetarian Kitchen
              </label>
            </div>
            <button type="submit" className="oi-btn oi-btn-primary" disabled={creating}>
              <Plus size={15} /> Create Restaurant
            </button>
          </form>

          <div className="oi-panel">
            <h3 style={{ margin: "0 0 14px" }}>All Restaurants &amp; AI Analysis</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {restaurants.map((r) => (
                <div
                  key={r._id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "10px",
                    paddingBottom: "10px",
                    borderBottom: "1px solid var(--border)",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>{r.name}</div>
                    <div style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }}>
                      {r.numOfReviews || 0} reviews · AI: {r.reviewSentiment || "pending"}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <button
                      type="button"
                      className="oi-btn oi-btn-outline oi-btn-sm"
                      onClick={() => handleAnalyzeReviews(r._id)}
                    >
                      <RefreshCw size={13} /> Analyze AI
                    </button>
                    <button
                      type="button"
                      className="oi-btn oi-btn-danger oi-btn-sm"
                      onClick={() => {
                        if (window.confirm(`Delete ${r.name}?`)) {
                          dispatch(deleteRestaurant(r._id));
                        }
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : tab === "dishes" ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))", gap: "20px", alignItems: "start" }}>
          <form className="oi-panel" onSubmit={handleCreateDish}>
            <h3 style={{ margin: "0 0 12px" }}>AI Dish Studio</h3>

            <div className="oi-field">
              <label>Target Restaurant</label>
              <select className="oi-select" value={effectiveStoreId} onChange={(e) => setSelectedStoreId(e.target.value)}>
                {restaurants.map((r) => (
                  <option key={r._id} value={r._id}>{r.name}</option>
                ))}
              </select>
            </div>

            <div className="oi-field">
              <label>Menu Category</label>
              <select
                className="oi-select"
                value={dishForm.category}
                onChange={(e) => setDishForm({ ...dishForm, category: e.target.value })}
                required
              >
                <option value="">Select Category</option>
                {menus.map((m) => (
                  <option key={m._id || m.category} value={m.category}>
                    {m.category}
                  </option>
                ))}
              </select>
            </div>

            <div className="oi-field">
              <label>Dish Name</label>
              <input className="oi-input" value={dishForm.name} onChange={(e) => setDishForm({ ...dishForm, name: e.target.value })} required />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
              <div className="oi-field">
                <label>Price (₹)</label>
                <input type="number" className="oi-input" value={dishForm.price} onChange={(e) => setDishForm({ ...dishForm, price: e.target.value })} required />
              </div>
              <div className="oi-field">
                <label>Stock</label>
                <input type="number" className="oi-input" value={dishForm.stock} onChange={(e) => setDishForm({ ...dishForm, stock: e.target.value })} required />
              </div>
              <div className="oi-field">
                <label>Spice</label>
                <select className="oi-select" value={dishForm.spiceLevel} onChange={(e) => setDishForm({ ...dishForm, spiceLevel: e.target.value })}>
                  <option>Mild</option>
                  <option>Medium</option>
                  <option>Spicy</option>
                </select>
              </div>
            </div>

            <div className="oi-field">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                <label style={{ margin: 0 }}>Description &amp; AI Metadata</label>
                <button
                  type="button"
                  className="oi-btn oi-btn-outline oi-btn-sm"
                  disabled={generatingAI}
                  onClick={handleGenerateDishAI}
                >
                  <Sparkles size={13} />
                  {generatingAI ? "Generating..." : "Auto-Fill with AI"}
                </button>
              </div>
              <textarea
                rows={2}
                className="oi-textarea"
                value={dishForm.description}
                onChange={(e) => setDishForm({ ...dishForm, description: e.target.value })}
                required
              />
            </div>

            {(dishForm.aiTags.length > 0 || dishForm.aiAllergens.length > 0) && (
              <div style={{ background: "var(--surface-subtle)", padding: "10px 12px", borderRadius: "10px", marginBottom: "14px", fontSize: "0.82rem" }}>
                <div><strong>AI Tags:</strong> {dishForm.aiTags.join(", ") || "None"}</div>
                <div><strong>Allergens:</strong> {dishForm.aiAllergens.join(", ") || "None detected"}</div>
                <div><strong>Serves:</strong> {dishForm.aiServes || "1"} · <strong>Best For:</strong> {dishForm.aiBestFor.join(", ")}</div>
              </div>
            )}

            <div className="oi-field">
              <label>Image URL</label>
              <input className="oi-input" value={dishForm.imageUrl} onChange={(e) => setDishForm({ ...dishForm, imageUrl: e.target.value })} placeholder="https://..." />
            </div>

            <button type="submit" className="oi-btn oi-btn-primary">
              <Plus size={15} /> Publish Dish
            </button>
          </form>

          <form className="oi-panel" onSubmit={handleCreateCategory}>
            <h3 style={{ margin: "0 0 12px" }}>Add Menu Category</h3>
            <p style={{ margin: "0 0 12px", fontSize: "0.86rem", color: "var(--ink-secondary)" }}>
              Categories created here attach directly to the selected restaurant&apos;s menu.
            </p>
            <div className="oi-field">
              <label>Category Name</label>
              <input className="oi-input" placeholder="e.g. Combos, Desserts, Starters" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} required />
            </div>
            <button type="submit" className="oi-btn oi-btn-dark">
              <Plus size={15} /> Create Category
            </button>
          </form>
        </div>
      ) : tab === "coupons" ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))", gap: "20px", alignItems: "start" }}>
          <form className="oi-panel" onSubmit={handleCreateCoupon}>
            <h3 style={{ margin: "0 0 12px" }}>Create Promo Coupon</h3>
            <div className="oi-field">
              <label>Coupon Code</label>
              <input className="oi-input" placeholder="WELCOME20" value={couponForm.couponName} onChange={(e) => setCouponForm({ ...couponForm, couponName: e.target.value })} required />
            </div>
            <div className="oi-field">
              <label>Subtitle</label>
              <input className="oi-input" placeholder="20% OFF on orders ₹199+" value={couponForm.subTitle} onChange={(e) => setCouponForm({ ...couponForm, subTitle: e.target.value })} required />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
              <div className="oi-field">
                <label>Discount %</label>
                <input type="number" className="oi-input" value={couponForm.discount} onChange={(e) => setCouponForm({ ...couponForm, discount: e.target.value })} required />
              </div>
              <div className="oi-field">
                <label>Min ₹</label>
                <input type="number" className="oi-input" value={couponForm.minAmount} onChange={(e) => setCouponForm({ ...couponForm, minAmount: e.target.value })} required />
              </div>
              <div className="oi-field">
                <label>Max Off ₹</label>
                <input type="number" className="oi-input" value={couponForm.maxDiscount} onChange={(e) => setCouponForm({ ...couponForm, maxDiscount: e.target.value })} />
              </div>
            </div>
            <div className="oi-field">
              <label>Expiry Date</label>
              <input type="date" className="oi-input" value={couponForm.expire} onChange={(e) => setCouponForm({ ...couponForm, expire: e.target.value })} required />
            </div>
            <button type="submit" className="oi-btn oi-btn-primary">
              <Plus size={15} /> Save Coupon
            </button>
          </form>

          <div className="oi-panel">
            <h3 style={{ margin: "0 0 12px" }}>Existing Promo Coupons</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {coupons.map((c) => (
                <div
                  key={c._id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    paddingBottom: "10px",
                    borderBottom: "1px solid var(--border)",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 800 }}>{c.couponName} · {c.discount}% OFF</div>
                    <div style={{ fontSize: "0.8rem", color: "var(--ink-muted)" }}>
                      {c.subTitle} (Min ₹{c.minAmount}, Max ₹{c.maxDiscount || "∞"})
                    </div>
                  </div>
                  <button
                    type="button"
                    className="oi-btn oi-btn-danger oi-btn-sm"
                    onClick={() => handleDeleteCoupon(c._id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
              {coupons.length === 0 && <p style={{ color: "var(--ink-muted)" }}>No coupons yet.</p>}
            </div>
          </div>
        </div>
      ) : tab === "insights" ? (
        <div style={{ display: "grid", gap: "20px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "20px", alignItems: "start" }}>
            <div className="oi-panel">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", gap: "10px" }}>
                <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: "8px" }}>
                  <AlertTriangle size={17} color="var(--amber)" /> Low-Stock Inventory Radar
                </h3>
                <button
                  type="button"
                  className="oi-btn oi-btn-outline oi-btn-sm"
                  onClick={async () => {
                    try {
                      const { data } = await api.get("/v1/ai/admin/menu-insights");
                      setInsights(data);
                    } catch {
                      toast.error("Failed to refresh insights");
                    }
                  }}
                >
                  <RefreshCw size={13} /> Refresh
                </button>
              </div>

              {(insights?.lowStockItems || []).length === 0 ? (
                <p style={{ color: "var(--ink-muted)", margin: 0 }}>
                  All dishes are well stocked (above 15 units).
                </p>
              ) : (
                <div style={{ display: "grid", gap: "10px" }}>
                  {insights.lowStockItems.map((item) => (
                    <div
                      key={item.foodId}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "10px",
                        padding: "10px 12px",
                        border: "1px solid var(--border)",
                        borderRadius: "10px",
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: "0.9rem" }}>{item.name}</div>
                        <div style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }}>
                          {item.restaurantName} · ₹{item.price}
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
                        <span className={`oi-badge ${item.stock === 0 ? "oi-badge-nonveg" : "oi-badge-warn"}`}>
                          {item.stock === 0 ? "Sold Out" : `${item.stock} left`}
                        </span>
                        <button
                          type="button"
                          className="oi-btn oi-btn-outline oi-btn-sm"
                          onClick={() => handleQuickRestock(item.foodId, item.stock)}
                        >
                          +15 Stock
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="oi-panel">
              <h3 style={{ margin: "0 0 14px", display: "flex", alignItems: "center", gap: "8px" }}>
                <Sparkles size={17} color="var(--brand)" /> AI Menu Gap Advisor
              </h3>

              {(insights?.menuGaps || []).length === 0 ? (
                <p style={{ color: "var(--veg)", fontWeight: 600, margin: 0 }}>
                  Every kitchen covers starters, mains, sides, and desserts.
                </p>
              ) : (
                <div style={{ display: "grid", gap: "12px" }}>
                  {insights.menuGaps.map((gap) => (
                    <div
                      key={gap.restaurantId}
                      style={{
                        padding: "12px",
                        background: "var(--surface-subtle)",
                        borderRadius: "10px",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginBottom: "6px", flexWrap: "wrap" }}>
                        <strong style={{ fontSize: "0.92rem" }}>{gap.restaurantName}</strong>
                        <div className="oi-tag-row">
                          {gap.missingCourses.map((course) => (
                            <span key={course} className="oi-badge oi-badge-brand">
                              Missing {course}
                            </span>
                          ))}
                        </div>
                      </div>
                      <p style={{ margin: "0 0 10px", fontSize: "0.82rem", color: "var(--ink-secondary)" }}>
                        {gap.suggestion}
                      </p>
                      <button
                        type="button"
                        className="oi-btn oi-btn-outline oi-btn-sm"
                        onClick={() => {
                          setSelectedStoreId(gap.restaurantId);
                          setTab("dishes");
                        }}
                      >
                        <Plus size={13} /> Add Dish in Studio
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="oi-panel">
            <h3 style={{ margin: "0 0 14px" }}>Kitchen Portfolio Analytics</h3>
            <div style={{ display: "grid", gap: "12px" }}>
              {(insights?.storeMetrics || []).map((store) => {
                const maxDishes = Math.max(
                  1,
                  ...(insights.storeMetrics || []).map((s) => s.dishCount || 0)
                );
                const barWidth = Math.round(((store.dishCount || 0) / maxDishes) * 100);
                return (
                  <div key={store.restaurantName}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.86rem", marginBottom: "5px", flexWrap: "wrap", gap: "8px" }}>
                      <strong>{store.restaurantName}</strong>
                      <span style={{ color: "var(--ink-secondary)" }}>
                        {store.dishCount} dishes · Avg ₹{store.avgPrice} · Avg {store.avgStock} stock
                      </span>
                    </div>
                    <div className="oi-progress-track">
                      <div className="oi-progress-fill" style={{ width: `${barWidth}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="oi-panel">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "10px" }}>
            <h3 style={{ margin: 0 }}>Runtime API Telemetry &amp; SSE Streams</h3>
            <button
              type="button"
              className="oi-btn oi-btn-outline oi-btn-sm"
              onClick={async () => {
                try {
                  const { data } = await api.get("/v1/eats/orders/admin/telemetry");
                  setTelemetry(data.telemetry);
                } catch {
                  toast.error("Failed to refresh telemetry");
                }
              }}
            >
              <RefreshCw size={13} /> Refresh
            </button>
          </div>

          {telemetry ? (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "12px", marginBottom: "18px" }}>
                <div className="oi-stat-tile">
                  <div className="oi-stat-value">{telemetry.totalRequests}</div>
                  <div className="oi-stat-label">Total Requests</div>
                </div>
                <div className="oi-stat-tile">
                  <div className="oi-stat-value">{telemetry.avgLatencyMs} ms</div>
                  <div className="oi-stat-label">Avg Latency (p95: {telemetry.p95LatencyMs} ms)</div>
                </div>
                <div className="oi-stat-tile">
                  <div className="oi-stat-value">{telemetry.activeSseStreams}</div>
                  <div className="oi-stat-label">Active Live SSE Streams</div>
                </div>
                <div className="oi-stat-tile">
                  <div className="oi-stat-value">{telemetry.memoryMb} MB</div>
                  <div className="oi-stat-label">Process RSS · Uptime {telemetry.uptimeSeconds}s</div>
                </div>
                <div className="oi-stat-tile">
                  <div className="oi-stat-value">{telemetry.errors4xx} / {telemetry.errors5xx}</div>
                  <div className="oi-stat-label">4xx / 5xx Responses</div>
                </div>
              </div>

              <h4 style={{ margin: "0 0 10px" }}>Top Endpoints</h4>
              <div className="oi-table-wrap">
                <table className="oi-table">
                  <thead>
                    <tr>
                      <th>Endpoint</th>
                      <th>Hits</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(telemetry.topRoutes || []).map((r) => (
                      <tr key={r.route}>
                        <td><code>{r.route}</code></td>
                        <td><strong>{r.hits}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p style={{ color: "var(--ink-muted)" }}>Telemetry data unavailable.</p>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
