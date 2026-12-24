const express = require("express");
const router = express.Router();
const {
  checkout,
  getUserOrders,
  getAllOrders,
  getOrderDetails,
  updateOrderStatus,
  getAllPayments,
} = require("../controllers/orderController");
const auth = require("../middleware/authMiddleware");

router.post("/checkout", auth, checkout);
router.get("/history/:account_id", auth, getUserOrders);

// Admin & Staff routes
router.get("/", auth.staffOrAdmin, getAllOrders);
router.get("/payments/all", auth.staffOrAdmin, getAllPayments);
router.get("/:id", auth, getOrderDetails);
router.put("/:id/status", auth.staffOrAdmin, updateOrderStatus);

module.exports = router;
