import React, { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { CheckCircle2, ClipboardList, Home as HomeIcon } from "lucide-react";
import { createOrder } from "../../redux/actions/orderActions";
import { clearErrors } from "../../redux/slices/orderSlice";

const OrderSuccess = () => {
  const location = useLocation();
  const dispatch = useDispatch();
  const hasCalled = useRef(false);

  const { error, order, loading } = useSelector((state) => state.order);
  const searchParams = new URLSearchParams(location.search);
  const session_id = searchParams.get("session_id");

  useEffect(() => {
    if (!session_id || hasCalled.current) return;
    hasCalled.current = true;
    dispatch(createOrder(session_id));
  }, [dispatch, session_id]);

  useEffect(() => {
    if (order) {
      toast.success("Order confirmed!", { position: "bottom-right" });
    }
    if (error) {
      toast.error(error, { position: "bottom-right" });
      dispatch(clearErrors());
    }
  }, [order, error, dispatch]);

  const createdOrder = order?.order || order;

  return (
    <div
      className="oi-panel"
      style={{ maxWidth: "540px", margin: "36px auto", textAlign: "center", padding: "44px 28px" }}
    >
      <CheckCircle2 size={54} color="var(--veg)" style={{ marginBottom: "14px" }} />
      <h1 style={{ margin: "0 0 10px", fontFamily: "var(--font-display)", fontSize: "1.8rem" }}>
        {loading ? "Confirming your payment..." : "Order placed successfully!"}
      </h1>
      <p style={{ margin: "0 0 24px", color: "var(--ink-secondary)", fontSize: "0.94rem" }}>
        {createdOrder?._id
          ? `Order reference #${createdOrder._id} is now being processed.`
          : "Your payment has been verified and sent to the restaurant kitchen."}
      </p>

      <div style={{ display: "flex", justifyContent: "center", gap: "12px", flexWrap: "wrap" }}>
        <Link to="/eats/orders/me/myOrders" className="oi-btn oi-btn-primary">
          <ClipboardList size={16} /> Track My Orders
        </Link>
        <Link to="/" className="oi-btn oi-btn-outline">
          <HomeIcon size={16} /> Back Home
        </Link>
      </div>
    </div>
  );
};

export default OrderSuccess;
