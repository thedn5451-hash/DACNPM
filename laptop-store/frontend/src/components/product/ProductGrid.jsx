import ProductCard from "./ProductCard.jsx";
export default function ProductGrid({ products }) {
  return <div className="product-grid" aria-label="Danh sách sản phẩm">{products.map(product => <ProductCard key={product.id} product={product}/>)}</div>;
}
