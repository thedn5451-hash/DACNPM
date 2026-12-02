import { useState } from "react";
import ProductImage from "../common/ProductImage.jsx";
export default function ProductGallery({ images, name }) {
  const [index, setIndex] = useState(0);
  const selected = Math.min(index, Math.max(0, images.length - 1));
  return <section className="react-product-gallery" aria-label="Hình ảnh sản phẩm">
    <div className="react-gallery-main"><ProductImage src={images[selected]} alt={name} eager /></div>
    {images.length > 1 && <div className="react-thumbnails">{images.map((src, i) => <button key={`${src}-${i}`} type="button" aria-label={`Xem ảnh ${i + 1}`} aria-pressed={selected === i} onClick={() => setIndex(i)}><ProductImage src={src} alt={`${name} – ảnh ${i+1}`}/></button>)}</div>}
  </section>;
}
