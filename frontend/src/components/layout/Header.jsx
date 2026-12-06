import React, { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  ShoppingBag,
  ChevronDown,
  ClipboardList,
  User as UserIcon,
  ShieldCheck,
  LogOut,
  LogIn,
  Sliders,
} from "lucide-react";
import { logout } from "../../redux/actions/userActions";
import { toggleVegOnly } from "../../redux/slices/restaurantSlice";
import { openCartDrawer } from "../../redux/slices/cartSlice";
import Search from "./Search";

const OrderItBrandMark = () => (
  <span className="oi-brand-mark" aria-hidden="true">
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <path
        d="M8.5 3.5V10.5C8.5 11.88 7.38 13 6 13C4.62 13 3.5 11.88 3.5 10.5V3.5M6 3.5V20.5"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M17.5 3.5C19.43 3.5 21 5.46 21 7.88C21 10.3 19.43 12.25 17.5 12.25C15.57 12.25 14 10.3 14 7.88C14 5.46 15.57 3.5 17.5 3.5ZM17.5 12.25V20.5"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  </span>
);

const Header = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const { user, loading } = useSelector((state) => state.user);
  const { cartItems = [] } = useSelector((state) => state.cart);
  const { showVegOnly } = useSelector((state) => state.restaurants);

  const handleBrandClick = (e) => {
    e.preventDefault();
    setMenuOpen(false);
    if (showVegOnly) {
      dispatch(toggleVegOnly());
    }
    navigate("/", { state: { resetKey: Date.now() } });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const totalUnits = cartItems.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0),
    0
  );

  useEffect(() => {
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  const logoutHandler = () => {
    setMenuOpen(false);
    dispatch(logout());
    toast.success("Logged out");
    navigate("/");
  };

  return (
    <header className="oi-header">
      <div className="oi-header-inner">
        <Link to="/" className="oi-brand" onClick={handleBrandClick}>
          <OrderItBrandMark />
          <span>
            OrderIt<span className="oi-brand-dot">.</span>
          </span>
        </Link>

        <div className="oi-search-wrap">
          <Search key={location.state?.resetKey || "search"} />
        </div>

        <nav className="oi-nav-actions" aria-label="Main Navigation">
          <Link to="/planner" className="oi-nav-pill">
            <Sliders size={15} />
            <span>Feast Planner</span>
          </Link>

          {user?.role === "admin" && (
            <Link to="/admin" className="oi-nav-pill">
              <ShieldCheck size={16} />
              <span>Admin</span>
            </Link>
          )}

          <button
            type="button"
            className="oi-nav-pill oi-cart-pill"
            onClick={() => dispatch(openCartDrawer())}
          >
            <ShoppingBag size={16} />
            <span>Cart</span>
            <span className="oi-cart-badge">{totalUnits}</span>
          </button>

          {user ? (
            <div className="oi-user-menu" ref={menuRef}>
              <button
                type="button"
                className="oi-nav-pill"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((prev) => !prev)}
              >
                <img
                  src={user?.avatar?.url || "/images/images.png"}
                  alt={user?.name}
                  className="oi-avatar-sm"
                  onError={(e) => {
                    e.currentTarget.src = "/images/images.png";
                  }}
                />
                <span>{user?.name?.split(" ")[0] || "Account"}</span>
                <ChevronDown size={15} />
              </button>

              {menuOpen && (
                <div className="oi-dropdown" role="menu">
                  <div className="oi-dropdown-header">
                    <div className="oi-dropdown-name">{user?.name}</div>
                    <div className="oi-dropdown-role">{user?.role}</div>
                  </div>

                  <button
                    type="button"
                    className="oi-dropdown-item"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate("/eats/orders/me/myOrders");
                    }}
                  >
                    <ClipboardList size={15} /> My Orders
                  </button>

                  <button
                    type="button"
                    className="oi-dropdown-item"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate("/users/me");
                    }}
                  >
                    <UserIcon size={15} /> Profile Settings
                  </button>

                  {user?.role === "admin" && (
                    <button
                      type="button"
                      className="oi-dropdown-item"
                      onClick={() => {
                        setMenuOpen(false);
                        navigate("/admin");
                      }}
                    >
                      <ShieldCheck size={15} /> Operations Console
                    </button>
                  )}

                  <button
                    type="button"
                    className="oi-dropdown-item danger"
                    onClick={logoutHandler}
                  >
                    <LogOut size={15} /> Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            !loading && (
              <Link to="/users/login" className="oi-nav-pill" id="login_btn">
                <LogIn size={16} />
                <span>Sign In</span>
              </Link>
            )
          )}
        </nav>
      </div>
    </header>
  );
};

export default Header;
