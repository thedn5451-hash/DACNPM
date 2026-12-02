import { variantId } from "../../utils/catalog.js";
export default function VariantSelector({ variants, selectedIndex, onChange }) {
  if (!variants.length) return null;
  return <label className="react-variant-label">Phiên bản
    <select className="variant-select" value={selectedIndex} onChange={e => onChange(Number(e.target.value))}>
      {selectedIndex < 0 && <option value={-1} disabled>Chọn phiên bản hợp lệ</option>}
      {variants.map((variant, i) => <option key={`${variantId(variant) || "invalid"}-${i}`} value={i} disabled={!variantId(variant)}>{variant.name || variant.label || variant.sku || `Phiên bản ${i + 1}`}</option>)}
    </select>
  </label>;
}
