import { useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import Header from "../components/customer/Header.jsx";
import Footer from "../components/customer/Footer.jsx";
import CartDrawer from "../components/cart/CartDrawer.jsx";
import CartNotice from "../components/cart/CartNotice.jsx";
import useCart from "../hooks/useCart.js";

export default function CustomerLayout() {
  const cart = useCart();
  const navigate = useNavigate();
  const { pathname, hash, key } = useLocation();
  const [drawerKey, setDrawerKey] = useState(null);
  const openCart = () => {
    setDrawerKey(key);
    if (cart.ready && !cart.busy) cart.refresh();
  };
  const closeCart = () => setDrawerKey(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" });
      else window.scrollTo({ top: 0, behavior: "auto" });
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname, hash]);
  return <>
    <Header cartCount={cart.totalQuantity} cartBusy={cart.busy} openCart={openCart}/>
    <main className="customer-main"><Outlet context={{ addToCart: cart.addToCart, cartBusy: cart.busy, cartReady: cart.ready, openCart, openOrders: () => navigate("/orders") }}/></main>
    <Footer/>
    <CartDrawer open={drawerKey === key} onClose={closeCart}/>
    {drawerKey !== key && <CartNotice/>}
  </>;
}
