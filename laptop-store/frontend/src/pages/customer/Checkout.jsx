import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import useAuth from "../../hooks/useAuth.js";
import useCart from "../../hooks/useCart.js";
import Breadcrumb from "../../components/customer/Breadcrumb.jsx";
import CartSummary from "../../components/cart/CartSummary.jsx";
import ErrorMessage from "../../components/common/ErrorMessage.jsx";
import LoadingSkeleton from "../../components/common/LoadingSkeleton.jsx";
import { quoteOrder } from "../../services/orderService.js";
import { getApiErrorMessage } from "../../services/api.js";
import { session } from "../../services/session.js";
import { checkoutPayload } from "../../utils/orders.js";
export default function Checkout() {
  const cart = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const lock = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const [fields, setFields] = useState({ receiver_name: [user?.last_name, user?.first_name].filter(Boolean).join(" "), phone: "", address: "", note: "" });
  const [validation, setValidation] = useState("");
  const [method,setMethod] = useState("COD");
  const [coupon,setCoupon] = useState("");
  const [quote,setQuote] = useState(null);
  const [quoting,setQuoting] = useState(false);
  const quoteLock = useRef(false);
  const attempt = useRef(null);
  async function applyCoupon() {
    if (quoteLock.current || lock.current) return;
    quoteLock.current = true;setQuoting(true);setValidation("");setQuote(null);
    const epoch = session.read().epoch;
    try {
      const result = await quoteOrder(coupon.trim().toUpperCase(), {authEpoch:epoch});
      if(mounted.current && session.read().epoch===epoch) setQuote(result);
    } catch(error) { if(mounted.current && session.read().epoch===epoch) setValidation(getApiErrorMessage(error)); }
    finally { quoteLock.current=false;if(mounted.current)setQuoting(false); }
  }
  const quoteValid = !coupon.trim() || (quote && quote.coupon_code===coupon.trim().toUpperCase() && quote.subtotal===cart.totalAmount);
  const change = event => setFields(prev => ({ ...prev, [event.target.name]: event.target.value }));
  async function submit(event) {
    event.preventDefault();
    if (!cart.canCheckout || lock.current || quoting || !quoteValid) return;
    setValidation("");
    let data;
    try {
      const payload=checkoutPayload({...fields,payment_method:method,...(coupon.trim()?{coupon_code:coupon,expected_total:quote.total_amount}:{expected_total:cart.totalAmount})});
      const hash=JSON.stringify([payload,cart.items.map(i=>[i.product.id,i.quantity,i.product.price])]);
      if(attempt.current?.hash!==hash) attempt.current={hash,key:crypto.randomUUID()};
      data={...payload,checkout_key:attempt.current.key};
    }
    catch (error) { setValidation(error.message); return; }
    lock.current = true;
    try {
      const id = await cart.placeOrder(data);
      if (id && mounted.current) navigate(method === "PAYOS" ? `/orders/${encodeURIComponent(id)}` : "/orders", { replace: true, state: { placedOrderId: id } });
    } finally { lock.current = false; }
  }
  return <section className="react-commerce-page page-width"><Breadcrumb items={[{ label: "Giỏ hàng", to: "/cart" }, { label: "Đặt hàng" }]}/><div className="react-commerce-heading"><div><span className="section-kicker">THÔNG TIN GIAO HÀNG</span><h1>Đặt hàng</h1></div><Link className="text-link" to="/cart">← Về giỏ hàng</Link></div>
    {cart.loading && <LoadingSkeleton message="Đang xác minh giỏ hàng…"/>}
    {cart.error && <ErrorMessage title="Chưa xác minh được giỏ hàng" message={cart.error} onRetry={cart.busy ? undefined : cart.refresh}/>}
    {cart.guestCount > 0 && <div className="react-cart-alert">Bạn vẫn còn giỏ tạm chưa gộp. <Link to="/cart">Về giỏ hàng để xử lý</Link>.</div>}
    {cart.checkoutUncertain && <div className="react-cart-alert" role="alert"><strong>Chưa xác nhận được kết quả lần đặt hàng trước.</strong><p>Không gửi lại ngay. Hãy kiểm tra lịch sử và giỏ tài khoản trước.</p><Link to="/orders">Mở lịch sử đơn</Link><button type="button" disabled={cart.busy} className="button button--outline" onClick={cart.acknowledgeUncertain}>Tôi đã kiểm tra, tải lại giỏ</button></div>}
    {cart.verified && !cart.items.length && <div className="react-cart-empty"><p>Giỏ hàng không có sản phẩm để đặt.</p><Link to="/laptops" className="button button--primary">Chọn laptop</Link></div>}
    <div className="react-cart-grid"><form className="react-checkout-form" onSubmit={submit}><h2>Thông tin người nhận</h2><fieldset disabled={cart.busy || quoting}><label htmlFor="checkout-name">Họ tên người nhận</label><input id="checkout-name" name="receiver_name" maxLength={200} autoComplete="name" required value={fields.receiver_name} onChange={change}/><label htmlFor="checkout-phone">Số điện thoại</label><input id="checkout-phone" name="phone" maxLength={30} type="tel" autoComplete="tel" required value={fields.phone} onChange={change}/><label htmlFor="checkout-address">Địa chỉ nhận hàng</label><textarea id="checkout-address" name="address" maxLength={500} autoComplete="street-address" rows={3} required value={fields.address} onChange={change}/><label htmlFor="checkout-note">Ghi chú (không bắt buộc)</label><textarea id="checkout-note" name="note" maxLength={2000} rows={2} value={fields.note} onChange={change}/><div className="react-payment"><strong>Phương thức thanh toán</strong><label><input type="radio" name="payment" checked={method==="COD"} onChange={()=>setMethod("COD")}/> Thanh toán khi nhận hàng (COD)</label><label><input type="radio" name="payment" checked={method==="PAYOS"} onChange={()=>setMethod("PAYOS")}/> PayOS – chuyển khoản trực tuyến</label><small>Đơn PayOS được tạo trước, sau đó mở liên kết thanh toán trong chi tiết đơn.</small></div><label htmlFor="coupon-code">Mã giảm giá</label><input id="coupon-code" maxLength={40} value={coupon} onChange={e=>{setCoupon(e.target.value);setQuote(null);}}/><button type="button" className="button button--outline" disabled={!cart.canCheckout || quoting} onClick={applyCoupon}>{quoting?"Đang kiểm tra…":"Kiểm tra mã"}</button>{coupon.trim() && !quoteValid && <small>Kiểm tra mã trước khi xác nhận.</small>}</fieldset>
    {validation && <p role="alert" className="react-cart-warning">{validation}</p>}
    {cart.notice?.type === "error" && <p role="alert" className="react-cart-warning">{cart.notice.text}</p>}
    <button className="button button--primary" type="submit" disabled={!cart.canCheckout || cart.mode !== "account" || quoting || !quoteValid}>{cart.busy ? "Đang kiểm tra…" : "Xác nhận đặt hàng →"}</button></form><CartSummary cart={cart} checkout quote={quoteValid && coupon.trim()?quote:null}/></div>
  </section>;
}
