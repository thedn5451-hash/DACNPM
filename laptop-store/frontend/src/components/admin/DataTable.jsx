export default function DataTable({ columns, rows, empty = "Chưa có dữ liệu.", label }) {
  return <div className="admin-table-wrap" role="region" aria-label={label} tabIndex={0}><table className="admin-table" aria-label={label}><thead><tr>{columns.map(col => <th key={col.key} scope="col">{col.label}</th>)}</tr></thead><tbody>{rows.length ? rows.map(row => <tr key={row.id}>{columns.map(col => <td key={col.key}>{col.render ? col.render(row) : (row[col.key] ?? "—")}</td>)}</tr>) : <tr><td colSpan={columns.length}>{empty}</td></tr>}</tbody></table></div>;
}
