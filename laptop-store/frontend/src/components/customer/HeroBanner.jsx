import { Link } from "react-router-dom";
import HeroLaptop from "./HeroLaptop.jsx";
export default function HeroBanner() {
  return <section className="hero page-width" id="home">
    <div className="hero-copy"><div className="eyebrow"><span className="eyebrow__dot"/>CỬA HÀNG LAPTOP DÀNH CHO BẠN</div><h1>Mở ra thế giới<br/>của <span>riêng bạn.</span></h1><p>Khám phá laptop, tìm kiếm và chọn cấu hình phù hợp với nhu cầu của bạn.</p><div className="hero-actions"><Link className="button button--primary" to="/laptops">Tìm laptop của bạn ↗</Link><Link className="text-link" to="/#categories">Khám phá danh mục →</Link></div></div>
    <HeroLaptop />
  </section>;
}
