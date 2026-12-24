const pool = require("../config/db");

const parsePositiveInt = (val) => {
  const n = Number(val);
  return Number.isInteger(n) && n > 0 ? n : null;
};

// Thêm hoặc cập nhật số lượng sản phẩm trong giỏ hàng
const addToCart = async (req, res) => {
  const requestedAccountId = req.body.account_id ? parsePositiveInt(req.body.account_id) : req.user.account_id;
  const product_id = parsePositiveInt(req.body.product_id);
  const quantity = Number(req.body.quantity);

  if (!requestedAccountId || !product_id || !Number.isInteger(quantity) || quantity === 0) {
    return res.status(400).json({ message: "Dữ liệu giỏ hàng không hợp lệ", error: "Dữ liệu giỏ hàng không hợp lệ" });
  }

  if (req.user.role !== "admin" && req.user.account_id !== requestedAccountId) {
    return res.status(403).json({ message: "Bạn không có quyền thao tác trên giỏ hàng này" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // 1. Lấy hoặc tự động tạo cart_id của user
    let cartRes = await client.query("SELECT cart_id FROM cart WHERE account_id = $1", [requestedAccountId]);
    if (cartRes.rows.length === 0) {
      cartRes = await client.query("INSERT INTO cart (account_id) VALUES ($1) RETURNING cart_id", [requestedAccountId]);
    }
    const cart_id = cartRes.rows[0].cart_id;

    // 2. Kiểm tra xem sản phẩm đã có trong giỏ chưa
    const checkItem = await client.query(
      "SELECT quantity FROM cart_item WHERE cart_id = $1 AND product_id = $2",
      [cart_id, product_id]
    );

    if (checkItem.rows.length > 0) {
      const newQty = checkItem.rows[0].quantity + quantity;
      if (newQty <= 0) {
        await client.query(
          "DELETE FROM cart_item WHERE cart_id = $1 AND product_id = $2",
          [cart_id, product_id]
        );
      } else {
        await client.query(
          "UPDATE cart_item SET quantity = $1 WHERE cart_id = $2 AND product_id = $3",
          [newQty, cart_id, product_id]
        );
      }
    } else if (quantity > 0) {
      await client.query(
        "INSERT INTO cart_item (cart_id, product_id, quantity) VALUES ($1, $2, $3)",
        [cart_id, product_id, quantity]
      );
    }

    await client.query("COMMIT");
    return res.status(200).json({ message: "Đã cập nhật giỏ hàng" });
  } catch (err) {
    await client.query("ROLLBACK");
    if (err.message && err.message.includes("Khong du hang")) {
      return res.status(400).json({ message: err.message, error: err.message });
    }
    if (err.code === "23503") {
      return res.status(404).json({ message: "Sản phẩm không tồn tại", error: "Sản phẩm không tồn tại" });
    }
    return res.status(500).json({ message: "Lỗi cập nhật giỏ hàng", error: err.message });
  } finally {
    client.release();
  }
};

// Lấy chi tiết giỏ hàng của user
const getCart = async (req, res) => {
  const account_id = parsePositiveInt(req.params.account_id);
  if (!account_id) {
    return res.status(400).json({ message: "Mã tài khoản không hợp lệ" });
  }

  if (req.user.role !== "admin" && req.user.account_id !== account_id) {
    return res.status(403).json({ message: "Bạn không có quyền xem giỏ hàng này" });
  }

  try {
    const query = `
      SELECT ci.product_id, p.name, p.price, p.image_url, p.category, p.stock_quantity,
             ci.quantity, (p.price * ci.quantity) AS subtotal
      FROM cart c
      JOIN cart_item ci ON c.cart_id = ci.cart_id
      JOIN product p ON ci.product_id = p.product_id
      WHERE c.account_id = $1
      ORDER BY p.name
    `;
    const { rows } = await pool.query(query, [account_id]);
    return res.status(200).json(rows);
  } catch (err) {
    return res.status(500).json({ message: "Lỗi tải giỏ hàng", error: err.message });
  }
};

// Xóa sản phẩm khỏi giỏ hàng
const deleteCartItem = async (req, res) => {
  const account_id = parsePositiveInt(req.params.account_id);
  const product_id = parsePositiveInt(req.params.product_id);

  if (!account_id || !product_id) {
    return res.status(400).json({ message: "Tham số không hợp lệ" });
  }

  if (req.user.role !== "admin" && req.user.account_id !== account_id) {
    return res.status(403).json({ message: "Bạn không có quyền thao tác trên giỏ hàng này" });
  }

  try {
    const cartRes = await pool.query("SELECT cart_id FROM cart WHERE account_id = $1", [account_id]);
    if (cartRes.rows.length === 0) {
      return res.status(404).json({ message: "Không tìm thấy giỏ hàng" });
    }
    const cart_id = cartRes.rows[0].cart_id;
    await pool.query("DELETE FROM cart_item WHERE cart_id = $1 AND product_id = $2", [cart_id, product_id]);
    return res.status(200).json({ message: "Đã xóa sản phẩm khỏi giỏ hàng" });
  } catch (err) {
    return res.status(500).json({ message: "Lỗi xóa sản phẩm khỏi giỏ hàng", error: err.message });
  }
};

module.exports = { addToCart, getCart, deleteCartItem };
