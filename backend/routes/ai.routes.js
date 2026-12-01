const express = require("express");
const router = express.Router();
const aiController = require("../controllers/ai.controller");
const { protect } = require("../controllers/authController");
const { authorizeRoles } = require("../middlewares/authorizeRoles");

router.get("/test", (req, res) => {
  res.send("AI route working");
});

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

router.put(
  "/admin/restaurants/:id/analyze",
  protect,
  authorizeRoles("admin"),
  aiController.analyzeRestaurantReviews
);

router.put("/stores/:id/review", protect, aiController.addReview);

module.exports = router;
