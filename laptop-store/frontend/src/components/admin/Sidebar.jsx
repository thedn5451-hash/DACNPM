import { Link, NavLink } from "react-router-dom";
import { visibleAdminPages } from "../../utils/admin.js";
export default function Sidebar({ user }) {
  return <aside className="admin-sidebar">
    <Link to="/" className="brand admin-brand" aria-label="LaptopStore – trang chủ"><span className="brand__mark" aria-hidden="true">L</span><span>LaptopStore.</span></Link>
    <nav className="admin-nav" aria-label="Điều hướng quản trị">
      {visibleAdminPages(user).map(page => <NavLink key={page.path} to={page.path} end={page.path === "/admin"} title={page.title} aria-label={page.title} className={({ isActive }) => `admin-nav__item${isActive ? " is-active" : ""}`}><b aria-hidden="true">{page.icon}</b><span>{page.title}</span></NavLink>)}
    </nav>
  </aside>;
}
