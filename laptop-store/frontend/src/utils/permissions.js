// ProfileView returns a single role, not a granular permission list.
// Match the backend's IsAdmin and IsEmployee checks, fail closed otherwise.
export const ROLE = Object.freeze({ ADMIN: "Admin", EMPLOYEE: "Employee", CUSTOMER: "Customer", UNASSIGNED: "Unassigned" });
export const STAFF_ROLES = Object.freeze([ROLE.ADMIN, ROLE.EMPLOYEE]);
export const ROLE_LABELS = Object.freeze({ Admin: "Quản trị viên", Employee: "Nhân viên", Customer: "Khách hàng", Unassigned: "Chưa được cấp vai trò" });
export function hasRole(user, roles = []) {
  return Boolean(user && Array.isArray(roles) && roles.includes(user.role));
}
export function safeReturnTo(value, fallback = "/profile") {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  try {
    const url = new URL(value, "https://laptopstore.invalid");
    if (url.origin !== "https://laptopstore.invalid" || /^\/(login|register)(\/|$)/.test(url.pathname)) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch { return fallback; }
}
