import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { ArrowRight, PackageCheck, Tag, RotateCcw } from "lucide-react";
import Loader from "../layout/Loader";
import Message from "../Message";
import { myOrders } from "../../redux/actions/orderActions";
import { addBundleToCart } from "../../redux/actions/cartActions";
import { clearErrors } from "../../redux/slices/orderSlice";

const ListOrders = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [filter, setFilter] = useState("ALL");

  const { loading, error, orders = [] } = useSelector((state) => state.order);

  useEffect(() => {
    dispatch(myOrders());
  }, [dispatch]);

  useEffect(() => {
    if (error) {
      toast.error(error, { position: "bottom-right" });
      dispatch(clearErrors());
    }
  }, [error, dispatch]);

  const handleReorder = async (order) => {
    const restId = order.restaurant?._id || order.restaurant;
    const items = (order.orderItems || [])
      .map((it) => ({
        foodItemId: String(it.fooditem?._id || it.fooditem || it.foodItem || ""),
        quantity: Number(it.quantity) || 1,
      }))
      .filter((it) => it.foodItemId);

    if (!restId || items.length === 0) {
      toast.warning("This order cannot be reordered automatically");
      return;
    }
    const ok = await dispatch(addBundleToCart(restId, items));
    if (ok) navigate("/cart");
  };

  const filtered = orders.filter((order) => {
    if (filter === "ACTIVE") {
      return order.orderStatus !== "Delivered" && order.orderStatus !== "Cancelled";
    }
    if (filter === "DELIVERED") {
      return order.orderStatus === "Delivered";
    }
    return true;
  });

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "20px",
        }}
      >
        <div>
          <h1 style={{ margin: "0 0 4px", fontFamily: "var(--font-display)", fontSize: "1.8rem" }}>
            My Orders
          </h1>
          <p style={{ margin: 0, color: "var(--ink-secondary)", fontSize: "0.9rem" }}>
            Track active deliveries and review past receipts
          </p>
        </div>

        <div className="oi-tabs" style={{ marginBottom: 0 }}>
          {["ALL", "ACTIVE", "DELIVERED"].map((tab) => (
            <button
              key={tab}
              type="button"
              className={`oi-tab ${filter === tab ? "active" : ""}`}
              onClick={() => setFilter(tab)}
            >
              {tab === "ALL" ? `All (${orders.length})` : tab === "ACTIVE" ? "In Progress" : "Delivered"}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <Loader />
      ) : filtered.length === 0 ? (
        <div className="oi-panel" style={{ textAlign: "center", padding: "44px 20px" }}>
          <PackageCheck size={38} color="var(--brand)" style={{ marginBottom: "10px" }} />
          <h3 style={{ margin: "0 0 6px" }}>No orders found</h3>
          <Message variant="info">
            Once you place an order, you can track kitchen prep and delivery right here.
          </Message>
          <Link to="/" className="oi-btn oi-btn-primary">
            Explore Restaurants
          </Link>
        </div>
      ) : (
        <div className="oi-panel" style={{ padding: 0, overflow: "hidden" }}>
          <div className="oi-table-wrap">
            <table className="oi-table">
              <thead>
                <tr>
                  <th>Restaurant</th>
                  <th>Items</th>
                  <th>Total Paid</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((order) => (
                  <tr key={order._id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>
                        {order.restaurant?.name || "OrderIt Kitchen"}
                      </div>
                      <div style={{ fontSize: "0.75rem", color: "var(--ink-muted)" }}>
                        #{order._id.slice(-8).toUpperCase()}
                      </div>
                    </td>
                    <td>{order.orderItems?.length || 0} item(s)</td>
                    <td>
                      <strong>₹{Number(order.finalTotal || 0).toFixed(2)}</strong>
                      {order.couponCode && (
                        <div>
                          <span className="oi-badge oi-badge-veg" style={{ marginTop: "4px" }}>
                            <Tag size={10} /> {order.couponCode}
                          </span>
                        </div>
                      )}
                    </td>
                    <td>
                      <span
                        className={`oi-badge ${
                          order.orderStatus === "Delivered"
                            ? "oi-badge-veg"
                            : order.orderStatus === "Cancelled"
                              ? "oi-badge-nonveg"
                              : "oi-badge-brand"
                        }`}
                      >
                        {order.orderStatus}
                      </span>
                    </td>
                    <td>{new Date(order.createdAt).toLocaleDateString()}</td>
                    <td style={{ textAlign: "right" }}>
                      <div style={{ display: "inline-flex", gap: "6px", flexWrap: "wrap", justifyContent: "flex-end" }}>
                        <button
                          type="button"
                          className="oi-btn oi-btn-primary oi-btn-sm"
                          onClick={() => handleReorder(order)}
                          title="Load these exact items back into your cart"
                        >
                          <RotateCcw size={12} /> Reorder
                        </button>
                        <Link
                          to={`/eats/orders/${order._id}`}
                          className="oi-btn oi-btn-outline oi-btn-sm"
                        >
                          Track <ArrowRight size={13} />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default ListOrders;
