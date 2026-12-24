const express = require("express");
const router = express.Router();
const db = require("../config/db");
const auth = require("../middleware/authMiddleware");

// GET / - Get all suppliers (Staff & Admin)
router.get("/", auth.staffOrAdmin, async (req, res) => {
  try {
    const result = await db.query("SELECT * FROM supplier ORDER BY supplier_id");
    return res.status(200).json(result.rows);
  } catch (err) {
    console.error("Fetch suppliers error:", err.message);
    return res.status(500).json({
      message: "Lỗi lấy danh sách nhà cung cấp",
      error: err.message,
    });
  }
});

// GET /inventory - Get inventory supply history logs (Staff & Admin)
router.get("/inventory", auth.staffOrAdmin, async (req, res) => {
  try {
    const result = await db.query(
      `
      SELECT i.create_at, i.supplier_id, i.product_id, i.quantity,
             s.name AS supplier_name, p.name AS product_name
      FROM inventory i
      JOIN supplier s ON i.supplier_id = s.supplier_id
      JOIN product p ON i.product_id = p.product_id
      ORDER BY i.create_at DESC
      `
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    console.error("Fetch inventory logs error:", err.message);
    return res.status(500).json({
      message: "Lỗi lấy nhật ký nhập kho",
      error: err.message,
    });
  }
});

// POST /inventory - Record a new inventory supply (Restock) (Staff & Admin)
router.post("/inventory", auth.staffOrAdmin, async (req, res) => {
  const supplier_id = Number(req.body.supplier_id);
  const product_id = Number(req.body.product_id);
  const quantity = Number(req.body.quantity);

  if (
    !Number.isInteger(supplier_id) ||
    supplier_id <= 0 ||
    !Number.isInteger(product_id) ||
    product_id <= 0 ||
    !Number.isInteger(quantity) ||
    quantity <= 0
  ) {
    return res.status(400).json({ message: "Thông tin nhập kho không hợp lệ" });
  }

  const client = await db.connect();
  try {
    await client.query("BEGIN");

    // 1. Insert into inventory log
    await client.query(
      `
      INSERT INTO inventory (supplier_id, product_id, quantity, create_at)
      VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
      `,
      [supplier_id, product_id, quantity]
    );

    // 2. Increase stock_quantity in product table
    const productUpdate = await client.query(
      `
      UPDATE product
      SET stock_quantity = stock_quantity + $1
      WHERE product_id = $2
      RETURNING *
      `,
      [quantity, product_id]
    );

    if (productUpdate.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Không tìm thấy sản phẩm" });
    }

    await client.query("COMMIT");

    return res.status(201).json({
      message: "Nhập hàng vào kho thành công",
      product: productUpdate.rows[0],
    });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Inventory Restock Transaction Error:", err.message);
    if (err.code === "23503") {
      return res.status(404).json({
        message: "Nhà cung cấp hoặc sản phẩm không tồn tại",
        error: err.message,
      });
    }
    return res.status(500).json({
      message: "Lỗi hệ thống khi nhập hàng",
      error: err.message,
    });
  } finally {
    client.release();
  }
});

module.exports = router;
