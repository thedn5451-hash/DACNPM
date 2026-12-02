import { normalizeProduct } from "./normalizeProduct.js";

export const fieldName = field => typeof field === "string" ? field : field?.name || field?.key || "";
export const MULTI_FIELDS = ["brand", "category", "cpu", "ram_gb", "storage_gb", "gpu", "screen"];
export const FILTER_FIELDS = [...MULTI_FIELDS, "min_price", "max_price"];
export const SORT_VALUES = ["relevance", "price_asc", "price_desc", "name_asc", "name_desc", "newest"];
export function readCatalogFilters(params) {
  return Object.fromEntries(FILTER_FIELDS.flatMap(key => {
    const values = [...new Set(params.getAll(key).filter(Boolean))];
    return values.length ? [[key, MULTI_FIELDS.includes(key) ? values : values[0]]] : [];
  }));
}
export function patchCatalogParams(params, patch) {
  const next = new URLSearchParams(params);
  for (const [key, value] of Object.entries(patch)) {
    if (![...FILTER_FIELDS, "q", "sort"].includes(key)) continue;
    next.delete(key);
    for (const entry of Array.isArray(value) ? [...new Set(value)] : [value]) {
      if (entry != null && entry !== "" && !(key === "sort" && entry === "relevance")) next.append(key, String(entry));
    }
  }
  next.delete("page");
  return next;
}
export function filterSelection(value, option, checked, multiple) {
  const current = Array.isArray(value) ? value : value ? [value] : [];
  return checked ? multiple ? [...new Set([...current, option])] : [option] : current.filter(v => v !== option);
}
export function initialVariantIndex(product) {
  return product.variants.findIndex(v => variantId(v) === product.id);
}
const labels = { cpu: "CPU", ram_gb: "RAM", storage_gb: "Dung lượng lưu trữ", gpu: "GPU", screen: "Màn hình", name_desc: "Tên Z–A", newest: "Mới cập nhật", brand: "Thương hiệu", category: "Danh mục", min_price: "Giá tối thiểu", max_price: "Giá tối đa", relevance: "Liên quan", price_asc: "Giá tăng dần", price_desc: "Giá giảm dần", name_asc: "Tên A–Z" };
export const fieldLabel = field => labels[fieldName(field)] || field?.label || fieldName(field).replaceAll("_", " ");
export const sortLabel = option => labels[option.value] || option.label;
export function normalizeOptions(values) {
  if (!Array.isArray(values)) return [];
  return values.map(entry => typeof entry === "string" ? { value: entry, label: entry } : {
    value: String(entry?.value ?? entry?.id ?? entry?.key ?? ""),
    label: String(entry?.label ?? entry?.name ?? entry?.value ?? entry?.key ?? ""),
    count: entry?.count
  }).filter(entry => entry.value && entry.label);
}
export function buildProductParams({ query = "", filters = {}, sort = "relevance", page = 1 } = {}) {
  const params = new URLSearchParams();
  if (query.trim()) params.set("q", query.trim());
  if (sort !== "relevance") params.set("sort", sort);
  if (page > 1) params.set("page", String(page));
  for (const [key, value] of Object.entries(filters)) {
    if (!FILTER_FIELDS.includes(key)) continue;
    for (const entry of Array.isArray(value) ? [...new Set(value)] : [value]) {
      if (entry !== "" && entry != null) params.append(key, String(entry));
    }
  }
  return params;
}
export function normalizeProductList(response) {
  const payload = response?.data ?? response;
  const raw = Array.isArray(payload) ? payload : payload?.results || payload?.products || payload?.items;
  if (!Array.isArray(raw)) throw new Error("API danh sách sản phẩm trả về cấu trúc không hợp lệ.");
  const count = payload.count ?? payload.total;
  return {
    items: raw.map(normalizeProduct),
    count: count != null && Number.isFinite(Number(count)) ? Number(count) : null,
    next: Boolean(payload.next || payload.has_more),
    facets: payload.facets && typeof payload.facets === "object" ? payload.facets : {},
    filterFields: Array.isArray(payload.filter_fields) ? payload.filter_fields : [],
    sortOptions: normalizeOptions(payload.sort_options || ["relevance"])
  };
}
export function validatePrice(min, max) {
  for (const value of [min, max]) {
    if (value !== "" && (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) > 999999999999)) return "Giá phải là số nguyên không âm hợp lệ.";
  }
  if (min !== "" && max !== "" && Number(min) > Number(max)) return "Giá tối thiểu không thể lớn hơn giá tối đa.";
  return "";
}
export function mergeProducts(previous, next) {
  return [...new Map([...previous, ...next].map(item => [item.id, item])).values()];
}
export function variantId(variant) {
  const id = variant?.id ?? variant?.product_id ?? variant?.productId ?? variant?.sku;
  return id == null || id === "" ? null : String(id);
}
export function resolveVariant(product, variant) {
  if (!variant) return product;
  const id = variantId(variant);
  // Không lấy giá, tồn kho hoặc cấu hình của SKU khác khi API thiếu dữ liệu.
  const sameSku = id === product.id;
  const ownImages = variant.images ?? variant.product_images ?? variant.gallery;
  const ownImage = variant.image_url ?? variant.image ?? variant.thumbnail;
  return normalizeProduct({
    id: id || product.id,
    name: variant.name || variant.label || product.name,
    brand: variant.brand ?? product.brand,
    category: variant.categories ?? variant.category ?? product.category,
    price: variant.price ?? variant.selling_price ?? variant.current_price ?? (sameSku ? product.price : null),
    original_price: variant.original_price ?? variant.old_price ?? (sameSku ? product.originalPrice : null),
    available_quantity: variant.available_quantity ?? variant.stock ?? variant.quantity_on_hand ?? (sameSku ? product.stock : null),
    images: ownImages ?? (ownImage || !sameSku ? [] : product.images),
    image_url: ownImage,
    specs: variant.specs ?? variant.attributes ?? variant.specifications ?? (sameSku ? product.specs : []),
    description: variant.description ?? product.description,
    rating: variant.rating ?? (sameSku ? product.rating : null),
    review_count: variant.review_count ?? (sameSku ? product.reviewCount : null)
  });
}
export function canBuy(product) {
  return Boolean(product && Number.isSafeInteger(product.stock) && product.stock > 0 && Number.isFinite(product.price) && product.price >= 0);
}
