# Tech Shop — Full-Stack E-Commerce Platform

## 1. Project Overview

**Tech Shop** là ứng dụng thương mại điện tử full-stack dành cho cửa hàng thiết bị công nghệ (laptop, điện thoại, màn hình, PC, linh kiện VGA/CPU và phụ kiện), được xây dựng nhằm phục vụ bài tập thực hành Hệ quản trị Cơ sở dữ liệu (PostgreSQL) kết hợp kiến trúc web hiện đại REST API + SPA.

### Mục tiêu dự án
- Cung cấp trải nghiệm mua sắm trực tuyến đầy đủ từ tìm kiếm sản phẩm, quản lý giỏ hàng, đặt hàng, thanh toán cho tới theo dõi lịch sử đơn hàng và đánh giá sản phẩm.
- Cung cấp trang quản trị cho **Admin** và **Staff** để quản lý sản phẩm, đơn hàng, tồn kho, nhà cung cấp, đơn vị vận chuyển, thanh toán, đánh giá và báo cáo phân tích kinh doanh (BI).
- Đảm bảo tính toàn vẹn dữ liệu ở cả tầng ứng dụng (SQL transaction, parameterized queries, RBAC) và tầng cơ sở dữ liệu (foreign keys, triggers, stored functions trong PostgreSQL).

### Các chức năng chính
- **Xác thực & Phân quyền**: Đăng ký, đăng nhập bằng JWT, mã hóa mật khẩu bằng `bcrypt`, phân quyền theo 3 vai trò `admin`, `staff`, `customer`.
- **Quản lý & Khám phá sản phẩm**: Tìm kiếm theo từ khóa/thương hiệu, lọc theo danh mục & khoảng giá, sắp xếp, xem chi tiết sản phẩm; thêm/sửa/xóa sản phẩm ở trang quản trị.
- **Giỏ hàng**: Thêm/cập nhật số lượng/xóa sản phẩm trong giỏ, tự động kiểm tra tồn kho qua trigger PostgreSQL.
- **Đặt hàng & Thanh toán**: Đặt hàng nguyên tử (atomic transaction) trừ tồn kho, tự động tính tổng tiền, khởi tạo bản ghi thanh toán (`COD`, `BANK_TRANSFER`, `E_WALLET`), cập nhật trạng thái đơn hàng (`Pending` → `Shipping` → `Delivered` hoặc `Cancelled`) kèm hoàn kho tự động khi hủy.
- **Quản lý kho & Nhà cung cấp**: Theo dõi mức tồn kho, cảnh báo hàng sắp hết (`≤ 5`), nhập hàng từ nhà cung cấp kèm nhật ký nhập kho.
- **Đánh giá sản phẩm**: Khách hàng đã mua sản phẩm có thể gửi/cập nhật đánh giá sao và nhận xét.
- **Báo cáo & Thống kê BI**: Doanh thu theo tháng, phân khúc giá, cặp sản phẩm thường mua cùng nhau, hiệu suất đơn vị vận chuyển và phân hạng thành viên (`S-VIP`, `S-Member`, `S-New`).

---

## 2. Technology Stack

| Layer | Công nghệ thực tế sử dụng |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, React Router DOM 7, Axios, Bootstrap 5, Custom CSS |
| **Backend** | Node.js (CommonJS), Express.js 5, CORS, dotenv |
| **Database** | PostgreSQL (`pg` connection pool + triggers & PL/pgSQL functions) |
| **Authentication** | JSON Web Token (`jsonwebtoken`), Password Hashing (`bcrypt`) |
| **Dev Tools** | Nodemon (backend), ESLint 10 (frontend) |

---

## 3. Project Structure

```text
Tech_Shop/
├── .gitignore
├── README.md
├── database/
│   ├── schema.sql                # Định nghĩa 12 bảng và khóa ngoại PostgreSQL
│   ├── seed_data.sql             # Dữ liệu mẫu khởi tạo
│   ├── Source_techshop.sql       # Bộ truy vấn SQL, triggers và functions
│   └── tech_shop.sql             # Bản dump/tham khảo SQL
├── backend/
│   ├── .env.example              # Mẫu cấu hình biến môi trường backend
│   ├── package.json
│   ├── server.js                 # Điểm khởi chạy Express server, middleware & routes
│   ├── config/
│   │   └── db.js                 # Cấu hình PostgreSQL Pool
│   ├── middleware/
│   │   └── authMiddleware.js     # Xác thực JWT và phân quyền (auth, admin, staffOrAdmin)
│   ├── controllers/
│   │   ├── authController.js     # Xử lý đăng ký, đăng nhập, lấy thông tin tài khoản
│   │   ├── productController.js  # CRUD sản phẩm, tìm kiếm, flash sale, sản phẩm mới
│   │   ├── cartController.js     # Thêm, xem, xóa sản phẩm trong giỏ hàng
│   │   ├── orderController.js    # Đặt hàng (transaction), lịch sử, chi tiết, cập nhật trạng thái, thanh toán
│   │   └── analyticsController.js# Thống kê dashboard, phân khúc giá, mua cùng nhau, hiệu suất shipper
│   └── routes/
│       ├── authRoutes.js         # /api/auth
│       ├── productRoutes.js      # /api/products
│       ├── cartRoutes.js         # /api/cart
│       ├── orderRoutes.js        # /api/orders
│       ├── reviewRoutes.js       # /api/reviews
│       ├── shipperRoutes.js      # /api/shippers
│       ├── supplierRoutes.js     # /api/suppliers
│       ├── userRoutes.js         # /api/users
│       └── analyticsRoutes.js    # /api/analytics
└── frontend/
    ├── .env.example              # Mẫu biến môi trường frontend (VITE_API_URL)
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── main.jsx              # Mount React app + Bootstrap + index.css
        ├── App.jsx               # Cấu hình React Router
        ├── index.css             # Giao diện Storefront & Admin Dashboard
        ├── components/
        │   └── Navbar.jsx        # Thanh điều hướng, số lượng giỏ hàng, trạng thái đăng nhập
        ├── pages/
        │   ├── Home.jsx          # Trang chủ, tìm kiếm, lọc danh mục, sắp xếp sản phẩm
        │   ├── ProductDetail.jsx # Chi tiết sản phẩm, thêm giỏ hàng, xem & gửi đánh giá
        │   ├── Cart.jsx          # Quản lý giỏ hàng
        │   ├── Checkout.jsx      # Nhập thông tin giao hàng, chọn shipper & thanh toán
        │   ├── Orders.jsx        # Lịch sử đơn hàng và bảng chi tiết đơn của khách hàng
        │   ├── Login.jsx         # Trang đăng nhập
        │   ├── Register.jsx      # Trang đăng ký
        │   └── AdminDashboard.jsx# Bảng điều khiển quản trị (Admin & Staff)
        ├── services/
        │   ├── api.js            # Axios instance kèm JWT request/response interceptors
        │   ├── authService.js
        │   ├── productService.js
        │   ├── cartService.js
        │   ├── orderService.js
        │   ├── reviewService.js
        │   ├── adminService.js
        │   └── analyticsService.js
        └── utils/
            └── imageHelper.js    # Xử lý hiển thị hình ảnh sản phẩm và fallback
```

---

## 4. Database Design

Hệ thống sử dụng cơ sở dữ liệu quan hệ **PostgreSQL** gồm **12 bảng** trong schema `public`:

| Bảng | Khóa chính (PK) | Vai trò chính |
| :--- | :--- | :--- |
| `users` | `user_id` | Lưu thông tin cá nhân người dùng (`full_name`, `phone`, `email` UNIQUE, `address`). |
| `accounts` | `account_id` | Lưu tài khoản đăng nhập (`user_id` FK, `username` UNIQUE, `password` bcrypt hash, `role`, `status`, `created_at`). |
| `product` | `product_id` | Danh mục sản phẩm (`name`, `price`, `description`, `brand`, `category`, `stock_quantity`, `warranty_period`, `image_url`). |
| `shippers` | `shipper_id` | Danh sách đơn vị vận chuyển (`shipper_name`, `phone`, `status`). |
| `supplier` | `supplier_id` | Danh sách nhà cung cấp (`name`, `phone`, `email`, `address`). |
| `cart` | `cart_id` | Giỏ hàng gắn với từng `account_id`. |
| `cart_item` | `(cart_id, product_id)` | Chi tiết sản phẩm và số lượng trong giỏ hàng. |
| `orders` | `order_id` | Đơn hàng (`account_id`, `shipper_id`, `order_date`, `total_amount`, `receiver_address`, `receiver_phone`, `delivery_status`, `delivered_at`). |
| `order_item` | `(order_id, product_id)` | Chi tiết sản phẩm trong đơn hàng (`quantity`, `unit_price`). |
| `payments` | `payment_id` | Giao dịch thanh toán gắn với `order_id` (`payment_date`, `payment_amount`, `payment_method`, `payment_status`). |
| `inventory` | `(supplier_id, product_id, create_at)` | Nhật ký nhập kho từ nhà cung cấp (`quantity`). |
| `review` | `(account_id, product_id)` | Đánh giá sản phẩm (`rating` 1–5, `comment`). |

### Quan hệ chính
- `users` (1) — (N) `accounts`
- `accounts` (1) — (N) `cart` (1) — (N) `cart_item` (N) — (1) `product`
- `accounts` (1) — (N) `orders` (1) — (N) `order_item` (N) — (1) `product`
- `shippers` (1) — (N) `orders`
- `orders` (1) — (N) `payments`
- `supplier` (1) — (N) `inventory` (N) — (1) `product`
- `accounts` (1) — (N) `review` (N) — (1) `product`

### Triggers quan trọng đang hoạt động trên PostgreSQL
- `trg_cart_quantity`: Kiểm tra số lượng thêm vào `cart_item` không vượt quá `product.stock_quantity`.
- `trg_decrease_stock`: Tự động trừ `product.stock_quantity` khi thêm dòng vào `order_item`.
- `trg_restore_stock_on_cancel`: Tự động cộng lại tồn kho khi đơn hàng chuyển sang `Cancelled`.
- `trg_update_total_amount`: Tự động tính lại `orders.total_amount` khi `order_item` thay đổi.
- `trg_set_delivery_time`: Tự động cập nhật `delivered_at` khi đơn hàng hoàn tất.
- `trg_prevent_delete_product`: Chặn xóa sản phẩm đã có giao dịch trong `order_item`.
- `trg_review_permission` & `trg_check_rating`: Chỉ cho phép tài khoản đã mua sản phẩm gửi đánh giá trong khoảng 1–5 sao.

---

## 5. Installation & Configuration

### Yêu cầu môi trường
- **Node.js** >= 18.x (đã kiểm thử với Node.js v24)
- **PostgreSQL** >= 14.x

### Các bước cài đặt

1. **Clone repository**
   ```bash
   git clone https://github.com/phamngocminh24112006-stack/Tech_Shop.git
   cd Tech_Shop
   ```

2. **Cấu hình cơ sở dữ liệu PostgreSQL**
   - Tạo database mới (ví dụ `tech_shop`) hoặc kết nối tới database PostgreSQL hiện có:
     ```bash
     psql -U postgres -c "CREATE DATABASE tech_shop;"
     ```
   - Nếu khởi tạo mới, chạy lần lượt các file SQL trong thư mục `database/`:
     ```bash
     psql -U postgres -d tech_shop -f database/schema.sql
     psql -U postgres -d tech_shop -f database/seed_data.sql
     ```

3. **Cài đặt dependencies & cấu hình Backend**
   ```bash
   cd backend
   npm install
   cp .env.example .env
   ```
   Cập nhật thông tin kết nối PostgreSQL và `JWT_SECRET` trong `backend/.env`.

4. **Cài đặt dependencies & cấu hình Frontend**
   ```bash
   cd ../frontend
   npm install
   cp .env.example .env
   ```

---

## 6. Environment Variables

### Backend (`backend/.env`)
```env
PORT=5000

DB_HOST=localhost
DB_PORT=5432
DB_NAME=tech_shop
DB_USER=postgres
DB_PASSWORD=your_db_password

JWT_SECRET=your_jwt_secret_key_change_me
```

### Frontend (`frontend/.env`)
```env
VITE_API_URL=http://localhost:5000/api
```

> **Lưu ý bảo mật:** Không bao giờ commit file `.env` thật lên Git. File `.gitignore` đã loại trừ `.env` và `.env.*` (ngoại trừ `.env.example`).

---

## 7. Running the Project

Mở hai cửa sổ terminal riêng biệt:

### Chạy Backend
```bash
cd backend
# Chế độ phát triển (tự reload với nodemon)
npm run dev
# Hoặc chạy trực tiếp
npm start
```
Backend mặc định chạy tại `http://localhost:5000`.

### Chạy Frontend
```bash
cd frontend
# Chế độ phát triển (Vite dev server)
npm run dev
```
Frontend mặc định chạy tại `http://localhost:5173`.

### Các lệnh kiểm tra & build Frontend
```bash
cd frontend
npm run lint     # Kiểm tra ESLint
npm run build    # Build production ra thư mục dist/
npm run preview  # Xem trước bản build production
```

---

## 8. API Documentation

Base URL mặc định: `http://localhost:5000/api`  
Các endpoint yêu cầu xác thực sử dụng header: `Authorization: Bearer <JWT_TOKEN>`

### Authentication (`/api/auth`)
| Method | Endpoint | Auth | Mô tả |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Đăng ký tài khoản `customer` (tạo đồng thời `users`, `accounts`, `cart` trong transaction). |
| `POST` | `/api/auth/login` | Public | Đăng nhập, trả về JWT `token` và thông tin tài khoản. |
| `GET` | `/api/auth/me` | Authenticated | Lấy thông tin tài khoản hiện tại. |

### Products (`/api/products`)
| Method | Endpoint | Auth | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/products/search` | Public | Tìm kiếm & lọc theo `keyword`, `category`, `minPrice`, `maxPrice`. |
| `GET` | `/api/products/new` | Public | Lấy 10 sản phẩm mới nhất. |
| `GET` | `/api/products/flash-sale` | Public | Lấy sản phẩm sắp hết hàng (`stock_quantity` từ 1 đến 10). |
| `GET` | `/api/products/:id` | Public | Lấy chi tiết sản phẩm kèm điểm đánh giá trung bình. |
| `POST` | `/api/products` | `staff`, `admin` | Tạo sản phẩm mới. |
| `PUT` | `/api/products/:id` | `staff`, `admin` | Cập nhật thông tin sản phẩm. |
| `DELETE` | `/api/products/:id` | `admin` | Xóa sản phẩm (bị chặn nếu đã có trong đơn hàng). |

### Shopping Cart (`/api/cart`)
| Method | Endpoint | Auth | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/cart/:account_id` | Owner / `admin` | Lấy danh sách sản phẩm trong giỏ hàng. |
| `POST` | `/api/cart/add` | Owner / `admin` | Thêm hoặc tăng/giảm số lượng sản phẩm (`{ account_id, product_id, quantity }`). |
| `DELETE` | `/api/cart/items/:account_id/:product_id` | Owner / `admin` | Xóa sản phẩm khỏi giỏ hàng. |

### Orders & Payments (`/api/orders`)
| Method | Endpoint | Auth | Mô tả |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/orders/checkout` | Owner / `admin` | Tạo đơn hàng từ giỏ hàng trong transaction (`{ account_id, receiver_address, receiver_phone, payment_method, shipper_id }`). |
| `GET` | `/api/orders/history/:account_id` | Owner / `staff` / `admin` | Xem lịch sử đơn hàng của tài khoản. |
| `GET` | `/api/orders/:id` | Owner / `staff` / `admin` | Xem chi tiết đơn hàng và danh sách sản phẩm đã mua. |
| `GET` | `/api/orders` | `staff`, `admin` | Lấy toàn bộ đơn hàng trong hệ thống. |
| `PUT` | `/api/orders/:id/status` | `staff`, `admin` | Cập nhật trạng thái đơn hàng (`Pending`, `Shipping`, `Delivered`, `Cancelled`). |
| `GET` | `/api/orders/payments/all` | `staff`, `admin` | Lấy danh sách tất cả giao dịch thanh toán. |

### Reviews, Shippers, Suppliers, Users & Analytics
| Method | Endpoint | Auth | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/reviews/product/:product_id` | Public | Xem đánh giá của một sản phẩm. |
| `POST` | `/api/reviews` | Authenticated | Gửi/cập nhật đánh giá cho sản phẩm đã mua. |
| `GET` | `/api/reviews` | `staff`, `admin` | Xem toàn bộ đánh giá trong hệ thống. |
| `GET` | `/api/shippers` | Public | Lấy danh sách đơn vị vận chuyển đang `ACTIVE` (thêm `?all=true` để lấy tất cả). |
| `POST` / `PUT` / `DELETE` | `/api/shippers` (`/:id`) | `admin` | Quản lý đơn vị vận chuyển. |
| `GET` | `/api/suppliers` | `staff`, `admin` | Lấy danh sách nhà cung cấp. |
| `GET` | `/api/suppliers/inventory` | `staff`, `admin` | Xem nhật ký nhập kho. |
| `POST` | `/api/suppliers/inventory` | `staff`, `admin` | Nhập kho sản phẩm (transaction ghi `inventory` + cộng `product.stock_quantity`). |
| `GET` | `/api/users` | `admin` | Lấy danh sách người dùng, tổng chi tiêu (LTV) và hạng thành viên. |
| `GET` | `/api/analytics/dashboard` | `staff`, `admin` | Thống kê tổng quan dashboard và doanh thu 12 tháng. |
| `GET` | `/api/analytics/price-segments` | `staff`, `admin` | Thống kê doanh thu theo phân khúc giá. |
| `GET` | `/api/analytics/bought-together` | `staff`, `admin` | Thống kê các cặp sản phẩm thường mua cùng nhau. |
| `GET` | `/api/analytics/shipper-performance` | `staff`, `admin` | Thống kê tỉ lệ giao thành công theo shipper. |
| `GET` | `/api/analytics/customer-tiers` | `staff`, `admin` | Phân hạng thành viên khách hàng. |

---

## 9. User Roles & Permissions

Hệ thống duy trì đúng 3 vai trò (`accounts.role`):

| Vai trò | Quyền hạn |
| :--- | :--- |
| **`customer`** | Xem & tìm kiếm sản phẩm, quản lý giỏ hàng cá nhân, đặt hàng, xem lịch sử & chi tiết đơn hàng của chính mình, gửi đánh giá sản phẩm đã mua. |
| **`staff`** | Tất cả quyền mua hàng cơ bản + truy cập trang quản trị (`/admin`) để xem dashboard/BI, thêm & cập nhật sản phẩm, xử lý & cập nhật trạng thái đơn hàng, nhập kho & xem nhà cung cấp, xem thanh toán & đánh giá. |
| **`admin`** | Toàn quyền của `staff` + quản lý danh sách người dùng (`/api/users`), xóa sản phẩm (`DELETE /api/products/:id`), thêm/sửa/xóa đơn vị vận chuyển (`/api/shippers`). |

---

## 10. Main Business Flows

1. **Authentication Flow**: Người dùng đăng ký → backend mở transaction tạo bản ghi `users`, `accounts` (hash mật khẩu `bcrypt`) và `cart` → đăng nhập trả về JWT có hiệu lực 1 ngày → frontend đính kèm `Authorization: Bearer <token>` qua Axios interceptor.
2. **Product Management Flow**: Khách hàng tìm kiếm/lọc qua `/api/products/search`; `staff`/`admin` thêm hoặc cập nhật sản phẩm qua modal trên `/admin`; `admin` có thể xóa sản phẩm chưa phát sinh đơn hàng.
3. **Shopping Cart Flow**: Khách hàng thêm/chỉnh sửa sản phẩm trong giỏ → backend chạy trong transaction, trigger `trg_cart_quantity` kiểm tra không vượt quá `stock_quantity` hiện có.
4. **Order & Payment Flow**: Khách hàng xác nhận đặt hàng tại `/checkout` → backend mở transaction trên 1 connection riêng (`pool.connect()`), khóa dòng sản phẩm (`FOR UPDATE OF p`) kiểm tra tồn kho, tạo `orders`, chuyển `cart_item` sang `order_item` (trigger tự động trừ tồn kho và tính `total_amount`), tạo bản ghi `payments` (`Pending`), xóa `cart_item` và `COMMIT`. Khi `staff`/`admin` chuyển trạng thái sang `Delivered`, thanh toán tự động cập nhật thành `Completed`; nếu chuyển sang `Cancelled`, thanh toán chuyển thành `Refunded` và trigger tự động hoàn lại tồn kho.
5. **Inventory Management Flow**: `staff`/`admin` nhập hàng qua `/api/suppliers/inventory` → backend dùng transaction ghi log vào bảng `inventory` và cộng dồn `product.stock_quantity`.

---

## 11. Troubleshooting

| Lỗi thường gặp | Nguyên nhân & Cách khắc phục |
| :--- | :--- |
| **PostgreSQL connection error (`ECONNREFUSED` / authentication failed)** | Kiểm tra dịch vụ PostgreSQL đang chạy, đối chiếu `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` trong `backend/.env`. |
| **Port already in use (`EADDRINUSE: 5000` hoặc `5173`)** | Đổi `PORT` trong `backend/.env` (và cập nhật `VITE_API_URL` tương ứng trong `frontend/.env`), hoặc dừng tiến trình đang chiếm cổng. |
| **Missing environment variables (`JWT_SECRET` undefined)** | Đảm bảo đã tạo file `backend/.env` từ `backend/.env.example` và điền đầy đủ biến trước khi khởi động server. |
| **Dependency installation errors / PowerShell script policy** | Trên Windows PowerShell bị chặn chạy `npm.ps1`, dùng `npm.cmd install` / `npm.cmd run dev` hoặc chạy trên Command Prompt / Git Bash. |
| **API connection / CORS errors** | Kiểm tra backend đang chạy đúng cổng và `VITE_API_URL` trong `frontend/.env` khớp với URL backend (`http://localhost:5000/api`). |
| **Authentication errors (`401 Unauthorized` / `403 Forbidden`)** | Token hết hạn hoặc thiếu header `Authorization: Bearer <token>`, hoặc tài khoản không có quyền (`customer` truy cập route `staff`/`admin`). Đăng nhập lại để lấy token mới. |

---

## 12. Development Guidelines

- **Database safety**: Luôn dùng parameterized queries (`$1, $2, ...`) để chống SQL Injection và sử dụng dedicated client (`const client = await pool.connect()`) kèm `BEGIN` / `COMMIT` / `ROLLBACK` / `finally { client.release(); }` cho mọi thao tác nhiều bảng.
- **Security**: Không log `req.body` chứa mật khẩu/token; không commit `.env`; luôn kiểm tra quyền sở hữu (`account_id`) và vai trò (`role`) ở backend.
- **Frontend**: Kiểm tra `npm run lint` và `npm run build` không lỗi trước khi commit.
- **Git workflow**: Tạo commit rõ ràng, kiểm tra `git status` và `git diff` để tránh đưa `node_modules/`, `dist/`, hay thông tin nhạy cảm vào repository.
