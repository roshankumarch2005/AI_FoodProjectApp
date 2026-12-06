const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const cartController = require("../controllers/cartController");

router.post("/add-to-cart", authController.protect, cartController.addItemToCart);
router.post("/add-bundle", authController.protect, cartController.addBundleToCart);
router.post(
  "/update-cart-item",
  authController.protect,
  cartController.updateCartItemQuantity
);
router.delete(
  "/delete-cart-item",
  authController.protect,
  cartController.deleteCartItem
);
router.get("/get-cart", authController.protect, cartController.getCartItem);

module.exports = router;
