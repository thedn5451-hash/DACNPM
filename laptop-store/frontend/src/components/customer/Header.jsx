import { useState, useEffect } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import SearchBar from "./SearchBar.jsx";

export default function Header() {
  const location = useLocation();
  const query = new URLSearchParams(location.search).get("q") || "";
  const [menuOpen, setMenuOpen] = useState(false);
  const close = () => setMenuOpen(false);
  useEffect(() => {
    if (!menuOpen) return;
    const escape = e => { if (e.key === "Escape") setMenuOpen(false); };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [menuOpen]);
  return <>
    <div className="announcement"><span className="announcement__sparkle" aria-hidden="true">✦</span>LaptopStore · Tìm laptop phù hợp với nhu cầu của bạn</div>
    <header className="site-header">
      <Link className="brand" to="/" onClick={close} aria-label="LaptopStore – trang chủ"><span className="brand__mark" aria-hidden="true">L</span><span>LaptopStore<span className="brand__period">.</span></span></Link>
      <nav className={`main-nav${menuOpen ? " is-open" : ""}`} id="customer-nav" aria-label="Điều hướng chính">
        <NavLink end to="/" onClick={close} className={({isActive}) => `main-nav__link${isActive ? " main-nav__link--active" : ""}`}>Trang chủ</NavLink>
        <NavLink to="/laptops" onClick={close} className={({isActive}) => `main-nav__link${isActive || location.pathname === "/search" ? " main-nav__link--active" : ""}`}>Laptop</NavLink>
        <Link className="main-nav__link" to="/#categories" onClick={close}>Danh mục</Link>
        <Link className="main-nav__link" to="/#why-us" onClick={close}>Về LaptopStore</Link>
      </nav>
      <div className="header-actions">
        <SearchBar key={`${location.pathname}:${query}`} query={query} />
        <button type="button" className="mobile-menu-button" aria-label={menuOpen ? "Đóng menu" : "Mở menu"} aria-controls="customer-nav" aria-expanded={menuOpen} onClick={() => setMenuOpen(v => !v)}><span/><span/><span/></button>
      </div>
    </header>
  </>;
}
