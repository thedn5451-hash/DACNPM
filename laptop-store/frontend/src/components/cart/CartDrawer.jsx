import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import useCart from "../../hooks/useCart.js";
import CartNotice from "./CartNotice.jsx";
import CartContents from "./CartContents.jsx";

export default function CartDrawer({ open, onClose }) {
  const ref = useRef(null);
  const cart = useCart();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return <dialog ref={ref} className="react-cart-drawer" aria-labelledby="react-cart-drawer-title" onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="react-cart-drawer-inner">
      <header><div><span className="section-kicker">GIỎ HÀNG</span><h2 id="react-cart-drawer-title">Sản phẩm đã chọn ({cart.totalQuantity})</h2></div><button type="button" className="close-button" aria-label="Đóng giỏ hàng" onClick={onClose}>×</button></header>
      {open && <><CartNotice/><CartContents cart={cart} onNavigate={onClose}/><Link className="button button--outline" to="/cart" onClick={onClose}>Xem trang giỏ hàng</Link></>}
    </div>
  </dialog>;
}
