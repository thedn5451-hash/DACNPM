import { Link } from "react-router-dom";

export default function Breadcrumb({ items = [] }) {
  return <nav className="breadcrumbs react-breadcrumb" aria-label="Đường dẫn">
    <Link to="/">Trang chủ</Link>
    {items.map((item, index) => <span key={`${item.label}-${index}`}><span aria-hidden="true"> / </span>{item.to ? <Link to={item.to}>{item.label}</Link> : <span aria-current="page">{item.label}</span>}</span>)}
  </nav>;
}
