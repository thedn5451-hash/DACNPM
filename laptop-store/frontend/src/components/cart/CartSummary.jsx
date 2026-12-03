import { Link } from "react-router-dom";
import formatCurrency from "../../utils/formatCurrency.js";

export default function CartSummary({ cart, checkout = false, onNavigate, quote = null }) {
  const count = cart.items.reduce((n, item) => n + item.quantity, 0);
  return <aside className="react-cart-summary" aria-label="Tóm tắt đơn hàng">
    <h2>{checkout ? "Đơn hàng của bạn" : "Tóm tắt giỏ hàng"}</h2>
    {checkout && <ul className="react-summary-lines">{cart.items.map(({ product, quantity, lineTotal }) => <li key={product.id}><span>{product.name} × {quantity}</span><strong>{formatCurrency(lineTotal)}</strong></li>)}</ul>}
    <div className="react-summary-line"><span>Số lượng</span><strong>{checkout ? count : cart.totalQuantity}</strong></div>
    <div className="react-summary-line react-summary-total"><span>Tổng tiền</span><strong>{cart.verified ? formatCurrency(cart.totalAmount) : "Chưa xác minh"}</strong></div>
    {checkout && quote && <><div className="react-summary-line"><span>Giảm giá ({quote.coupon_code})</span><strong>−{formatCurrency(quote.discount)}</strong></div><div className="react-summary-line react-summary-total"><span>Phải thanh toán</span><strong>{formatCurrency(quote.total_amount)}</strong></div></>}<p>Tổng tiền lấy từ máy chủ, được kiểm tra lại trước khi đặt hàng.</p>
    {!checkout && (cart.canCheckout ? <Link className="button button--primary" to="/checkout" onClick={onNavigate}>Tiến hành đặt hàng →</Link> : <button className="button button--primary" type="button" disabled>Tiến hành đặt hàng</button>)}
    {!checkout && !cart.canCheckout && cart.totalQuantity > 0 && <small>Kiểm tra tồn kho, tổng tiền và giỏ tạm trước khi đặt hàng.</small>}
  </aside>;
}
