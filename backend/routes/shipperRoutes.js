const express = require("express");
const router = express.Router();
const db = require("../config/db");
const auth = require("../middleware/authMiddleware");

// GET / - Get active shippers (Public/Customer for checkout selection)
router.get("/", async (req, res) => {
  try {
    const query =
      req.query.all === "true"
        ? "SELECT * FROM shippers ORDER BY shipper_id"
        : "SELECT * FROM shippers WHERE status = 'ACTIVE' ORDER BY shipper_id";
    const result = await db.query(query);
    return res.status(200).json(result.rows);
  } catch (err) {
    console.error("Fetch shippers error:", err.message);
    return res.status(500).json({
      message: "Lỗi lấy danh sách đơn vị vận chuyển",
      error: err.message,
    });
  }
});

// POST / - Create shipper (Admin only)
router.post("/", auth.admin, async (req, res) => {
  try {
    const { shipper_name, phone, status } = req.body;
    if (!shipper_name || !shipper_name.trim()) {
      return res.status(400).json({ message: "Thiếu tên đơn vị vận chuyển" });
    }

    const result = await db.query(
      `
      INSERT INTO shippers (shipper_name, phone, status)
      VALUES ($1, $2, $3)
      RETURNING *
      `,
      [shipper_name.trim(), phone?.trim() || null, status || "ACTIVE"]
    );

    return res.status(201).json({
      message: "Thêm đơn vị vận chuyển thành công",
      shipper: result.rows[0],
    });
  } catch (err) {
    console.error("Create shipper error:", err.message);
    return res.status(500).json({
      message: "Lỗi thêm đơn vị vận chuyển",
      error: err.message,
    });
  }
});

// PUT /:id - Update shipper (Admin only)
router.put("/:id", auth.admin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Mã đơn vị vận chuyển không hợp lệ" });
  }

  try {
    const { shipper_name, phone, status } = req.body;
    if (!shipper_name || !shipper_name.trim()) {
      return res.status(400).json({ message: "Thiếu tên đơn vị vận chuyển" });
    }

    const result = await db.query(
      `
      UPDATE shippers
      SET shipper_name = $1, phone = $2, status = $3
      WHERE shipper_id = $4
      RETURNING *
      `,
      [shipper_name.trim(), phone?.trim() || null, status || "ACTIVE", id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Không tìm thấy đơn vị vận chuyển" });
    }

    return res.status(200).json({
      message: "Cập nhật đơn vị vận chuyển thành công",
      shipper: result.rows[0],
    });
  } catch (err) {
    console.error("Update shipper error:", err.message);
    return res.status(500).json({
      message: "Lỗi cập nhật đơn vị vận chuyển",
      error: err.message,
    });
  }
});

// DELETE /:id - Delete shipper (Admin only)
router.delete("/:id", auth.admin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Mã đơn vị vận chuyển không hợp lệ" });
  }

  try {
    const result = await db.query(
      "DELETE FROM shippers WHERE shipper_id = $1 RETURNING *",
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Không tìm thấy đơn vị vận chuyển" });
    }

    return res.status(200).json({
      message: "Xóa đơn vị vận chuyển thành công",
      shipper: result.rows[0],
    });
  } catch (err) {
    console.error("Delete shipper error:", err.message);
    if (err.code === "23503") {
      return res.status(409).json({
        message: "Đơn vị vận chuyển đã được gán cho đơn hàng, không thể xóa",
        error: err.message,
      });
    }
    return res.status(500).json({
      message: "Lỗi xóa đơn vị vận chuyển",
      error: err.message,
    });
  }
});

module.exports = router;
