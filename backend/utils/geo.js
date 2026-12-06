const DEFAULT_HUB = {
  name: "MG Road, Bengaluru",
  lat: 12.9756,
  lng: 77.6066,
};

/**
 * Normalizes [lng, lat] or accidentally swapped [lat, lng] coordinates into { lat, lng }.
 */
function extractLatLng(coords) {
  if (!Array.isArray(coords) || coords.length < 2) {
    return null;
  }

  let a = Number(coords[0]);
  let b = Number(coords[1]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    return null;
  }

  // Standard India bounding heuristic: lat ~6..38, lng ~68..98
  if (a >= 6 && a <= 38 && b >= 68 && b <= 98) {
    return { lat: a, lng: b };
  }

  // Standard GeoJSON [lng, lat]
  if (Math.abs(b) <= 90 && Math.abs(a) <= 180) {
    return { lat: b, lng: a };
  }

  return null;
}

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Great-circle Haversine distance in kilometers.
 */
function haversineDistanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const a =
    sinLat * sinLat +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

/**
 * Estimates delivery time (kitchen prep + transit), clamped cleanly for display.
 */
function estimateDeliveryMinutes(distanceKm) {
  if (!Number.isFinite(distanceKm)) return 28;
  return Math.min(55, Math.max(14, Math.round(14 + distanceKm * 3.1)));
}

module.exports = {
  DEFAULT_HUB,
  extractLatLng,
  haversineDistanceKm,
  estimateDeliveryMinutes,
};
