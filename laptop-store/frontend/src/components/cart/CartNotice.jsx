import { Link } from "react-router-dom";
import useCart from "../../hooks/useCart.js";
export default function CartNotice() {
  const { notice, dismissNotice } = useCart();
  if (!notice) return null;
  return <div className={`react-cart-notice react-cart-notice--${notice.type}`} role={notice.type === "error" ? "alert" : "status"}><span>{notice.text}{notice.type === "success" && <> <Link to="/cart" onClick={dismissNotice}>Xem giỏ hàng</Link></>}</span><button type="button" onClick={dismissNotice} aria-label="Đóng thông báo">×</button></div>;
}
