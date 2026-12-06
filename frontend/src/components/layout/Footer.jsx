import React from "react";
import { Link } from "react-router-dom";

const apiDocsUrl = `${(import.meta.env.VITE_API_URL || "").replace(/\/$/, "")}/api/docs`;

const Footer = () => {
  return (
    <footer className="oi-footer">
      <div className="oi-footer-inner">
        <div>
          <strong style={{ color: "var(--ink)" }}>OrderIt</strong> | Fresh local dining &amp; fast delivery
        </div>
        <div style={{ display: "flex", gap: "18px", flexWrap: "wrap" }}>
          <Link to="/">Restaurants</Link>
          <Link to="/planner">Feast Planner</Link>
          <Link to="/cart">Cart</Link>
          <Link to="/eats/orders/me/myOrders">My Orders</Link>
          <a href={apiDocsUrl} target="_blank" rel="noreferrer">
            API Docs
          </a>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
