const pool = require("../config/db");

const ALLOWED_ORDER_STATUSES = ["Pending", "Shipping", "Delivered", "Cancelled"];
const ALLOWED_PAYMENT_METHODS = ["COD", "BANK_TRANSFER", "E_WALLET"];

const parsePositiveInt = (val) => {
  const n = Number(val);
  return Number.isInteger(n) && n > 0 ? n : null;
};

const checkout = async (req, res) => {
  const requestedAccountId = req.body.account_id
    ? parsePositiveInt(req.body.account_id)
    : req.user.account_id;
  const { receiver_address, receiver_phone, payment_method, shipper_id } = req.body;

  if (!requestedAccountId) {
    return res.status(400).json({ message: "Tài khoản không hợp lệ", error: "Tài khoản không hợp lệ" });
  }

  if (req.user.role !== "admin" && req.user.account_id !== requestedAccountId) {
    return res.status(403).json({ message: "Bạn không có quyền đặt hàng cho tài khoản này" });
  }

  if (!receiver_address || !receiver_address.trim() || !receiver_phone || !receiver_phone.trim()) {
    return res.status(400).json({
      message: "Vui lòng nhập đầy đủ địa chỉ và số điện thoại nhận hàng",
      error: "Vui lòng nhập đầy đủ địa chỉ và số điện thoại nhận hàng",
    });
  }

  const normalizedPaymentMethod = payment_method || "COD";
  if (!ALLOWED_PAYMENT_METHODS.includes(normalizedPaymentMethod)) {
    return res.status(400).json({
      message: "Phương thức thanh toán không hợp lệ",
      error: "Phương thức thanh toán không hợp lệ",
    });
  }

  const parsedShipperId = shipper_id ? parsePositiveInt(shipper_id) : null;
  if (shipper_id && !parsedShipperId) {
    return res.status(400).json({
      message: "Đơn vị vận chuyển không hợp lệ",
      error: "Đơn vị vận chuyển không hợp lệ",
    });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // 1. Lấy thông tin giỏ hàng hiện tại
    const cartRes = await client.query("SELECT cart_id FROM cart WHERE account_id = $1", [requestedAccountId]);
    if (cartRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "Không tìm thấy giỏ hàng", error: "Không tìm thấy giỏ hàng" });
    }
    const cart_id = cartRes.rows[0].cart_id;

    // Khóa các dòng sản phẩm trong giỏ để kiểm tra tồn kho an toàn khi đặt hàng đồng thời
    const itemsRes = await client.query(
      `
      SELECT ci.product_id, ci.quantity, p.price, p.name, p.stock_quantity
      FROM cart_item ci
      JOIN product p ON ci.product_id = p.product_id
      WHERE ci.cart_id = $1
      FOR UPDATE OF p
      `,
      [cart_id]
    );

    if (itemsRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "Giỏ hàng trống!", error: "Giỏ hàng trống!" });
    }

    for (const item of itemsRes.rows) {
      if (item.quantity > item.stock_quantity) {
        await client.query("ROLLBACK");
        const msg = `Sản phẩm "${item.name}" không đủ tồn kho (còn ${item.stock_quantity})`;
        return res.status(400).json({ message: msg, error: msg });
      }
    }

    // 2. Tạo Đơn hàng (orders)
    // Truyền total_amount = 0 trước, Trigger 'trg_update_total_amount' sẽ tự động tính lại sau
    const orderQuery = `
      INSERT INTO orders (account_id, total_amount, receiver_address, receiver_phone, delivery_status, shipper_id)
      VALUES ($1, 0, $2, $3, 'Pending', $4)
      RETURNING order_id
    `;
    const orderRes = await client.query(orderQuery, [
      requestedAccountId,
      receiver_address.trim(),
      receiver_phone.trim(),
      parsedShipperId,
    ]);
    const order_id = orderRes.rows[0].order_id;

    // 3. Chuyển items từ cart_item sang order_item
    // Trigger trg_decrease_stock và trg_update_total_amount sẽ tự động chạy
    for (const item of itemsRes.rows) {
      await client.query(
        `
        INSERT INTO order_item (order_id, product_id, quantity, unit_price)
        VALUES ($1, $2, $3, $4)
        `,
        [order_id, item.product_id, item.quantity, item.price]
      );
    }

    // 4. Khởi tạo trạng thái thanh toán
    await client.query(
      `
      INSERT INTO payments (order_id, payment_amount, payment_method, payment_status)
      VALUES ($1, (SELECT total_amount FROM orders WHERE order_id = $1), $2, 'Pending')
      `,
      [order_id, normalizedPaymentMethod]
    );

    // 5. Làm sạch giỏ hàng
    await client.query("DELETE FROM cart_item WHERE cart_id = $1", [cart_id]);

    await client.query("COMMIT");
    return res.status(201).json({ message: "Đặt hàng thành công!", order_id });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Checkout transaction error:", err.message);
    return res.status(500).json({ message: "Lỗi hệ thống khi đặt hàng", error: err.message });
  } finally {
    client.release();
  }
};

// Lấy lịch sử mua hàng của user
const getUserOrders = async (req, res) => {
  const account_id = parsePositiveInt(req.params.account_id);
  if (!account_id) {
    return res.status(400).json({ message: "Mã tài khoản không hợp lệ" });
  }

  if (
    req.user.role !== "admin" &&
    req.user.role !== "staff" &&
    req.user.account_id !== account_id
  ) {
    return res.status(403).json({ message: "Bạn không có quyền xem lịch sử đơn hàng này" });
  }

  try {
    const query = `
      SELECT order_id, order_date, total_amount, delivery_status, delivered_at
      FROM orders
      WHERE account_id = $1
      ORDER BY order_date DESC
    `;
    const { rows } = await pool.query(query, [account_id]);
    return res.status(200).json(rows);
  } catch (err) {
    return res.status(500).json({ message: "Lỗi tải lịch sử đơn hàng", error: err.message });
  }
};

const getAllOrders = async (req, res) => {
  try {
    const query = `
      SELECT o.order_id AS id, o.order_date AS date, o.total_amount AS amount,
             o.delivery_status AS status, o.receiver_address, o.receiver_phone, o.delivered_at,
             u.full_name AS user, s.shipper_name AS shipper, p.payment_status AS payment
      FROM orders o
      LEFT JOIN accounts a ON o.account_id = a.account_id
      LEFT JOIN users u ON a.user_id = u.user_id
      LEFT JOIN shippers s ON o.shipper_id = s.shipper_id
      LEFT JOIN payments p ON o.order_id = p.order_id
      ORDER BY o.order_date DESC
    `;
    const { rows } = await pool.query(query);
    return res.status(200).json(rows);
  } catch (err) {
    return res.status(500).json({ message: "Lỗi lấy danh sách đơn hàng", error: err.message });
  }
};

const getOrderDetails = async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    return res.status(400).json({ message: "Mã đơn hàng không hợp lệ" });
  }

  try {
    const orderQuery = `
      SELECT o.order_id AS id, o.account_id AS account_id, o.order_date AS date,
             o.total_amount AS amount, o.delivery_status AS status,
             o.receiver_address, o.receiver_phone, o.delivered_at,
             u.full_name AS user, s.shipper_name AS shipper,
             p.payment_status AS payment, p.payment_method
      FROM orders o
      LEFT JOIN accounts a ON o.account_id = a.account_id
      LEFT JOIN users u ON a.user_id = u.user_id
      LEFT JOIN shippers s ON o.shipper_id = s.shipper_id
      LEFT JOIN payments p ON o.order_id = p.order_id
      WHERE o.order_id = $1
    `;
    const orderRes = await pool.query(orderQuery, [id]);

    if (orderRes.rows.length === 0) {
      return res.status(404).json({ message: "Không tìm thấy đơn hàng" });
    }

    const order = orderRes.rows[0];

    if (
      req.user.role !== "admin" &&
      req.user.role !== "staff" &&
      req.user.account_id !== order.account_id
    ) {
      return res.status(403).json({ message: "Bạn không có quyền xem chi tiết đơn hàng này" });
    }

    const itemsQuery = `
      SELECT oi.product_id, oi.quantity, oi.unit_price AS price, p.name, p.image_url, p.category
      FROM order_item oi
      JOIN product p ON oi.product_id = p.product_id
      WHERE oi.order_id = $1
    `;
    const itemsRes = await pool.query(itemsQuery, [id]);
    order.items = itemsRes.rows;

    return res.status(200).json(order);
  } catch (err) {
    return res.status(500).json({ message: "Lỗi lấy chi tiết đơn hàng", error: err.message });
  }
};

const updateOrderStatus = async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  const { status } = req.body;

  if (!id) {
    return res.status(400).json({ message: "Mã đơn hàng không hợp lệ" });
  }

  if (!ALLOWED_ORDER_STATUSES.includes(status)) {
    return res.status(400).json({
      message: `Trạng thái không hợp lệ. Chỉ chấp nhận: ${ALLOWED_ORDER_STATUSES.join(", ")}`,
    });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const orderCheck = await client.query(
      "SELECT order_id, delivery_status, shipper_id FROM orders WHERE order_id = $1 FOR UPDATE",
      [id]
    );

    if (orderCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Không tìm thấy đơn hàng" });
    }

    const currentOrder = orderCheck.rows[0];
    if (["Delivered", "Cancelled"].includes(currentOrder.delivery_status)) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        message: `Không thể thay đổi trạng thái đơn hàng đã ${currentOrder.delivery_status}`,
      });
    }

    let shipper_id = currentOrder.shipper_id;
    if (status === "Shipping" && !shipper_id) {
      const shipperRes = await client.query("SELECT shipper_id FROM shippers WHERE status = 'ACTIVE' LIMIT 1");
      if (shipperRes.rows.length > 0) {
        shipper_id = shipperRes.rows[0].shipper_id;
      }
    }

    await client.query(
      `
      UPDATE orders
      SET delivery_status = $1, shipper_id = $2
      WHERE order_id = $3
      `,
      [status, shipper_id, id]
    );

    if (status === "Delivered") {
      await client.query(
        `UPDATE payments SET payment_status = 'Completed' WHERE order_id = $1`,
        [id]
      );
    }

    if (status === "Cancelled") {
      await client.query(
        `UPDATE payments SET payment_status = 'Refunded' WHERE order_id = $1`,
        [id]
      );
    }

    await client.query("COMMIT");
    return res.status(200).json({ message: `Đã cập nhật trạng thái đơn hàng thành ${status}` });
  } catch (err) {
    await client.query("ROLLBACK");
    return res.status(500).json({ message: "Lỗi cập nhật trạng thái đơn hàng", error: err.message });
  } finally {
    client.release();
  }
};

const getAllPayments = async (req, res) => {
  try {
    const query = `
      SELECT p.payment_id AS id, p.order_id AS orderid, p.payment_date AS date,
             p.payment_amount AS amount, p.payment_method AS method, p.payment_status AS status
      FROM payments p
      ORDER BY p.payment_date DESC
    `;
    const { rows } = await pool.query(query);
    return res.status(200).json(rows);
  } catch (err) {
    return res.status(500).json({ message: "Lỗi lấy danh sách thanh toán", error: err.message });
  }
};

module.exports = {
  checkout,
  getUserOrders,
  getAllOrders,
  getOrderDetails,
  updateOrderStatus,
  getAllPayments,
};
