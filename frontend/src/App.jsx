import React, { Suspense, lazy, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { ToastContainer } from "react-toastify";
import { ShoppingBag, ArrowRight } from "lucide-react";
import "react-toastify/dist/ReactToastify.css";
import "./App.css";

import store from "./redux/store";
import { loadUser } from "./redux/actions/userActions";
import { openCartDrawer } from "./redux/slices/cartSlice";

import Header from "./components/layout/Header";
import Footer from "./components/layout/Footer";
import Loader from "./components/layout/Loader";
import Home from "./components/Home";
import Menu from "./components/Menu";
import Login from "./components/user/Login";
import Register from "./components/user/Register";
import Profile from "./components/user/Profile";
import UpdateProfile from "./components/user/UpdateProfile";
import ForgotPassword from "./components/user/ForgotPassword";
import ResetPassword from "./components/user/ResetPassword";
import Cart from "./components/cart/Cart";
import CartDrawer from "./components/cart/CartDrawer";
import OrderSuccess from "./components/cart/OrderSuccess";
import ListOrders from "./components/order/ListOrders";
import OrderDetails from "./components/order/OrderDetails";

const AdminDashboard = lazy(() => import("./components/admin/AdminDashboard"));
const FeastPlanner = lazy(() => import("./components/planner/FeastPlanner"));
const CopilotWidget = lazy(() => import("./components/copilot/CopilotWidget"));

const FloatingCartBar = () => {
  const dispatch = useDispatch();
  const { cartItems = [], restaurant, drawerOpen } = useSelector((state) => state.cart);
  const validItems = cartItems.filter((item) => item?.foodItem?._id);

  if (validItems.length === 0 || drawerOpen) return null;

  const units = validItems.reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);
  const subtotal = validItems.reduce(
    (sum, i) => sum + (Number(i.foodItem.price) || 0) * (Number(i.quantity) || 0),
    0
  );

  return (
    <button
      type="button"
      className="oi-floating-cart"
      onClick={() => dispatch(openCartDrawer())}
    >
      <ShoppingBag size={16} color="#E23744" />
      <span style={{ fontWeight: 700, fontSize: "0.88rem" }}>
        {units} {units === 1 ? "item" : "items"} · ₹{subtotal.toFixed(0)}
        {restaurant?.name ? ` (${restaurant.name.trim()})` : ""}
      </span>
      <span style={{ color: "#FCA5A5", fontWeight: 800, fontSize: "0.84rem", display: "inline-flex", alignItems: "center", gap: "4px" }}>
        View Cart <ArrowRight size={14} />
      </span>
    </button>
  );
};

function App() {
  useEffect(() => {
    store.dispatch(loadUser());
  }, []);

  return (
    <>
      <ToastContainer position="bottom-right" autoClose={2800} />
      <Router>
        <div className="app-shell">
          <Header />
          <main className="app-main">
            <Suspense fallback={<Loader />}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/eats/stores/search/:keyword" element={<Home />} />
                <Route path="/eats/stores/:id/menus" element={<Menu />} />
                <Route path="/planner" element={<FeastPlanner />} />

                {/* Auth & Profile */}
                <Route path="/users/login" element={<Login />} />
                <Route path="/users/signup" element={<Register />} />
                <Route path="/users/me" element={<Profile />} />
                <Route path="/users/me/update" element={<UpdateProfile />} />
                <Route path="/users/forgetPassword" element={<ForgotPassword />} />
                <Route path="/users/resetPassword/:token" element={<ResetPassword />} />

                {/* Cart & Orders */}
                <Route path="/cart" element={<Cart />} />
                <Route path="/success" element={<OrderSuccess />} />
                <Route path="/eats/orders/me/myOrders" element={<ListOrders />} />
                <Route path="/eats/orders/:id" element={<OrderDetails />} />

                {/* Admin Console */}
                <Route path="/admin" element={<AdminDashboard />} />

                {/* Fallback */}
                <Route
                  path="*"
                  element={
                    <div className="oi-panel" style={{ textAlign: "center", padding: "48px 20px" }}>
                      <h2 style={{ fontFamily: "var(--font-display)" }}>Page not found</h2>
                      <Link to="/" className="oi-btn oi-btn-primary">
                        Return to Restaurants
                      </Link>
                    </div>
                  }
                />
              </Routes>
            </Suspense>
          </main>
          <FloatingCartBar />
          <CartDrawer />
          <Suspense fallback={null}>
            <CopilotWidget />
          </Suspense>
          <Footer />
        </div>
      </Router>
    </>
  );
}

export default App;
