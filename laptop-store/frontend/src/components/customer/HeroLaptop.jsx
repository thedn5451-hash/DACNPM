// Tận dụng tài nguyên ảnh và bố cục hình laptop nổi từ HeroLaptop của bản B.
import { useState } from "react";
const slides = [
  { image: "/images/asus-zenbook-14.webp", label: "ASUS Zenbook 14", detail: "Hình ảnh minh họa" },
  { image: "/images/lenovo-legion-5.webp", label: "Lenovo Legion 5", detail: "Hình ảnh minh họa" },
  { image: "/images/hp-omnibook-5.webp", label: "HP OmniBook 5", detail: "Hình ảnh minh họa" }
];
function HeroImage({ item }) {
  const [failed, setFailed] = useState(false);
  return <img src={failed ? "/images/product-placeholder.svg" : item.image} alt={item.label} onError={() => setFailed(true)}/>;
}
export default function HeroLaptop() {
  const [index, setIndex] = useState(0);
  const item = slides[index];
  return <div className="react-hero-visual">
    <div className="hero-product-glow" aria-hidden="true"/><div className="hero-product-orbit" aria-hidden="true"/>
    <div className="hero-product-picture"><HeroImage key={item.image} item={item}/></div>
    <div className="hero-product-caption"><span aria-hidden="true">✦</span><div><strong>{item.label}</strong><small>{item.detail}</small></div></div>
    <div className="hero-slide-controls" aria-label="Chọn hình banner">{slides.map((slide, i) => <button key={slide.image} type="button" aria-label={`Xem hình ${slide.label}`} aria-pressed={index === i} onClick={() => setIndex(i)} />)}</div>
  </div>;
}
