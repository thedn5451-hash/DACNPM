import axios from "axios";
import { getApiBase } from "../config/env.js";
const api = axios.create({ baseURL: getApiBase(), timeout: 10000, allowAbsoluteUrls: false, headers: { Accept: "application/json" } });
api.interceptors.request.use(config => {
  if (String(config.method || "get").toLowerCase() !== "get") throw new Error("Catalog chỉ hỗ trợ đọc dữ liệu.");
  config.headers.delete("Authorization");
  return config;
});

function flattenErrors(value, prefix = "") {
  if (typeof value === "string") return [prefix ? `${prefix}: ${value}` : value];
  if (Array.isArray(value)) return value.flatMap(item => flattenErrors(item, prefix));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([key, item]) => flattenErrors(item, prefix ? `${prefix}.${key}` : key));
  return [];
}

export function getApiErrorMessage(error) {
  if (error?.response?.status === 429) return "Quá nhiều yêu cầu. Vui lòng chờ rồi thử lại.";
  const data = error?.response?.data;
  const messages = flattenErrors(data?.detail || data?.message || data?.error || (typeof data === "object" ? data : null));
  if (messages.length) return messages.join("; ");
  if (error?.code === "ECONNABORTED" || error?.code === "ETIMEDOUT") return "Yêu cầu quá thời gian chờ. Vui lòng thử lại.";
  if (error?.response?.status) return `Máy chủ trả lỗi ${error.response.status}.`;
  if (error?.request) return "Không thể kết nối máy chủ. Kiểm tra kết nối rồi thử lại.";
  return error?.message || "Đã xảy ra lỗi.";
}
export default api;
