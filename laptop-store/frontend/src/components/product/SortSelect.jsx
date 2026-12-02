import { sortLabel } from "../../utils/catalog.js";
export default function SortSelect({ options, value, onChange }) {
  const items = options.length ? options : [{ value: "relevance", label: "Liên quan" }];
  const selected = items.some(item => item.value === value) ? value : "";
  return <label className="sort-control">Sắp xếp <select value={selected} onChange={e => onChange(e.target.value)}>{!selected && <option value="" disabled>Tiêu chí hiện tại</option>}{items.map(item => <option key={item.value} value={item.value}>{sortLabel(item)}</option>)}</select></label>;
}
