
import {
  ArrowLeft,
  ShoppingCart,
  Laptop,
  Cpu,
  MemoryStick,
  HardDrive,
  Monitor,
  Gamepad2,
  Settings,
} from 'lucide-react'

const formatPrice = (price) =>
  price.toLocaleString('vi-VN') + 'đ'

const specFields = [
  {
    key: 'cpu',
    label: 'Bộ vi xử lý (CPU)',
    Icon: Cpu,
  },
  {
    key: 'ram',
    label: 'Bộ nhớ RAM',
    Icon: MemoryStick,
  },
  {
    key: 'ssd',
    label: 'Ổ cứng SSD',
    Icon: HardDrive,
  },
  {
    key: 'screen',
    label: 'Màn hình',
    Icon: Monitor,
  },
  {
    key: 'gpu',
    label: 'Card đồ họa (GPU)',
    Icon: Gamepad2,
  },
  {
    key: 'os',
    label: 'Hệ điều hành',
    Icon: Settings,
  },
]

export default function ProductDetail({
  product,
  onBack,
  onAddToCart,
}) {
  if (!product) return null

  const specs = product.specs || {}

  return (
    <section className="detail-page">
      <button
        type="button"
        className="detail-back"
        onClick={onBack}
      >
        <ArrowLeft size={18} />
        Quay lại danh sách
      </button>

      <div className="detail-layout">
        <div className="detail-image">
          {product.image ? (
            <img
              src={product.image}
              alt={product.name}
            />
          ) : (
            <Laptop size={150} />
          )}
        </div>

        <div className="detail-info">
          <span className="detail-brand">
            {product.brand}
          </span>

          <h1>{product.name}</h1>

          <p>
            Loại sản phẩm: {product.type}
          </p>

          <div className="detail-price">
            {formatPrice(product.price)}
          </div>

          <div className="detail-specs">
            <h3>Thông số kỹ thuật</h3>

            <div className="spec-table">
              {specFields.map(
                ({ key, label, Icon }) => (
                  <div
                    className="spec-row"
                    key={key}
                  >
                    <div className="spec-label">
                      <Icon size={17} />
                      <span>{label}</span>
                    </div>

                    <div className="spec-value">
                      {specs[key] ||
                        'Đang cập nhật'}
                    </div>
                  </div>
                )
              )}
            </div>
          </div>

          <button
            type="button"
            className="buy-button"
            onClick={() => onAddToCart(product)}
          >
            <ShoppingCart size={20} />
            Thêm vào giỏ hàng
          </button>
        </div>
      </div>
    </section>
  )
}
