import { Link, useOutletContext } from "react-router-dom";
import HeroBanner from "../../components/customer/HeroBanner.jsx";
import CategoryLinks from "../../components/customer/CategoryLinks.jsx";
import CatalogPage from "./CatalogPage.jsx";
const benefits = [["⌕", "Tìm kiếm laptop", "Theo từ khóa bạn nhập", "peach"], ["⌑", "Lọc sản phẩm", "Theo dữ liệu hệ thống", "mint"], ["▤", "Xem thông tin", "Chi tiết theo sản phẩm", "lilac"], ["↗", "Thao tác thuận tiện", "Trên máy tính và điện thoại", "yellow"]];
export default function Home() {
  const cart = useOutletContext();
  return <><CatalogPage cart={cart} home>{data => <><HeroBanner/><section id="why-us" className="benefit-strip page-width" aria-label="Lợi ích khi mua hàng">{benefits.map(([icon, title, text, color]) => <div className="benefit" key={title}><span className={`benefit-icon benefit-icon--${color}`} aria-hidden="true">{icon}</span><div><strong>{title}</strong><span>{text}</span></div></div>)}</section><CategoryLinks {...data}/></>}</CatalogPage><section className="catalog-callout page-width"><div><span className="section-kicker">LAPTOPSTORE</span><h2>Tìm chiếc laptop dành cho bạn.</h2></div><Link className="button button--primary" to="/laptops">Xem tất cả laptop →</Link></section></>;
}
