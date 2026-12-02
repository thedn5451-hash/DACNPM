export default function Pagination({ shown, count, hasMore, loading, error, onLoadMore }) {
  return <div className="react-pagination"><span>{count === null ? `Đang hiển thị ${shown} sản phẩm` : `Đang hiển thị ${shown} / ${count} sản phẩm`}</span>{hasMore && <button type="button" className="button button--outline load-more-button" disabled={loading || Boolean(error)} onClick={onLoadMore}>{loading ? "Đang tải…" : "Xem thêm laptop"}</button>}</div>;
}
