const pool = require("../config/db");

// Phân tích khoảng giá và doanh thu
const getPriceSegments = async (req, res) => {
  try {
    const query = `
      SELECT
        CASE
          WHEN p.price < 5000000 THEN 'Dưới 5 Triệu'
          WHEN p.price >= 5000000 AND p.price < 15000000 THEN '5 - 15 Triệu'
          WHEN p.price >= 15000000 AND p.price <= 25000000 THEN '15 - 25 Triệu'
          ELSE 'Trên 25 Triệu'
        END AS price_segment,
        COALESCE(SUM(oi.quantity), 0)::int AS total_units_sold,
        COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS total_segment_revenue
      FROM order_item oi
      JOIN product p ON oi.product_id = p.product_id
      JOIN orders o ON oi.order_id = o.order_id
      WHERE o.delivery_status = 'Delivered'
      GROUP BY price_segment
      ORDER BY total_segment_revenue DESC;
    `;
    const { rows } = await pool.query(query);
    return res.status(200).json(rows);
  } catch (err) {
    return res.status(500).json({ message: "Lỗi thống kê phân khúc giá", error: err.message });
  }
};

// Sản phẩm thường mua cùng nhau
const getBoughtTogether = async (req, res) => {
  try {
    const query = `
      SELECT
        p1.product_id AS product1_id,
        p1.name AS product1_name,
        p2.product_id AS product2_id,
        p2.name AS product2_name,
        COUNT(DISTINCT oi1.order_id)::int AS pair_count
      FROM order_item oi1
      JOIN order_item oi2
        ON oi1.order_id = oi2.order_id
       AND oi1.product_id < oi2.product_id
      JOIN product p1 ON oi1.product_id = p1.product_id
      JOIN product p2 ON oi2.product_id = p2.product_id
      GROUP BY p1.product_id, p1.name, p2.product_id, p2.name
      ORDER BY pair_count DESC
      LIMIT 10;
    `;
    const { rows } = await pool.query(query);
    return res.status(200).json(rows);
  } catch (err) {
    return res.status(500).json({ message: "Lỗi thống kê sản phẩm mua cùng nhau", error: err.message });
  }
};

// Hiệu suất giao hàng của Shipper
const getShipperPerformance = async (req, res) => {
  try {
    const query = `
      SELECT s.shipper_id, s.shipper_name, COUNT(o.order_id)::int AS total_orders,
             COALESCE(
               ROUND(
                 SUM(CASE WHEN o.delivery_status = 'Delivered' THEN 1 ELSE 0 END) * 100.0
                 / NULLIF(COUNT(o.order_id), 0),
                 2
               ),
               0
             ) AS success_rate
      FROM shippers s
      LEFT JOIN orders o ON s.shipper_id = o.shipper_id
      GROUP BY s.shipper_id, s.shipper_name
      ORDER BY success_rate DESC, total_orders DESC;
    `;
    const { rows } = await pool.query(query);
    return res.status(200).json(rows);
  } catch (err) {
    return res.status(500).json({ message: "Lỗi thống kê hiệu suất vận chuyển", error: err.message });
  }
};

// Thống kê hạng thành viên khách hàng
const getCustomerTiers = async (req, res) => {
  try {
    const query = `
      WITH CustomerStats AS (
        SELECT u.user_id, u.full_name, COUNT(o.order_id)::int AS total_orders,
               COALESCE(SUM(o.total_amount), 0) AS lifetime_value
        FROM users u
        JOIN accounts a ON u.user_id = a.user_id
        JOIN orders o ON a.account_id = o.account_id
        WHERE o.delivery_status = 'Delivered'
        GROUP BY u.user_id, u.full_name
      )
      SELECT user_id, full_name, total_orders, lifetime_value,
        CASE
          WHEN lifetime_value >= 50000000 THEN 'S-VIP'
          WHEN lifetime_value >= 20000000 THEN 'S-Member'
          ELSE 'S-New'
        END AS membership_tier
      FROM CustomerStats
      ORDER BY lifetime_value DESC;
    `;
    const { rows } = await pool.query(query);
    return res.status(200).json(rows);
  } catch (err) {
    return res.status(500).json({ message: "Lỗi thống kê hạng thành viên", error: err.message });
  }
};

const getDashboardStats = async (req, res) => {
  try {
    const currentYear = new Date().getFullYear();

    const [
      revenueRes,
      ordersCountRes,
      usersCountRes,
      lowStockRes,
      annualRes,
      recentOrdersRes,
      topProductsRes,
      categoryRes,
    ] = await Promise.all([
      pool.query(`
        SELECT COALESCE(SUM(total_amount), 0) AS monthly_revenue
        FROM orders
        WHERE delivery_status = 'Delivered'
          AND order_date >= DATE_TRUNC('month', CURRENT_DATE)
      `),
      pool.query("SELECT COUNT(*)::int AS count FROM orders"),
      pool.query(`
        SELECT COUNT(*)::int AS count
        FROM accounts
        WHERE created_at >= DATE_TRUNC('month', CURRENT_DATE)
      `),
      pool.query("SELECT COUNT(*)::int AS count FROM product WHERE stock_quantity <= 5"),
      pool.query(
        `
        SELECT m.month, COALESCE(SUM(o.total_amount), 0) AS revenue
        FROM generate_series(1, 12) m(month)
        LEFT JOIN orders o
          ON EXTRACT(MONTH FROM o.order_date) = m.month
         AND EXTRACT(YEAR FROM o.order_date) = $1
         AND o.delivery_status = 'Delivered'
        GROUP BY m.month
        ORDER BY m.month;
        `,
        [currentYear]
      ),
      pool.query(`
        SELECT o.order_id AS id, u.full_name AS user, o.total_amount AS amount, o.delivery_status AS status
        FROM orders o
        LEFT JOIN accounts a ON o.account_id = a.account_id
        LEFT JOIN users u ON a.user_id = u.user_id
        ORDER BY o.order_date DESC
        LIMIT 5
      `),
      pool.query(`
        SELECT p.product_id AS id, p.name, p.price, p.brand, p.category, p.image_url,
               COUNT(r.rating)::int AS reviews, COALESCE(AVG(r.rating), 0) AS rating
        FROM product p
        LEFT JOIN review r ON p.product_id = r.product_id
        GROUP BY p.product_id, p.name, p.price, p.brand, p.category, p.image_url
        ORDER BY reviews DESC, rating DESC
        LIMIT 5
      `),
      pool.query(`
        SELECT category, COUNT(*)::int AS count, COALESCE(SUM(stock_quantity), 0)::int AS stock
        FROM product
        GROUP BY category
        ORDER BY stock DESC
      `),
    ]);

    const monthlyRevenueChart = annualRes.rows.map((r) => ({
      month: `T${r.month}`,
      revenue: Number(r.revenue),
    }));

    return res.status(200).json({
      stats: {
        monthlyRevenue: Number(revenueRes.rows[0].monthly_revenue),
        totalOrders: Number(ordersCountRes.rows[0].count),
        newUsers: Number(usersCountRes.rows[0].count),
        lowStockCount: Number(lowStockRes.rows[0].count),
      },
      monthlyRevenueChart,
      recentOrders: recentOrdersRes.rows,
      topProducts: topProductsRes.rows,
      categoryStats: categoryRes.rows,
    });
  } catch (err) {
    console.error("Dashboard stats error:", err.message);
    return res.status(500).json({ message: "Lỗi tải thống kê dashboard", error: err.message });
  }
};

module.exports = {
  getPriceSegments,
  getBoughtTogether,
  getShipperPerformance,
  getCustomerTiers,
  getDashboardStats,
};
