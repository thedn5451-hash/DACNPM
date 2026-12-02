export default function ErrorMessage({ title = "Không tải được dữ liệu.", message, onRetry }) {
  return <div className="catalog-error" role="alert"><strong>{title}</strong><p>{message}</p>{onRetry && <button type="button" className="button button--outline" onClick={onRetry}>Thử lại</button>}</div>;
}
