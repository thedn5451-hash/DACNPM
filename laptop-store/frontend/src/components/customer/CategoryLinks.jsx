import { Link } from "react-router-dom";
import { fieldName, normalizeOptions } from "../../utils/catalog.js";
export default function CategoryLinks({ facets, filterFields, loading }) {
  const field = filterFields.map(fieldName).find(name => name.toLowerCase().startsWith("categor"));
  const options = field ? normalizeOptions(facets[field] || facets.category || facets.categories) : [];
  return <section className="category-section page-width" id="categories"><div className="section-heading"><div><span className="section-kicker">DANH MỤC</span><h2>Tìm theo <span>nhu cầu.</span></h2></div><Link className="text-link" to="/laptops">Xem tất cả laptop ↗</Link></div>
    <div className="category-grid">{options.slice(0, 3).map((option, index) => <Link key={option.value} className={`category-card category-card--${["study", "work", "gaming"][index]}`} to={`/laptops?${new URLSearchParams({ [field]: option.value })}`}><span className="category-card__label">DANH MỤC</span><strong>{option.label}</strong><span className="category-card__cta">Xem sản phẩm ↗</span></Link>)}{!options.length && <p>{loading ? "Đang tải danh mục…" : "Danh mục sẽ hiển thị khi API cung cấp dữ liệu."}</p>}</div>
  </section>;
}
