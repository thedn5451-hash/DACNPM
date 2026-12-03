export const REPORT_TYPES = Object.freeze(["sales", "purchases", "stock"]);
export function reportType(value) {
  if (!REPORT_TYPES.includes(value)) throw new Error("Loại báo cáo không hợp lệ.");
  return value;
}
export function vietnamDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = key => parts.find(p => p.type === key).value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}
export function defaultReportFilters(now) {
  const end = vietnamDate(now);
  return { start: `${end.slice(0, 7)}-01`, end, group: "day", method: "", channel: "" };
}
export function reportParams(type, fields = {}) {
  reportType(type);
  if (type === "stock") return {};
  const { start, end, group, method = "", channel = "" } = fields;
  const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value || "") && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  if (!validDate(start) || !validDate(end) || start > end || end === "9999-12-31") throw new Error("Khoảng ngày không hợp lệ.");
  const days = (Date.parse(end) - Date.parse(start)) / 86400000 + 1;
  if (!["day", "month", "year"].includes(group) || days > 3660 || (group === "day" && days > 366)) throw new Error("Chọn tối đa 3660 ngày (nhóm ngày tối đa 366 ngày).");
  if (!["", "COD", "PAYOS"].includes(method) || !["", "online", "pos"].includes(channel)) throw new Error("Bộ lọc không hợp lệ.");
  return { start, end, group, ...(type === "sales" && method ? { method } : {}), ...(type === "sales" && channel ? { channel } : {}) };
}
export function reportMoney(value) {
  if (value == null || !/^-?\d+$/.test(String(value))) return "—";
  return new Intl.NumberFormat("vi-VN").format(BigInt(value)) + "₫";
}
export function barPercent(value, max) {
  const n = BigInt(value || "0"), m = BigInt(max || "0");
  return m > 0n && n > 0n ? Number(n * 10000n / m) / 100 : 0;
}
