const express = require("express");
const router = express.Router();
const { addToCart, getCart, deleteCartItem } = require("../controllers/cartController");
const auth = require("../middleware/authMiddleware");

router.post("/add", auth, addToCart);
router.get("/:account_id", auth, getCart);
router.delete("/items/:account_id/:product_id", auth, deleteCartItem);

module.exports = router;
