import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Header from "../components/customer/Header.jsx";
import Footer from "../components/customer/Footer.jsx";
export default function CustomerLayout() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" });
      else window.scrollTo({ top: 0, behavior: "auto" });
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname, hash]);
  return <><Header/><main className="customer-main"><Outlet/></main><Footer/></>;
}
