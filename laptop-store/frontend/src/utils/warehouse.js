import { adminId } from "./admin.js";
export function integer(value, min, max, label) {
  const text = String(value ?? "").trim();
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(Number(text)) || Number(text) < min || Number(text) > max) throw new Error(`${label} không hợp lệ.`);
  return Number(text);
}
export const money = value => integer(value, 0, 999999999999, "Giá VND");
export function serialList(text) {
  const values = String(text ?? "").split(/\r?\n/).map(v => v.trim().toUpperCase()).filter(Boolean);
  if (values.length > 10000 || new Set(values).size !== values.length || values.some(v=>v.length > 120 || /\s/.test(v))) throw new Error("Serial/IMEI trùng hoặc không hợp lệ.");
  return values;
}
export function receiptPayload(fields, lines) {
  const code = String(fields.receipt_code ?? "").trim();
  if (!code || code.length > 60 || !lines.length || lines.length > 100) throw new Error("Cần mã phiếu và từ 1–100 dòng hàng.");
  const details = lines.map(line => {
    const quantity = integer(line.quantity, 1, 100000, "Số lượng nhập");
    const serials = serialList(line.serials);
    if (serials.length > quantity) throw new Error("Số serial vượt số lượng nhập.");
    return { product: adminId(line.product), quantity, unit_cost: money(line.unit_cost), serials };
  });
  const serials = details.flatMap(d=>d.serials);
  if (new Set(details.map(d=>d.product)).size !== details.length || new Set(serials).size !== serials.length || serials.length > 10000) throw new Error("Trùng SKU hoặc serial trong phiếu, hoặc quá nhiều serial.");
  return {receipt_code:code, supplier:adminId(fields.supplier), note:String(fields.note ?? "").trim(), details};
}
export function policyPayload(fields) {
  const percentage = (value,max) => {
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(String(value)) || Number(value)>max) throw new Error("Tỷ lệ phần trăm không hợp lệ.");
    return String(value);
  };
  return {name:fields.name.trim(), category:fields.category ? adminId(fields.category) : null, min_margin:percentage(fields.min_margin,99.99), max_discount:percentage(fields.max_discount,100), slow_moving_days:integer(fields.slow_moving_days,1,36500,"Số ngày"), auto_enabled:fields.auto_enabled === "true"};
}
