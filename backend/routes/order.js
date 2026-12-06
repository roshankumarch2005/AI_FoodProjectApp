const express = require("express");
const router = express.Router();

const {
  newOrder,
  getSingleOrder,
  myOrders,
  allOrders,
  updateOrderStatus,
  streamOrderStatus,
  advanceOrderDemo,
  getAdminTelemetry,
} = require("../controllers/orderController");

const authController = require("../controllers/authController");
const { authorizeRoles } = require("../middlewares/authorizeRoles");

router.route("/new").post(authController.protect, newOrder);
router.route("/me/myOrders").get(authController.protect, myOrders);

router
  .route("/admin/all")
  .get(authController.protect, authorizeRoles("admin"), allOrders);
router
  .route("/admin/telemetry")
  .get(authController.protect, authorizeRoles("admin"), getAdminTelemetry);
router
  .route("/admin/:id/status")
  .patch(authController.protect, authorizeRoles("admin"), updateOrderStatus);

router.route("/:id/stream").get(streamOrderStatus);
router.route("/:id/advance-demo").post(authController.protect, advanceOrderDemo);
router.route("/:id").get(authController.protect, getSingleOrder);

module.exports = router;
