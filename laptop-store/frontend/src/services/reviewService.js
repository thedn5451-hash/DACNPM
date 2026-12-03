import api from "./api.js";
import { sku } from "../utils/cart.js";

const path = id => `/api/products/${encodeURIComponent(sku(id))}/reviews`;
export function reviewPayload(fields) {
  const rating = Number(fields.rating);
  const comment = String(fields.comment ?? "").trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error("Vui lòng chọn từ 1 đến 5 sao.");
  if (comment.length > 2000) throw new Error("Nhận xét tối đa 2000 ký tự.");
  return { rating, comment };
}
export async function getReviews(id, { page = 1, ...options } = {}) {
  const { data } = await api.get(path(id), { ...options, skipAuth: true, params: { page } });
  if (!Array.isArray(data?.results) || !Number.isSafeInteger(data.count) || data.count < 0 ||
      (data.average_rating !== null && (typeof data.average_rating !== "number" || !Number.isFinite(data.average_rating) || data.average_rating < 1 || data.average_rating > 5))) {
    throw new Error("Dữ liệu đánh giá từ máy chủ không hợp lệ.");
  }
  if (data.results.some(row => !row.id || !Number.isInteger(row.rating) || row.rating < 1 || row.rating > 5 || typeof row.comment !== "string")) throw new Error("Nội dung đánh giá không hợp lệ.");
  return { items: data.results, count: data.count, average: data.average_rating, hasMore: Boolean(data.next) };
}
export async function submitReview(id, fields, options = {}) {
  const { data } = await api.post(path(id), reviewPayload(fields), options);
  if (!data?.id || data.status !== "Pending") throw new Error("Chưa xác minh được kết quả gửi đánh giá. Không gửi lại ngay.");
  return data;
}
