export default function StatCard({ title, value }) {
  return <article className="admin-stat"><span>{title}</span><strong>{typeof value === "number" && Number.isFinite(value) ? new Intl.NumberFormat("vi-VN").format(value) : "—"}</strong></article>;
}
