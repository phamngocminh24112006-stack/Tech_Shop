const pool = require("../config/db");

const parsePositiveInt = (val) => {
  const n = Number(val);
  return Number.isInteger(n) && n > 0 ? n : null;
};

// Lấy danh sách sản phẩm mới về
const getNewProducts = async (req, res) => {
  try {
    const query = "SELECT * FROM product ORDER BY product_id DESC LIMIT 10";
    const { rows } = await pool.query(query);
    return res.status(200).json(rows);
  } catch (err) {
    return res.status(500).json({ message: "Lỗi lấy sản phẩm mới", error: err.message });
  }
};

// Lấy sản phẩm Flash Sale - Sắp hết hàng
const getFlashSaleProducts = async (req, res) => {
  try {
    const query = `
      SELECT product_id, name, price, stock_quantity, brand, category, image_url
      FROM product
      WHERE stock_quantity BETWEEN 1 AND 10
      ORDER BY stock_quantity ASC
    `;
    const { rows } = await pool.query(query);
    return res.status(200).json(rows);
  } catch (err) {
    return res.status(500).json({ message: "Lỗi lấy sản phẩm flash sale", error: err.message });
  }
};

// Tìm kiếm và lọc sản phẩm nâng cao
const searchProducts = async (req, res) => {
  const { keyword = "", category, minPrice = 0, maxPrice = 999999999 } = req.query;
  const minVal = Number(minPrice);
  const maxVal = Number(maxPrice);

  if (Number.isNaN(minVal) || Number.isNaN(maxVal) || minVal < 0 || maxVal < minVal) {
    return res.status(400).json({ message: "Khoảng giá lọc không hợp lệ" });
  }

  try {
    let query = `
      SELECT p.*, COALESCE(ROUND(AVG(r.rating), 1), 0.0) AS rating, COUNT(r.rating)::int AS reviews
      FROM product p
      LEFT JOIN review r ON p.product_id = r.product_id
      WHERE (p.name ILIKE $1 OR COALESCE(p.brand, '') ILIKE $1) AND p.price BETWEEN $2 AND $3
    `;
    const values = [`%${keyword}%`, minVal, maxVal];

    if (category) {
      query += " AND p.category = $4";
      values.push(category);
    }

    query += " GROUP BY p.product_id ORDER BY p.price ASC";

    const { rows } = await pool.query(query, values);
    return res.status(200).json(rows);
  } catch (err) {
    return res.status(500).json({ message: "Lỗi tìm kiếm sản phẩm", error: err.message });
  }
};

const getProductById = async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    return res.status(400).json({ message: "Mã sản phẩm không hợp lệ" });
  }

  try {
    const { rows } = await pool.query(
      `
      SELECT p.*, COALESCE(ROUND(AVG(r.rating), 1), 0.0) AS rating, COUNT(r.rating)::int AS reviews
      FROM product p
      LEFT JOIN review r ON p.product_id = r.product_id
      WHERE p.product_id = $1
      GROUP BY p.product_id
      `,
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: "Không tìm thấy sản phẩm" });
    }
    return res.status(200).json(rows[0]);
  } catch (err) {
    return res.status(500).json({ message: "Lỗi lấy chi tiết sản phẩm", error: err.message });
  }
};

const createProduct = async (req, res) => {
  const { name, brand, category, price, stock_quantity, warranty_period, image_url, description } = req.body;
  const priceNum = Number(price);
  const stockNum = stock_quantity === undefined || stock_quantity === "" ? 0 : Number(stock_quantity);
  const warrantyNum = warranty_period === undefined || warranty_period === "" ? 12 : Number(warranty_period);

  if (!name || !name.trim() || Number.isNaN(priceNum) || priceNum < 0) {
    return res.status(400).json({ message: "Tên sản phẩm và giá bán hợp lệ là bắt buộc" });
  }
  if (!Number.isInteger(stockNum) || stockNum < 0) {
    return res.status(400).json({ message: "Số lượng tồn kho phải là số nguyên không âm" });
  }
  if (!Number.isInteger(warrantyNum) || warrantyNum < 0) {
    return res.status(400).json({ message: "Thời gian bảo hành không hợp lệ" });
  }

  try {
    const query = `
      INSERT INTO product (name, brand, category, price, stock_quantity, warranty_period, image_url, description)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;
    const { rows } = await pool.query(query, [
      name.trim(),
      brand?.trim() || null,
      category?.trim() || null,
      priceNum,
      stockNum,
      warrantyNum,
      image_url?.trim() || null,
      description?.trim() || "",
    ]);
    return res.status(201).json(rows[0]);
  } catch (err) {
    return res.status(500).json({ message: "Lỗi tạo sản phẩm", error: err.message });
  }
};

const updateProduct = async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    return res.status(400).json({ message: "Mã sản phẩm không hợp lệ" });
  }

  const { name, brand, category, price, stock_quantity, warranty_period, image_url, description } = req.body;
  const priceNum = Number(price);
  const stockNum = Number(stock_quantity);
  const warrantyNum = warranty_period === undefined || warranty_period === "" ? 12 : Number(warranty_period);

  if (!name || !name.trim() || Number.isNaN(priceNum) || priceNum < 0) {
    return res.status(400).json({ message: "Tên sản phẩm và giá bán hợp lệ là bắt buộc" });
  }
  if (!Number.isInteger(stockNum) || stockNum < 0) {
    return res.status(400).json({ message: "Số lượng tồn kho phải là số nguyên không âm" });
  }

  try {
    const query = `
      UPDATE product
      SET name = $1, brand = $2, category = $3, price = $4,
          stock_quantity = $5, warranty_period = $6, image_url = $7, description = $8
      WHERE product_id = $9
      RETURNING *
    `;
    const { rows } = await pool.query(query, [
      name.trim(),
      brand?.trim() || null,
      category?.trim() || null,
      priceNum,
      stockNum,
      warrantyNum,
      image_url?.trim() || null,
      description?.trim() || "",
      id,
    ]);
    if (rows.length === 0) {
      return res.status(404).json({ message: "Không tìm thấy sản phẩm" });
    }
    return res.status(200).json(rows[0]);
  } catch (err) {
    return res.status(500).json({ message: "Lỗi cập nhật sản phẩm", error: err.message });
  }
};

const deleteProduct = async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    return res.status(400).json({ message: "Mã sản phẩm không hợp lệ" });
  }

  try {
    const { rows } = await pool.query("DELETE FROM product WHERE product_id = $1 RETURNING *", [id]);
    if (rows.length === 0) {
      return res.status(404).json({ message: "Không tìm thấy sản phẩm" });
    }
    return res.status(200).json({ message: "Xóa sản phẩm thành công", product: rows[0] });
  } catch (err) {
    if (
      (err.message && err.message.includes("khong the xoa")) ||
      err.code === "23503"
    ) {
      return res.status(409).json({
        message: "Sản phẩm đã phát sinh giao dịch, không thể xóa",
        error: err.message,
      });
    }
    return res.status(500).json({ message: "Lỗi xóa sản phẩm", error: err.message });
  }
};

module.exports = {
  getNewProducts,
  getFlashSaleProducts,
  searchProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};
