export default function FilterChip({ label, onRemove }) {
  return <span className="filter-chip">{label}<button type="button" aria-label={`Bỏ bộ lọc ${label}`} onClick={onRemove}>×</button></span>;
}
