import axios from "axios";
import { getApiBase } from "../config/env.js";
import { session } from "./session.js";
export { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from "./session.js";

const options = { baseURL: getApiBase(), timeout: 10000, allowAbsoluteUrls: false, headers: { Accept: "application/json" } };
const api = axios.create(options);
// No interceptors on refresh: prevents recursive refresh requests.
const refreshClient = axios.create(options);

export function refreshAccess(epoch) {
  return session.refreshAccess(async refresh => {
    const response = await refreshClient.post("/api/accounts/token/refresh/", { refresh });
    return response.data;
  }, epoch);
}

api.interceptors.request.use(config => {
  if (config.skipAuth) {
    config.headers.delete("Authorization");
    return config;
  }
  const current = session.read();
  if (config.authEpoch !== undefined && config.authEpoch !== current.epoch) throw new Error("Phiên đăng nhập đã thay đổi.");
  config.authEpoch = current.epoch;
  config.sentAccess = current.access;
  if (current.access) config.headers.set("Authorization", `Bearer ${current.access}`);
  else config.headers.delete("Authorization");
  return config;
});

function assertSession(config) {
  if (!config?.skipAuth && config?.authEpoch !== undefined && config.authEpoch !== session.read().epoch) {
    throw new Error("Phiên đăng nhập đã thay đổi.");
  }
}

api.interceptors.response.use(response => {
  assertSession(response.config);
  return response;
}, async error => {
  const config = error.config;
  assertSession(config);
  if (!config || config.skipAuth || error.response?.status !== 401 || config.signal?.aborted) throw error;
  const current = session.read();
  if (!config.sentAccess && !current.refresh) throw error;
  if (config.authRetried) {
    session.clear("expired");
    throw error;
  }
  if (!current.access || current.access === config.sentAccess) await refreshAccess(current.epoch);
  assertSession(config);
  if (config.signal?.aborted) throw error;
  const method = String(config.method || "get").toLowerCase();
  // Only replay reads. Never repeat order/cart/admin writes automatically.
  if (!["get", "head", "options"].includes(method)) {
    throw new Error("Phiên đã được làm mới. Vui lòng thực hiện lại thao tác.");
  }
  config.authRetried = true;
  return api.request(config);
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
