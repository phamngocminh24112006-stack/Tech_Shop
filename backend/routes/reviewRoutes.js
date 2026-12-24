const express = require("express");
const router = express.Router();
const db = require("../config/db");
const auth = require("../middleware/authMiddleware");

// GET / - Fetch all reviews (Staff & Admin)
router.get("/", auth.staffOrAdmin, async (req, res) => {
  try {
    const result = await db.query(
      `
      SELECT r.account_id, r.product_id, r.rating, r.comment,
             p.name AS product_name, u.full_name AS reviewer_name, a.username
      FROM review r
      JOIN product p ON r.product_id = p.product_id
      JOIN accounts a ON r.account_id = a.account_id
      JOIN users u ON a.user_id = u.user_id
      ORDER BY r.product_id DESC
      `
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    console.error("Fetch reviews error:", err.message);
    return res.status(500).json({
      message: "Lỗi lấy danh sách đánh giá",
      error: err.message,
    });
  }
});

// GET /product/:product_id - Fetch reviews for a specific product
router.get("/product/:product_id", async (req, res) => {
  const product_id = Number(req.params.product_id);
  if (!Number.isInteger(product_id) || product_id <= 0) {
    return res.status(400).json({ message: "Mã sản phẩm không hợp lệ" });
  }

  try {
    const result = await db.query(
      `
      SELECT r.account_id, r.product_id, r.rating, r.comment,
             u.full_name AS reviewer_name, a.username
      FROM review r
      JOIN accounts a ON r.account_id = a.account_id
      JOIN users u ON a.user_id = u.user_id
      WHERE r.product_id = $1
      `,
      [product_id]
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    console.error("Fetch product reviews error:", err.message);
    return res.status(500).json({
      message: "Lỗi lấy danh sách đánh giá",
      error: err.message,
    });
  }
});

// POST / - Write/Edit a review (Authenticated user)
router.post("/", auth, async (req, res) => {
  try {
    const account_id = req.user.account_id;
    const product_id = Number(req.body.product_id);
    const { rating, comment } = req.body;

    if (!Number.isInteger(product_id) || product_id <= 0 || rating === undefined) {
      return res.status(400).json({ message: "Thiếu thông tin đánh giá hợp lệ" });
    }

    const ratingVal = parseFloat(rating);
    if (Number.isNaN(ratingVal) || ratingVal < 1 || ratingVal > 5) {
      return res.status(400).json({ message: "Điểm đánh giá phải từ 1 đến 5 sao" });
    }

    const purchaseCheck = await db.query(
      `
      SELECT 1
      FROM orders o
      JOIN order_item oi ON o.order_id = oi.order_id
      WHERE o.account_id = $1 AND oi.product_id = $2
      LIMIT 1
      `,
      [account_id, product_id]
    );

    if (purchaseCheck.rows.length === 0) {
      return res.status(403).json({
        message: "Chỉ khách hàng đã mua sản phẩm này mới có thể gửi đánh giá",
      });
    }

    const result = await db.query(
      `
      INSERT INTO review (account_id, product_id, rating, comment)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (account_id, product_id)
      DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment
      RETURNING *
      `,
      [account_id, product_id, ratingVal, comment?.trim() || ""]
    );

    return res.status(200).json({
      message: "Gửi đánh giá thành công",
      review: result.rows[0],
      verified: true,
    });
  } catch (err) {
    console.error("Submit review error:", err.message);
    if (err.message && err.message.includes("Chi duoc danh gia")) {
      return res.status(403).json({
        message: "Chỉ khách hàng đã mua sản phẩm này mới có thể gửi đánh giá",
        error: err.message,
      });
    }
    return res.status(500).json({
      message: "Lỗi gửi đánh giá",
      error: err.message,
    });
  }
});

module.exports = router;
