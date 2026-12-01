const catchAsync = require("../middlewares/catchAsyncErrors");
const aiService = require("../services/ai.service");
const FoodItem = require("../models/foodItem");
const Restaurant = require("../models/restaurant");
const { analyzeReviewsWithAI } = require("../services/aiReviewAnalyzer");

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
    category: food.category || "Veg",
    spiceLevel: food.spiceLevel || "Medium",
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

  if (!Comment?.trim() || !Number.isFinite(parsedRating) || parsedRating < 1 || parsedRating > 5) {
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
  restaurant.ratings = totalRatings / restaurant.reviews.length;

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
  });
});
