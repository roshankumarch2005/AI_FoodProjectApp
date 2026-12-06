import React, { Suspense, lazy, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Link } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import "./App.css";

import store from "./redux/store";
import { loadUser } from "./redux/actions/userActions";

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
import OrderSuccess from "./components/cart/OrderSuccess";
import ListOrders from "./components/order/ListOrders";
import OrderDetails from "./components/order/OrderDetails";

const AdminDashboard = lazy(() => import("./components/admin/AdminDashboard"));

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
          <Footer />
        </div>
      </Router>
    </>
  );
}

export default App;
