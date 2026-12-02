import Profile from './pages/Profile'
import AuthModal from './components/AuthModal'
import {
  getProfile,
  getCart,
  addCartItem,
  updateCartItem,
  deleteCartItem,
  getProducts,
} from './services/api'

import './components/AuthModal.css'

import { useEffect, useMemo, useState } from 'react'

import {
  Laptop,
  Search,
  ShoppingCart,
  UserRound,
  ChevronRight,
  ChevronLeft,
  Menu,
  ShieldCheck,
  Truck,
  Headphones,
  CreditCard,
  ArrowRight,
  X,
  Sparkles,
  Zap,
  CheckCircle2,
  Minus,
  Plus,
  Trash2,
  SlidersHorizontal,
  Star,
   ShoppingBag,
  Monitor,
  Gamepad2,
  BriefcaseBusiness,
  Heart,
  Eye,
} from 'lucide-react'

import ProductDetail from './pages/ProductDetail'
import Checkout from './pages/Checkout'
import OrderHistory from './pages/OrderHistory'
import HeroLaptop from './components/HeroLaptop'
import './App.css'

// Định dạng tiền Việt Nam
const money = (value) =>
  Number(value || 0).toLocaleString('vi-VN') + 'đ'

// Danh sách thương hiệu
const brands = [
  'Tất cả',
  'ASUS',
  'Acer',
  'Dell',
  'HP',
  'Lenovo',
  'MSI',
  'Apple',
]

// Danh mục laptop
const categories = [
  'Tất cả',
  'Gaming',
  'Văn phòng',
  'Mỏng nhẹ',
]

// Bộ lọc giá
const priceOptions = [
  { value: 'all', label: 'Tất cả mức giá' },
  { value: 'under20', label: 'Dưới 20 triệu' },
  { value: '20to30', label: '20 - 30 triệu' },
  { value: 'over30', label: 'Trên 30 triệu' },
]

// Banner trang chủ
const slides = [
  {
    title: 'Nâng tầm trải nghiệm\ncùng chiếc laptop mới',
    subtitle: 'CÔNG NGHỆ CHO MỌI NGƯỜI',
    description:
      'Khám phá những mẫu laptop phù hợp cho học tập, làm việc và giải trí.',
    button: 'Khám phá sản phẩm',
    category: 'Tất cả',
    theme: 'blue',
  },
  {
    title: 'Gaming mạnh mẽ\nBứt phá mọi giới hạn',
    subtitle: 'DÀNH CHO GAME THỦ',
    description:
      'Hiệu năng ấn tượng, thiết kế cá tính và trải nghiệm mượt mà.',
    button: 'Xem laptop Gaming',
    category: 'Gaming',
    theme: 'purple',
  },
  {
    title: 'Làm việc thông minh\nỞ bất cứ nơi đâu',
    subtitle: 'LAPTOP VĂN PHÒNG',
    description:
      'Những chiếc laptop linh hoạt, đồng hành cùng công việc mỗi ngày.',
    button: 'Xem laptop Văn phòng',
    category: 'Văn phòng',
    theme: 'cyan',
  },
]

// Đọc dữ liệu đã lưu trên trình duyệt
function readSavedArray(key) {
  try {
    const saved = JSON.parse(
      localStorage.getItem(key) || '[]'
    )

    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

// Ghép dữ liệu giỏ hàng Django với thông tin sản phẩm
function enrichCart(items, products) {
  return items.flatMap((item) => {
    const product = products.find(
      (p) => Number(p.id) === Number(item.product_id)
    )

    if (!product) return []

    return [{
      ...product,
      cartItemId: item.id,
      quantity: item.quantity,
    }]
  })
}

function App() {
  // ============================
  // 1. QUẢN LÝ SẢN PHẨM
  // ============================
const [showOrderHistory, setShowOrderHistory] = useState(false)
const [showProfile, setShowProfile] = useState(false)
  const [products, setProducts] = useState([])
  const [productsLoading, setProductsLoading] = useState(true)
  const [productsError, setProductsError] = useState('')

  // Lấy sản phẩm từ MySQL thông qua Django API
  useEffect(() => {
    let active = true

    getProducts()
      .then(({ data }) => {
        if (!active) return

        const rows = Array.isArray(data)
          ? data
          : data.results || []

        const formattedProducts = rows.map((item) => ({
          ...item,
          id: Number(item.id),
          price: Number(item.price),
          stock: Number(item.stock ?? 0),
          specs: item.specs || {},
        }))

        setProducts(formattedProducts)
        setProductsError('')
      })
      .catch((error) => {
        console.error('Lỗi tải sản phẩm:', error)

        if (active) {
          setProductsError(
            'Không tải được sản phẩm từ Django. Kiểm tra backend tại cổng 8000.'
          )
        }
      })
      .finally(() => {
        if (active) {
          setProductsLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  // ============================
  // 2. ĐĂNG NHẬP / ĐĂNG XUẤT
  // ============================

  const [showAuth, setShowAuth] = useState(false)
  const [currentUser, setCurrentUser] = useState(null)
  const [toast, setToast] = useState('')

  const handleLoginSuccess = (profile) => {
    setCurrentUser(profile)
    setShowAuth(false)
    setToast('Đăng nhập thành công!')
  }

  const handleLogout = () => {
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')

    setCurrentUser(null)
    setCart(readSavedArray('laptopstore-cart'))
    setToast('Đã đăng xuất!')
  }

  // Khôi phục tài khoản sau khi tải lại trang
  useEffect(() => {
    if (!localStorage.getItem('access_token')) return

    let active = true

    getProfile()
      .then(({ data }) => {
        if (active) {
          setCurrentUser(data)
        }
      })
      .catch(() => {
        if (active) {
          localStorage.removeItem('access_token')
          localStorage.removeItem('refresh_token')
          setCurrentUser(null)
        }
      })

    return () => {
      active = false
    }
  }, [])

  // ============================
  // 3. TÌM KIẾM VÀ BỘ LỌC
  // ============================

  const [search, setSearch] = useState('')
  const [selectedBrand, setSelectedBrand] = useState('Tất cả')
  const [selectedCategory, setSelectedCategory] = useState('Tất cả')
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [sort, setSort] = useState('default')
  const [priceRange, setPriceRange] = useState('all')
  const [slideIndex, setSlideIndex] = useState(0)

  // ============================
  // 4. GIỎ HÀNG VÀ YÊU THÍCH
  // ============================

  const [showCart, setShowCart] = useState(false)
  const [showCheckout, setShowCheckout] = useState(false)
const [completedOrder, setCompletedOrder] = useState(null)
  const [mobileMenu, setMobileMenu] = useState(false)

  const [cart, setCart] = useState(() =>
    readSavedArray('laptopstore-cart')
  )

  const [favorites, setFavorites] = useState(() =>
    readSavedArray('laptopstore-favorites')
  )

  // Giỏ khách lưu trên trình duyệt.
  // Giỏ người đăng nhập lấy từ Django/MySQL.
  useEffect(() => {
    if (!currentUser) {
      setCart(readSavedArray('laptopstore-cart'))
      return
    }

    let active = true

    setCart([])

    getCart()
      .then(({ data }) => {
        if (active) {
          setCart(enrichCart(data.items || [], products))
        }
      })
      .catch(() => {
        if (active) {
          setToast('Không tải được giỏ hàng từ Django. Hãy thử lại.')
        }
      })

    return () => {
      active = false
    }
  }, [currentUser, products])

  // Lưu giỏ hàng khi chưa đăng nhập
  useEffect(() => {
    if (!currentUser) {
      localStorage.setItem(
        'laptopstore-cart',
        JSON.stringify(cart)
      )
    }
  }, [cart, currentUser])

  // Lưu danh sách yêu thích
  useEffect(() => {
    localStorage.setItem(
      'laptopstore-favorites',
      JSON.stringify(favorites)
    )
  }, [favorites])
  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIndex((current) => (current + 1) % slides.length)
    }, 5000)

    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!toast) return

    const timer = setTimeout(() => {
      setToast('')
    }, 2800)

    return () => clearTimeout(timer)
  }, [toast])

  const filteredProducts = useMemo(() => {
    const keyword = search.trim().toLowerCase()

    const result = products.filter((product) => {
      const searchableText = [
        product.name,
        product.brand,
        product.type,
      ].join(' ').toLowerCase()

      const matchSearch = searchableText.includes(keyword)

      const matchBrand =
        selectedBrand === 'Tất cả' ||
        product.brand === selectedBrand

      const matchCategory =
        selectedCategory === 'Tất cả' ||
        product.type === selectedCategory

      const matchPrice =
        priceRange === 'all' ||
        (priceRange === 'under20' && product.price < 20000000) ||
        (priceRange === '20to30' &&
          product.price >= 20000000 &&
          product.price <= 30000000) ||
        (priceRange === 'over30' && product.price > 30000000)

      return matchSearch && matchBrand && matchCategory && matchPrice
    })

    if (sort === 'price-asc') {
      result.sort((a, b) => a.price - b.price)
    }

    if (sort === 'price-desc') {
      result.sort((a, b) => b.price - a.price)
    }

    if (sort === 'name') {
      result.sort((a, b) => a.name.localeCompare(b.name))
    }

    return result
  }, [
    products,
    search,
    selectedBrand,
    selectedCategory,
    priceRange,
    sort,
  ])

  const cartCount = cart.reduce(
    (total, item) => total + item.quantity,
    0
  )

  const cartTotal = cart.reduce(
    (total, item) => total + Number(item.price) * item.quantity,
    0
  )

  const scrollToProducts = () => {
    document
      .getElementById('products')
      ?.scrollIntoView({ behavior: 'smooth' })
  }

  const goHome = () => {
    setSelectedProduct(null)
    setSelectedBrand('Tất cả')
    setSelectedCategory('Tất cả')
    setSearch('')
    setSort('default')
    setPriceRange('all')
    setMobileMenu(false)

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }

  const selectCategory = (category) => {
    setSelectedCategory(category)
    setSelectedProduct(null)
    setMobileMenu(false)

    setTimeout(scrollToProducts, 50)
  }

  const openProduct = (product) => {
    setSelectedProduct(product)
    setShowCart(false)

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }

  const [cartBusy, setCartBusy] = useState(false)

  const reloadCart = async () => {
    const { data } = await getCart()
    setCart(enrichCart(data.items || [], products))
  }

  const addToCart = async (product) => {
    if (!currentUser) {
      setToast('Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng.')
      setShowAuth(true)
      return
    }

    if (cartBusy) return

    setCartBusy(true)

    try {
      await addCartItem({
        product_id: Number(product.id),
        quantity: 1,
      })

      await reloadCart()
      setToast('Đã thêm sản phẩm vào giỏ hàng!')
    } catch (error) {
      setToast(
        error.response?.data?.detail ||
        'Không thêm được sản phẩm. Kiểm tra Django và đăng nhập lại.'
      )
    } finally {
      setCartBusy(false)
    }
  }

  const changeQuantity = async (id, amount) => {
    if (!currentUser || cartBusy) return

    const item = cart.find((entry) => entry.id === id)
    if (!item) return

    const nextQuantity = item.quantity + amount

    if (nextQuantity > 99) {
      setToast('Số lượng tối đa là 99.')
      return
    }

    setCartBusy(true)

    try {
      if (nextQuantity <= 0) {
        await deleteCartItem(item.cartItemId)
      } else {
        await updateCartItem(item.cartItemId, {
          quantity: nextQuantity,
        })
      }

      await reloadCart()
    } catch (error) {
      setToast(
        error.response?.data?.detail ||
        'Không cập nhật được giỏ hàng.'
      )
    } finally {
      setCartBusy(false)
    }
  }

  const removeItem = async (id) => {
    if (!currentUser || cartBusy) return

    const item = cart.find((entry) => entry.id === id)
    if (!item) return

    setCartBusy(true)

    try {
      await deleteCartItem(item.cartItemId)
      await reloadCart()
      setToast('Đã xóa sản phẩm khỏi giỏ hàng.')
    } catch (error) {
      setToast(
        error.response?.data?.detail ||
        'Không xóa được sản phẩm.'
      )
    } finally {
      setCartBusy(false)
    }
  }

  const toggleFavorite = (id) => {
    setFavorites((current) =>
      current.includes(id)
        ? current.filter((itemId) => itemId !== id)
        : [...current, id]
    )
  }
const openCheckout = () => {
  if (!currentUser) {
    setShowCart(false)
    setShowAuth(true)
    setToast('Vui lòng đăng nhập để đặt hàng.')
    return
  }

  if (cart.length === 0) {
    setToast('Giỏ hàng đang trống.')
    return
  }

  setCompletedOrder(null)
  setShowCart(false)
  setSelectedProduct(null)
  setShowCheckout(true)

  window.scrollTo({
    top: 0,
    behavior: 'smooth',
  })
}

const handleCheckoutSuccess = (order) => {
  setCart([])
  setCompletedOrder(order)
  setShowCheckout(false)
  setToast(`Đặt hàng thành công! Mã đơn hàng #${order.id}`)

  window.scrollTo({
    top: 0,
    behavior: 'smooth',
  })
}

const openOrderHistory = () => {
  if (!currentUser) {
    setShowAuth(true)
    setToast('Vui lòng đăng nhập để xem đơn hàng.')
    return
  }

  setCompletedOrder(null)
  setShowCheckout(false)
  setSelectedProduct(null)
  setShowCart(false)
  setShowProfile(false)
  setShowOrderHistory(true)

  window.scrollTo({
    top: 0,
    behavior: 'smooth',
  })
}


  const openProfile = () => {
  if (!currentUser) {
    setShowAuth(true)
    setToast('Vui lòng đăng nhập để xem hồ sơ.')
    return
  }

  setCompletedOrder(null)
  setShowCheckout(false)
  setSelectedProduct(null)
  setShowCart(false)
  setShowOrderHistory(false)
  setShowProfile(true)

  window.scrollTo({
    top: 0,
    behavior: 'smooth',
  })
}

const currentSlide = slides[slideIndex]
    return (
    <div className="app">
      <div className="top-strip">
        <Sparkles size={15} />
        <span>LaptopStore - Công nghệ cho mọi hành trình</span>
        <Sparkles size={15} />
      </div>

      <header className="header">

        <div className="container header-content">
          <button
            type="button"
            className="logo"
            onClick={goHome}
          >
            <span className="logo-icon">
              <Laptop size={28} />
            </span>

            <span className="logo-text">
              Laptop<span>Store</span>
              <small>TECH FOR EVERYONE</small>
            </span>
          </button>

          <div className="search-box">
            <Search size={20} />

            <input
              type="text"
              placeholder="Tìm laptop, thương hiệu, dòng máy..."
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setSelectedProduct(null)
              }}
            />

            {search && (
              <button
                type="button"
                aria-label="Xóa tìm kiếm"
                onClick={() => setSearch('')}
              >
                <X size={17} />
              </button>
            )}
          </div>

 <div className="header-actions">
  {currentUser && (
    <>
      <button
        type="button"
        className="header-action"
        onClick={openOrderHistory}
      >
        <ShoppingBag size={23} />
        <span>Đơn hàng của tôi</span>
      </button>

      <button
        type="button"
        className="header-action"
        onClick={openProfile}
      >
        <UserRound size={23} />
        <span>Tài khoản của tôi</span>
      </button>
    </>
  )}
            <button
              type="button"
              className="header-action menu-toggle"
              onClick={() => setMobileMenu(!mobileMenu)}
            >
              <Menu size={23} />
              <span>Danh mục</span>
            </button>

            <button
              type="button"
              className="header-action"
              onClick={() => setShowCart(true)}
            >
              <span className="cart-icon">
                <ShoppingCart size={23} />

                {cartCount > 0 && (
                  <em>{cartCount}</em>
                )}
              </span>

              <span>Giỏ hàng</span>
            </button>

            {currentUser ? (
              <button
                type="button"
                className="header-action"
                onClick={openProfile}
                title="Xem tài khoản"
              >
                <UserRound size={23} />
                <span>
                {currentUser.username || 'Tài khoản'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                className="header-action"
                onClick={() => setShowAuth(true)}
              >
                <UserRound size={23} />
                <span>Đăng nhập</span>
              </button>
            )}
          </div>
        </div>

        {mobileMenu && (
          <div className="mobile-categories container">
            {categories.map((category) => (
              <button
                type="button"
                key={category}
                onClick={() => selectCategory(category)}
              >
                {category === 'Tất cả'
                  ? 'Tất cả laptop'
                  : `Laptop ${category}`}
              </button>
            ))}
          </div>
        )}
      </header>

      <nav className="nav-bar">
        <div className="container nav-inner">
          <strong>
            <Menu size={18} />
            Danh mục sản phẩm
          </strong>

          {categories.slice(1).map((category) => (
            <button
              type="button"
              key={category}
              onClick={() => selectCategory(category)}
            >
              Laptop {category}
            </button>
          ))}

          <span>
            <ShieldCheck size={17} />
            Thông tin minh bạch
          </span>
        </div>
      </nav>

      <main className="container main-content">
        {completedOrder ? (
  <div className="checkout-page">
    <div className="checkout-form" style={{ textAlign: 'center' }}>
      <CheckCircle2 size={64} color="#16a34a" />

      <h1>Đặt hàng thành công!</h1>
      <p>Cảm ơn bạn đã mua hàng tại LaptopStore.</p>
      <h2>Mã đơn hàng: #{completedOrder.id}</h2>
      <p>Tổng tiền: {money(completedOrder.total_amount)}</p>
      <p>
  Phương thức thanh toán:{' '}
  {completedOrder.payment_method === 'qr'
    ? 'Chuyển khoản VietQR'
    : 'COD'}
</p>

{completedOrder.payment_method === 'qr' &&
  completedOrder.payment && (
    <div style={{ marginTop: 24 }}>
      <h3>Quét mã QR để chuyển khoản</h3>

      <img
        src={completedOrder.payment.qr_url}
        alt="Mã VietQR thanh toán LaptopStore"
        style={{
          width: 280,
          maxWidth: '100%',
          margin: '16px auto',
          display: 'block',
        }}
      />

      <p>
        Ngân hàng: <strong>MB Bank</strong>
      </p>

      <p>
        Chủ tài khoản:{' '}
        <strong>
          {completedOrder.payment.account_name}
        </strong>
      </p>

      <p>
        Số tài khoản:{' '}
        <strong>
          {completedOrder.payment.account_no}
        </strong>
      </p>

      <p>
        Số tiền:{' '}
        <strong>
          {money(completedOrder.payment.amount)}
        </strong>
      </p>

      <p>
        Nội dung chuyển khoản:{' '}
        <strong>
          {completedOrder.payment.transfer_content}
        </strong>
      </p>

      <p>
        Vui lòng chuyển khoản đúng số tiền và nội dung.
        Đơn hàng sẽ được xác nhận sau khi cửa hàng nhận tiền.
      </p>
    </div>
  )}
      <p>Trạng thái: Chờ xác nhận</p>

      <button
        type="button"
        className="checkout-submit"
        onClick={() => {
          setCompletedOrder(null)
          goHome()
        }}
      >
        Tiếp tục mua sắm
      </button>
    </div>
  </div>
) : showProfile ? (
  <Profile
    onBack={() => {
      setShowProfile(false)
      goHome()
    }}
    onLogout={handleLogout}
  />
) : showOrderHistory ? (
  <OrderHistory
    onBack={() => {
      setShowOrderHistory(false)
      goHome()
    }}
  />
) : showCheckout ? (
  <Checkout
    cart={cart}
    onBack={() => {
      setShowCheckout(false)
      setShowCart(true)
    }}
    onSuccess={handleCheckoutSuccess}
  />
) : selectedProduct ? (
          <div className="detail-shell">
            <div className="breadcrumb">
              <button type="button" onClick={goHome}>
                Trang chủ
              </button>

              <ChevronRight size={15} />
              <span>{selectedProduct.name}</span>
            </div>

            <ProductDetail
              product={selectedProduct}
              onBack={goHome}
              onAddToCart={addToCart}
            />
          </div>
        ) : (
          <>
            <div className="breadcrumb">
              <button type="button" onClick={goHome}>
                Trang chủ
              </button>

              <ChevronRight size={15} />
              <span>Laptop</span>
            </div>

            <section className="hero-section">
              <aside className="sidebar">
                <h3>
                  <Menu size={19} />
                  Danh mục laptop
                </h3>

                <button
                  type="button"
                  onClick={() => selectCategory('Gaming')}
                >
                  <Gamepad2 size={21} />
                  Laptop Gaming
                  <ChevronRight size={17} />
                </button>

                <button
                  type="button"
                  onClick={() => selectCategory('Văn phòng')}
                >
                  <BriefcaseBusiness size={21} />
                  Laptop Văn phòng
                  <ChevronRight size={17} />
                </button>

                <button
                  type="button"
                  onClick={() => selectCategory('Mỏng nhẹ')}
                >
                  <Monitor size={21} />
                  Laptop Mỏng nhẹ
                  <ChevronRight size={17} />
                </button>

                <div className="sidebar-note">
                  <Zap size={25} />
                  <strong>Chọn đúng laptop</strong>
                  <p>Cho học tập, công việc và giải trí.</p>
                </div>
              </aside>

              <div className={`hero-banner ${currentSlide.theme}`}>
                <div className="hero-copy">
                  <span className="hero-eyebrow">
                    <Sparkles size={17} />
                    {currentSlide.subtitle}
                  </span>

                  <h1>{currentSlide.title}</h1>
                  <p>{currentSlide.description}</p>

                  <button
                    type="button"
                    className="hero-button"
                    onClick={() => {
                      setSelectedCategory(currentSlide.category)
                      scrollToProducts()
                    }}
                  >
                    {currentSlide.button}
                    <ArrowRight size={19} />
                  </button>
                </div>

                <HeroLaptop slideIndex={slideIndex} />

                <button
                  type="button"
                  className="slide-arrow prev"
                  aria-label="Banner trước"
                  onClick={() =>
                    setSlideIndex(
                      (slideIndex + slides.length - 1) % slides.length
                    )
                  }
                >
                  <ChevronLeft size={21} />
                </button>

                <button
                  type="button"
                  className="slide-arrow next"
                  aria-label="Banner tiếp theo"
                  onClick={() =>
                    setSlideIndex((slideIndex + 1) % slides.length)
                  }
                >
                  <ChevronRight size={21} />
                </button>

                <div className="slide-dots">
                  {slides.map((item, index) => (
                    <button
                      type="button"
                      key={item.theme}
                      aria-label={`Banner ${index + 1}`}
                      className={index === slideIndex ? 'active' : ''}
                      onClick={() => setSlideIndex(index)}
                    />
                  ))}
                </div>
              </div>
            </section>
                        <section className="benefits">
              <div className="benefit-item">
                <ShieldCheck size={28} />
                <div>
                  <strong>Thông tin rõ ràng</strong>
                  <p>Dễ dàng so sánh sản phẩm</p>
                </div>
              </div>

              <div className="benefit-item">
                <Truck size={28} />
                <div>
                  <strong>Giao hàng thuận tiện</strong>
                  <p>Sẽ triển khai khi mở bán</p>
                </div>
              </div>

              <div className="benefit-item">
                <Headphones size={28} />
                <div>
                  <strong>Tư vấn tận tâm</strong>
                  <p>Chọn laptop theo nhu cầu</p>
                </div>
              </div>

              <div className="benefit-item">
                <CreditCard size={28} />
                <div>
                  <strong>Thanh toán linh hoạt</strong>
                  <p>Đang phát triển tích hợp</p>
                </div>
              </div>
            </section>

            <section className="category-showcase">
              <div className="section-title">
                <span className="eyebrow">
                  DANH MỤC NỔI BẬT
                </span>

                <h2>Tìm laptop theo nhu cầu</h2>

                <p>
                  Lựa chọn chiếc laptop phù hợp với bạn.
                </p>
              </div>

              <div className="category-grid">
                <button
                  type="button"
                  className="category-card gaming"
                  onClick={() => selectCategory('Gaming')}
                >
                  <Gamepad2 size={38} />
                  <strong>Laptop Gaming</strong>
                  <span>Hiệu năng cho đam mê</span>
                  <small>
                    Khám phá <ArrowRight size={16} />
                  </small>
                </button>

                <button
                  type="button"
                  className="category-card office"
                  onClick={() => selectCategory('Văn phòng')}
                >
                  <BriefcaseBusiness size={38} />
                  <strong>Laptop Văn phòng</strong>
                  <span>Đồng hành cùng công việc</span>
                  <small>
                    Khám phá <ArrowRight size={16} />
                  </small>
                </button>

                <button
                  type="button"
                  className="category-card light"
                  onClick={() => selectCategory('Mỏng nhẹ')}
                >
                  <Monitor size={38} />
                  <strong>Laptop Mỏng nhẹ</strong>
                  <span>Linh hoạt mọi hành trình</span>
                  <small>
                    Khám phá <ArrowRight size={16} />
                  </small>
                </button>
              </div>
            </section>

            <section
              className="products-section"
              id="products"
            >
              <div className="section-heading">
                <div>
                  <span className="eyebrow">
                    KHÁM PHÁ SẢN PHẨM
                  </span>

                  <h2>
                    Laptop nổi bật
                    <Star
                      size={23}
                      fill="currentColor"
                    />
                  </h2>

                  <p>
                    {productsLoading
                      ? 'Đang tải sản phẩm...'
                      : `Đang hiển thị ${filteredProducts.length} sản phẩm`}
                  </p>
                </div>

                <div className="sort-wrap">
                  <SlidersHorizontal size={19} />

                  <select
                    value={sort}
                    onChange={(event) =>
                      setSort(event.target.value)
                    }
                  >
                    <option value="default">
                      Sắp xếp mặc định
                    </option>

                    <option value="price-asc">
                      Giá thấp đến cao
                    </option>

                    <option value="price-desc">
                      Giá cao đến thấp
                    </option>

                    <option value="name">
                      Tên A - Z
                    </option>
                  </select>
                </div>
              </div>

              <div className="filter-row">
                <div className="price-filter">
                  <span>Khoảng giá:</span>

                  {priceOptions.map((option) => (
                    <button
                      type="button"
                      key={option.value}
                      className={
                        priceRange === option.value
                          ? 'active'
                          : ''
                      }
                      onClick={() =>
                        setPriceRange(option.value)
                      }
                    >
                      {option.label}
                    </button>
                  ))}
                </div>

                <div className="brand-filters">
                  {brands.map((brand) => (
                    <button
                      type="button"
                      key={brand}
                      className={
                        selectedBrand === brand
                          ? 'brand-button active'
                          : 'brand-button'
                      }
                      onClick={() =>
                        setSelectedBrand(brand)
                      }
                    >
                      {brand}
                    </button>
                  ))}
                </div>

                <div className="brand-filters">
                  {categories.map((category) => (
                    <button
                      type="button"
                      key={category}
                      className={
                        selectedCategory === category
                          ? 'brand-button active'
                          : 'brand-button'
                      }
                      onClick={() =>
                        setSelectedCategory(category)
                      }
                    >
                      {category}
                    </button>
                  ))}
                </div>
              </div>

              {productsLoading ? (
                <div className="empty-products">
                  <Laptop size={45} />
                  <h3>Đang tải sản phẩm...</h3>
                  <p>Đang lấy dữ liệu laptop từ hệ thống.</p>
                </div>
              ) : productsError ? (
                <div className="empty-products">
                  <Search size={45} />
                  <h3>Không thể tải sản phẩm</h3>
                  <p>{productsError}</p>
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="empty-products">
                  <Search size={45} />

                  <h3>
                    Không tìm thấy laptop phù hợp
                  </h3>

                  <p>
                    Thử thay đổi từ khóa hoặc bộ lọc nhé.
                  </p>

                  <button
                    type="button"
                    onClick={goHome}
                  >
                    Xem tất cả sản phẩm
                  </button>
                </div>
              ) : (
                <div className="product-grid">
                  {filteredProducts.map((product) => (
                    <article
                      className="product-card"
                      key={product.id}
                    >
                      <div className="product-card-actions">
                        <button
                          type="button"
                          className={
                            favorites.includes(product.id)
                              ? 'favorite-button active'
                              : 'favorite-button'
                          }
                          title="Yêu thích"
                          aria-label="Thêm hoặc xóa yêu thích"
                          onClick={() =>
                            toggleFavorite(product.id)
                          }
                        >
                          <Heart
                            size={18}
                            fill={
                              favorites.includes(product.id)
                                ? 'currentColor'
                                : 'none'
                            }
                          />
                        </button>

                        <button
                          type="button"
                          className="quick-view-button"
                          title="Xem chi tiết"
                          aria-label="Xem chi tiết sản phẩm"
                          onClick={() =>
                            openProduct(product)
                          }
                        >
                          <Eye size={18} />
                        </button>
                      </div>

                      <div className="product-topline">
                        <span className="product-label">
                          <Zap size={13} />
                          Nổi bật
                        </span>

                        <span className="product-brand">
                          {product.brand}
                        </span>
                      </div>

                      <button
                        type="button"
                        className="product-image"
                        onClick={() =>
                          openProduct(product)
                        }
                      >
                        {product.image ? (
                          <img
                            src={product.image}
                            alt={product.name}
                            loading="lazy"
                          />
                        ) : (
                          <Laptop size={80} />
                        )}
                      </button>

                      <div className="product-info">
                        <button
                          type="button"
                          className="product-name"
                          onClick={() =>
                            openProduct(product)
                          }
                        >
                          {product.name}
                        </button>

                        <div className="product-quick-specs">
                          <span>
                            CPU:{' '}
                            {product.specs?.cpu ||
                              'Đang cập nhật'}
                          </span>

                          <span>
                            RAM:{' '}
                            {product.specs?.ram ||
                              'Đang cập nhật'}
                          </span>

                          <span>
                            SSD:{' '}
                            {product.specs?.ssd ||
                              'Đang cập nhật'}
                          </span>
                        </div>

                        <div className="product-bottom">
                          <div>
                            <span className="product-type">
                              {product.type}
                            </span>

                            <div className="product-price">
                              {money(product.price)}
                            </div>

                            <small className="price-note">
                              Giá tham khảo
                            </small>
                          </div>

                          <button
                            type="button"
                            className="add-cart-button"
                            aria-label="Thêm vào giỏ hàng"
                            disabled={cartBusy}
                            onClick={() =>
                              addToCart(product)
                            }
                          >
                            <ShoppingCart size={21} />
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
                        <section className="bottom-cta">
              <div>
                <span>KHÁM PHÁ LAPTOPSTORE</span>

                <h2>Chọn laptop phù hợp với bạn</h2>

                <p>Từ học tập, văn phòng đến gaming.</p>
              </div>

              <button
                type="button"
                onClick={scrollToProducts}
              >
                Xem sản phẩm
                <ArrowRight size={19} />
              </button>
            </section>
          </>
        )}
      </main>

      <footer className="footer">
        <div className="container footer-grid">
          <div>
            <h3>
              <Laptop size={27} />
              LaptopStore
            </h3>

            <p>
              Website bán laptop đang trong
              quá trình phát triển.
            </p>
          </div>

          <div>
            <strong>Khám phá</strong>

            <button
              type="button"
              onClick={goHome}
            >
              Trang chủ
            </button>

            <button
              type="button"
              onClick={() => selectCategory('Gaming')}
            >
              Laptop Gaming
            </button>

            <button
              type="button"
              onClick={() => selectCategory('Văn phòng')}
            >
              Laptop Văn phòng
            </button>
          </div>

          <div>
            <strong>Thông tin</strong>

            <p>
              Giá sản phẩm mang tính tham khảo.
            </p>

            <p>
              Thanh toán thật chưa được kích hoạt.
            </p>
          </div>
        </div>

        <div className="container footer-bottom">
          © {new Date().getFullYear()} LaptopStore
        </div>
      </footer>

      {showCart && (
        <div
          className="cart-overlay"
          onClick={() => setShowCart(false)}
        >
          <aside
            className="cart-panel"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="cart-header">
              <div>
                <small>GIỎ HÀNG CỦA BẠN</small>
                <h2>Giỏ hàng ({cartCount})</h2>
              </div>

              <button
                type="button"
                aria-label="Đóng giỏ hàng"
                onClick={() => setShowCart(false)}
              >
                <X size={23} />
              </button>
            </div>

            {cart.length === 0 ? (
              <div className="cart-empty">
                <ShoppingCart size={55} />

                <h3>Giỏ hàng đang trống</h3>

                <p>
                  Hãy chọn chiếc laptop bạn yêu thích.
                </p>

                <button
                  type="button"
                  onClick={() => setShowCart(false)}
                >
                  Tiếp tục mua sắm
                </button>
              </div>
            ) : (
              <>
                <div className="cart-items">
                  {cart.map((item) => (
                    <div
                      className="cart-item"
                      key={item.id}
                    >
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                        />
                      ) : (
                        <Laptop size={55} />
                      )}

                      <div className="cart-item-info">
                        <strong>{item.name}</strong>

                        <p>{money(item.price)}</p>

                        <div className="cart-item-controls">
                          <div className="cart-quantity">
                            <button
                              type="button"
                              aria-label="Giảm số lượng"
                              disabled={cartBusy}
                              onClick={() =>
                                changeQuantity(item.id, -1)
                              }
                            >
                              <Minus size={16} />
                            </button>

                            <span>{item.quantity}</span>

                            <button
                              type="button"
                              aria-label="Tăng số lượng"
                              disabled={cartBusy}
                              onClick={() =>
                                changeQuantity(item.id, 1)
                              }
                            >
                              <Plus size={16} />
                            </button>
                          </div>

                          <button
                            type="button"
                            className="remove-item"
                            aria-label="Xóa sản phẩm"
                            disabled={cartBusy}
                            onClick={() =>
                              removeItem(item.id)
                            }
                          >
                            <Trash2 size={19} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="cart-footer">
                  <div className="cart-total">
                    <span>Tạm tính</span>

                    <strong>
                      {money(cartTotal)}
                    </strong>
                  </div>

                  <p>
                    Giá tham khảo, chưa bao gồm
                    phí vận chuyển.
                  </p>

                  <button
  type="button"
  className="checkout-button"
  disabled={cartBusy}
  onClick={openCheckout}
>
  Tiến hành đặt hàng
  <ArrowRight size={19} />
</button>

                  <button
                    type="button"
                    className="continue-button"
                    onClick={() => setShowCart(false)}
                  >
                    Tiếp tục mua sắm
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      )}

      {showAuth && (
        <AuthModal
          onClose={() => setShowAuth(false)}
          onLoginSuccess={handleLoginSuccess}
        />
      )}

      {toast && (
        <div
          className="toast"
          role="status"
        >
          <CheckCircle2 size={21} />

          <span>{toast}</span>

          <button
            type="button"
            aria-label="Đóng thông báo"
            onClick={() => setToast('')}
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  )
}

export default App