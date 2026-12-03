import { Link } from "react-router-dom";
import useCart from "../../hooks/useCart.js";
import Breadcrumb from "../../components/customer/Breadcrumb.jsx";
import CartContents from "../../components/cart/CartContents.jsx";
export default function Cart() {
  const cart = useCart();
  return <section className="react-commerce-page page-width"><Breadcrumb items={[{ label: "Giỏ hàng" }]}/><div className="react-commerce-heading"><div><span className="section-kicker">MUA SẮM</span><h1>Giỏ hàng ({cart.totalQuantity})</h1></div><Link className="text-link" to="/laptops">← Tiếp tục mua sắm</Link></div><CartContents cart={cart}/></section>;
}
