
import { ArrowUpRight, Sparkles } from 'lucide-react'

const heroImages = [
  {
    image: '/images/asus-zenbook-14.webp',
    label: 'ASUS Zenbook 14',
    detail: 'Mỏng nhẹ • OLED',
  },
  {
    image: '/images/lenovo-legion-5.webp',
    label: 'Lenovo Legion 5',
    detail: 'Gaming • Hiệu năng',
  },
  {
    image: '/images/hp-omnibook-5.webp',
    label: 'HP OmniBook 5',
    detail: 'Văn phòng • Linh hoạt',
  },
]

export default function HeroLaptop({ slideIndex = 0 }) {
  const item = heroImages[slideIndex % heroImages.length]

  return (
    <div className="hero-product-visual">
      <div className="hero-product-glow" />

      <div className="hero-product-orbit orbit-one" />
      <div className="hero-product-orbit orbit-two" />

      <div className="hero-product-picture">
        <img
          src={item.image}
          alt={item.label}
        />
      </div>

      <div className="hero-product-caption">
        <span className="hero-caption-icon">
          <Sparkles size={17} />
        </span>

        <div>
          <strong>{item.label}</strong>
          <small>{item.detail}</small>
        </div>

        <ArrowUpRight size={17} />
      </div>
    </div>
  )
}
