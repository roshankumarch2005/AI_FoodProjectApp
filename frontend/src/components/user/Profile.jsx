import React from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { Edit3, ClipboardList } from "lucide-react";
import Loader from "../layout/Loader";

const Profile = () => {
  const { user, loading } = useSelector((state) => state.user);

  if (loading || !user) {
    return <Loader />;
  }

  return (
    <div className="oi-auth-card" style={{ maxWidth: "540px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "22px" }}>
        <img
          src={user?.avatar?.url || "/images/images.png"}
          alt={user.name}
          style={{
            width: "76px",
            height: "76px",
            borderRadius: "999px",
            objectFit: "cover",
            border: "2px solid var(--border)",
          }}
          onError={(e) => {
            e.currentTarget.src = "/images/images.png";
          }}
        />
        <div>
          <h1 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "1.6rem" }}>
            {user.name}
          </h1>
          <span className="oi-badge oi-badge-brand" style={{ textTransform: "capitalize", marginTop: "6px" }}>
            {user.role}
          </span>
        </div>
      </div>

      <div style={{ display: "grid", gap: "14px", marginBottom: "22px" }}>
        <div>
          <div style={{ fontSize: "0.78rem", color: "var(--ink-muted)", fontWeight: 700 }}>
            EMAIL ADDRESS
          </div>
          <div style={{ fontWeight: 600 }}>{user.email}</div>
        </div>
        <div>
          <div style={{ fontSize: "0.78rem", color: "var(--ink-muted)", fontWeight: 700 }}>
            PHONE NUMBER
          </div>
          <div style={{ fontWeight: 600 }}>{user.phoneNumber || "N/A"}</div>
        </div>
        <div>
          <div style={{ fontSize: "0.78rem", color: "var(--ink-muted)", fontWeight: 700 }}>
            MEMBER SINCE
          </div>
          <div style={{ fontWeight: 600 }}>
            {user.createdAt ? String(user.createdAt).substring(0, 10) : "N/A"}
          </div>
        </div>
      </div>

      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
        <Link to="/users/me/update" id="edit_profile" className="oi-btn oi-btn-primary">
          <Edit3 size={15} /> Edit Profile
        </Link>
        <Link to="/eats/orders/me/myOrders" className="oi-btn oi-btn-outline">
          <ClipboardList size={15} /> Order History
        </Link>
      </div>
    </div>
  );
};

export default Profile;
