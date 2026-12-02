import { useState } from "react";
import { fieldName, fieldLabel, normalizeOptions, validatePrice, filterSelection, FILTER_FIELDS } from "../../utils/catalog.js";

function PriceFilter({ filters, fields, onChange }) {
  const [min, setMin] = useState(filters.min_price || "");
  const [max, setMax] = useState(filters.max_price || "");
  const [error, setError] = useState("");
  return <form className="filter-group" noValidate onSubmit={event => {
    event.preventDefault(); const message = validatePrice(min, max); setError(message);
    if (!message) onChange({ ...(fields.includes("min_price") ? { min_price: min } : {}), ...(fields.includes("max_price") ? { max_price: max } : {}) });
  }}><h3>Khoảng giá</h3><div className="price-range">
    {fields.includes("min_price") && <><label htmlFor="min-price">Từ</label><input id="min-price" type="number" min="0" step="1" value={min} onChange={e => setMin(e.target.value)} placeholder="Giá thấp nhất"/></>}
    {fields.includes("max_price") && <><label htmlFor="max-price">Đến</label><input id="max-price" type="number" min="0" step="1" value={max} onChange={e => setMax(e.target.value)} placeholder="Giá cao nhất"/></>}
    <button type="submit" className="button button--outline">Áp dụng</button>
  </div>{error && <p className="form-message" role="alert">{error}</p>}</form>;
}
export default function FilterPanel({ fields, facets, filters, onChange, onClear, open, onClose }) {
  const names = fields.map(fieldName);
  return <aside id="catalog-filters" role={open ? "dialog" : undefined} aria-modal={open ? true : undefined} className={`filter-panel react-filter-panel${open ? " is-open" : ""}`} aria-label="Bộ lọc sản phẩm">
    <div className="filter-panel__heading"><strong>Bộ lọc</strong><button type="button" className="clear-filters" onClick={onClear}>Xóa tất cả</button><button type="button" className="filter-close button button--outline" onClick={onClose}>Đóng</button></div>
    {fields.map(field => {
      const name = fieldName(field);
      if (!FILTER_FIELDS.includes(name) || name === "min_price" || name === "max_price") return null;
      const options = normalizeOptions(facets[name] || facets[`${name}s`]);
      if (!options.length) return null;
      return <fieldset className="filter-group" key={name}><legend>{fieldLabel(field)}</legend>{options.map(option => <label className="filter-option" key={option.value}><input type="checkbox" checked={(Array.isArray(filters[name]) ? filters[name] : [filters[name]]).includes(option.value)} onChange={e => onChange({ [name]: filterSelection(filters[name], option.value, e.target.checked, field.multiple === true) })}/><span className="custom-check" aria-hidden="true"/>{option.label}{Number.isInteger(option.count) && <small className="facet-count" title="Số SKU trong toàn bộ danh mục">({option.count})</small>}</label>)}</fieldset>;
    })}
    {fields.some(field => field.multiple) && <p className="filter-placeholder">Chọn nhiều giá trị cùng nhóm; số trong ngoặc là số SKU toàn danh mục.</p>}
    {(names.includes("min_price") || names.includes("max_price")) && <PriceFilter key={`${filters.min_price || ""}:${filters.max_price || ""}`} filters={filters} fields={names} onChange={onChange}/>}
    {!fields.length && <p className="filter-placeholder">API chưa cung cấp tùy chọn bộ lọc.</p>}
  </aside>;
}
