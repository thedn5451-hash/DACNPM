import { Link } from "react-router-dom";
import ProductImage from "../common/ProductImage.jsx";
import QuantityControl from "./QuantityControl.jsx";
import formatCurrency from "../../utils/formatCurrency.js";

export default function CartItem({ item, cart, onNavigate }) {
  const { product, quantity, lineTotal } = item;
  const shortage = Number.isSafeInteger(product.stock) && quantity > product.stock;
  return <article className="react-cart-row">
    <div className="react-cart-product">
      <Link to={`/laptops/${encodeURIComponent(product.id)}`} onClick={onNavigate}><ProductImage src={product.images[0]} alt={product.name}/></Link>
      <div><Link to={`/laptops/${encodeURIComponent(product.id)}`} onClick={onNavigate}><strong>{product.name}</strong></Link><small>SKU: {product.id}</small><small>Đơn giá: {formatCurrency(product.price)}</small>
        <small className={shortage ? "react-cart-warning" : ""}>{!Number.isSafeInteger(product.stock) ? "Chưa có dữ liệu tồn kho" : shortage ? `Chỉ còn ${product.stock} sản phẩm. Vui lòng giảm số lượng.` : `Tồn kho: ${product.stock}`}</small></div>
    </div>
    <QuantityControl quantity={quantity} stock={product.stock} disabled={cart.busy || !cart.ready} onChange={n => cart.updateQuantity(product.id, n)}/>
    <strong className="react-cart-line-total">{formatCurrency(lineTotal)}</strong>
    <button className="react-cart-remove" type="button" disabled={cart.busy || !cart.ready} onClick={() => cart.removeItem(product.id)} aria-label={`Xóa ${product.name}`}>Xóa</button>
  </article>;
}
