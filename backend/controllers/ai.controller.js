const catchAsync = require("../middlewares/catchAsyncErrors");
const aiService = require("../services/ai.service");
const FoodItem = require("../models/foodItem");
const Restaurant = require("../models/restaurant");
const Menu = require("../models/menu");
const Coupon = require("../models/couponModel");
const { analyzeReviewsWithAI } = require("../services/aiReviewAnalyzer");
const { buildFeastPlans, classifyCourse } = require("../services/feastPlanner.service");
const { estimateDishNutrition } = require("../services/nutritionEstimator.service");
const { executeCopilotTurn } = require("../services/copilot.service");
const {
  DEFAULT_HUB,
  extractLatLng,
  haversineDistanceKm,
  estimateDeliveryMinutes,
} = require("../utils/geo");

exports.generateFoodAI = catchAsync(async (req, res) => {
  const { name, category, spiceLevel, price } = req.body;
  if (!name || !category || !spiceLevel || price === undefined || price === "") {
    return res.status(400).json({
      success: false,
      message: "name, category, spiceLevel and price are required",
    });
  }

  const aiData = await aiService.generateDishDescription({
    name,
    category,
    spiceLevel,
    price,
  });

  res.status(200).json({
    success: true,
    data: aiData,
  });
});

exports.generateAndSaveFoodAI = catchAsync(async (req, res) => {
  const { foodId } = req.params;

  const food = await FoodItem.findById(foodId);
  if (!food) {
    return res.status(404).json({
      success: false,
      message: "Food item not found",
    });
  }

  const aiData = await aiService.generateDishDescription({
    name: food.name,
    category: req.body?.category || food.category || "Chef Special",
    spiceLevel: req.body?.spiceLevel || food.spiceLevel || "Medium",
    price: food.price,
  });

  food.aiDescription = aiData.description;
  food.aiTags = aiData.tags;
  food.aiAllergens = aiData.allergens;
  food.aiServes = aiData.serves;
  food.aiBestFor = aiData.bestFor;
  await food.save();

  res.status(200).json({
    success: true,
    message: "AI metadata generated and saved",
    data: aiData,
    food,
  });
});

/**
 * Batch enrich up to 6 FoodItems missing AI metadata (Admin Dashboard helper).
 */
exports.enrichMissingFoodAI = catchAsync(async (req, res) => {
  const limit = Math.min(8, Math.max(1, Number(req.body?.limit) || 6));

  const menus = await Menu.find()
    .populate("restaurant", "name isVeg")
    .populate("menu.items")
    .lean();

  const itemCategoryMap = new Map();
  for (const menuDoc of menus) {
    if (!menuDoc.restaurant) continue;
    for (const cat of menuDoc.menu || []) {
      for (const item of cat.items || []) {
        if (item?._id && !item.aiDescription) {
          itemCategoryMap.set(String(item._id), cat.category || "Main Course");
        }
      }
    }
  }

  const candidates = await FoodItem.find({
    $or: [{ aiDescription: { $exists: false } }, { aiDescription: "" }],
  }).limit(limit);

  let enrichedCount = 0;
  for (const food of candidates) {
    const category = itemCategoryMap.get(String(food._id)) || "Chef Special";
    const aiData = await aiService.generateDishDescription({
      name: food.name,
      category,
      spiceLevel: "Medium",
      price: food.price,
    });
    food.aiDescription = aiData.description;
    food.aiTags = aiData.tags;
    food.aiAllergens = aiData.allergens;
    food.aiServes = aiData.serves;
    food.aiBestFor = aiData.bestFor;
    if (!food.nutrition?.calories) {
      food.nutrition = estimateDishNutrition({
        name: food.name,
        category,
        description: food.description,
        price: food.price,
      });
    }
    await food.save();
    enrichedCount += 1;
  }

  const remaining = await FoodItem.countDocuments({
    $or: [{ aiDescription: { $exists: false } }, { aiDescription: "" }],
  });

  res.status(200).json({
    success: true,
    enrichedCount,
    remaining,
  });
});

/**
 * Customer-facing AI Craving Concierge across all live menus & restaurants.
 */
exports.recommendDishes = catchAsync(async (req, res) => {
  const { query, maxPrice, vegOnly } = req.body || {};

  const menus = await Menu.find()
    .populate("restaurant", "name address ratings isVeg reviewSentiment")
    .populate("menu.items")
    .lean();

  const catalogEntries = [];
  const seen = new Set();

  for (const menuDoc of menus) {
    if (!menuDoc.restaurant) continue;
    for (const cat of menuDoc.menu || []) {
      for (const dish of cat.items || []) {
        if (!dish?._id) continue;
        const key = `${menuDoc.restaurant._id}:${dish._id}`;
        if (seen.has(key)) continue;
        seen.add(key);

        catalogEntries.push({
          dish,
          category: cat.category || "Specials",
          restaurant: menuDoc.restaurant,
        });
      }
    }
  }

  const result = await aiService.recommendDishesWithAI({
    query: query || "",
    maxPrice: maxPrice !== "" && maxPrice != null ? Number(maxPrice) : null,
    vegOnly: Boolean(vegOnly),
    catalogEntries,
  });

  res.status(200).json({
    success: true,
    ...result,
  });
});

/**
 * Constrained multi-course group Feast Planner with automatic best-coupon optimization.
 */
exports.planFeast = catchAsync(async (req, res) => {
  const {
    peopleCount = 2,
    budgetInr = 650,
    diet = "any",
    excludedAllergens = [],
    spicePreference = "any",
  } = req.body || {};

  const [menus, coupons] = await Promise.all([
    Menu.find()
      .populate("restaurant", "name address ratings isVeg images location")
      .populate("menu.items")
      .lean(),
    Coupon.find({ expire: { $gt: new Date() } }).lean(),
  ]);

  const menuCatalogs = menus
    .filter((m) => m.restaurant?._id)
    .map((m) => ({
      restaurant: m.restaurant,
      categories: m.menu || [],
    }));

  const plans = buildFeastPlans({
    menuCatalogs,
    coupons,
    peopleCount,
    budgetInr,
    diet,
    excludedAllergens,
    spicePreference,
  });

  res.status(200).json({
    success: true,
    count: plans.length,
    plans,
  });
});

/**
 * Streaming SSE Dining Copilot executing live DB tools + streaming response tokens.
 */
exports.streamCopilot = async (req, res, next) => {
  try {
    const { message = "", history = [], cartSummary = null, location = null } =
      req.body || {};

    if (!String(message).trim()) {
      return res.status(400).json({
        success: false,
        message: "Please enter a question or craving for OrderIt Copilot",
      });
    }

    const [menus, restaurants, coupons] = await Promise.all([
      Menu.find()
        .populate("restaurant", "name address ratings isVeg images location reviewSentiment")
        .populate("menu.items")
        .lean(),
      Restaurant.find().lean(),
      Coupon.find({ expire: { $gt: new Date() } }).lean(),
    ]);

    const catalogEntries = [];
    const seen = new Set();
    const menuCatalogs = [];

    for (const menuDoc of menus) {
      if (!menuDoc.restaurant?._id) continue;
      menuCatalogs.push({ restaurant: menuDoc.restaurant, categories: menuDoc.menu || [] });
      for (const cat of menuDoc.menu || []) {
        for (const dish of cat.items || []) {
          if (!dish?._id) continue;
          const key = `${menuDoc.restaurant._id}:${dish._id}`;
          if (seen.has(key)) continue;
          seen.add(key);
          catalogEntries.push({
            dish,
            category: cat.category || "Specials",
            restaurant: menuDoc.restaurant,
          });
        }
      }
    }

    const result = await executeCopilotTurn({
      message,
      history,
      catalogEntries,
      menuCatalogs,
      restaurants,
      coupons,
      cartSummary,
      location,
    });

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const sendEvent = (eventName, payload) => {
      res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    // Emit structured DB tool output immediately
    sendEvent("tool_result", {
      actionType: result.actionType,
      dishes: result.dishes || [],
      feastPlans: result.feastPlans || [],
      restaurants: result.restaurants || [],
      coupons: result.coupons || [],
    });

    // Stream text tokens cleanly in natural phrase chunks
    const words = String(result.replyText || "").split(" ");
    for (let i = 0; i < words.length; i += 3) {
      const chunk = words.slice(i, i + 3).join(" ") + (i + 3 < words.length ? " " : "");
      sendEvent("token", { delta: chunk });
    }

    sendEvent("done", { ok: true });
    res.end();
  } catch (err) {
    return next(err);
  }
};

/**
 * Side-by-side restaurant comparison matrix & winner verdict.
 */
exports.compareRestaurants = catchAsync(async (req, res) => {
  const ids = String(req.query.ids || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);

  if (ids.length < 2) {
    return res.status(400).json({
      success: false,
      message: "Select at least 2 restaurants to compare",
    });
  }

  const refLat = Number.isFinite(Number(req.query.lat)) ? Number(req.query.lat) : DEFAULT_HUB.lat;
  const refLng = Number.isFinite(Number(req.query.lng)) ? Number(req.query.lng) : DEFAULT_HUB.lng;

  const [restaurants, menus] = await Promise.all([
    Restaurant.find({ _id: { $in: ids } }).lean(),
    Menu.find({ restaurant: { $in: ids } }).populate("menu.items").lean(),
  ]);

  const menuByStore = new Map(menus.map((m) => [String(m.restaurant), m]));

  const comparisons = restaurants.map((r) => {
    const m = menuByStore.get(String(r._id));
    let minPrice = Infinity;
    let totalPrice = 0;
    let totalDishes = 0;
    let vegDishes = 0;
    let totalProtein = 0;
    const courses = new Set();

    for (const cat of m?.menu || []) {
      for (const dish of cat.items || []) {
        if (!dish) continue;
        totalDishes += 1;
        totalPrice += Number(dish.price) || 0;
        if (dish.stock > 0) minPrice = Math.min(minPrice, Number(dish.price) || 0);
        if (aiService.isLikelyVegetarian(dish, cat.category, r)) vegDishes += 1;
        totalProtein += dish.nutrition?.proteinG || 14;
        courses.add(classifyCourse(cat.category, dish.name));
      }
    }

    const geo = extractLatLng(r.location?.coordinates);
    const distanceKm = geo ? haversineDistanceKm(refLat, refLng, geo.lat, geo.lng) : null;
    const etaMinutes = distanceKm !== null ? estimateDeliveryMinutes(distanceKm) : 28;

    return {
      _id: r._id,
      name: r.name,
      isVeg: r.isVeg,
      ratings: r.ratings || 0,
      numOfReviews: r.numOfReviews || 0,
      reviewSentiment: r.reviewSentiment || "mixed",
      reviewSummaryBullets: (r.reviewSummaryBullets || []).slice(0, 3),
      reviewTopMentions: (r.reviewTopMentions || []).slice(0, 4),
      distanceKm,
      etaMinutes,
      startingPrice: Number.isFinite(minPrice) ? minPrice : null,
      avgDishPrice: totalDishes ? Math.round(totalPrice / totalDishes) : 0,
      totalDishes,
      vegDishes,
      avgProteinG: totalDishes ? Math.round(totalProtein / totalDishes) : 0,
      coursesCovered: Array.from(courses),
    };
  });

  const bestRated = [...comparisons].sort((a, b) => b.ratings - a.ratings)[0];
  const bestValue = [...comparisons].sort(
    (a, b) => (a.avgDishPrice || 9999) - (b.avgDishPrice || 9999)
  )[0];
  const fastest = [...comparisons].sort((a, b) => a.etaMinutes - b.etaMinutes)[0];

  res.status(200).json({
    success: true,
    comparisons,
    verdict: {
      bestRated: bestRated?.name || null,
      bestValue: bestValue?.name || null,
      fastest: fastest?.name || null,
    },
  });
});

/**
 * Admin AI Menu Gap & Low-Stock Inventory Insights.
 */
exports.getAdminMenuInsights = catchAsync(async (req, res) => {
  const menus = await Menu.find()
    .populate("restaurant", "name isVeg ratings")
    .populate("menu.items")
    .lean();

  const lowStockItems = [];
  const menuGaps = [];
  const storeMetrics = [];

  for (const m of menus) {
    if (!m.restaurant?._id) continue;
    const courses = new Set();
    let dishCount = 0;
    let totalStock = 0;
    let totalPrice = 0;

    for (const cat of m.menu || []) {
      for (const dish of cat.items || []) {
        if (!dish?._id) continue;
        dishCount += 1;
        totalStock += Number(dish.stock) || 0;
        totalPrice += Number(dish.price) || 0;
        courses.add(classifyCourse(cat.category, dish.name));

        if (Number(dish.stock) <= 15) {
          lowStockItems.push({
            foodId: dish._id,
            name: dish.name,
            restaurantName: m.restaurant.name,
            stock: Number(dish.stock),
            price: dish.price,
          });
        }
      }
    }

    const missingCourses = ["starter", "main", "side", "dessert"].filter(
      (c) => !courses.has(c)
    );
    if (missingCourses.length > 0) {
      menuGaps.push({
        restaurantId: m.restaurant._id,
        restaurantName: m.restaurant.name,
        missingCourses,
        suggestion: `Add ${missingCourses.join(" / ")} options to increase combo completion and average cart value.`,
      });
    }

    storeMetrics.push({
      restaurantName: m.restaurant.name,
      dishCount,
      avgPrice: dishCount ? Math.round(totalPrice / dishCount) : 0,
      avgStock: dishCount ? Math.round(totalStock / dishCount) : 0,
    });
  }

  lowStockItems.sort((a, b) => a.stock - b.stock);

  res.status(200).json({
    success: true,
    lowStockItems: lowStockItems.slice(0, 15),
    menuGaps,
    storeMetrics,
  });
});

exports.getRestaurantReviews = catchAsync(async (req, res) => {
  const { id } = req.params;
  const restaurant = await Restaurant.findById(id).select(
    "name ratings numOfReviews reviews reviewSentiment reviewSummaryBullets reviewTopMentions"
  );

  if (!restaurant) {
    return res.status(404).json({
      success: false,
      message: "Restaurant not found",
    });
  }

  const reviews = [...(restaurant.reviews || [])].reverse();

  res.status(200).json({
    success: true,
    restaurantName: restaurant.name,
    ratings: restaurant.ratings,
    numOfReviews: restaurant.numOfReviews,
    reviewSentiment: restaurant.reviewSentiment,
    reviewSummaryBullets: restaurant.reviewSummaryBullets || [],
    reviewTopMentions: restaurant.reviewTopMentions || [],
    reviews,
  });
});

exports.analyzeRestaurantReviews = catchAsync(async (req, res) => {
  const { id } = req.params;
  const restaurant = await Restaurant.findById(id);

  if (!restaurant) {
    return res.status(404).json({ message: "Restaurant not found" });
  }

  if (!restaurant.reviews.length) {
    return res.status(400).json({ message: "No reviews to analyze" });
  }

  const aiData = await analyzeReviewsWithAI(restaurant.reviews);

  restaurant.reviewSentiment = aiData.sentiment;
  restaurant.reviewSummaryBullets = aiData.summaryBullets;
  restaurant.reviewTopMentions = aiData.topMentions;

  await restaurant.save();
  res.status(200).json({ success: true, aiData });
});

exports.addReview = catchAsync(async (req, res) => {
  const { id } = req.params;
  const { name, rating, Comment } = req.body;
  const parsedRating = Number(rating);

  if (
    !Comment?.trim() ||
    !Number.isFinite(parsedRating) ||
    parsedRating < 1 ||
    parsedRating > 5
  ) {
    return res.status(400).json({
      success: false,
      message: "Please provide a valid rating (1-5) and review comment",
    });
  }

  const restaurant = await Restaurant.findById(id);
  if (!restaurant) {
    return res.status(404).json({
      success: false,
      message: "Restaurant not found",
    });
  }

  restaurant.reviews.push({
    name: req.user?.name || name || "Anonymous",
    rating: parsedRating,
    Comment: Comment.trim(),
  });

  restaurant.numOfReviews = restaurant.reviews.length;
  const totalRatings = restaurant.reviews.reduce(
    (sum, review) => sum + review.rating,
    0
  );
  restaurant.ratings =
    Math.round((totalRatings / restaurant.reviews.length) * 10) / 10;

  try {
    const aiData = await analyzeReviewsWithAI(restaurant.reviews);
    restaurant.reviewSentiment = aiData.sentiment;
    restaurant.reviewSummaryBullets = aiData.summaryBullets;
    restaurant.reviewTopMentions = aiData.topMentions;
  } catch (error) {
    console.log("AI Analysis Failed:", error.message);
  }

  await restaurant.save();

  res.status(200).json({
    success: true,
    message: "Review Added Successfully",
    restaurant,
    reviews: [...restaurant.reviews].reverse(),
  });
});
