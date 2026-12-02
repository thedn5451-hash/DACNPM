export default function LoadingSkeleton({ message = "Đang tải sản phẩm…", cards = false }) {
  return <div role="status" aria-live="polite">
    <div className="catalog-state"><span className="loading-spinner" aria-hidden="true" />{message}</div>
    {cards && <div className="product-grid" aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <div key={i} className="catalog-skeleton"><div /><span /><span /></div>)}</div>}
  </div>;
}
