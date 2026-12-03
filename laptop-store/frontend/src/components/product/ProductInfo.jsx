import { useState } from "react";
import { Link } from "react-router-dom";
import formatCurrency from "../../utils/formatCurrency.js";
import { canBuy } from "../../utils/catalog.js";
import VariantSelector from "./VariantSelector.jsx";
export default function ProductInfo({ product, selected, selectedIndex, onVariantChange, validVariant, cart }) {
  const [quantity, setQuantity] = useState(1);
  const quantityValid = Number.isSafeInteger(quantity) && quantity >= 1 && quantity <= selected.stock;
  const available = validVariant && canBuy(selected);
  return <section className="react-product-info">
    <span className="product-brand">{[selected.brand, ...selected.category].filter(Boolean).join(" · ")}</span>
    <h1>{selected.name}</h1><p className="react-sku">SKU: {selected.id}{product.model_name && ` · Mẫu: ${product.model_name}`}</p>
    {selected.rating !== null && <p className="rating-line">★ {selected.rating}{selected.reviewCount !== null && ` (${selected.reviewCount} đánh giá)`}</p>}
    <p className="react-detail-price">{formatCurrency(selected.price)}</p>
    {Number.isFinite(selected.originalPrice) && Number.isFinite(selected.price) && selected.originalPrice > selected.price && <p className="product-old-price">{formatCurrency(selected.originalPrice)}</p>}
    <VariantSelector variants={product.variants} selectedIndex={selectedIndex} onChange={onVariantChange}/>
    <p className="product-stock">{!validVariant ? "Biến thể không có mã hợp lệ." : !Number.isFinite(selected.stock) ? "Chưa có thông tin tồn kho." : selected.stock > 0 ? `Còn hàng: ${selected.stock}` : "Sản phẩm hiện hết hàng."}</p>
    <p className="product-modal__description">{selected.description || "Chưa có mô tả cho sản phẩm này."}</p>
    <h2>Thông số kỹ thuật</h2>{selected.specs.length > 0 ? <dl className="react-spec-table">{selected.specs.map((spec, i) => { const split = spec.indexOf(":"); return <div key={i}><dt>{split < 0 ? "Thông tin" : spec.slice(0, split)}</dt><dd>{split < 0 ? spec : spec.slice(split + 1).trim()}</dd></div>; })}</dl> : <p>Thông số đang được cập nhật.</p>}
    {available && <label className="react-buy-quantity">Số lượng <input type="number" min="1" max={selected.stock} step="1" value={quantity} onChange={event => setQuantity(event.target.value === "" ? "" : Number(event.target.value))}/></label>}
    {available && !quantityValid && <p role="alert">Số lượng phải từ 1 đến {selected.stock}.</p>}
    <div className="react-detail-actions"><button type="button" className="button button--primary" disabled={!available || !quantityValid || !cart.cartReady || cart.cartBusy} onClick={() => cart.addToCart(selected.id, quantity)}>{cart.cartBusy ? "Đang xử lý…" : available ? "Thêm vào giỏ hàng →" : "Chưa thể mua sản phẩm"}</button>
    <button type="button" className="button button--outline" disabled={!cart.cartReady || cart.cartBusy} onClick={cart.openCart}>Xem giỏ hàng</button><Link className="text-link" to="/cart">Đến trang giỏ hàng</Link></div>
  </section>;
}
