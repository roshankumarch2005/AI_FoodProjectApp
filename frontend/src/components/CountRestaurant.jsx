import React from "react";
import { useSelector } from "react-redux";

const CountRestaurant = ({ visibleCount }) => {
  const { restaurants = [], showVegOnly, loading, error } = useSelector(
    (state) => state.restaurants
  );

  if (loading || error) {
    return null;
  }

  const count =
    typeof visibleCount === "number"
      ? visibleCount
      : showVegOnly
        ? restaurants.filter((r) => r.isVeg).length
        : restaurants.length;

  return (
    <div className="oi-count-heading">
      <span className="oi-count-num">{count}</span>
      <span style={{ color: "var(--ink-secondary)", fontWeight: 600 }}>
        {count === 1 ? "restaurant" : "restaurants"}{" "}
        {showVegOnly ? "with Pure Veg kitchens" : "ready to deliver"}
      </span>
    </div>
  );
};

export default CountRestaurant;
