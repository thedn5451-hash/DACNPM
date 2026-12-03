import PaymentPanel from "../../components/order/PaymentPanel.jsx";
import { useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import Breadcrumb from "../../components/customer/Breadcrumb.jsx";
import LoadingSkeleton from "../../components/common/LoadingSkeleton.jsx";
import ErrorMessage from "../../components/common/ErrorMessage.jsx";
import OrderStatus from "../../components/order/OrderStatus.jsx";
import useOrderRequest from "../../hooks/useOrderRequest.js";
import { getOrderDetail } from "../../services/orderService.js";
import { formatDate, paymentLabel, methodLabel } from "../../utils/orders.js";
import formatCurrency from "../../utils/formatCurrency.js";
export default function OrderDetail() {
  const { id } = useParams();
  const load = useCallback(options => getOrderDetail(id, options), [id]);
  const { data: order, loading, error, retry } = useOrderRequest(load, id);
  return <section className="react-commerce-page page-width"><Breadcrumb items={[{ label: "Đơn hàng", to: "/orders" }, { label: `Đơn #${id}` }]}/><div className="react-commerce-heading"><div><span className="section-kicker">CHI TIẾT ĐƠN HÀNG</span><h1>Đơn #{id}</h1></div><Link to="/orders" className="text-link">← Lịch sử đơn hàng</Link></div>
    {loading && <LoadingSkeleton message="Đang tải chi tiết đơn…"/>}{error && <ErrorMessage title="Không xem được đơn hàng" message={error} onRetry={retry}/>}
    {order && <><div className="react-order-meta"><article><h2>Thông tin giao hàng</h2><dl><dt>Người nhận</dt><dd>{order.receiverName || "Chưa có dữ liệu"}</dd><dt>Điện thoại</dt><dd>{order.phone || "Chưa có dữ liệu"}</dd><dt>Địa chỉ</dt><dd>{order.address || "Chưa có dữ liệu"}</dd><dt>Ghi chú</dt><dd>{order.note || "Không có"}</dd></dl></article><article><h2>Trạng thái đơn</h2><OrderStatus status={order.status}/><dl><dt>Thời gian</dt><dd>{formatDate(order.createdAt)}</dd><dt>Phương thức</dt><dd>{methodLabel(order.paymentMethod)}</dd><dt>Thanh toán</dt><dd>{paymentLabel(order.paymentStatus)}</dd></dl></article></div>
    {order.paymentMethod==="PAYOS" && order.paymentStatus!=="paid" && order.status!=="cancelled" && <PaymentPanel key={order.id} id={order.id} onRefresh={retry}/>}<article className="react-order-items"><h2>Sản phẩm đã mua</h2><p>Tên và đơn giá tại thời điểm đặt hàng.</p><div className="react-order-table-wrap"><table><thead><tr><th>Sản phẩm</th><th>Số lượng</th><th>Đơn giá</th><th>Thành tiền</th></tr></thead><tbody>{order.items.map((item,i) => <tr key={i}><td>{item.name}</td><td>{item.quantity}</td><td>{formatCurrency(item.unitPrice)}</td><td>{item.lineTotal === null ? "—" : formatCurrency(item.lineTotal)}</td></tr>)}</tbody></table></div>{order.discount>0 && <div className="react-summary-line"><span>Giảm giá ({order.couponCode})</span><strong>−{formatCurrency(order.discount)}</strong></div>}<div className="react-summary-line react-summary-total"><span>Tổng tiền đơn hàng</span><strong>{formatCurrency(order.total)}</strong></div></article></>}
  </section>;
}
