const Restaurant = require("../models/restaurant");
const Menu = require("../models/menu");
const ErrorHandler = require("../utils/errorHandler");
const catchAsync = require("../middlewares/catchAsyncErrors");
const APIFeatures = require("../utils/apiFeatures");
const {
  DEFAULT_HUB,
  extractLatLng,
  haversineDistanceKm,
  estimateDeliveryMinutes,
} = require("../utils/geo");

exports.getAllRestaurants = catchAsync(async (req, res) => {
  const apiFeatures = new APIFeatures(Restaurant.find(), req.query)
    .search()
    .sort();
  const restaurants = await apiFeatures.query.lean();

  const userLat = Number(req.query.lat);
  const userLng = Number(req.query.lng);
  const refLat = Number.isFinite(userLat) ? userLat : DEFAULT_HUB.lat;
  const refLng = Number.isFinite(userLng) ? userLng : DEFAULT_HUB.lng;

  const restIds = restaurants.map((r) => r._id);
  const menus = await Menu.find({ restaurant: { $in: restIds } })
    .populate("menu.items", "price stock")
    .lean();

  const statsByStore = new Map();
  for (const m of menus) {
    let minPrice = Infinity;
    let dishCount = 0;
    for (const cat of m.menu || []) {
      for (const dish of cat.items || []) {
        if (!dish) continue;
        dishCount += 1;
        if (dish.stock > 0 && Number.isFinite(Number(dish.price))) {
          minPrice = Math.min(minPrice, Number(dish.price));
        }
      }
    }
    statsByStore.set(String(m.restaurant), {
      startingPrice: Number.isFinite(minPrice) ? minPrice : null,
      dishCount,
    });
  }

  let enriched = restaurants.map((r) => {
    const geo = extractLatLng(r.location?.coordinates);
    const distanceKm = geo
      ? haversineDistanceKm(refLat, refLng, geo.lat, geo.lng)
      : null;
    const etaMinutes =
      distanceKm !== null ? estimateDeliveryMinutes(distanceKm) : 28;
    const menuStats = statsByStore.get(String(r._id)) || {
      startingPrice: null,
      dishCount: 0,
    };

    return {
      ...r,
      geo,
      distanceKm,
      etaMinutes,
      startingPrice: menuStats.startingPrice,
      dishCount: menuStats.dishCount,
    };
  });

  if (req.query.sortBy?.toLowerCase() === "distance") {
    enriched.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
  }

  res.status(200).json({
    status: "success",
    referencePoint: Number.isFinite(userLat)
      ? { lat: refLat, lng: refLng, label: "Your Location" }
      : DEFAULT_HUB,
    count: enriched.length,
    restaurants: enriched,
  });
});

exports.createRestaurant = catchAsync(async (req, res) => {
  const restaurant = await Restaurant.create(req.body);
  res.status(201).json({
    status: "success",
    data: restaurant,
  });
});

// Get restaurant by id
exports.getRestaurant = catchAsync(async (req, res, next) => {
  const restaurant = await Restaurant.findById(req.params.storeId).lean();

  if (!restaurant) {
    return next(new ErrorHandler("No Restaurant found with that ID", 404));
  }

  const geo = extractLatLng(restaurant.location?.coordinates);
  const distanceKm = geo
    ? haversineDistanceKm(DEFAULT_HUB.lat, DEFAULT_HUB.lng, geo.lat, geo.lng)
    : null;

  res.status(200).json({
    status: "success",
    data: {
      ...restaurant,
      geo,
      distanceKm,
      etaMinutes: distanceKm !== null ? estimateDeliveryMinutes(distanceKm) : 28,
    },
  });
});

exports.deleteRestaurant = catchAsync(async (req, res, next) => {
  const restaurant = await Restaurant.findByIdAndDelete(req.params.storeId);

  if (!restaurant) {
    return next(new ErrorHandler("No document found with that ID", 404));
  }

  res.status(204).json({
    status: "success",
  });
});
