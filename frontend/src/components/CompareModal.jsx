import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { X, Star, Trophy, ArrowRight } from "lucide-react";
import api from "../utils/api";
import Loader from "./layout/Loader";
import Message from "./Message";

const CompareModal = ({ restaurantIds = [], referencePoint, onClose }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (restaurantIds.length < 2) return;
    let active = true;
    api
      .get("/v1/ai/compare", {
        params: {
          ids: restaurantIds.join(","),
          lat: referencePoint?.lat,
          lng: referencePoint?.lng,
        },
      })
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || "Comparison failed");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [restaurantIds, referencePoint?.lat, referencePoint?.lng]);

  return (
    <div
      className="oi-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="oi-modal-card" style={{ maxWidth: "820px" }} role="dialog" aria-modal="true">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
          <h2 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "1.45rem" }}>
            Side-by-Side Kitchen Comparison
          </h2>
          <button type="button" className="oi-btn oi-btn-outline oi-btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {loading ? (
          <Loader />
        ) : error ? (
          <Message variant="danger">{error}</Message>
        ) : (
          <>
            {data?.verdict && (
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "16px" }}>
                {data.verdict.bestRated && (
                  <span className="oi-badge oi-badge-veg">
                    <Trophy size={12} /> Top Rated: {data.verdict.bestRated}
                  </span>
                )}
                {data.verdict.bestValue && (
                  <span className="oi-badge oi-badge-brand">
                    Best Value: {data.verdict.bestValue}
                  </span>
                )}
                {data.verdict.fastest && (
                  <span className="oi-badge oi-badge-neutral">
                    Fastest Delivery: {data.verdict.fastest}
                  </span>
                )}
              </div>
            )}

            <div className="oi-table-wrap">
              <table className="oi-table">
                <thead>
                  <tr>
                    <th>Metric</th>
                    {(data?.comparisons || []).map((c) => (
                      <th key={c._id}>{c.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Customer Rating</strong></td>
                    {data.comparisons.map((c) => (
                      <td key={c._id}>
                        <span className="oi-rating-badge">
                          <Star size={11} fill="currentColor" /> {Number(c.ratings).toFixed(1)}
                        </span>{" "}
                        <span style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }}>
                          ({c.numOfReviews})
                        </span>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td><strong>Distance &amp; ETA</strong></td>
                    {data.comparisons.map((c) => (
                      <td key={c._id}>
                        {c.distanceKm != null ? `${c.distanceKm} km · ` : ""}
                        {c.etaMinutes} min
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td><strong>Starting / Avg Price</strong></td>
                    {data.comparisons.map((c) => (
                      <td key={c._id}>
                        From ₹{c.startingPrice ?? "N/A"} (Avg ₹{c.avgDishPrice})
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td><strong>Menu &amp; Veg Options</strong></td>
                    {data.comparisons.map((c) => (
                      <td key={c._id}>
                        {c.totalDishes} dishes ({c.vegDishes} veg)
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td><strong>Avg Protein / Dish</strong></td>
                    {data.comparisons.map((c) => (
                      <td key={c._id}>{c.avgProteinG}g protein</td>
                    ))}
                  </tr>
                  <tr>
                    <td><strong>Review Sentiment</strong></td>
                    {data.comparisons.map((c) => (
                      <td key={c._id} style={{ textTransform: "capitalize" }}>
                        {c.reviewSentiment}
                        {c.reviewTopMentions?.length > 0 && (
                          <div style={{ fontSize: "0.74rem", color: "var(--ink-muted)", marginTop: "3px" }}>
                            {c.reviewTopMentions.map((t) => `#${t}`).join(" ")}
                          </div>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td></td>
                    {data.comparisons.map((c) => (
                      <td key={c._id}>
                        <Link
                          to={`/eats/stores/${c._id}/menus`}
                          className="oi-btn oi-btn-primary oi-btn-sm"
                          onClick={onClose}
                        >
                          Open Menu <ArrowRight size={13} />
                        </Link>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default CompareModal;
