import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import productService from "../services/productService";
import cartService from "../services/cartService";
import authService from "../services/authService";
import { getProductImage } from "../utils/imageHelper";

const CATEGORY_MAP = {
  all: "",
  Laptop: "Laptop",
  "Điện thoại": "Phone",
  "Phụ kiện": "Phụ kiện",
  "Màn hình": "Monitor",
  PC: "PC",
  "Linh kiện (VGA)": "VGA",
};

const fmtPrice = (n) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", minimumFractionDigits: 0 }).format(n);

const Home = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [user, setUser] = useState(() => authService.getCurrentUser());
  const navigate = useNavigate();

  useEffect(() => {
    const syncUser = () => setUser(authService.getCurrentUser());
    window.addEventListener("auth-updated", syncUser);
    return () => window.removeEventListener("auth-updated", syncUser);
  }, []);

  useEffect(() => {
    let active = true;
    const fetchProducts = async () => {
      setLoading(true);
      setError("");
      try {
        const params = { keyword: search };
        const dbCat = CATEGORY_MAP[activeCategory];
        if (dbCat) {
          params.category = dbCat;
        }
        const data = await productService.searchProducts(params);
        if (active) setProducts(data);
      } catch (err) {
        console.error("Error loading products:", err);
        if (active) setError("Không thể tải danh sách sản phẩm. Vui lòng thử lại sau.");
      } finally {
        if (active) setLoading(false);
      }
    };

    const delayDebounce = setTimeout(fetchProducts, 250);
    return () => {
      active = false;
      clearTimeout(delayDebounce);
    };
  }, [search, activeCategory]);

  const handleAddToCart = async (e, product) => {
    e.stopPropagation();
    if (!user) {
      alert("Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng!");
      navigate("/login");
      return;
    }
    try {
      await cartService.addToCart(user.account_id, product.product_id, 1);
      window.dispatchEvent(new Event("cart-updated"));
      alert(`Đã thêm "${product.name}" vào giỏ hàng!`);
    } catch (err) {
      alert("Lỗi thêm vào giỏ hàng: " + (err.response?.data?.message || err.response?.data?.error || err.message));
    }
  };

  const sortedProducts = [...products];
  if (sort === "price-asc") {
    sortedProducts.sort((a, b) => Number(a.price) - Number(b.price));
  } else if (sort === "price-desc") {
    sortedProducts.sort((a, b) => Number(b.price) - Number(a.price));
  } else if (sort === "rating") {
    sortedProducts.sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
  }

  return (
    <div id="store-home">
      <div className="hero">
        <h2>
          Công nghệ đỉnh cao,
          <br />
          Giá <span>không thể tin</span>
        </h2>
        <p>Laptop, điện thoại, phụ kiện chính hãng – giao hàng toàn quốc</p>
        <button
          className="hero-btn"
          onClick={() => {
            const el = document.getElementById("products-section-title");
            if (el) el.scrollIntoView({ behavior: "smooth" });
          }}
        >
          Mua sắm ngay →
        </button>
      </div>

      <div className="filter-bar">
        <button className={`filter-chip ${activeCategory === "all" ? "active" : ""}`} onClick={() => setActiveCategory("all")}>
          Tất cả
        </button>
        <button className={`filter-chip ${activeCategory === "Laptop" ? "active" : ""}`} onClick={() => setActiveCategory("Laptop")}>
          💻 Laptop
        </button>
        <button className={`filter-chip ${activeCategory === "Điện thoại" ? "active" : ""}`} onClick={() => setActiveCategory("Điện thoại")}>
          📱 Điện thoại
        </button>
        <button className={`filter-chip ${activeCategory === "Phụ kiện" ? "active" : ""}`} onClick={() => setActiveCategory("Phụ kiện")}>
          🎧 Phụ kiện
        </button>
        <button className={`filter-chip ${activeCategory === "Màn hình" ? "active" : ""}`} onClick={() => setActiveCategory("Màn hình")}>
          🖥️ Màn hình
        </button>
        <button className={`filter-chip ${activeCategory === "PC" ? "active" : ""}`} onClick={() => setActiveCategory("PC")}>
          🖥️ PC
        </button>
        <button className={`filter-chip ${activeCategory === "Linh kiện (VGA)" ? "active" : ""}`} onClick={() => setActiveCategory("Linh kiện (VGA)")}>
          🎮 VGA
        </button>
      </div>

      <div id="products-section-title" style={{ padding: "20px 24px 0", display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
        <h2 style={{ fontSize: "18px", fontWeight: "700" }}>Danh sách sản phẩm</h2>
        <input
          className="input"
          placeholder="🔍 Tìm kiếm sản phẩm..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ maxWidth: "300px", flex: 1 }}
        />
        <select className="input" value={sort} onChange={(e) => setSort(e.target.value)} style={{ maxWidth: "180px" }}>
          <option value="">Sắp xếp</option>
          <option value="price-asc">Giá tăng dần</option>
          <option value="price-desc">Giá giảm dần</option>
          <option value="rating">Đánh giá cao</option>
        </select>
      </div>

      {loading ? (
        <div style={{ textAlign: "center", padding: "60px" }}>Đang tải sản phẩm...</div>
      ) : error ? (
        <div className="empty-state" style={{ color: "var(--danger)" }}>
          <div className="icon">⚠️</div>
          <p>{error}</p>
        </div>
      ) : sortedProducts.length === 0 ? (
        <div className="empty-state">
          <div className="icon">🔍</div>
          <p>Không tìm thấy sản phẩm nào phù hợp.</p>
        </div>
      ) : (
        <div className="products-grid">
          {sortedProducts.map((p) => {
            const stock = Number(p.stock_quantity || 0);
            const ratingNum = Number(p.rating || 0);
            const reviewCount = Number(p.reviews || 0);
            const filledStars = Math.round(ratingNum);

            return (
              <div key={p.product_id} className="product-card" onClick={() => navigate(`/product/${p.product_id}`)}>
                <div className="product-img" style={{ overflow: "hidden", padding: 0 }}>
                  {stock === 0 && (
                    <div className="product-tag" style={{ background: "#6b7280" }}>
                      Hết hàng
                    </div>
                  )}
                  {stock > 0 && stock <= 5 && (
                    <div className="product-tag" style={{ background: "#d97706" }}>
                      Sắp hết
                    </div>
                  )}
                  <img src={getProductImage(p)} alt={p.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                </div>
                <div className="product-info">
                  <div>
                    <div className="product-brand">{p.brand}</div>
                    <div className="product-name">{p.name}</div>
                  </div>
                  <div style={{ marginTop: "8px" }}>
                    <div>
                      <span className="product-price">{fmtPrice(p.price)}</span>
                    </div>
                    <div className="product-rating">
                      <span className="stars">{"★".repeat(filledStars) + "☆".repeat(5 - filledStars)}</span>
                      <span>{reviewCount > 0 ? `${ratingNum.toFixed(1)} (${reviewCount})` : "Chưa có đánh giá"}</span>
                      {stock > 0 && (
                        <span style={{ marginLeft: "auto", color: "var(--accent)", fontSize: "11px" }}>
                          Còn {stock}
                        </span>
                      )}
                    </div>
                    <button
                      className="add-cart-btn"
                      onClick={(e) => handleAddToCart(e, p)}
                      disabled={stock === 0}
                      style={stock === 0 ? { background: "#9ca3af", cursor: "not-allowed" } : {}}
                    >
                      {stock === 0 ? "Hết hàng" : "🛒 Thêm vào giỏ"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Home;
