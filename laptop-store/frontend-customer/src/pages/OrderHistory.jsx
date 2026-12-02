
import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  CalendarDays,
  CreditCard,
  Package,
  ShoppingBag,
  Truck,
} from 'lucide-react'
import { getMyOrders } from '../services/api'
import './OrderHistory.css'

const money = (value) =>
  Number(value || 0).toLocaleString('vi-VN') + 'đ'

const statusLabels = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  shipping: 'Đang giao hàng',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
}

function OrderHistory({ onBack }) {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    getMyOrders()
      .then(({ data }) => {
        if (!active) return

        setOrders(
          Array.isArray(data)
            ? data
            : data.results || []
        )
      })
      .catch((err) => {
        if (!active) return

        setError(
          err.response?.data?.detail ||
          'Không thể tải lịch sử đơn hàng.'
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  return (
    <div className="order-history-page">
      <button
        type="button"
        className="order-history-back"
        onClick={onBack}
      >
        <ArrowLeft size={19} />
        Quay lại trang chủ
      </button>

      <div className="order-history-heading">
        <ShoppingBag size={30} />
        <div>
          <h1>Đơn hàng của tôi</h1>
          <p>Theo dõi các đơn hàng đã đặt tại LaptopStore.</p>
        </div>
      </div>

      {loading ? (
        <div className="order-history-empty">
          <Package size={48} />
          <h3>Đang tải đơn hàng...</h3>
        </div>
      ) : error ? (
        <div className="order-history-empty">
          <Package size={48} />
          <h3>Không thể tải đơn hàng</h3>
          <p>{error}</p>
        </div>
      ) : orders.length === 0 ? (
        <div className="order-history-empty">
          <Package size={48} />
          <h3>Bạn chưa có đơn hàng nào</h3>
          <p>Hãy chọn một chiếc laptop phù hợp nhé!</p>
          <button type="button" onClick={onBack}>
            Khám phá sản phẩm
          </button>
        </div>
      ) : (
        <div className="order-history-list">
          {orders.map((order) => (
            <article
              className="order-history-card"
              key={order.id}
            >
              <div className="order-history-card-top">
                <div>
                  <h2>Đơn hàng #{order.id}</h2>
                  <span className="order-history-date">
                    <CalendarDays size={16} />
                    {new Date(order.created_at).toLocaleString('vi-VN')}
                  </span>
                </div>

                <span className={`order-status order-status-${order.status}`}>
                  {statusLabels[order.status] || order.status}
                </span>
              </div>

              <div className="order-history-items">
                {(order.items || []).map((item) => (
                  <div
                    className="order-history-item"
                    key={item.id}
                  >
                    <div className="order-history-item-icon">
                      <Package size={25} />
                    </div>

                    <div className="order-history-item-name">
                      <strong>{item.product_name}</strong>
                      <span>Số lượng: {item.quantity}</span>
                    </div>

                    <strong>
                      {money(Number(item.unit_price) * item.quantity)}
                    </strong>
                  </div>
                ))}
              </div>

              <div className="order-history-details">
                <span>
                  <CreditCard size={17} />
                  {order.payment_method === 'cod'
                    ? 'Thanh toán COD'
                    : 'Chuyển khoản QR'}
                </span>

                <span>
                  <Truck size={17} />
                  {order.address}
                </span>
              </div>

              <div className="order-history-total">
                <span>Tổng tiền</span>
                <strong>{money(order.total_amount)}</strong>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

export default OrderHistory
