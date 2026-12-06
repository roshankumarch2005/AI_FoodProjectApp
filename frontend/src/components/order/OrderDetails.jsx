import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  User,
  FastForward,
  Printer,
  RotateCcw,
} from "lucide-react";
import Loader from "../layout/Loader";
import Message from "../Message";
import { getOrderDetails } from "../../redux/actions/orderActions";
import { addBundleToCart } from "../../redux/actions/cartActions";
import { clearErrors, updateOrderStatusLive } from "../../redux/slices/orderSlice";
import { getFallbackFoodImage } from "../../utils/imageFallback";
import api from "../../utils/api";

const TIMELINE_STEPS = [
  "Processing",
  "Confirmed",
  "Preparing",
  "Out for Delivery",
  "Delivered",
];

const OrderDetails = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { id } = useParams();

  const { loading, error, order } = useSelector((state) => state.order);
  const [liveConnected, setLiveConnected] = useState(false);
  const [advancing, setAdvancing] = useState(false);

  useEffect(() => {
    dispatch(getOrderDetails(id));
  }, [dispatch, id]);

  useEffect(() => {
    if (error) {
      toast.error(error, { position: "bottom-right" });
      dispatch(clearErrors());
    }
  }, [error, dispatch]);

  const currentStatus = order?.orderStatus;
  const isTerminal =
    currentStatus === "Delivered" || currentStatus === "Cancelled";

  // Live Server-Sent Events (SSE) subscription while order is active
  useEffect(() => {
    if (!id || !order?._id || isTerminal) return undefined;

    const token = localStorage.getItem("token") || "";
    const base = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
    const streamUrl = `${base}/api/v1/eats/orders/${id}/stream?token=${encodeURIComponent(token)}`;

    const es = new EventSource(streamUrl, { withCredentials: true });
    es.onopen = () => setLiveConnected(true);
    es.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload?.orderStatus && payload.orderStatus !== currentStatus) {
          dispatch(updateOrderStatusLive(payload));
          toast.info(`Order status updated: ${payload.orderStatus}`);
        } else if (payload?.statusHistory) {
          dispatch(updateOrderStatusLive(payload));
        }
      } catch {
        // ignore keepalive parse errors
      }
    };
    es.onerror = () => {
      setLiveConnected(false);
    };

    return () => {
      setLiveConnected(false);
      es.close();
    };
  }, [id, order?._id, isTerminal, currentStatus, dispatch]);

  const handleAdvanceDemo = async () => {
    setAdvancing(true);
    try {
      const { data } = await api.post(`/v1/eats/orders/${id}/advance-demo`);
      if (data?.order) {
        dispatch(
          updateOrderStatusLive({
            orderId: data.order._id,
            orderStatus: data.order.orderStatus,
            statusHistory: data.order.statusHistory,
            deliveredAt: data.order.deliveredAt,
          })
        );
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Unable to advance order step");
    } finally {
      setAdvancing(false);
    }
  };

  const handleReorder = async () => {
    const restId = order?.restaurant?._id || order?.restaurant;
    const items = (order?.orderItems || [])
      .map((it) => ({
        foodItemId: String(it.fooditem?._id || it.fooditem || it.foodItem || ""),
        quantity: Number(it.quantity) || 1,
      }))
      .filter((it) => it.foodItemId);

    if (!restId || items.length === 0) {
      toast.warning("Unable to reload items for reorder");
      return;
    }
    const ok = await dispatch(addBundleToCart(restId, items));
    if (ok) navigate("/cart");
  };

  if (loading || !order) {
    return <Loader />;
  }

  const {
    _id,
    deliveryInfo = {},
    deliveryNotes = "",
    orderItems = [],
    paymentInfo = {},
    user = {},
    restaurant = {},
    itemsPrice = 0,
    discountAmount = 0,
    couponCode = "",
    deliveryCharge = 0,
    finalTotal = 0,
    orderStatus = "Processing",
    statusHistory = [],
    createdAt,
  } = order;

  const isPaid = paymentInfo?.status === "paid";
  const isCancelled = orderStatus === "Cancelled";
  const currentStepIdx = TIMELINE_STEPS.indexOf(orderStatus);

  const historyTimeByStatus = new Map(
    (statusHistory || []).map((entry) => [entry.status, entry.at])
  );

  const deliveryAddress = [
    deliveryInfo.address,
    deliveryInfo.city,
    deliveryInfo.postalCode,
    deliveryInfo.country,
  ]
    .filter((v) => v && v !== "N/A")
    .join(", ");

  return (
    <div>
      <div className="oi-no-print" style={{ marginBottom: "16px", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
        <Link to="/eats/orders/me/myOrders" className="oi-btn oi-btn-outline oi-btn-sm">
          <ArrowLeft size={14} /> Back to My Orders
        </Link>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="oi-btn oi-btn-outline oi-btn-sm"
            onClick={() => window.print()}
          >
            <Printer size={14} /> Print Receipt
          </button>
          <button
            type="button"
            className="oi-btn oi-btn-primary oi-btn-sm"
            onClick={handleReorder}
          >
            <RotateCcw size={14} /> Reorder Same Meal
          </button>
          {!isTerminal && (
            <button
              type="button"
              className="oi-btn oi-btn-outline oi-btn-sm"
              disabled={advancing}
              onClick={handleAdvanceDemo}
            >
              <FastForward size={14} />
              {advancing ? "Updating Kitchen..." : "Simulate Next Kitchen Step"}
            </button>
          )}
        </div>
      </div>

      <div className="oi-panel" style={{ marginBottom: "20px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div>
            <h1 style={{ margin: "0 0 6px", fontFamily: "var(--font-display)", fontSize: "1.6rem" }}>
              Order #{_id?.slice(-8).toUpperCase()}
            </h1>
            <p style={{ margin: 0, color: "var(--ink-secondary)", fontSize: "0.88rem" }}>
              {restaurant?.name || "Restaurant"} · Placed{" "}
              {createdAt ? new Date(createdAt).toLocaleString() : ""}
            </p>
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
            {!isTerminal && (
              <span className="oi-badge oi-badge-veg">
                <span className="oi-live-dot" />
                {liveConnected ? "Live SSE Connected" : "Connecting Stream..."}
              </span>
            )}
            <span className={`oi-badge ${isPaid ? "oi-badge-veg" : "oi-badge-nonveg"}`}>
              {isPaid ? "Paid via Stripe" : "Payment Pending"}
            </span>
            <span
              className={`oi-badge ${
                orderStatus === "Delivered"
                  ? "oi-badge-veg"
                  : isCancelled
                    ? "oi-badge-nonveg"
                    : "oi-badge-brand"
              }`}
            >
              {orderStatus}
            </span>
          </div>
        </div>

        {/* Live Stepper */}
        {isCancelled ? (
          <Message variant="danger">This order was cancelled.</Message>
        ) : (
          <div className="oi-order-stepper" aria-label="Order Status Progress">
            {TIMELINE_STEPS.map((step, idx) => {
              const isDone = idx < currentStepIdx || orderStatus === "Delivered";
              const isCurrent = idx === currentStepIdx && orderStatus !== "Delivered";
              const ts = historyTimeByStatus.get(step);
              return (
                <div
                  key={step}
                  className={`oi-step-item ${
                    isDone ? "done" : isCurrent ? "current" : ""
                  }`}
                >
                  <div style={{ marginBottom: "4px" }}>
                    {isDone ? <CheckCircle2 size={16} /> : <Clock size={16} />}
                  </div>
                  <div>{step}</div>
                  {ts && (
                    <div style={{ fontSize: "0.7rem", marginTop: "3px", opacity: 0.8 }}>
                      {new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="oi-cart-layout">
        {/* Items */}
        <div className="oi-panel">
          <h3 style={{ margin: "0 0 12px" }}>Ordered Items</h3>
          {orderItems.map((item) => (
            <div
              key={item._id || item.name}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "14px",
                padding: "12px 0",
                borderBottom: "1px solid var(--border)",
              }}
            >
              <img
                src={item.image || getFallbackFoodImage(item.name)}
                alt={item.name}
                style={{
                  width: "56px",
                  height: "56px",
                  borderRadius: "10px",
                  objectFit: "cover",
                }}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = getFallbackFoodImage(item.name);
                }}
              />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700 }}>{item.name}</div>
                <div style={{ fontSize: "0.84rem", color: "var(--ink-muted)" }}>
                  Qty: {item.quantity} × ₹{item.price}
                </div>
              </div>
              <strong>₹{(item.price * item.quantity).toFixed(2)}</strong>
            </div>
          ))}
        </div>

        {/* Delivery & Receipt */}
        <aside className="oi-panel">
          <h3 style={{ margin: "0 0 12px" }}>Delivery &amp; Receipt</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "0.88rem", marginBottom: "16px" }}>
            <div>
              <User size={14} style={{ verticalAlign: "-2px", marginRight: "6px" }} />
              <strong>{user?.name || "Customer"}</strong>
            </div>
            <div>
              <Phone size={14} style={{ verticalAlign: "-2px", marginRight: "6px" }} />
              {deliveryInfo?.phoneNo || "N/A"}
            </div>
            <div>
              <MapPin size={14} style={{ verticalAlign: "-2px", marginRight: "6px" }} />
              {deliveryAddress || "N/A"}
            </div>
            {deliveryNotes && (
              <div style={{ background: "var(--surface-subtle)", padding: "8px 10px", borderRadius: "8px" }}>
                <strong>Note:</strong> {deliveryNotes}
              </div>
            )}
          </div>

          <div style={{ borderTop: "1px solid var(--border)", paddingTop: "12px", display: "flex", flexDirection: "column", gap: "6px", fontSize: "0.9rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--ink-secondary)" }}>Items Subtotal</span>
              <span>₹{Number(itemsPrice || finalTotal).toFixed(2)}</span>
            </div>
            {discountAmount > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", color: "var(--veg)" }}>
                <span>Discount {couponCode ? `(${couponCode})` : ""}</span>
                <span>-₹{Number(discountAmount).toFixed(2)}</span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--ink-secondary)" }}>Delivery Charge</span>
              <span>{deliveryCharge === 0 ? "FREE" : `₹${Number(deliveryCharge).toFixed(2)}`}</span>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontWeight: 800,
                fontSize: "1.05rem",
                borderTop: "1px solid var(--border)",
                paddingTop: "8px",
                marginTop: "4px",
              }}
            >
              <span>Total Paid</span>
              <span>₹{Number(finalTotal).toFixed(2)}</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default OrderDetails;
