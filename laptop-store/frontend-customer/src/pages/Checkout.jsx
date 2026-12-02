
import { useState } from 'react'
import {
  ArrowLeft,
  CreditCard,
  MapPin,
  Phone,
  ShoppingBag,
  UserRound,
  QrCode,
} from 'lucide-react'

import { checkoutOrder } from '../services/api'
import './Checkout.css'

const money = (value) =>
  Number(value || 0).toLocaleString('vi-VN') + 'đ'

function Checkout({ cart, onBack, onSuccess }) {
  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    address: '',
    note: '',
  })

  const [paymentMethod, setPaymentMethod] = useState('cod')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const total = cart.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0
  )

  const handleChange = (event) => {
    const { name, value } = event.target

    setForm((current) => ({
      ...current,
      [name]: value,
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (loading) return

    setLoading(true)
    setError('')

    try {
      const { data } = await checkoutOrder({
        ...form,
        payment_method: paymentMethod,
      })

      onSuccess({
        ...data.order,
        payment: data.payment || null,
      })
    } catch (err) {
      const responseData = err.response?.data

      const message =
        responseData?.detail ||
        responseData?.payment_method?.[0] ||
        responseData?.full_name?.[0] ||
        responseData?.phone?.[0] ||
        responseData?.address?.[0] ||
        'Không thể đặt hàng. Vui lòng thử lại.'

      setError(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="checkout-page">
      <button
        type="button"
        className="checkout-back"
        onClick={onBack}
      >
        <ArrowLeft size={19} />
        Quay lại giỏ hàng
      </button>

      <div className="checkout-heading">
        <ShoppingBag size={30} />

        <div>
          <h1>Thanh toán đơn hàng</h1>
          <p>Hoàn tất thông tin để đặt hàng tại LaptopStore.</p>
        </div>
      </div>

      <div className="checkout-layout">
        <form
          className="checkout-form"
          onSubmit={handleSubmit}
        >
          <h2>Thông tin giao hàng</h2>

          <label htmlFor="checkout-name">
            <UserRound size={18} />
            Họ và tên
          </label>

          <input
            id="checkout-name"
            name="full_name"
            value={form.full_name}
            onChange={handleChange}
            placeholder="Nhập họ tên người nhận"
            required
            minLength={2}
            maxLength={150}
          />

          <label htmlFor="checkout-phone">
            <Phone size={18} />
            Số điện thoại
          </label>

          <input
            id="checkout-phone"
            name="phone"
            type="tel"
            value={form.phone}
            onChange={handleChange}
            placeholder="Nhập số điện thoại"
            required
            pattern="[0-9]{10,11}"
            maxLength={11}
          />

          <label htmlFor="checkout-address">
            <MapPin size={18} />
            Địa chỉ giao hàng
          </label>

          <textarea
            id="checkout-address"
            name="address"
            value={form.address}
            onChange={handleChange}
            placeholder="Số nhà, đường, phường/xã, tỉnh/thành phố"
            required
            minLength={5}
            rows={3}
          />

          <label htmlFor="checkout-note">
            Ghi chú đơn hàng
          </label>

          <textarea
            id="checkout-note"
            name="note"
            value={form.note}
            onChange={handleChange}
            placeholder="Ghi chú thêm nếu có"
            rows={3}
          />

          <h2>Phương thức thanh toán</h2>

          <div
            className="checkout-payment"
            style={{
              cursor: 'pointer',
              border:
                paymentMethod === 'cod'
                  ? '2px solid #2563eb'
                  : '1px solid #dbe3ef',
              marginBottom: 12,
            }}
            onClick={() => setPaymentMethod('cod')}
          >
            <CreditCard size={23} />

            <div style={{ flex: 1 }}>
              <strong>Thanh toán khi nhận hàng (COD)</strong>
              <p>Thanh toán sau khi nhận laptop.</p>
            </div>

            <input
              type="radio"
              name="payment_method"
              value="cod"
              checked={paymentMethod === 'cod'}
              onChange={() => setPaymentMethod('cod')}
              aria-label="Thanh toán COD"
            />
          </div>

          <div
            className="checkout-payment"
            style={{
              cursor: 'pointer',
              border:
                paymentMethod === 'qr'
                  ? '2px solid #2563eb'
                  : '1px solid #dbe3ef',
              marginBottom: 16,
            }}
            onClick={() => setPaymentMethod('qr')}
          >
            <QrCode size={23} />

            <div style={{ flex: 1 }}>
              <strong>Chuyển khoản VietQR - MB Bank</strong>
              <p>Quét QR bằng ứng dụng ngân hàng.</p>
            </div>

            <input
              type="radio"
              name="payment_method"
              value="qr"
              checked={paymentMethod === 'qr'}
              onChange={() => setPaymentMethod('qr')}
              aria-label="Thanh toán VietQR"
            />
          </div>

          {paymentMethod === 'qr' && (
            <p style={{ color: '#475569', fontSize: 14 }}>
              Mã QR và số tiền chuyển khoản sẽ xuất hiện
              sau khi tạo đơn hàng. Cửa hàng sẽ xác nhận
              thanh toán sau khi kiểm tra giao dịch.
            </p>
          )}

          {error && (
            <p className="checkout-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="checkout-submit"
            disabled={loading || cart.length === 0}
          >
            {loading
              ? 'Đang xử lý...'
              : paymentMethod === 'qr'
                ? 'Tạo đơn hàng và mã QR'
                : 'Xác nhận đặt hàng COD'}
          </button>
        </form>

        <div className="checkout-summary">
          <h2>Đơn hàng của bạn</h2>

          {cart.map((item) => (
            <div
              className="checkout-product"
              key={item.id}
            >
              {item.image && (
                <img src={item.image} alt={item.name} />
              )}

              <div>
                <strong>{item.name}</strong>
                <p>Số lượng: {item.quantity}</p>

                <span>
                  {money(
                    Number(item.price) * item.quantity
                  )}
                </span>
              </div>
            </div>
          ))}

          <div className="checkout-total">
            <span>Tạm tính</span>
            <strong>{money(total)}</strong>
          </div>

          <p className="checkout-shipping">
            Phí vận chuyển sẽ được thông báo khi xác nhận đơn.
          </p>
        </div>
      </div>
    </div>
  )
}

export default Checkout
