// HTTP smoke check using the real frontend service modules. No cart/order writes.
// Optional credentials must be supplied via environment (never command arguments or Git).
import assert from "node:assert/strict";
const storage = new Map();
globalThis.sessionStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: key => storage.delete(key),
};
globalThis.window = { LAPTOPIA_API_BASE: process.env.LAPTOPSTORE_SMOKE_BASE || "http://127.0.0.1:8000" };
const productService = await import("../src/services/productService.js");
const auth = await import("../src/services/authService.js");
const { session } = await import("../src/services/session.js");
const orders = await import("../src/services/orderService.js");
const { default: api } = await import("../src/services/api.js");
try {
  const list = await productService.getProducts();
  assert.ok(Array.isArray(list.items));
  if (list.items.length) {
    const item = await productService.getProductDetail(list.items[0].id);
    assert.equal(item.id, list.items[0].id);
  }
  const preview = await api.post("/api/cart/preview", { items: [] }, { skipAuth: true });
  assert.equal(preview.data.total_amount, 0);
  console.log(`PASS catalog, detail if present, guest preview; ${list.count ?? list.items.length} catalog rows`);
  const username = process.env.LAPTOPSTORE_SMOKE_USERNAME;
  const password = process.env.LAPTOPSTORE_SMOKE_PASSWORD;
  if (username || password) {
    assert.ok(username && password, "Provide both smoke username and password via environment.");
    session.replace(await auth.loginUser({ username, password }));
    const user = await auth.getProfile();
    assert.equal(user.username, username);
    const cart = await api.get("/api/cart");
    assert.ok(Array.isArray(cart.data.items));
    await orders.getOrders();
    console.log("PASS JWT login, profile, own cart, order history");
    if (user.role === "Admin" || user.permissions?.includes("reports.read")) {
      for (const name of ["sales", "purchases", "stock"]) {
        const result = await api.get(`/api/accounts/admin/reports/${name}/`);
        assert.ok(result.data.summary);
      }
      const csv = await api.get("/api/accounts/admin/reports/sales/", { params: { export: "csv" }, responseType: "text" });
      assert.match(csv.headers["content-type"], /text\/csv/);
      console.log("PASS reports and CSV over HTTP");
    }
    await auth.revokeSession();
    session.clear();
    console.log("PASS logout");
  }
} catch (error) {
  // Do not print Axios config, headers, request bodies, or credentials.
  console.error("FAIL smoke check; HTTP status:", error?.response?.status ?? "unavailable", "Check server and configured credentials.");
  process.exitCode = 1;
  if (session.read().refresh) { try { await auth.revokeSession(); } catch { console.error("Could not confirm refresh revocation."); } }
  session.clear();
}
