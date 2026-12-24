const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("../config/db");

const register = async (req, res) => {
  const { full_name, phone, email, address, username, password } = req.body;

  if (!full_name || !email || !username || !password) {
    return res.status(400).json({
      message: "Vui lòng điền đầy đủ họ tên, email, tên đăng nhập và mật khẩu",
    });
  }

  if (String(password).length < 6) {
    return res.status(400).json({
      message: "Mật khẩu phải có ít nhất 6 ký tự",
    });
  }

  const client = await db.connect();
  try {
    await client.query("BEGIN");

    const hashPassword = await bcrypt.hash(password, 10);

    const userResult = await client.query(
      `
      INSERT INTO users (full_name, phone, email, address)
      VALUES ($1, $2, $3, $4)
      RETURNING user_id
      `,
      [full_name.trim(), phone?.trim() || null, email.trim(), address?.trim() || null]
    );

    const user_id = userResult.rows[0].user_id;

    const accResult = await client.query(
      `
      INSERT INTO accounts (user_id, username, password, role, status)
      VALUES ($1, $2, $3, 'customer', 'active')
      RETURNING account_id, username, role, status
      `,
      [user_id, username.trim(), hashPassword]
    );

    const account_id = accResult.rows[0].account_id;
    await client.query(`INSERT INTO cart (account_id) VALUES ($1)`, [account_id]);

    await client.query("COMMIT");

    return res.status(201).json({
      message: "Đăng ký thành công",
      account_id,
      username: accResult.rows[0].username,
      role: accResult.rows[0].role,
    });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Register error:", err.message);

    if (err.code === "23505" || (err.message && err.message.includes("Email da ton tai"))) {
      const detail = err.constraint === "accounts_username_key"
        ? "Tên đăng nhập đã tồn tại"
        : "Email đã được sử dụng";
      return res.status(409).json({ message: detail, error: detail });
    }

    return res.status(500).json({
      message: "Lỗi hệ thống khi đăng ký tài khoản",
      error: err.message,
    });
  } finally {
    client.release();
  }
};

const login = async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        message: "Vui lòng nhập tên đăng nhập và mật khẩu",
      });
    }

    const result = await db.query(
      `
      SELECT a.account_id, a.user_id, a.username, a.password, a.role, a.status,
             u.full_name, u.email, u.phone, u.address
      FROM accounts a
      LEFT JOIN users u ON a.user_id = u.user_id
      WHERE a.username = $1
      `,
      [username.trim()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        message: "Sai tài khoản hoặc mật khẩu",
      });
    }

    const account = result.rows[0];

    if (account.status && account.status.toLowerCase() !== "active") {
      return res.status(403).json({
        message: "Tài khoản đã bị khóa hoặc chưa được kích hoạt",
      });
    }

    const match = await bcrypt.compare(password, account.password);

    if (!match) {
      return res.status(401).json({
        message: "Sai tài khoản hoặc mật khẩu",
      });
    }

    const token = jwt.sign(
      {
        account_id: account.account_id,
        user_id: account.user_id,
        role: account.role,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "1d",
      }
    );

    return res.status(200).json({
      token,
      account_id: account.account_id,
      user_id: account.user_id,
      username: account.username,
      role: account.role,
      full_name: account.full_name,
      email: account.email,
      phone: account.phone,
      address: account.address,
    });
  } catch (err) {
    console.error("Login error:", err.message);
    return res.status(500).json({
      message: "Lỗi hệ thống khi đăng nhập",
      error: err.message,
    });
  }
};

const getProfile = async (req, res) => {
  try {
    const result = await db.query(
      `
      SELECT a.account_id, a.user_id, a.username, a.role, a.status, a.created_at,
             u.full_name, u.email, u.phone, u.address
      FROM accounts a
      LEFT JOIN users u ON a.user_id = u.user_id
      WHERE a.account_id = $1
      `,
      [req.user.account_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Không tìm thấy tài khoản" });
    }

    return res.status(200).json(result.rows[0]);
  } catch (err) {
    console.error("Get profile error:", err.message);
    return res.status(500).json({ message: "Lỗi lấy thông tin tài khoản", error: err.message });
  }
};

module.exports = { register, login, getProfile };
