const catchAsync = require("../middlewares/catchAsyncErrors");
const aiService = require("../services/ai.service");
const FoodItem = require("../models/foodItem");
const Restaurant = require("../models/restaurant");
const Menu = require("../models/menu");
const Coupon = require("../models/couponModel");
const { analyzeReviewsWithAI } = require("../services/aiReviewAnalyzer");
const { buildFeastPlans } = require("../services/feastPlanner.service");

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
