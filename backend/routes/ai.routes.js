const express = require("express");
const router = express.Router();
const aiController = require("../controllers/ai.controller");
const { protect } = require("../controllers/authController");
const { authorizeRoles } = require("../middlewares/authorizeRoles");

router.get("/test", (req, res) => {
  res.json({ status: "ok", message: "AI route working" });
});

// Public customer AI Craving Concierge, Feast Optimizer, Streaming Copilot & Comparison
router.post("/recommend", aiController.recommendDishes);
router.post("/feast-plan", aiController.planFeast);
router.post("/copilot/stream", aiController.streamCopilot);
router.get("/compare", aiController.compareRestaurants);
router.get("/stores/:id/reviews", aiController.getRestaurantReviews);

// Customer review submission (re-runs AI review analysis)
router.put("/stores/:id/review", protect, aiController.addReview);

// Admin AI tools
router.post(
  "/generate-food-ai",
  protect,
  authorizeRoles("admin"),
  aiController.generateFoodAI
);

router.post(
  "/generate-food-ai/:foodId",
  protect,
  authorizeRoles("admin"),
  aiController.generateAndSaveFoodAI
);

router.post(
  "/admin/enrich-missing",
  protect,
  authorizeRoles("admin"),
  aiController.enrichMissingFoodAI
);

router.get(
  "/admin/menu-insights",
  protect,
  authorizeRoles("admin"),
  aiController.getAdminMenuInsights
);

router.put(
  "/admin/restaurants/:id/analyze",
  protect,
  authorizeRoles("admin"),
  aiController.analyzeRestaurantReviews
);

module.exports = router;
