import React from "react";
import { Link } from "react-router-dom";

const Footer = () => {
  return (
    <footer className="oi-footer">
      <div className="oi-footer-inner">
        <div>
          <strong style={{ color: "var(--ink)" }}>OrderIt</strong> | Fresh local dining &amp; fast delivery
        </div>
        <div style={{ display: "flex", gap: "18px", flexWrap: "wrap" }}>
          <Link to="/">Restaurants</Link>
          <Link to="/cart">Cart</Link>
          <Link to="/eats/orders/me/myOrders">My Orders</Link>
          <span>Built with MERN, Stripe &amp; Groq</span>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
