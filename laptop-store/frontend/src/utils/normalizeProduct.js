export function getValue(source, keys) {
  if (source == null) return undefined;
  for (const key of keys) {
    if (source[key] !== undefined && source[key] !== null && source[key] !== "") return source[key];
  }
  return undefined;
}

function nameOf(value) {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") return getValue(value, ["name", "title", "label"]);
  return undefined;
}

export function normalizeProduct(raw) {
  if (!raw || typeof raw !== "object") throw new Error("Dữ liệu sản phẩm không hợp lệ.");
  const id = getValue(raw, ["id", "product_id", "productId", "slug"]);
  const name = getValue(raw, ["name", "product_name", "title", "model_name"]);
  if (id === undefined || !name) throw new Error("Sản phẩm thiếu mã định danh hoặc tên hiển thị.");

  const rawImages = getValue(raw, ["images", "product_images", "gallery"]);
  const images = Array.isArray(rawImages)
    ? rawImages.map((image) => typeof image === "string" ? image : getValue(image, ["url", "image_url", "src"])).filter(image => typeof image === "string" && image.trim())
    : [];
  const primaryImage = getValue(raw, ["image_url", "image", "thumbnail", "primary_image"]);
  if (typeof primaryImage === "string" && !images.includes(primaryImage)) images.unshift(primaryImage);

  const rawSpecs = getValue(raw, ["specs", "attributes", "specifications"]);
  const specs = Array.isArray(rawSpecs)
    ? rawSpecs.map((item) => typeof item === "string" ? item : [nameOf(item?.attribute || item), getValue(item || {}, ["value", "display_value"])].filter(Boolean).join(": "))
    : rawSpecs && typeof rawSpecs === "object"
      ? Object.entries(rawSpecs).filter(([, value]) => value != null && value !== "" && (typeof value === "string" || typeof value === "number" || nameOf(value))).map(([key, value]) => `${key}: ${nameOf(value) || value}`)
      : [];
  const priceValue = getValue(raw, ["price", "selling_price", "current_price"]);
  const oldPriceValue = getValue(raw, ["original_price", "old_price", "list_price"]);
  const stockValue = getValue(raw, ["available_quantity", "stock", "quantity_on_hand"]);
  const ratingValue = getValue(raw, ["rating", "average_rating"]);
  const reviewCount = getValue(raw, ["review_count", "reviews_count"]);
  const categories = getValue(raw, ["categories", "category"]);
  const variants = getValue(raw, ["variants", "product_variants"]);

  return {
    ...raw,
    id: String(id),
    name: String(name),
    brand: nameOf(getValue(raw, ["brand", "brand_name", "manufacturer"])),
    category: Array.isArray(categories) ? categories.map(nameOf).filter(Boolean) : [nameOf(categories)].filter(Boolean),
    images: [...new Set(images)],
    specs: specs.filter(Boolean),
    price: Number.isFinite(Number(priceValue)) && priceValue !== undefined ? Number(priceValue) : null,
    originalPrice: Number.isFinite(Number(oldPriceValue)) && oldPriceValue !== undefined ? Number(oldPriceValue) : null,
    stock: Number.isFinite(Number(stockValue)) && stockValue !== undefined ? Number(stockValue) : null,
    rating: Number.isFinite(Number(ratingValue)) && ratingValue !== undefined ? Number(ratingValue) : null,
    reviewCount: Number.isFinite(Number(reviewCount)) && reviewCount !== undefined ? Number(reviewCount) : null,
    variants: Array.isArray(variants) ? variants.filter(item => item && typeof item === "object") : [],
    description: getValue(raw, ["description", "short_description"])
  };
}

