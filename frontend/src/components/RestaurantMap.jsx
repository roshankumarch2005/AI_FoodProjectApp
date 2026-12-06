import React, { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const RestaurantMap = ({ restaurants = [], referencePoint }) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!containerRef.current) return;

    if (!mapRef.current) {
      const centerLat = referencePoint?.lat || 12.9756;
      const centerLng = referencePoint?.lng || 77.6066;

      mapRef.current = L.map(containerRef.current, {
        center: [centerLat, centerLng],
        zoom: 13,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 18,
      }).addTo(mapRef.current);
    }

    const map = mapRef.current;
    const layerGroup = L.layerGroup().addTo(map);
    const bounds = [];

    if (referencePoint?.lat && referencePoint?.lng) {
      const hubMarker = L.circleMarker([referencePoint.lat, referencePoint.lng], {
        radius: 9,
        color: "#111317",
        weight: 3,
        fillColor: "#2563eb",
        fillOpacity: 0.9,
      });
      hubMarker.bindTooltip(referencePoint.label || "Delivery Area", {
        direction: "top",
      });
      hubMarker.addTo(layerGroup);
      bounds.push([referencePoint.lat, referencePoint.lng]);
    }

    restaurants.forEach((r) => {
      if (!r.geo?.lat || !r.geo?.lng) return;

      const marker = L.circleMarker([r.geo.lat, r.geo.lng], {
        radius: 10,
        color: "#ffffff",
        weight: 2,
        fillColor: r.isVeg ? "#16a34a" : "#e23744",
        fillOpacity: 0.95,
      });

      const popupEl = document.createElement("div");
      popupEl.style.minWidth = "185px";

      const title = document.createElement("div");
      title.style.fontWeight = "700";
      title.style.fontSize = "14px";
      title.textContent = r.name;

      const meta = document.createElement("div");
      meta.style.fontSize = "12px";
      meta.style.color = "#4b5563";
      meta.style.margin = "4px 0 8px";
      const dist = r.distanceKm != null ? `${r.distanceKm} km · ${r.etaMinutes}m` : `${r.etaMinutes || 25}m ETA`;
      meta.textContent = `★ ${Number(r.ratings || 0).toFixed(1)} · ${dist}`;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = "Open Menu →";
      btn.style.background = "#e23744";
      btn.style.color = "#fff";
      btn.style.border = "none";
      btn.style.borderRadius = "8px";
      btn.style.padding = "6px 10px";
      btn.style.fontWeight = "700";
      btn.style.cursor = "pointer";
      btn.style.width = "100%";
      btn.onclick = () => navigate(`/eats/stores/${r._id}/menus`);

      popupEl.append(title, meta, btn);
      marker.bindPopup(popupEl);
      marker.addTo(layerGroup);

      // Keep default fit focused on Bengaluru cluster when distance < 80 km
      if (r.distanceKm == null || r.distanceKm < 80) {
        bounds.push([r.geo.lat, r.geo.lng]);
      }
    });

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    }

    return () => {
      layerGroup.remove();
    };
  }, [restaurants, referencePoint, navigate]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  return <div ref={containerRef} className="oi-map-shell" aria-label="Interactive Restaurant Map" />;
};

export default RestaurantMap;
