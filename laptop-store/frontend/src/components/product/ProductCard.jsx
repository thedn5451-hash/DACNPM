import { Link, useLocation } from "react-router-dom";
import ProductImage from "../common/ProductImage.jsx";
import formatCurrency from "../../utils/formatCurrency.js";
import { canBuy } from "../../utils/catalog.js";

export default function ProductCard({ product, addToCart, cartBusy, cartReady }) {
  const location = useLocation();
  const catalogPath = location.pathname === "/" ? "/laptops" : location.pathname + location.search;
  const url = `/laptops/${encodeURIComponent(product.id)}`;
  const known = Number.isFinite(product.stock);
  return <article className="product-card">
    <Link to={url} state={{ catalogPath }} className="product-image-wrap" aria-label={`Xem ${product.name}`}><ProductImage src={product.images[0]} alt={product.name}/></Link>
    <Link to={url} state={{ catalogPath }} className="product-name">{product.name}</Link>
    <div className="product-card__body">
      {product.brand && <span className="product-brand">{product.brand}</span>}
      <div className="product-specs">{product.specs.slice(0, 3).map((spec, i) => <span key={i}>{spec}</span>)}</div>
      <div className="product-price-row"><div><div className="product-price">{formatCurrency(product.price)}</div>{Number.isFinite(product.originalPrice) && Number.isFinite(product.price) && product.originalPrice > product.price && <div className="product-old-price">{formatCurrency(product.originalPrice)}</div>}</div>
        {canBuy(product) && <button type="button" className="add-cart-button" disabled={!cartReady || cartBusy} onClick={() => addToCart(product.id)} aria-label={`Thêm ${product.name} vào giỏ hàng`}>+</button>}
      </div>
      <span className={`availability availability--${!known ? "unknown" : product.stock > 0 ? "available" : "out"}`}>{!known ? "Chưa có dữ liệu tồn kho" : product.stock > 0 ? `Còn hàng (${product.stock})` : "Hết hàng"}</span>
      {product.rating !== null && <div className="rating-line"><span aria-hidden="true">★</span><strong>{product.rating}</strong>{product.reviewCount !== null && ` (${product.reviewCount} đánh giá)`}</div>}
    </div>
  </article>;
}
