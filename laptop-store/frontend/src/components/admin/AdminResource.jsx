export default function AdminResource({ resource, children }) {
  if (resource.loading) return <p className="admin-feedback" role="status">Đang tải dữ liệu…</p>;
  if (resource.error) return <div className="admin-feedback" role="alert"><p>{resource.error}</p><button type="button" className="button button--outline" onClick={resource.refresh}>Thử lại</button></div>;
  return children;
}
