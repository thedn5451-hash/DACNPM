import { money, quantityOf, sku } from "./cart.js";

export function checkoutPayload(fields) {
  const receiver_name = String(fields.receiver_name ?? "").trim();
  const phone = String(fields.phone ?? "").replace(/[\s.-]/g, "");
  const address = String(fields.address ?? "").trim();
  const note = String(fields.note ?? "").trim();
  if (!receiver_name || !address) throw new Error("Vui lòng nhập họ tên người nhận và địa chỉ.");
  if (!/^(?:0|\+84)\d{9,10}$/.test(phone)) throw new Error("Số điện thoại phải bắt đầu bằng 0 hoặc +84, theo sau là 9–10 chữ số.");
  const payment_method = fields.payment_method ?? "COD";
  if (!["COD", "PAYOS"].includes(payment_method)) throw new Error("Phương thức thanh toán không hợp lệ.");
  const payload = { receiver_name, phone, address, note, payment_method };
  const coupon = String(fields.coupon_code ?? "").trim().toUpperCase();
  if (coupon) {
    if (!/^[A-Z0-9_-]{1,40}$/.test(coupon)) throw new Error("Mã giảm giá không hợp lệ.");
    if (!Number.isSafeInteger(fields.expected_total) || fields.expected_total < 0) throw new Error("Hãy kiểm tra mã giảm giá trước khi đặt hàng.");
    payload.coupon_code = coupon;
  }
  if (fields.expected_total !== undefined) {
    if (!Number.isSafeInteger(fields.expected_total) || fields.expected_total < 0) throw new Error("Tổng tiền không hợp lệ.");
    payload.expected_total = fields.expected_total;
  }
  if (fields.checkout_key !== undefined) {
    if (typeof fields.checkout_key !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(fields.checkout_key)) throw new Error("Mã giao dịch không hợp lệ.");
    payload.checkout_key = fields.checkout_key;
  }
  return payload;
}
const text = value => typeof value === "string" || typeof value === "number" ? String(value) : "";
export function normalizeOrder(raw, detail = false) {
  if (!raw || typeof raw !== "object") throw new Error("Dữ liệu đơn hàng không hợp lệ.");
  const rows = raw.items ?? raw.order_items;
  if (detail && !Array.isArray(rows)) throw new Error("Máy chủ chưa cung cấp chi tiết sản phẩm của đơn.");
  return {
    id: sku(raw.id ?? raw.order_id), createdAt: text(raw.created_at), status: text(raw.status),
    paymentMethod: text(raw.payment_method), paymentStatus: text(raw.payment_status), total: money(raw.total_amount),
    subtotal: money(raw.subtotal ?? raw.total_amount), discount: money(raw.discount ?? 0), couponCode: text(raw.coupon_code),
    receiverName: text(raw.receiver_name), phone: text(raw.phone), address: text(raw.address), note: text(raw.note),
    items: Array.isArray(rows) ? rows.map(row => ({ name: text(row.product_name ?? row.name) || "Sản phẩm", quantity: quantityOf(row.quantity), unitPrice: money(row.unit_price), lineTotal: money(row.subtotal ?? row.line_total) })) : []
  };
}
export function normalizeOrders(response) {
  const payload = response?.data ?? response;
  const rows = Array.isArray(payload) ? payload : payload?.results ?? payload?.orders;
  if (!Array.isArray(rows)) throw new Error("Máy chủ không trả về danh sách đơn hàng hợp lệ.");
  return { items: rows.map(row => normalizeOrder(row)).sort((a,b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)), hasMore: Boolean(payload?.next) };
}
export function orderId(response) {
  const data = response?.data ?? response;
  return sku(data?.order_id ?? data?.id ?? data?.order?.id);
}
const statuses = { pending: "Chờ xác nhận", confirmed: "Đã xác nhận", shipping: "Đang giao", completed: "Hoàn thành", cancelled: "Đã hủy", canceled: "Đã hủy" };
const payments = { unpaid: "Chưa thanh toán", paid: "Đã thanh toán" };
export const statusLabel = value => statuses[value?.toLowerCase()] ?? (value || "Chưa có dữ liệu");
export const paymentLabel = value => payments[value?.toLowerCase()] ?? (value || "Chưa có dữ liệu");
export const methodLabel = value => value?.toUpperCase() === "COD" ? "Thanh toán khi nhận hàng (COD)" : (value || "Chưa có dữ liệu");
export function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value || "Chưa có dữ liệu" : date.toLocaleString("vi-VN");
}
