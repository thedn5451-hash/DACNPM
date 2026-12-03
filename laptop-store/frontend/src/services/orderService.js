import api from "./api.js";
import { sku } from "../utils/cart.js";
import { checkoutPayload, normalizeOrders, normalizeOrder, orderId } from "../utils/orders.js";
const base = "/api/orders";
export async function createOrder(fields, options = {}) {
  const { expectedItems, ...requestOptions } = options;
  const payload = checkoutPayload(fields);
  if (expectedItems !== undefined) payload.expected_items = expectedItems;
  const response = await api.post(base, payload, requestOptions);
  return orderId(response.data);
}
export async function getOrders({ page = 1, ...options } = {}) {
  return normalizeOrders((await api.get(base, { ...options, params: { page } })).data);
}
export async function getOrderDetail(id, options = {}) {
  const response = await api.get(`${base}/${encodeURIComponent(sku(id))}`, options);
  const payload = response.data?.data ?? response.data;
  const order = normalizeOrder(payload?.order ?? payload, true);
  if (order.id !== sku(id)) throw new Error("Mã đơn trả về không khớp yêu cầu.");
  return order;
}

export async function quoteOrder(code, options = {}) {
  const data = (await api.post("/api/cart/quote", { coupon_code: code }, options)).data;
  if (![data?.subtotal,data?.discount,data?.total_amount].every(n=>Number.isSafeInteger(n)&&n>=0) || data.subtotal-data.discount!==data.total_amount) throw new Error("Tổng ưu đãi từ máy chủ không hợp lệ.");
  return data;
}
export async function paymentAction(id, action, options = {}) {
  if (!["link","status"].includes(action)) throw new Error("Thao tác thanh toán không hợp lệ.");
  const data = (await api.post(`${base}/${encodeURIComponent(sku(id))}/payment${action === "status" ? "/status" : ""}`, {}, {...options,timeout:20000})).data;
  if (String(data?.order_id)!==String(id) || !["paid","unpaid"].includes(data?.status)) throw new Error("Dữ liệu thanh toán không hợp lệ.");
  if (data.checkout_url) {
    const url = new URL(data.checkout_url);
    if (url.protocol!=="https:" || !url.hostname.endsWith(".payos.vn") || url.username || url.password || url.port) throw new Error("Địa chỉ PayOS không hợp lệ.");
  }
  return data;
}
