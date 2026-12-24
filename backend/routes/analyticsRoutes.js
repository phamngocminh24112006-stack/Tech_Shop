const express = require("express");
const router = express.Router();
const {
  getPriceSegments,
  getBoughtTogether,
  getShipperPerformance,
  getCustomerTiers,
  getDashboardStats,
} = require("../controllers/analyticsController");
const auth = require("../middleware/authMiddleware");

router.get("/dashboard", auth.staffOrAdmin, getDashboardStats);
router.get("/price-segments", auth.staffOrAdmin, getPriceSegments);
router.get("/bought-together", auth.staffOrAdmin, getBoughtTogether);
router.get("/shipper-performance", auth.staffOrAdmin, getShipperPerformance);
router.get("/customer-tiers", auth.staffOrAdmin, getCustomerTiers);

module.exports = router;
