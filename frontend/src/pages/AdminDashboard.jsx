import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import authService from "../services/authService";
import { getProductImage } from "../utils/imageHelper";

const EMPTY_PRODUCT = {
  name: "",
  brand: "",
  category: "Laptop",
  price: "",
  stock_quantity: "",
  warranty_period: "12",
  image_url: "",
  description: "",
};

const fmtPrice = (n) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", minimumFractionDigits: 0 }).format(n || 0);

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [user] = useState(() => authService.getCurrentUser());
  const isAdmin = user?.role === "admin";
  const isStaffOrAdmin = user?.role === "admin" || user?.role === "staff";

  // Navigation state
  const [activeTab, setActiveTab] = useState("dashboard");
  const [pageTitle, setPageTitle] = useState("Dashboard");

  // Data states
  const [dashboardData, setDashboardData] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [reviews, setReviews] = useState([]);

  // Analytics states
  const [priceSegments, setPriceSegments] = useState([]);
  const [boughtTogether, setBoughtTogether] = useState([]);
  const [shipperStats, setShipperStats] = useState([]);

  // Filtering / Search states
  const [prodSearch, setProdSearch] = useState("");
  const [prodCatFilter, setProdCatFilter] = useState("");
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [userTierFilter, setUserTierFilter] = useState("");

  // Modal visibility states
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showSidePanel, setShowSidePanel] = useState(false);

  // Form inputs states
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
  const [importForm, setImportForm] = useState({
    product_id: "",
    supplier_id: "",
    quantity: "50",
  });

  // Loading / Toast states
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = "success") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  useEffect(() => {
    if (!isStaffOrAdmin) {
      alert("Bạn không có quyền truy cập trang quản trị!");
      navigate("/login");
    }
  }, [isStaffOrAdmin, navigate]);

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await api.get("/analytics/dashboard");
      setDashboardData(res.data);
    } catch (err) {
      console.error("Lỗi fetch dashboard stats:", err);
    }
  }, []);

  useEffect(() => {
    if (!isStaffOrAdmin) return;

    const requests = [
      api.get("/analytics/dashboard").then((res) => setDashboardData(res.data)),
      api.get("/products/search").then((res) => {
        setProducts(res.data);
        if (res.data.length > 0) {
          setImportForm((prev) => ({ ...prev, product_id: String(res.data[0].product_id) }));
        }
      }),
      api.get("/orders").then((res) => setOrders(res.data)),
      api.get("/suppliers/inventory").then((res) => setInventory(res.data)),
      api.get("/suppliers").then((res) => {
        setSuppliers(res.data);
        if (res.data.length > 0) {
          setImportForm((prev) => ({ ...prev, supplier_id: String(res.data[0].supplier_id) }));
        }
      }),
      api.get("/orders/payments/all").then((res) => setPayments(res.data)),
      api.get("/reviews").then((res) => setReviews(res.data)),
      api.get("/analytics/price-segments").then((res) => setPriceSegments(res.data)),
      api.get("/analytics/bought-together").then((res) => setBoughtTogether(res.data)),
      api.get("/analytics/shipper-performance").then((res) => setShipperStats(res.data)),
    ];

    if (isAdmin) {
      requests.push(api.get("/users").then((res) => setCustomers(res.data)));
    }

    Promise.all(requests)
      .catch((err) => {
        showToast("Lỗi đồng bộ dữ liệu hệ thống", "error");
        console.error(err);
      })
      .finally(() => setLoading(false));
  }, [isStaffOrAdmin, isAdmin, showToast]);

  const handleTabChange = (tabId, title) => {
    setActiveTab(tabId);
    setPageTitle(title);
    setShowSidePanel(false);
    if (tabId === "dashboard") {
      fetchDashboard();
    }
  };

  const openAddProductModal = () => {
    setEditingProductId(null);
    setProductForm(EMPTY_PRODUCT);
    setShowProductModal(true);
  };

  const openEditProductModal = (p) => {
    setEditingProductId(p.product_id);
    setProductForm({
      name: p.name || "",
      brand: p.brand || "",
      category: p.category || "Laptop",
      price: String(p.price ?? ""),
      stock_quantity: String(p.stock_quantity ?? 0),
      warranty_period: String(p.warranty_period ?? 12),
      image_url: p.image_url || "",
      description: p.description || "",
    });
    setShowProductModal(true);
  };

  // Product Create / Update
  const handleSaveProduct = async (e) => {
    e.preventDefault();
    const payload = {
      ...productForm,
      price: parseFloat(productForm.price),
      stock_quantity: parseInt(productForm.stock_quantity, 10),
      warranty_period: parseInt(productForm.warranty_period, 10),
    };

    try {
      if (editingProductId) {
        const res = await api.put(`/products/${editingProductId}`, payload);
        setProducts((prev) =>
          prev.map((item) => (item.product_id === editingProductId ? { ...item, ...res.data } : item))
        );
        showToast(`✅ Đã cập nhật sản phẩm: ${res.data.name}`, "success");
      } else {
        const res = await api.post("/products", payload);
        setProducts((prev) => [res.data, ...prev]);
        showToast(`✅ Đã thêm sản phẩm: ${res.data.name}`, "success");
      }
      setShowProductModal(false);
      setEditingProductId(null);
      setProductForm(EMPTY_PRODUCT);
    } catch (err) {
      showToast(err.response?.data?.message || err.response?.data?.error || err.message, "error");
    }
  };

  const handleDeleteProduct = async (id) => {
    if (!window.confirm("Bạn có chắc muốn xóa sản phẩm này?")) return;
    try {
      await api.delete(`/products/${id}`);
      setProducts((prev) => prev.filter((p) => p.product_id !== id));
      showToast("Xóa sản phẩm thành công!", "success");
    } catch (err) {
      showToast(
        `Lỗi: ${err.response?.data?.message || err.response?.data?.error || "Sản phẩm đã phát sinh giao dịch"}`,
        "error"
      );
    }
  };

  // Order status modifications
  const handleOpenOrderDetails = async (orderId) => {
    try {
      const res = await api.get(`/orders/${orderId}`);
      setSelectedOrder(res.data);
      setShowSidePanel(true);
    } catch {
      showToast("Không tìm thấy chi tiết đơn hàng", "error");
    }
  };

  const handleUpdateStatus = async (orderId, status) => {
    try {
      await api.put(`/orders/${orderId}/status`, { status });
      showToast(`Cập nhật đơn #${orderId} → ${status}`, "success");
      const [ordersRes, paymentsRes] = await Promise.all([
        api.get("/orders"),
        api.get("/orders/payments/all"),
      ]);
      setOrders(ordersRes.data);
      setPayments(paymentsRes.data);
      handleOpenOrderDetails(orderId);
      fetchDashboard();
    } catch (err) {
      showToast(`Lỗi cập nhật: ${err.response?.data?.message || err.response?.data?.error || err.message}`, "error");
    }
  };

  // Inventory operations
  const handleRestock = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post("/suppliers/inventory", {
        product_id: parseInt(importForm.product_id, 10),
        supplier_id: parseInt(importForm.supplier_id, 10),
        quantity: parseInt(importForm.quantity, 10),
      });
      const [prodRes, invRes] = await Promise.all([
        api.get("/products/search"),
        api.get("/suppliers/inventory"),
      ]);
      setProducts(prodRes.data);
      setInventory(invRes.data);
      setShowImportModal(false);
      showToast(`✅ ${res.data.message || "Nhập hàng thành công!"}`, "success");
      fetchDashboard();
    } catch (err) {
      showToast(`Lỗi nhập hàng: ${err.response?.data?.message || err.response?.data?.error || err.message}`, "error");
    }
  };

  // Null-safe filters
  const filteredProducts = products.filter((p) => {
    const q = prodSearch.toLowerCase();
    const matchSearch =
      !q ||
      (p.name || "").toLowerCase().includes(q) ||
      (p.brand || "").toLowerCase().includes(q);
    const matchCat = !prodCatFilter || p.category === prodCatFilter;
    return matchSearch && matchCat;
  });

  const filteredOrders = orders.filter((o) => {
    const q = orderSearch.toLowerCase();
    const matchSearch =
      !q || String(o.id).includes(q) || (o.user || "").toLowerCase().includes(q);
    const matchStatus = !orderStatusFilter || o.status === orderStatusFilter;
    return matchSearch && matchStatus;
  });

  const filteredUsers = customers.filter((u) => {
    const q = userSearch.toLowerCase();
    const matchSearch =
      !q ||
      (u.name || "").toLowerCase().includes(q) ||
      (u.email || "").toLowerCase().includes(q);
    const matchTier = !userTierFilter || u.tier === userTierFilter;
    return matchSearch && matchTier;
  });

  if (!isStaffOrAdmin) return null;
  if (loading) return <div style={{ textAlign: "center", padding: "100px", fontSize: "18px" }}>Đang khởi tạo hệ thống quản trị...</div>;

  const stats = dashboardData?.stats || { monthlyRevenue: 0, totalOrders: 0, newUsers: 0, lowStockCount: 0 };
  const chartData = dashboardData?.monthlyRevenueChart || [];
  const recentOrders = dashboardData?.recentOrders || [];
  const topProducts = dashboardData?.topProducts || [];
  const categoryStats = dashboardData?.categoryStats || [];

  const maxChartVal = Math.max(...chartData.map((c) => Number(c.revenue || 0)), 1);

  return (
    <div id="admin-app" className="app">
      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <span>
            TechShop <span className="badge">{isAdmin ? "Admin" : "Staff"}</span>
          </span>
        </div>
        <div className="sidebar-section">Tổng quan</div>
        <div className={`nav-item ${activeTab === "dashboard" ? "active" : ""}`} onClick={() => handleTabChange("dashboard", "Dashboard")}>
          <span className="icon">📊</span>
          <span>Dashboard</span>
        </div>
        <div className="sidebar-section">Quản lý</div>
        <div className={`nav-item ${activeTab === "products-admin" ? "active" : ""}`} onClick={() => handleTabChange("products-admin", "Sản phẩm")}>
          <span className="icon">📦</span>
          <span>Sản phẩm</span>
        </div>
        <div className={`nav-item ${activeTab === "orders-admin" ? "active" : ""}`} onClick={() => handleTabChange("orders-admin", "Đơn hàng")}>
          <span className="icon">🛒</span>
          <span>Đơn hàng</span>
          {orders.filter((o) => o.status === "Pending").length > 0 && (
            <span className="nav-badge">{orders.filter((o) => o.status === "Pending").length}</span>
          )}
        </div>
        {isAdmin && (
          <div className={`nav-item ${activeTab === "users-admin" ? "active" : ""}`} onClick={() => handleTabChange("users-admin", "Khách hàng")}>
            <span className="icon">👥</span>
            <span>Khách hàng</span>
          </div>
        )}
        <div className={`nav-item ${activeTab === "inventory-admin" ? "active" : ""}`} onClick={() => handleTabChange("inventory-admin", "Kho hàng")}>
          <span className="icon">🏭</span>
          <span>Kho hàng</span>
        </div>
        <div className={`nav-item ${activeTab === "payments-admin" ? "active" : ""}`} onClick={() => handleTabChange("payments-admin", "Thanh toán")}>
          <span className="icon">💳</span>
          <span>Thanh toán</span>
        </div>
        <div className={`nav-item ${activeTab === "reviews-admin" ? "active" : ""}`} onClick={() => handleTabChange("reviews-admin", "Đánh giá")}>
          <span className="icon">⭐</span>
          <span>Đánh giá</span>
        </div>
        <div className="sidebar-section">Báo cáo</div>
        <div className={`nav-item ${activeTab === "analytics" ? "active" : ""}`} onClick={() => handleTabChange("analytics", "Phân tích BI")}>
          <span className="icon">📈</span>
          <span>Phân tích BI</span>
        </div>
        <div className="sidebar-section">Hệ thống</div>
        <div className={`nav-item ${activeTab === "api-docs" ? "active" : ""}`} onClick={() => handleTabChange("api-docs", "API & Schema")}>
          <span className="icon">🔌</span>
          <span>API & Schema</span>
        </div>
        <div className="nav-item" onClick={() => navigate("/")} style={{ marginTop: "auto", borderTop: "1px solid rgba(255,255,255,0.08)" }}>
          <span className="icon">🏪</span>
          <span>Xem Storefront</span>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <div className="main">
        <div className="topbar">
          <h1>{pageTitle}</h1>
          <div className="topbar-actions">
            <button className="btn btn-primary" onClick={openAddProductModal}>
              + Thêm SP
            </button>
            <div className="avatar" title="Quay lại Store" onClick={() => navigate("/")}>
              {(user?.username || "AD").substring(0, 2).toUpperCase()}
            </div>
          </div>
        </div>

        {/* ==================== DASHBOARD TAB ==================== */}
        {activeTab === "dashboard" && (
          <div className="page active">
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-label">💰 Doanh thu tháng này</div>
                <div className="stat-value">{fmtPrice(stats.monthlyRevenue)}</div>
                <div className="stat-change up">▲ Thành công đã giao</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">📦 Tổng đơn hàng</div>
                <div className="stat-value">{stats.totalOrders}</div>
                <div className="stat-change up">Đơn hàng trong DB</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">👥 Khách mới tháng này</div>
                <div className="stat-value">{stats.newUsers}</div>
                <div className="stat-change up">Tài khoản mới</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">⚠️ Tồn kho thấp</div>
                <div className="stat-value" style={{ color: "var(--danger)" }}>
                  {stats.lowStockCount}
                </div>
                <div className="stat-change down">Sản phẩm ≤ 5 chiếc</div>
              </div>
            </div>

            <div className="two-col">
              <div className="card" style={{ textAlign: "left" }}>
                <div className="card-header">
                  <div className="card-title">📈 Doanh thu thực tế theo tháng ({new Date().getFullYear()})</div>
                </div>
                <div style={{ padding: "16px" }}>
                  <div className="chart-placeholder">
                    {chartData.map((c, i) => (
                      <div
                        key={i}
                        className="chart-bar"
                        style={{ height: `${c.revenue > 0 ? Math.max(12, (c.revenue / maxChartVal) * 100) : 8}%` }}
                        data-val={c.revenue >= 1000000 ? `${(c.revenue / 1000000).toFixed(1)}M` : fmtPrice(c.revenue)}
                        title={`${c.month}: ${fmtPrice(c.revenue)}`}
                      />
                    ))}
                  </div>
                  <div className="chart-labels">
                    {chartData.map((c, i) => (
                      <div key={i} className="chart-label">
                        {c.month}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="card" style={{ textAlign: "left" }}>
                <div className="card-header">
                  <div className="card-title">🏷️ Danh mục & Tồn kho</div>
                </div>
                <div style={{ padding: "20px", display: "flex", gap: "20px", alignItems: "center" }}>
                  <div className="pie-chart" style={{ flexShrink: 0 }} />
                  <div style={{ flex: 1 }}>
                    {categoryStats.slice(0, 4).map((c, idx) => {
                      const colors = ["var(--primary)", "var(--accent)", "#f59e0b", "#ef4444"];
                      return (
                        <div key={idx} style={{ marginBottom: "12px" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "4px" }}>
                            <span>{c.category || "N/A"}</span>
                            <span style={{ fontWeight: "600" }}>{c.stock || 0} SP</span>
                          </div>
                          <div className="progress-bar">
                            <div
                              className="progress-fill"
                              style={{ width: `${Math.min(100, (c.stock || 0) / 2)}%`, background: colors[idx % 4] }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="three-col">
              <div className="card" style={{ textAlign: "left" }}>
                <div className="card-header">
                  <div className="card-title">🕐 Đơn hàng gần đây</div>
                  <button className="btn btn-outline" onClick={() => handleTabChange("orders-admin", "Đơn hàng")}>
                    Xem tất cả
                  </button>
                </div>
                <table>
                  <thead>
                    <tr>
                      <th>Mã ĐH</th>
                      <th>Người mua</th>
                      <th>Tổng tiền</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentOrders.map((o) => (
                      <tr key={o.id} onClick={() => handleOpenOrderDetails(o.id)} style={{ cursor: "pointer" }}>
                        <td>
                          <b>#{o.id}</b>
                        </td>
                        <td>{o.user || "Khách vãng lai"}</td>
                        <td style={{ fontWeight: "600" }}>{fmtPrice(o.amount)}</td>
                        <td>
                          <span className={`badge ${{ Pending: "badge-yellow", Shipping: "badge-blue", Delivered: "badge-green", Cancelled: "badge-red" }[o.status] || "badge-gray"}`}>
                            {o.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="card" style={{ textAlign: "left" }}>
                <div className="card-header">
                  <div className="card-title">⭐ Top Sản phẩm đánh giá cao</div>
                </div>
                <div style={{ padding: "8px 0" }}>
                  {topProducts.map((p) => (
                    <div key={p.id} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 20px", borderBottom: "1px solid #f3f4f6" }}>
                      <div style={{ width: "28px", height: "28px", borderRadius: "4px", overflow: "hidden", background: "#f0f4ff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <img src={getProductImage(p)} alt={p.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: "13px", fontWeight: "500", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {p.name}
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--text-3)" }}>
                          ★ {Number(p.rating).toFixed(1)} ({p.reviews} review)
                        </div>
                      </div>
                      <div style={{ fontSize: "12px", fontWeight: "600", color: "var(--primary)" }}>{fmtPrice(p.price)}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== PRODUCTS TAB ==================== */}
        {activeTab === "products-admin" && (
          <div className="page active">
            <div className="search-bar">
              <input
                className="input"
                placeholder="🔍 Tìm sản phẩm..."
                value={prodSearch}
                onChange={(e) => setProdSearch(e.target.value)}
                style={{ flex: 1, maxWidth: "360px" }}
              />
              <select className="input" value={prodCatFilter} onChange={(e) => setProdCatFilter(e.target.value)}>
                <option value="">Tất cả danh mục</option>
                <option value="Laptop">Laptop</option>
                <option value="Phone">Điện thoại (Phone)</option>
                <option value="Phụ kiện">Phụ kiện</option>
                <option value="Monitor">Màn hình (Monitor)</option>
                <option value="PC">Máy tính (PC)</option>
                <option value="VGA">VGA</option>
                <option value="CPU">CPU</option>
              </select>
              <button className="btn btn-primary" onClick={openAddProductModal}>
                + Thêm sản phẩm
              </button>
            </div>

            <div className="card" style={{ textAlign: "left" }}>
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Sản phẩm</th>
                    <th>Danh mục</th>
                    <th>Hãng</th>
                    <th>Giá</th>
                    <th>Tồn kho</th>
                    <th>Bảo hành</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((p) => (
                    <tr key={p.product_id}>
                      <td style={{ color: "var(--text-3)" }}>#{p.product_id}</td>
                      <td>
                        <b>{p.name}</b>
                      </td>
                      <td>
                        <span className="badge badge-blue">{p.category}</span>
                      </td>
                      <td>{p.brand}</td>
                      <td style={{ fontWeight: "600" }}>{fmtPrice(p.price)}</td>
                      <td style={{ fontWeight: "700" }}>
                        {p.stock_quantity <= 5 ? (
                          <span style={{ color: "var(--danger)" }}>⚠️ {p.stock_quantity}</span>
                        ) : (
                          p.stock_quantity
                        )}
                      </td>
                      <td>{p.warranty_period}th</td>
                      <td>
                        <span className={`badge ${p.stock_quantity > 0 ? "badge-green" : "badge-red"}`}>
                          {p.stock_quantity > 0 ? "Còn hàng" : "Hết hàng"}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "6px" }}>
                          <button className="btn btn-outline" style={{ padding: "4px 10px", fontSize: "12px" }} onClick={() => openEditProductModal(p)}>
                            ✏️ Sửa
                          </button>
                          {isAdmin && (
                            <button className="btn btn-danger" style={{ padding: "4px 10px", fontSize: "12px" }} onClick={() => handleDeleteProduct(p.product_id)}>
                              🗑️ Xóa
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== ORDERS TAB ==================== */}
        {activeTab === "orders-admin" && (
          <div className="page active">
            <div className="search-bar">
              <input
                className="input"
                placeholder="🔍 Tìm đơn hàng, người mua..."
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                style={{ flex: 1, maxWidth: "360px" }}
              />
              <select className="input" value={orderStatusFilter} onChange={(e) => setOrderStatusFilter(e.target.value)}>
                <option value="">Tất cả trạng thái</option>
                <option value="Pending">Pending (Chờ xử lý)</option>
                <option value="Shipping">Shipping (Đang giao)</option>
                <option value="Delivered">Delivered (Đã giao)</option>
                <option value="Cancelled">Cancelled (Đã hủy)</option>
              </select>
            </div>

            <div className="card" style={{ textAlign: "left" }}>
              <table>
                <thead>
                  <tr>
                    <th>Mã ĐH</th>
                    <th>Người mua</th>
                    <th>Ngày đặt</th>
                    <th>Tổng tiền</th>
                    <th>Vận chuyển</th>
                    <th>Trạng thái</th>
                    <th>Thanh toán</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <b>#{o.id}</b>
                      </td>
                      <td>{o.user || "Khách hàng"}</td>
                      <td>{new Date(o.date).toLocaleDateString("vi-VN")}</td>
                      <td style={{ fontWeight: "600", color: "var(--primary)" }}>{fmtPrice(o.amount)}</td>
                      <td>{o.shipper || <span style={{ color: "var(--text-3)" }}>Chưa chỉ định</span>}</td>
                      <td>
                        <span className={`badge ${{ Pending: "badge-yellow", Shipping: "badge-blue", Delivered: "badge-green", Cancelled: "badge-red" }[o.status] || "badge-gray"}`}>
                          {{ Pending: "Chờ xử lý", Shipping: "Đang giao", Delivered: "Đã giao", Cancelled: "Đã hủy" }[o.status] || o.status}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${o.payment === "Completed" ? "badge-green" : o.payment === "Refunded" ? "badge-purple" : "badge-yellow"}`}>
                          {{ Completed: "Đã thanh toán", Refunded: "Hoàn tiền", Pending: "Chờ thanh toán" }[o.payment] || o.payment}
                        </span>
                      </td>
                      <td>
                        <button className="btn btn-outline" style={{ padding: "4px 10px", fontSize: "12px" }} onClick={() => handleOpenOrderDetails(o.id)}>
                          🔍 Chi tiết
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== CUSTOMERS TAB (Admin only) ==================== */}
        {activeTab === "users-admin" && isAdmin && (
          <div className="page active">
            <div className="search-bar">
              <input
                className="input"
                placeholder="🔍 Tìm khách hàng..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                style={{ flex: 1, maxWidth: "360px" }}
              />
              <select className="input" value={userTierFilter} onChange={(e) => setUserTierFilter(e.target.value)}>
                <option value="">Tất cả hạng</option>
                <option value="S-VIP">S-VIP (≥ 50M)</option>
                <option value="S-Member">S-Member (20M-50M)</option>
                <option value="S-New">S-New (&lt; 20M)</option>
              </select>
            </div>

            <div className="card" style={{ textAlign: "left" }}>
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Họ tên</th>
                    <th>Email</th>
                    <th>Số điện thoại</th>
                    <th>Vai trò</th>
                    <th>Số đơn đã mua</th>
                    <th>Chi tiêu trọn đời (LTV)</th>
                    <th>Hạng thành viên</th>
                    <th>Tài khoản</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => (
                    <tr key={`${u.id}-${u.account_id}`}>
                      <td>#{u.id}</td>
                      <td>
                        <b>{u.name}</b>
                      </td>
                      <td style={{ color: "var(--primary)" }}>{u.email}</td>
                      <td>{u.phone || "N/A"}</td>
                      <td>
                        <span className="badge badge-blue">{u.role || "customer"}</span>
                      </td>
                      <td style={{ fontWeight: "500" }}>{u.total_orders}</td>
                      <td style={{ fontWeight: "600" }}>{fmtPrice(u.spend)}</td>
                      <td>
                        <span className={`badge ${u.tier === "S-VIP" ? "badge-red" : u.tier === "S-Member" ? "badge-blue" : "badge-gray"}`}>
                          {u.tier}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${u.status === "active" ? "badge-green" : "badge-gray"}`}>
                          {u.status === "active" ? "Active" : "Locked"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== INVENTORY TAB ==================== */}
        {activeTab === "inventory-admin" && (
          <div className="page active">
            <div className="search-bar">
              <button className="btn btn-primary" onClick={() => setShowImportModal(true)}>
                + Nhập hàng vào kho
              </button>
            </div>

            <div className="card" style={{ textAlign: "left" }}>
              <div className="card-header">
                <div className="card-title">🏭 Mức tồn kho sản phẩm</div>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Sản phẩm</th>
                    <th>Danh mục</th>
                    <th>Hãng sản xuất</th>
                    <th>Số lượng tồn</th>
                    <th>Mức cảnh báo</th>
                    <th>Trạng thái tồn kho</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => {
                    const isLow = p.stock_quantity <= 5;
                    return (
                      <tr key={p.product_id}>
                        <td>#{p.product_id}</td>
                        <td>
                          <b>{p.name}</b>
                        </td>
                        <td>{p.category}</td>
                        <td>{p.brand}</td>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <b style={{ minWidth: "24px" }}>{p.stock_quantity}</b>
                            <div className="progress-bar" style={{ flex: 1, maxWidth: "100px" }}>
                              <div
                                className="progress-fill"
                                style={{ width: `${Math.min(100, p.stock_quantity * 8)}%`, background: isLow ? "#f59e0b" : "var(--accent)" }}
                              />
                            </div>
                          </div>
                        </td>
                        <td>5 chiếc</td>
                        <td>
                          <span className={`badge ${p.stock_quantity === 0 ? "badge-red" : isLow ? "badge-yellow" : "badge-green"}`}>
                            {p.stock_quantity === 0 ? "Hết hàng" : isLow ? "Sắp hết hàng" : "Đủ hàng"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="card" style={{ marginTop: "24px", textAlign: "left" }}>
              <div className="card-header">
                <div className="card-title">📜 Nhật ký lịch sử nhập kho</div>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Sản phẩm</th>
                    <th>Nhà cung cấp</th>
                    <th>Số lượng nhập</th>
                  </tr>
                </thead>
                <tbody>
                  {inventory.map((inv, i) => (
                    <tr key={i}>
                      <td>{new Date(inv.create_at).toLocaleString("vi-VN")}</td>
                      <td>
                        <b>{inv.product_name}</b> (ID: #{inv.product_id})
                      </td>
                      <td>{inv.supplier_name}</td>
                      <td style={{ fontWeight: "700", color: "var(--accent)" }}>+{inv.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== PAYMENTS TAB ==================== */}
        {activeTab === "payments-admin" && (
          <div className="page active">
            <div className="card" style={{ textAlign: "left" }}>
              <table>
                <thead>
                  <tr>
                    <th>Mã TT</th>
                    <th>Mã ĐH</th>
                    <th>Ngày thanh toán</th>
                    <th>Số tiền</th>
                    <th>Phương thức</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td>#{p.id}</td>
                      <td>
                        <b>#{p.orderid}</b>
                      </td>
                      <td>{new Date(p.date).toLocaleString("vi-VN")}</td>
                      <td style={{ fontWeight: "600", color: "var(--primary)" }}>{fmtPrice(p.amount)}</td>
                      <td>{p.method}</td>
                      <td>
                        <span className={`badge ${p.status === "Completed" ? "badge-green" : p.status === "Refunded" ? "badge-purple" : "badge-yellow"}`}>
                          {{ Completed: "Đã thanh toán", Refunded: "Hoàn tiền", Pending: "Chờ thanh toán" }[p.status] || p.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== REVIEWS TAB ==================== */}
        {activeTab === "reviews-admin" && (
          <div className="page active">
            <div className="card" style={{ textAlign: "left" }}>
              <table>
                <thead>
                  <tr>
                    <th>Sản phẩm</th>
                    <th>Tài khoản</th>
                    <th>Khách hàng</th>
                    <th>Đánh giá</th>
                    <th>Nhận xét</th>
                  </tr>
                </thead>
                <tbody>
                  {reviews.map((r, i) => (
                    <tr key={i}>
                      <td>
                        <b>{r.product_name}</b> (ID: #{r.product_id})
                      </td>
                      <td style={{ color: "var(--primary)" }}>{r.username}</td>
                      <td>{r.reviewer_name}</td>
                      <td>
                        <span className="stars">{"★".repeat(Math.round(r.rating)) + "☆".repeat(5 - Math.round(r.rating))}</span>
                        <span style={{ fontSize: "12px", marginLeft: "4px" }}>({r.rating}/5)</span>
                      </td>
                      <td style={{ color: "var(--text-2)", maxWidth: "400px" }}>{r.comment}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== ANALYTICS BI TAB ==================== */}
        {activeTab === "analytics" && (
          <div className="page active">
            <div className="two-col">
              <div className="card" style={{ textAlign: "left" }}>
                <div className="card-header">
                  <div className="card-title">💰 Phân tích phân khúc khoảng giá</div>
                </div>
                <table>
                  <thead>
                    <tr>
                      <th>Phân khúc giá</th>
                      <th>Sản phẩm bán ra</th>
                      <th>Doanh thu</th>
                    </tr>
                  </thead>
                  <tbody>
                    {priceSegments.length === 0 ? (
                      <tr>
                        <td colSpan="3" style={{ textAlign: "center", color: "var(--text-3)" }}>
                          Chưa có dữ liệu đơn hàng đã giao
                        </td>
                      </tr>
                    ) : (
                      priceSegments.map((seg, idx) => (
                        <tr key={idx}>
                          <td>
                            <span className="badge badge-purple">{seg.price_segment}</span>
                          </td>
                          <td>{seg.total_units_sold} chiếc</td>
                          <td style={{ fontWeight: "600", color: "var(--primary)" }}>{fmtPrice(seg.total_segment_revenue)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="card" style={{ textAlign: "left" }}>
                <div className="card-header">
                  <div className="card-title">🔗 Sản phẩm thường mua cùng nhau</div>
                </div>
                <table>
                  <thead>
                    <tr>
                      <th>Cặp sản phẩm</th>
                      <th>Số lần xuất hiện chung</th>
                    </tr>
                  </thead>
                  <tbody>
                    {boughtTogether.length === 0 ? (
                      <tr>
                        <td colSpan="2" style={{ textAlign: "center", color: "var(--text-3)" }}>
                          Chưa có đơn hàng nhiều sản phẩm
                        </td>
                      </tr>
                    ) : (
                      boughtTogether.map((pair, idx) => (
                        <tr key={idx}>
                          <td>
                            {pair.product1_name} + {pair.product2_name}
                          </td>
                          <td>
                            <span className="badge badge-green">{pair.pair_count} lần</span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card" style={{ marginTop: "20px", textAlign: "left" }}>
              <div className="card-header">
                <div className="card-title">🚚 Hiệu suất giao hàng đơn vị vận chuyển</div>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Đơn vị vận chuyển</th>
                    <th>Tổng số đơn nhận</th>
                    <th>Tỉ lệ giao thành công (%)</th>
                    <th>Đánh giá chất lượng</th>
                  </tr>
                </thead>
                <tbody>
                  {shipperStats.map((s, idx) => {
                    const rate = parseFloat(s.success_rate) || 0;
                    const badgeType = rate >= 95 ? "badge-green" : rate >= 90 ? "badge-blue" : "badge-yellow";
                    const label = rate >= 95 ? "Xuất sắc" : rate >= 90 ? "Tốt" : "Trung bình";
                    return (
                      <tr key={idx}>
                        <td>
                          <b>{s.shipper_name}</b>
                        </td>
                        <td>{s.total_orders} đơn</td>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <b style={{ minWidth: "45px" }}>{rate}%</b>
                            <div className="progress-bar" style={{ flex: 1, maxWidth: "200px" }}>
                              <div
                                className="progress-fill"
                                style={{ width: `${Math.min(100, rate)}%`, background: rate >= 95 ? "var(--accent)" : rate >= 90 ? "var(--primary)" : "#f59e0b" }}
                              />
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className={`badge ${badgeType}`}>{label}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== API SCHEMA TAB ==================== */}
        {activeTab === "api-docs" && (
          <div className="page active" style={{ textAlign: "left" }}>
            <div className="two-col">
              <div className="card">
                <div className="card-header">
                  <div className="card-title">📋 Database Tables Schema</div>
                </div>
                <div style={{ padding: "16px 20px", maxHeight: "450px", overflowY: "auto" }}>
                  <div style={{ marginBottom: "12px" }}>
                    <div style={{ fontWeight: "600", color: "var(--primary)" }}>product</div>
                    <div style={{ fontSize: "12px", color: "var(--text-2)" }}>
                      product_id (PK), name, price, brand, category, stock_quantity, warranty_period, description, image_url
                    </div>
                  </div>
                  <div style={{ marginBottom: "12px" }}>
                    <div style={{ fontWeight: "600", color: "var(--primary)" }}>orders</div>
                    <div style={{ fontSize: "12px", color: "var(--text-2)" }}>
                      order_id (PK), account_id (FK), shipper_id (FK), order_date, total_amount, receiver_address, receiver_phone, delivery_status, delivered_at
                    </div>
                  </div>
                  <div style={{ marginBottom: "12px" }}>
                    <div style={{ fontWeight: "600", color: "var(--primary)" }}>users & accounts</div>
                    <div style={{ fontSize: "12px", color: "var(--text-2)" }}>
                      users(user_id, full_name, phone, email, address) — accounts(account_id, user_id, username, password, role, status, created_at)
                    </div>
                  </div>
                  <div style={{ marginBottom: "12px" }}>
                    <div style={{ fontWeight: "600", color: "var(--primary)" }}>cart / cart_item / order_item</div>
                    <div style={{ fontSize: "12px", color: "var(--text-2)" }}>
                      cart(cart_id, account_id, create_at) — cart_item(cart_id, product_id, quantity) — order_item(order_id, product_id, quantity, unit_price)
                    </div>
                  </div>
                  <div>
                    <div style={{ fontWeight: "600", color: "var(--primary)" }}>payments / inventory / review / shippers / supplier</div>
                    <div style={{ fontSize: "12px", color: "var(--text-2)" }}>
                      Quản lý thanh toán, nhập kho, đánh giá sản phẩm, đơn vị vận chuyển và nhà cung cấp.
                    </div>
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <div className="card-title">⚡ Database Triggers List</div>
                </div>
                <div style={{ padding: "16px 20px", maxHeight: "450px", overflowY: "auto" }}>
                  <div style={{ marginBottom: "12px" }}>
                    <span className="badge badge-yellow" style={{ marginRight: "8px" }}>Trigger</span>
                    <b>trg_prevent_delete_product</b>
                    <div style={{ fontSize: "12px", color: "var(--text-2)", marginTop: "4px" }}>
                      Chặn xóa sản phẩm đã phát sinh giao dịch trong đơn hàng.
                    </div>
                  </div>
                  <div style={{ marginBottom: "12px" }}>
                    <span className="badge badge-yellow" style={{ marginRight: "8px" }}>Trigger</span>
                    <b>trg_cart_quantity</b>
                    <div style={{ fontSize: "12px", color: "var(--text-2)", marginTop: "4px" }}>
                      Kiểm tra số lượng thêm vào giỏ hàng không vượt quá tồn kho.
                    </div>
                  </div>
                  <div style={{ marginBottom: "12px" }}>
                    <span className="badge badge-yellow" style={{ marginRight: "8px" }}>Trigger</span>
                    <b>trg_review_permission</b>
                    <div style={{ fontSize: "12px", color: "var(--text-2)", marginTop: "4px" }}>
                      Chỉ cho phép review sản phẩm đối với những tài khoản đã mua sản phẩm đó.
                    </div>
                  </div>
                  <div style={{ marginBottom: "12px" }}>
                    <span className="badge badge-yellow" style={{ marginRight: "8px" }}>Trigger</span>
                    <b>trg_decrease_stock & trg_restore_stock_on_cancel</b>
                    <div style={{ fontSize: "12px", color: "var(--text-2)", marginTop: "4px" }}>
                      Tự động trừ tồn kho khi đặt hàng và hoàn kho khi hủy đơn.
                    </div>
                  </div>
                  <div>
                    <span className="badge badge-yellow" style={{ marginRight: "8px" }}>Trigger</span>
                    <b>trg_update_total_amount</b>
                    <div style={{ fontSize: "12px", color: "var(--text-2)", marginTop: "4px" }}>
                      Tự động tính toán lại tổng giá trị đơn hàng khi chèn, sửa hoặc xóa item.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ADD / EDIT PRODUCT MODAL */}
      <div
        className={`modal-overlay ${showProductModal ? "open" : ""}`}
        onClick={(e) => e.target.className.includes("modal-overlay") && setShowProductModal(false)}
      >
        <div className="modal">
          <div className="modal-header">
            <h3 className="modal-title">{editingProductId ? "Chỉnh sửa sản phẩm" : "Thêm sản phẩm mới"}</h3>
            <button className="modal-close" onClick={() => setShowProductModal(false)}>
              ✕
            </button>
          </div>
          <form onSubmit={handleSaveProduct} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div className="form-group">
              <label className="form-label">Tên sản phẩm</label>
              <input
                className="form-input"
                required
                value={productForm.name}
                onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                placeholder="Laptop Gaming Asus ROG"
              />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Hãng</label>
                <input
                  className="form-input"
                  required
                  value={productForm.brand}
                  onChange={(e) => setProductForm({ ...productForm, brand: e.target.value })}
                  placeholder="Asus"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Danh mục</label>
                <select
                  className="form-input"
                  value={productForm.category}
                  onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                >
                  <option value="Laptop">Laptop</option>
                  <option value="Phone">Phone</option>
                  <option value="Phụ kiện">Phụ kiện</option>
                  <option value="Monitor">Monitor</option>
                  <option value="PC">PC</option>
                  <option value="VGA">VGA</option>
                  <option value="CPU">CPU</option>
                  <option value="Printer">Printer</option>
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Giá bán (VND)</label>
                <input
                  className="form-input"
                  type="number"
                  min="0"
                  required
                  value={productForm.price}
                  onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                  placeholder="25000000"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Tồn kho</label>
                <input
                  className="form-input"
                  type="number"
                  min="0"
                  required
                  value={productForm.stock_quantity}
                  onChange={(e) => setProductForm({ ...productForm, stock_quantity: e.target.value })}
                  placeholder="20"
                />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Bảo hành (tháng)</label>
                <input
                  className="form-input"
                  type="number"
                  min="0"
                  required
                  value={productForm.warranty_period}
                  onChange={(e) => setProductForm({ ...productForm, warranty_period: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">URL hình ảnh (tùy chọn)</label>
                <input
                  className="form-input"
                  type="url"
                  value={productForm.image_url}
                  onChange={(e) => setProductForm({ ...productForm, image_url: e.target.value })}
                  placeholder="https://..."
                />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Mô tả chi tiết</label>
              <textarea
                className="form-input"
                rows="2"
                value={productForm.description}
                onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                placeholder="Cấu hình, thông số chi tiết..."
              />
            </div>
            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", marginTop: "10px" }}>
              <button type="button" className="btn btn-outline" onClick={() => setShowProductModal(false)}>
                Hủy
              </button>
              <button type="submit" className="btn btn-primary">
                💾 {editingProductId ? "Cập nhật" : "Lưu sản phẩm"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* RESTOCK INVENTORY MODAL */}
      <div
        className={`modal-overlay ${showImportModal ? "open" : ""}`}
        onClick={(e) => e.target.className.includes("modal-overlay") && setShowImportModal(false)}
      >
        <div className="modal">
          <div className="modal-header">
            <h3 className="modal-title">🏭 Nhập hàng vào kho</h3>
            <button className="modal-close" onClick={() => setShowImportModal(false)}>
              ✕
            </button>
          </div>
          <form onSubmit={handleRestock} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div className="form-group">
              <label className="form-label">Sản phẩm cần nhập</label>
              <select
                className="form-input"
                value={importForm.product_id}
                onChange={(e) => setImportForm({ ...importForm, product_id: e.target.value })}
              >
                {products.map((p) => (
                  <option key={p.product_id} value={p.product_id}>
                    {p.name} (Tồn: {p.stock_quantity})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Nhà cung cấp</label>
                <select
                  className="form-input"
                  value={importForm.supplier_id}
                  onChange={(e) => setImportForm({ ...importForm, supplier_id: e.target.value })}
                >
                  {suppliers.map((s) => (
                    <option key={s.supplier_id} value={s.supplier_id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Số lượng nhập</label>
                <input
                  className="form-input"
                  type="number"
                  min="1"
                  required
                  value={importForm.quantity}
                  onChange={(e) => setImportForm({ ...importForm, quantity: e.target.value })}
                />
              </div>
            </div>
            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-outline" onClick={() => setShowImportModal(false)}>
                Hủy
              </button>
              <button type="submit" className="btn btn-primary">
                📥 Xác nhận nhập kho
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* ORDER DETAIL SIDE PANEL */}
      <div className={`side-panel ${showSidePanel ? "open" : ""}`}>
        <div className="side-panel-header">
          <div className="card-title" style={{ fontSize: "15px", fontWeight: "700" }}>
            Chi tiết đơn hàng #{selectedOrder?.id}
          </div>
          <button onClick={() => setShowSidePanel(false)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: "18px", color: "var(--text-2)" }}>
            ✕
          </button>
        </div>
        {selectedOrder && (
          <div className="side-panel-body">
            <div style={{ marginBottom: "16px" }}>
              <div style={{ fontSize: "11px", color: "var(--text-3)", marginBottom: "8px", textTransform: "uppercase", fontWeight: "700" }}>
                Thông tin đơn hàng
              </div>
              <div className="detail-row">
                <span className="detail-label">Người mua</span>
                <span>{selectedOrder.user || "Khách hàng"}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Ngày đặt</span>
                <span>{new Date(selectedOrder.date).toLocaleString("vi-VN")}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Địa chỉ nhận</span>
                <span style={{ fontSize: "12px" }}>{selectedOrder.receiver_address}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Số điện thoại</span>
                <span>{selectedOrder.receiver_phone}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Vận chuyển</span>
                <span>{selectedOrder.shipper || "Chờ chỉ định"}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Trạng thái giao</span>
                <span className={`badge ${{ Pending: "badge-yellow", Shipping: "badge-blue", Delivered: "badge-green", Cancelled: "badge-red" }[selectedOrder.status] || "badge-gray"}`}>
                  {selectedOrder.status}
                </span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Trạng thái thanh toán</span>
                <span className={`badge ${selectedOrder.payment === "Completed" ? "badge-green" : selectedOrder.payment === "Refunded" ? "badge-purple" : "badge-yellow"}`}>
                  {selectedOrder.payment}
                </span>
              </div>
            </div>

            <div style={{ marginBottom: "20px" }}>
              <div style={{ fontSize: "11px", color: "var(--text-3)", marginBottom: "8px", textTransform: "uppercase", fontWeight: "700" }}>
                Danh sách sản phẩm mua
              </div>
              {selectedOrder.items?.map((item, idx) => (
                <div key={idx} className="detail-row" style={{ fontSize: "12.5px" }}>
                  <span>
                    {item.name} <b>x{item.quantity}</b>
                  </span>
                  <span style={{ fontWeight: "600" }}>{fmtPrice(item.price * item.quantity)}</span>
                </div>
              ))}
            </div>

            <div style={{ background: "var(--bg)", borderRadius: "8px", padding: "12px", marginBottom: "20px" }}>
              <div className="detail-row" style={{ border: "none", padding: "0" }}>
                <span style={{ fontWeight: "700", fontSize: "13px" }}>Tổng thanh toán đơn</span>
                <span style={{ fontWeight: "700", fontSize: "15px", color: "var(--primary)" }}>{fmtPrice(selectedOrder.amount)}</span>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {selectedOrder.status === "Pending" && (
                <>
                  <button className="btn btn-primary" onClick={() => handleUpdateStatus(selectedOrder.id, "Shipping")}>
                    ✅ Xác nhận & Giao hàng (Shipping)
                  </button>
                  <button className="btn btn-danger" onClick={() => handleUpdateStatus(selectedOrder.id, "Cancelled")}>
                    ❌ Hủy bỏ đơn hàng này (Cancelled)
                  </button>
                </>
              )}
              {selectedOrder.status === "Shipping" && (
                <button className="btn btn-success" style={{ border: "1px solid #a7f3d0" }} onClick={() => handleUpdateStatus(selectedOrder.id, "Delivered")}>
                  🎉 Đánh dấu đã giao thành công (Delivered)
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* TOAST SYSTEM */}
      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AdminDashboard;
