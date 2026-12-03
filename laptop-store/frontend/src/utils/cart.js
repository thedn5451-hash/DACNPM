import { normalizeProduct } from "./normalizeProduct.js";

export const GUEST_CART_KEY = "guest_cart";
export const EMPTY_CART = { items: [], total: 0 };
export function money(value) {
  if ((typeof value !== "number" && typeof value !== "string") || String(value).trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
export function sku(value) {
  if ((typeof value !== "string" && typeof value !== "number") || !String(value).trim()) throw new Error("Mã sản phẩm không hợp lệ.");
  return String(value);
}
export function quantityOf(value, allowZero = false) {
  const n = money(value);
  if (!Number.isSafeInteger(n) || n < (allowZero ? 0 : 1)) throw new Error("Số lượng không hợp lệ.");
  return n;
}
export function normalizeGuest(items) {
  if (!Array.isArray(items)) throw new Error("Giỏ tạm không hợp lệ.");
  const result = new Map();
  for (const item of items) {
    const id = sku(item.productId);
    result.set(id, quantityOf((result.get(id) || 0) + quantityOf(item.quantity)));
  }
  return [...result].map(([productId, quantity]) => ({ productId, quantity }));
}
export function readGuest(storage) {
  const raw = storage.getItem(GUEST_CART_KEY);
  return raw === null ? [] : normalizeGuest(JSON.parse(raw));
}
export function writeGuest(storage, items) {
  storage.setItem(GUEST_CART_KEY, JSON.stringify(normalizeGuest(items)));
}
export function editGuest(items, id, amount, add = false) {
  id = sku(id);
  amount = quantityOf(amount, !add);
  const map = new Map(items.map(item => [item.productId, item.quantity]));
  if (!add && !map.has(id)) throw new Error("Sản phẩm không có trong giỏ.");
  const next = add ? quantityOf((map.get(id) || 0) + amount) : amount;
  if (next) map.set(id, next); else map.delete(id);
  return [...map].map(([productId, quantity]) => ({ productId, quantity }));
}
export function normalizeCart(payload) {
  payload = payload?.data ?? payload;
  const rows = Array.isArray(payload) ? payload : payload?.items ?? payload?.cart_items ?? payload?.results;
  if (!Array.isArray(rows)) throw new Error("Máy chủ không trả về danh sách giỏ hàng hợp lệ.");
  const seen = new Set();
  const items = rows.map(item => {
    const raw = item.product && typeof item.product === "object" ? item.product : item;
    const product = normalizeProduct({ ...raw,
      id: item.product_id ?? item.productId ?? raw.id,
      name: item.product_name ?? item.name ?? raw.name,
      price: money(item.unit_price ?? item.price ?? raw.price),
      image_url: item.image_url ?? raw.image_url ?? raw.image,
      available_quantity: money(item.available_quantity ?? item.stock ?? raw.available_quantity ?? raw.stock ?? raw.quantity_on_hand)
    });
    // Missing/invalid money or stock must stay unknown, not become zero or a fallback price.
    product.price = money(item.unit_price ?? item.price ?? raw.price);
    product.stock = money(item.available_quantity ?? item.stock ?? raw.available_quantity ?? raw.stock ?? raw.quantity_on_hand);
    if (seen.has(product.id)) throw new Error("Máy chủ trả về dòng giỏ trùng SKU.");
    seen.add(product.id);
    return { product, quantity: quantityOf(item.quantity), lineTotal: money(item.subtotal ?? item.line_total ?? item.total_price) };
  });
  return { items, total: money(payload?.total_amount ?? payload?.total ?? payload?.subtotal) };
}
export function checkPreview(cart, requested) {
  if (cart.items.length !== requested.length || requested.some(row => {
    const item = cart.items.find(i => i.product.id === row.productId);
    return !item || item.quantity !== row.quantity || !Number.isSafeInteger(item.product.stock) || row.quantity > item.product.stock || money(item.product.price) === null;
  })) throw new Error("Giỏ tạm chưa được xác nhận đúng số lượng hoặc tồn kho. Vui lòng kiểm tra lại.");
  if (requested.length && cart.total === null) throw new Error("Máy chủ chưa trả tổng tiền giỏ hàng.");
  return cart;
}
export function canCheckout(cart) {
  return cart.items.length > 0 && money(cart.total) !== null && cart.items.every(({ product, quantity }) => Number.isSafeInteger(quantity) && quantity > 0 && Number.isSafeInteger(product.stock) && product.stock >= quantity && money(product.price) !== null);
}
export function cartFingerprint(cart) {
  return JSON.stringify([cart.total, cart.items.map(i => [i.product.id, i.quantity, i.product.price, i.lineTotal]).sort((a,b) => a[0].localeCompare(b[0]))]);
}
