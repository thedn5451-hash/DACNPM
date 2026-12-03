import { ROLE, STAFF_ROLES } from "./permissions.js";
export const ADMIN_PAGES = Object.freeze([
  { path: "/admin", title: "Dashboard", icon: "◫", scope: "dashboard.read" },
  { path: "/admin/reports", title: "Báo cáo thống kê", icon: "▥", scope: "reports.read" },
  { path: "/admin/models", title: "Mẫu sản phẩm", icon: "▦", scope: "catalog.read" },
  { path: "/admin/products", title: "Biến thể sản phẩm", icon: "▤", scope: "catalog.read" },
  { path: "/admin/brands", title: "Thương hiệu", icon: "◈", scope: "catalog.read" },
  { path: "/admin/categories", title: "Danh mục", icon: "▥", scope: "catalog.read" },
  { path: "/admin/attributes", title: "Thuộc tính", icon: "≡", scope: "catalog.read" },
  { path: "/admin/attribute-options", title: "Tùy chọn thuộc tính", icon: "☷", scope: "catalog.read" },
  { path: "/admin/attribute-values", title: "Cấu hình theo SKU", icon: "⚙", scope: "catalog.read" },
  { path: "/admin/reviews", title: "Đánh giá", icon: "☆", scope: "reviews.manage" },
  { path: "/admin/suppliers", title: "Nhà cung cấp", icon: "◇", scope: "inventory.read" },
  { path: "/admin/purchase-receipts", title: "Phiếu nhập", icon: "▣", scope: "inventory.read" },
  { path: "/admin/stock", title: "Tồn kho", icon: "▧", scope: "inventory.read" },
  { path: "/admin/batches", title: "Lô hàng", icon: "▦", scope: "inventory.read" },
  { path: "/admin/serials", title: "Serial / IMEI", icon: "#", scope: "inventory.read" },
  { path: "/admin/inventory-transactions", title: "Biến động kho", icon: "↕", scope: "inventory.read" },
  { path: "/admin/pricing", title: "Giá bán", icon: "₫", scope: "pricing.read" },
  { path: "/admin/price-policies", title: "Chính sách giá", icon: "⚖", scope: "pricing.read" },
  { path: "/admin/price-history", title: "Lịch sử giá", icon: "↺", scope: "pricing.read" },
  { path: "/admin/price-alerts", title: "Cảnh báo giá", icon: "!", scope: "pricing.read" },
  { path: "/admin/orders", title: "Đơn hàng", icon: "▣", scope: "orders.manage" },
  { path: "/admin/pos", title: "Bán tại quầy", icon: "₫", scope: "orders.manage" },
  { path: "/admin/promotions", title: "Khuyến mãi", icon: "%", scope: "promotions.manage" },
  { path: "/admin/coupons", title: "Mã giảm giá", icon: "◇", scope: "promotions.manage" },
  { path: "/admin/employees", title: "Nhân viên", icon: "♙", scope: "roles.manage" },
  { path: "/admin/users", title: "Tài khoản", icon: "♟", scope: "roles.manage" },
  { path: "/admin/customers", title: "Khách hàng", icon: "♧", scope: "accounts.read" },
  { path: "/admin/roles", title: "Vai trò & quyền", icon: "◎", scope: "roles.manage" }
]);
export function hasAdminScope(user, scope) {
  if (!user || !STAFF_ROLES.includes(user.role)) return false;
  if (user.role === ROLE.ADMIN) return true;
  if (scope === "roles.manage") return false;
  const scopes = Array.isArray(user.permissions) ? user.permissions : [];
  return scopes.includes(scope) || (["inventory.read","pricing.read"].includes(scope) && scopes.includes(scope.replace(".read", ".write"))) || (scope === "catalog.read" && scopes.includes("catalog.write")) || (scope === "accounts.read" && scopes.includes("accounts.write"));
}
export const visibleAdminPages = user => ADMIN_PAGES.filter(p => hasAdminScope(user, p.scope));
export const isStaffRoleName = name => name === ROLE.EMPLOYEE || (typeof name === "string" && name.startsWith("Staff: "));
export const assignedRoleNames = fields => Object.keys(fields).filter(k => k.startsWith("role:") && fields[k] === "on").map(k => k.slice(5));
export const selectedScopes = fields => Object.keys(fields).filter(k => k.startsWith("scope:") && fields[k] === "on").map(k => k.slice(6));
export function adminId(value) {
  if (!/^[1-9]\d*$/.test(String(value)) || !Number.isSafeInteger(Number(value))) throw new Error("ID quản trị không hợp lệ.");
  return Number(value);
}
function required(value, label, max) {
  const text = String(value ?? "").trim();
  if (!text || text.length > max) throw new Error(`${label} phải có từ 1 đến ${max} ký tự.`);
  return text;
}
function active(value) {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  throw new Error("Trạng thái không hợp lệ.");
}
export function modelPayload(fields) {
  const image_url = String(fields.image_url ?? "").trim();
  if (image_url) {
    let url;
    try { url = new URL(image_url); } catch { throw new Error("URL hình ảnh không hợp lệ."); }
    if (!["http:", "https:"].includes(url.protocol) || image_url.length > 200) throw new Error("URL hình ảnh phải là HTTP(S), tối đa 200 ký tự.");
  }
  return { name: required(fields.name, "Tên mẫu", 200), brand: adminId(fields.brand), category: adminId(fields.category), description: String(fields.description ?? "").trim(), image_url, is_active: active(fields.is_active) };
}
export function productPayload(fields) {
  const price = String(fields.price ?? "").trim();
  const stock = String(fields.stock ?? "").trim();
  if (!/^\d{1,12}$/.test(price)) throw new Error("Giá bán phải là số nguyên không âm, tối đa 12 chữ số.");
  if (!/^\d+$/.test(stock) || !Number.isSafeInteger(Number(stock)) || Number(stock) > 2147483647) throw new Error("Tồn kho phải là số nguyên từ 0 đến 2147483647.");
  const details = {};
  for (const [key, max] of [["cpu", 160], ["gpu", 160], ["screen", 120], ["os", 120]]) {
    if (!(key in fields)) continue;
    const value = String(fields[key] ?? "").trim();
    if (value.length > max) throw new Error(`${key} tối đa ${max} ký tự.`);
    details[key] = value;
  }
  for (const key of ["ram_gb", "storage_gb"]) {
    if (!(key in fields)) continue;
    const value = String(fields[key] ?? "").trim();
    if (value && (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 2147483647)) throw new Error(`${key} phải là số nguyên dương hợp lệ.`);
    details[key] = value ? Number(value) : null;
  }
  if ("image_urls" in fields) {
    const urls = [...new Set((Array.isArray(fields.image_urls) ? fields.image_urls : String(fields.image_urls ?? "").split(/\r?\n/)).map(v => String(v).trim()).filter(Boolean))];
    if (urls.length > 12) throw new Error("Tối đa 12 URL ảnh.");
    for (const value of urls) {
      let url;
      try { url = new URL(value); } catch { throw new Error("URL ảnh không hợp lệ."); }
      if (!["http:", "https:"].includes(url.protocol) || value.length > 2000) throw new Error("URL ảnh phải là HTTP(S), tối đa 2000 ký tự.");
    }
    details.image_urls = urls;
  }
  return { ...details, model: adminId(fields.model), sku: required(fields.sku, "SKU", 100), name: required(fields.name, "Tên biến thể", 200), price: Number(price), stock: Number(stock), is_active: active(fields.is_active) };
}
export function employeePayload(fields) {
  const username = required(fields.username, "Tên đăng nhập", 150);
  if (username.length < 3) throw new Error("Tên đăng nhập phải có ít nhất 3 ký tự.");
  const password = String(fields.password ?? "");
  if (password.length < 8) throw new Error("Mật khẩu phải có ít nhất 8 ký tự.");
  return { username, email: String(fields.email ?? "").trim(), first_name: String(fields.first_name ?? "").trim(), last_name: String(fields.last_name ?? "").trim(), password, role: ROLE.EMPLOYEE };
}
export const isEmployeeRow = row => row.is_superuser === true || (Array.isArray(row.roles) && row.roles.some(isStaffRoleName));
export const canToggleUser = row => row.is_superuser === false;
export function adminPrice(value) {
  if (value === null || value === undefined || value === "" || !Number.isFinite(Number(value))) return "—";
  return new Intl.NumberFormat("vi-VN").format(Number(value)) + "₫";
}
