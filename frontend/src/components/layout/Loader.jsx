import React from "react";

const Loader = ({ grid = false }) => {
  if (grid) {
    return (
      <div className="oi-skeleton-grid" aria-label="Loading restaurants">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="oi-skeleton-card" />
        ))}
      </div>
    );
  }

  return (
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        padding: "48px 16px",
        color: "var(--ink-secondary)",
        fontWeight: 600,
      }}
    >
      Loading...
    </div>
  );
};

export default Loader;
