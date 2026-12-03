import { Link } from "react-router-dom";

import useAuth from "../../hooks/useAuth.js";

export default function Footer() {
  const auth = useAuth();
  return <footer className="site-footer">
    <div className="footer-content page-width">
      <div className="footer-brand"><Link className="brand" to="/"><span className="brand__mark">L</span>LaptopStore<span className="brand__period">.</span></Link><p>Chọn laptop phù hợp với nhu cầu của bạn.</p></div>
      <div className="footer-column footer-links"><strong>Khám phá</strong><Link to="/">Trang chủ</Link><Link to="/laptops">Laptop</Link><Link to="/#categories">Danh mục</Link></div>
      <div className="footer-column footer-links"><strong>Tài khoản</strong><Link to={auth.isAuthenticated ? "/profile" : "/login"}>Hồ sơ / Đăng nhập</Link><Link to="/orders">Lịch sử đơn hàng</Link><Link to="/cart">Giỏ hàng</Link></div>
      <div className="footer-contact"><strong>Thông tin cửa hàng</strong><span>Thông tin hỗ trợ sẽ được cập nhật theo dữ liệu hệ thống.</span></div>
    </div>
    <div className="page-width footer-bottom"><span>© 2026 LaptopStore</span><span>Giá và tồn kho theo phản hồi từ hệ thống.</span></div>
  </footer>;
}
