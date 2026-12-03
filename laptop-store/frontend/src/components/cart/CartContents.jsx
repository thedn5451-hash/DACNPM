import { Link } from "react-router-dom";
import useAuth from "../../hooks/useAuth.js";
import CartItem from "./CartItem.jsx";
import CartSummary from "./CartSummary.jsx";
import ErrorMessage from "../common/ErrorMessage.jsx";
import LoadingSkeleton from "../common/LoadingSkeleton.jsx";

export default function CartContents({ cart, onNavigate }) {
  const auth = useAuth();
  const unverified = cart.mode === "guest" ? cart.guestItems.filter(row => !cart.items.some(i => i.product.id === row.productId && i.quantity === row.quantity)) : [];
  const empty = cart.ready && cart.verified && !cart.loading && !cart.items.length && !unverified.length;
  return <>
    {auth.status === "error" && <ErrorMessage title="Không xác minh được tài khoản" message={auth.error} onRetry={auth.refreshSession}/>}
    {(auth.isLoading || (cart.ready && cart.loading)) && <LoadingSkeleton message="Đang tải giỏ hàng…"/>}
    {cart.error && <ErrorMessage title="Không xác minh được giỏ hàng" message={cart.error} onRetry={cart.busy ? undefined : cart.refresh}/>}
    {cart.mode === "account" && cart.guestCount > 0 && <div className="react-cart-alert" role="status"><strong>Còn {cart.guestCount} sản phẩm trong giỏ tạm.</strong><p>{cart.mergeError || "Gộp giỏ tạm vào tài khoản trước khi đặt hàng. Kiểm tra giỏ tài khoản để tránh gộp trùng nếu lần trước mất kết nối."}</p><button type="button" className="button button--outline" disabled={cart.busy} onClick={cart.retryMerge}>Gộp giỏ tạm</button></div>}
    {cart.checkoutUncertain && <div className="react-cart-alert" role="alert"><strong>Chưa xác nhận được kết quả đặt hàng.</strong><p>Kiểm tra lịch sử đơn trước khi tiếp tục.</p><Link to="/orders" onClick={onNavigate}>Xem lịch sử đơn hàng</Link></div>}
    {empty && <div className="react-cart-empty"><h2>Giỏ hàng trống</h2><p>Chọn laptop phù hợp với nhu cầu của bạn.</p><Link className="button button--primary" to="/laptops" onClick={onNavigate}>Tiếp tục mua sắm</Link></div>}
    {(cart.items.length > 0 || unverified.length > 0 || (cart.ready && !cart.loading && !cart.verified)) && <div className="react-cart-grid">
      <section className="react-cart-list" aria-label="Sản phẩm trong giỏ">
        <div className="react-cart-list-heading"><strong>Sản phẩm đã chọn</strong><button type="button" className="react-cart-remove" disabled={cart.busy} onClick={cart.refresh}>Tải lại</button></div>
        {cart.items.length > 0 && <div className="react-cart-columns" aria-hidden="true"><span>Sản phẩm</span><span>Số lượng</span><span>Thành tiền</span><span>Thao tác</span></div>}
        {cart.items.map(item => <CartItem key={item.product.id} item={item} cart={cart} onNavigate={onNavigate}/>)}
        {unverified.map(row => <div className="react-cart-unverified" key={row.productId}><span><strong>SKU: {row.productId}</strong> × {row.quantity}<small>Chưa xác minh giá và tồn kho</small></span><button type="button" className="react-cart-remove" disabled={cart.busy} onClick={() => cart.removeItem(row.productId)}>Xóa</button></div>)}
        {(cart.items.length > 0 || unverified.length > 0) && <button className="button button--outline" type="button" disabled={cart.busy} onClick={() => { if (window.confirm("Xóa toàn bộ sản phẩm trong giỏ hiện tại?")) cart.clearCart(); }}>Xóa toàn bộ giỏ</button>}
      </section>
      <CartSummary cart={cart} onNavigate={onNavigate}/>
    </div>}
  </>;
}
