import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import useAuth from "../../hooks/useAuth.js";
import { session } from "../../services/session.js";
import { getApiErrorMessage } from "../../services/api.js";
import { getReviews, submitReview } from "../../services/reviewService.js";
import { formatDate } from "../../utils/orders.js";
import { ROLE } from "../../utils/permissions.js";
import ErrorMessage from "../common/ErrorMessage.jsx";
import LoadingSkeleton from "../common/LoadingSkeleton.jsx";

function ReviewForm({ productId }) {
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const lock = useRef(false);
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  async function submit(event) {
    event.preventDefault();
    if (lock.current || sent || uncertain) return;
    lock.current = true;
    setBusy(true); setError("");
    const epoch = session.read().epoch;
    const current = () => mounted.current && session.read().epoch === epoch;
    try {
      await submitReview(productId, { rating, comment }, { authEpoch: epoch });
      if (current()) setSent(true);
    } catch (e) {
      if (current()) {
        setError(getApiErrorMessage(e));
        if (!e?.response?.status || e.response.status >= 500) setUncertain(true);
      }
    } finally {
      lock.current = false;
      if (current()) setBusy(false);
    }
  }
  if (sent) return <p className="review-success" role="status">Đã gửi đánh giá. Nội dung sẽ xuất hiện sau khi được duyệt.</p>;
  return <form className="review-form" onSubmit={submit}>
    <h3>Gửi đánh giá của bạn</h3>
    <p>Chỉ đánh giá một lần cho mỗi SKU. Nội dung mới cần được duyệt.</p>
    <fieldset disabled={busy || uncertain}>
      <label htmlFor="review-rating">Điểm đánh giá</label>
      <select id="review-rating" value={rating} onChange={e => setRating(e.target.value)}>{[5,4,3,2,1].map(n => <option key={n} value={n}>{n} sao</option>)}</select>
      <label htmlFor="review-comment">Nhận xét (không bắt buộc)</label>
      <textarea id="review-comment" maxLength={2000} rows={4} value={comment} onChange={e => setComment(e.target.value)}/>
      <button className="button button--primary" type="submit">{busy ? "Đang gửi…" : "Gửi đánh giá"}</button>
    </fieldset>
    {error && <p className="review-error" role="alert">{error}</p>}
    {uncertain && <p role="status">Chưa rõ kết quả gửi. Nếu gửi lại sau khi tải trang, hệ thống sẽ từ chối đánh giá trùng.</p>}
  </form>;
}

export default function ProductReviews({ productId }) {
  const auth = useAuth();
  const location = useLocation();
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(""); setResult(null);
    getReviews(productId, { page, signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setResult(data);
    }).catch(e => { if (!controller.signal.aborted) setError(getApiErrorMessage(e)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [productId, page, attempt]);
  return <section className="react-reviews" aria-labelledby="review-heading">
    <h2 id="review-heading">Đánh giá sản phẩm</h2>
    {loading && <LoadingSkeleton message="Đang tải đánh giá…"/>}
    {error && <ErrorMessage title="Không tải được đánh giá" message={error} onRetry={() => setAttempt(n => n + 1)}/>}
    {result && <>
      <p className="review-summary">{result.average === null ? "Chưa có điểm đánh giá" : `${result.average.toFixed(1)}/5 sao`} · {result.count} đánh giá đã duyệt</p>
      {!result.items.length && <p>Chưa có đánh giá được hiển thị ở trang này.</p>}
      {result.items.map(row => <article className="review-row" key={row.id}><strong>{row.rating}/5 sao</strong><small>{formatDate(row.created_at)}</small>{row.comment && <p>{row.comment}</p>}</article>)}
      {(page > 1 || result.hasMore) && <div className="review-pagination"><button type="button" className="button button--outline" disabled={page <= 1} onClick={() => setPage(n => n - 1)}>Trang trước</button><span>Trang {page}</span><button type="button" className="button button--outline" disabled={!result.hasMore} onClick={() => setPage(n => n + 1)}>Trang sau</button></div>}
    </>}
    {auth.isAuthenticated && auth.user?.role === ROLE.CUSTOMER && <ReviewForm key={`${productId}:${session.read().epoch}`} productId={productId}/>}
    {auth.status === "anonymous" && <p><Link className="text-link" to="/login" state={{ returnTo: `${location.pathname}${location.search}${location.hash}` }}>Đăng nhập</Link> bằng tài khoản khách hàng để đánh giá.</p>}
  </section>;
}
