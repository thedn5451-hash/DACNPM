import { Link } from "react-router-dom";
export default function NotFound() {
  return <section className="page-width empty-state react-not-found"><h1>404 – Không tìm thấy trang</h1><p>Đường dẫn này không tồn tại hoặc đã thay đổi.</p><Link to="/" className="button button--primary">Về trang chủ</Link> <Link to="/laptops" className="button button--outline">Xem laptop</Link></section>;
}
