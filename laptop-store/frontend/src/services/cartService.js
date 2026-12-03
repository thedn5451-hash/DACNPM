import api from "./api.js";
import { normalizeCart, normalizeGuest, quantityOf, sku, EMPTY_CART } from "../utils/cart.js";
const base = "/api/cart";
const itemPath = id => `${base}/items/${encodeURIComponent(sku(id))}`;
export async function previewGuestCart(items, options = {}) {
  const clean = normalizeGuest(items);
  if (!clean.length) return EMPTY_CART;
  return normalizeCart((await api.post(`${base}/preview`, { items: clean }, { ...options, skipAuth: true })).data);
}
export async function getCart(options = {}) {
  return normalizeCart((await api.get(base, options)).data);
}
export async function mergeGuestCart(items, options = {}) {
  return (await api.post(`${base}/merge`, { items: normalizeGuest(items) }, options)).data;
}
export async function addCartItem(id, quantity = 1, options = {}) {
  await api.post(`${base}/items`, { productId: sku(id), quantity: quantityOf(quantity) }, options);
}
export async function updateCartItem(id, quantity, options = {}) {
  const n = quantityOf(quantity, true);
  if (!n) return removeCartItem(id, options);
  await api.put(itemPath(id), { quantity: n }, options);
}
export async function removeCartItem(id, options = {}) { await api.delete(itemPath(id), options); }
export async function clearCart(options = {}) { await api.delete(base, options); }
