import { useState, useEffect } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import useAuth from "../../hooks/useAuth.js";
import SearchBar from "./SearchBar.jsx";

export default function Header({ openCart, cartCount, cartBusy }) {
  const auth = useAuth();
  const profile = auth.user;
  const accountUrl = auth.isAuthenticated ? "/profile" : "/login";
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
        <Link className="main-nav__link mobile-account-link" to={accountUrl} onClick={close}>Tài khoản</Link>
      </nav>
      <div className="header-actions">
        <SearchBar key={`${location.pathname}:${query}`} query={query} />
        <Link to={accountUrl} className={`icon-button account-button${profile ? " is-signed-in" : ""}`} aria-label={profile ? `Tài khoản ${profile.username || ""}` : "Tài khoản"}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/></svg></Link>
        <button type="button" className="icon-button cart-button" aria-label={`Giỏ hàng, ${cartCount} sản phẩm`} disabled={cartBusy} onClick={openCart}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.2 11.1a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 1.9-1.4L22 8H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></svg><span className="cart-count">{cartCount}</span></button>
        <button type="button" className="mobile-menu-button" aria-label={menuOpen ? "Đóng menu" : "Mở menu"} aria-controls="customer-nav" aria-expanded={menuOpen} onClick={() => setMenuOpen(v => !v)}><span/><span/><span/></button>
      </div>
    </header>
  </>;
}
