import { useCallback, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import Breadcrumb from "../../components/customer/Breadcrumb.jsx";
import LoadingSkeleton from "../../components/common/LoadingSkeleton.jsx";
import ErrorMessage from "../../components/common/ErrorMessage.jsx";
import OrderStatus from "../../components/order/OrderStatus.jsx";
import useOrderRequest from "../../hooks/useOrderRequest.js";
import { getOrders } from "../../services/orderService.js";
import { formatDate, paymentLabel } from "../../utils/orders.js";
import formatCurrency from "../../utils/formatCurrency.js";
export default function OrderHistory() {
  const [page, setPage] = useState(1);
  const { state } = useLocation();
  const load = useCallback(options => getOrders({ page, ...options }), [page]);
  const { data, loading, error, retry } = useOrderRequest(load, page);
  return <section className="react-commerce-page page-width"><Breadcrumb items={[{ label: "Hồ sơ", to: "/profile" }, { label: "Lịch sử đơn hàng" }]}/><div className="react-commerce-heading"><div><span className="section-kicker">TÀI KHOẢN</span><h1>Lịch sử đơn hàng</h1></div><Link to="/laptops" className="text-link">Tiếp tục mua sắm →</Link></div>
    {state?.placedOrderId && <div className="react-order-success" role="status">Đã gửi đơn #{state.placedOrderId}. <Link to={`/orders/${encodeURIComponent(state.placedOrderId)}`}>Xem chi tiết</Link></div>}
    {loading && <LoadingSkeleton message="Đang tải đơn hàng…"/>}{error && <ErrorMessage title="Không tải được lịch sử đơn hàng" message={error} onRetry={retry}/>}
    {data && !data.items.length && <div className="react-cart-empty"><h2>Chưa có đơn hàng ở trang này</h2><Link to="/laptops">Xem laptop</Link></div>}
    {data && <><div className="react-orders-list">{data.items.map(order => <Link className="react-order-row" key={order.id} to={`/orders/${encodeURIComponent(order.id)}`}><div><strong>Đơn #{order.id}</strong><small>{formatDate(order.createdAt)}</small></div><div><OrderStatus status={order.status}/><small>{paymentLabel(order.paymentStatus)}</small></div><strong>{formatCurrency(order.total)}</strong><span>Chi tiết →</span></Link>)}</div>{(page > 1 || data.hasMore) && <div className="react-order-pagination"><button className="button button--outline" disabled={page === 1} onClick={() => setPage(n => n - 1)}>Trang trước</button><span>Trang {page}</span><button className="button button--outline" disabled={!data.hasMore} onClick={() => setPage(n => n + 1)}>Trang sau</button></div>}</>}
  </section>;
}
