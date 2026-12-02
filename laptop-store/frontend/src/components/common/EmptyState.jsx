export default function EmptyState({ title = "Không tìm thấy sản phẩm phù hợp", message = "Hãy thử đổi từ khóa hoặc xóa bộ lọc.", actionLabel, onAction }) {
  return <div className="empty-state"><span aria-hidden="true">⌕</span><h3>{title}</h3><p>{message}</p>{onAction && <button type="button" className="button button--outline" onClick={onAction}>{actionLabel || "Xóa bộ lọc"}</button>}</div>;
}
