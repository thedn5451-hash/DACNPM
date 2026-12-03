export default function QuantityControl({ quantity, stock, disabled, onChange }) {
  return <div className="react-quantity" aria-label="Số lượng">
    <button type="button" disabled={disabled} onClick={() => onChange(quantity - 1)} aria-label="Giảm số lượng">−</button>
    <span aria-live="polite">{quantity}</span>
    <button type="button" disabled={disabled || !Number.isSafeInteger(stock) || quantity >= stock} onClick={() => onChange(quantity + 1)} aria-label="Tăng số lượng">+</button>
  </div>;
}
