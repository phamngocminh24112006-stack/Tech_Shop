import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import productService from "../services/productService";
import cartService from "../services/cartService";
import authService from "../services/authService";
import { getProductReviews, submitReview } from "../services/reviewService";
import { getProductImage } from "../utils/imageHelper";

const fmtPrice = (n) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", minimumFractionDigits: 0 }).format(n);

const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [user] = useState(() => authService.getCurrentUser());

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitLoading, setSubmitLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      try {
        const [productData, reviewsData] = await Promise.all([
          productService.getProductById(id),
          getProductReviews(id),
        ]);
        if (active) {
          setProduct(productData);
          setReviews(reviewsData);
          setQuantity(1);
          setError("");
        }
      } catch (err) {
        console.error("Lỗi tải sản phẩm và đánh giá:", err);
        if (active) {
          setError(err.response?.data?.message || "Sản phẩm không tồn tại hoặc không thể tải dữ liệu.");
          setProduct(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadData();
    return () => {
      active = false;
    };
  }, [id]);

  const handleAddToCart = async () => {
    if (!user) {
      alert("Vui lòng đăng nhập để mua hàng!");
      navigate("/login");
      return;
    }
    try {
      await cartService.addToCart(user.account_id, product.product_id, quantity);
      window.dispatchEvent(new Event("cart-updated"));
      alert("Đã thêm vào giỏ hàng thành công!");
    } catch (err) {
      alert("Lỗi: " + (err.response?.data?.message || err.response?.data?.error || err.message));
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      alert("Vui lòng đăng nhập để gửi đánh giá!");
      navigate("/login");
      return;
    }
    setSubmitLoading(true);
    try {
      await submitReview({
        product_id: parseInt(id, 10),
        rating: parseFloat(rating),
        comment,
      });
      alert("Gửi đánh giá thành công!");
      setComment("");
      const reviewsData = await getProductReviews(id);
      setReviews(reviewsData);
    } catch (err) {
      alert("Lỗi gửi đánh giá: " + (err.response?.data?.message || err.response?.data?.error || err.message));
    } finally {
      setSubmitLoading(false);
    }
  };

  if (loading) return <div style={{ textAlign: "center", padding: "60px" }}>Đang tải chi tiết sản phẩm...</div>;
  if (error || !product) {
    return (
      <div style={{ textAlign: "center", padding: "60px", color: "var(--danger)" }}>
        <p>{error || "Sản phẩm không tồn tại."}</p>
        <button className="btn btn-outline" style={{ marginTop: "12px" }} onClick={() => navigate("/")}>
          ← Quay lại trang chủ
        </button>
      </div>
    );
  }

  const stock = Number(product.stock_quantity || 0);

  return (
    <div className="cart-section" style={{ maxWidth: "900px" }}>
      <div className="card" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px", padding: "24px" }}>
        <div style={{ background: "#f0f4ff", borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center", minHeight: "300px", overflow: "hidden" }}>
          <img
            src={getProductImage(product)}
            alt={product.name}
            style={{ width: "100%", height: "100%", objectFit: "cover", minHeight: "300px" }}
          />
        </div>

        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", textAlign: "left" }}>
          <div>
            <div className="product-brand" style={{ fontSize: "12px", color: "var(--text-3)" }}>
              {product.brand}
            </div>
            <h1 style={{ fontSize: "24px", fontWeight: "700", margin: "4px 0 12px", color: "var(--text)" }}>
              {product.name}
            </h1>
            <div style={{ fontSize: "26px", fontWeight: "700", color: "var(--primary)", marginBottom: "16px" }}>
              {fmtPrice(product.price)}
            </div>

            <div className="detail-row">
              <span className="detail-label">Danh mục</span>
              <span>{product.category || "Chưa phân loại"}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Bảo hành</span>
              <span>{product.warranty_period ?? 12} tháng</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Tồn kho</span>
              <span style={{ fontWeight: "600", color: stock > 0 ? "var(--accent)" : "var(--danger)" }}>
                {stock > 0 ? `Còn ${stock} sản phẩm` : "Hết hàng"}
              </span>
            </div>

            <p style={{ marginTop: "16px", color: "var(--text-2)", fontSize: "13.5px", lineHeight: "1.6" }}>
              {product.description || "Chưa có mô tả chi tiết cho sản phẩm này."}
            </p>
          </div>

          <div style={{ marginTop: "24px", borderTop: "1px solid var(--border)", paddingTop: "16px", display: "flex", gap: "12px" }}>
            <div className="qty-control">
              <button className="qty-btn" onClick={() => setQuantity((q) => Math.max(1, q - 1))} disabled={stock <= 0}>
                −
              </button>
              <span style={{ fontWeight: "600", minWidth: "24px", textAlign: "center" }}>{quantity}</span>
              <button
                className="qty-btn"
                onClick={() => setQuantity((q) => Math.min(Math.max(1, stock), q + 1))}
                disabled={stock <= 0}
              >
                +
              </button>
            </div>
            <button
              className="btn btn-primary"
              style={{ flex: 1, padding: "10px", fontSize: "14px", fontWeight: "600" }}
              onClick={handleAddToCart}
              disabled={stock <= 0}
            >
              {stock > 0 ? "🛒 Thêm vào giỏ hàng" : "Hết hàng"}
            </button>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 340px", gap: "24px", marginTop: "24px" }}>
        <div className="card" style={{ padding: "20px", textAlign: "left" }}>
          <h3 className="card-title" style={{ fontSize: "15px", fontWeight: "600", marginBottom: "16px", borderBottom: "1px solid var(--border)", paddingBottom: "8px" }}>
            ⭐ Đánh giá từ khách hàng ({reviews.length})
          </h3>
          {reviews.length === 0 ? (
            <p style={{ color: "var(--text-3)", fontSize: "13px", textAlign: "center", padding: "24px 0" }}>
              Sản phẩm này chưa có đánh giá nào.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              {reviews.map((rev, idx) => (
                <div key={`${rev.account_id}-${rev.product_id}`} style={{ paddingBottom: "12px", borderBottom: idx < reviews.length - 1 ? "1px solid #f3f4f6" : "none" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                    <span style={{ fontWeight: "600", fontSize: "13px" }}>👤 {rev.reviewer_name || rev.username}</span>
                    <span className="stars">{"★".repeat(Math.round(rev.rating)) + "☆".repeat(5 - Math.round(rev.rating))}</span>
                  </div>
                  <p style={{ color: "var(--text-2)", fontSize: "13px", lineHeight: "1.5" }}>{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card" style={{ padding: "20px", height: "fit-content" }}>
          <h3 className="card-title" style={{ fontSize: "15px", fontWeight: "600", marginBottom: "16px", borderBottom: "1px solid var(--border)", paddingBottom: "8px", textAlign: "left" }}>
            ✍️ Viết đánh giá
          </h3>
          <form onSubmit={handleReviewSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div className="form-group">
              <label className="form-label">Điểm đánh giá (Sao)</label>
              <select className="form-input" value={rating} onChange={(e) => setRating(Number(e.target.value))}>
                <option value="5">⭐⭐⭐⭐⭐ (5 Sao)</option>
                <option value="4">⭐⭐⭐⭐ (4 Sao)</option>
                <option value="3">⭐⭐⭐ (3 Sao)</option>
                <option value="2">⭐⭐ (2 Sao)</option>
                <option value="1">⭐ (1 Sao)</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Nhận xét của bạn</label>
              <textarea
                className="form-input"
                rows="3"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Hãy chia sẻ cảm nhận về sản phẩm..."
                style={{ resize: "vertical" }}
                required
              />
            </div>
            <button type="submit" disabled={submitLoading} className="btn btn-primary" style={{ padding: "8px", width: "100%", fontWeight: "600" }}>
              {submitLoading ? "Đang gửi..." : "Gửi đánh giá"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ProductDetail;
