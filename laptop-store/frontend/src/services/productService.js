import api from "./api.js";
import { normalizeProduct } from "../utils/normalizeProduct.js";
import { buildProductParams, normalizeProductList } from "../utils/catalog.js";

export async function getProducts(criteria = {}, { signal } = {}) {
  const response = await api.get("/api/products/", {
    params: buildProductParams(criteria), signal, skipAuth: true
  });
  return normalizeProductList(response.data);
}

export async function getProductDetail(id, { signal } = {}) {
  const response = await api.get(`/api/products/${encodeURIComponent(String(id))}/`, { signal, skipAuth: true });
  const payload = response.data?.data ?? response.data;
  const product = normalizeProduct(payload.product || payload);
  if (product.id !== String(id)) throw new Error("Mã SKU trả về không khớp sản phẩm yêu cầu.");
  return product;
}
