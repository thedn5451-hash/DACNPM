import test from "node:test";
import assert from "node:assert/strict";
import { normalizeProduct } from "../src/utils/normalizeProduct.js";
import { buildProductParams, normalizeProductList, validatePrice, mergeProducts, resolveVariant, variantId, canBuy } from "../src/utils/catalog.js";

const raw = { id: "ASUS-TUF-001", name: "Laptop ASUS", brand: "ASUS", category: ["Gaming"], price: 19990000, stock: 5, image_url: "https://example.test/a.webp", specs: ["RAM: 8 GB"] };
test("giữ SKU dạng chuỗi, ảnh và tồn kho từ A", () => {
  const p = normalizeProduct(raw);
  assert.equal(p.id, "ASUS-TUF-001"); assert.equal(p.price, 19990000); assert.equal(p.stock, 5); assert.deepEqual(p.category, ["Gaming"]); assert.deepEqual(p.images, [raw.image_url]);
});
test("không tạo giá/tồn kho giả khi dữ liệu thiếu", () => {
  const p = normalizeProduct({ id: "A", name: "Laptop", images: [null, {}] });
  assert.equal(p.price, null); assert.equal(p.stock, null); assert.equal(canBuy(p), false); assert.deepEqual(p.images, []);
});
test("gửi tham số tìm kiếm, bộ lọc, sắp xếp và phân trang đúng API", () => {
  const p = buildProductParams({ query: " ASUS ", sort: "price_asc", page: 2, filters: { brand: "ASUS", category: "Gaming", min_price: "0", max_price: "20000000" } });
  assert.deepEqual(Object.fromEntries(p), { q: "ASUS", sort: "price_asc", page: "2", brand: "ASUS", category: "Gaming", min_price: "0", max_price: "20000000" });
  assert.equal(buildProductParams({ query: "  " }).toString(), "");
});
test("đọc response phân trang thực tế của Django", () => {
  const p = normalizeProductList({ count: 18, next: true, results: [raw], facets: { brand: [{value: "ASUS", label: "ASUS"}] }, filter_fields: [{name: "brand"}], sort_options: [{value: "price_asc", label: "Gia tang dan"}] });
  assert.equal(p.count, 18); assert.equal(p.next, true); assert.equal(p.items[0].id, raw.id); assert.equal(p.filterFields[0].name, "brand"); assert.equal(p.sortOptions[0].value, "price_asc");
  assert.throws(() => normalizeProductList({ unexpected: [] }), /không hợp lệ/);
});
test("kiểm tra khoảng giá", () => {
  assert.equal(validatePrice("0", "100"), ""); assert.equal(validatePrice("", ""), "");
  assert.ok(validatePrice("100", "0")); assert.ok(validatePrice("-1", "")); assert.ok(validatePrice("abc", "100")); assert.ok(validatePrice("1.5", "2"));
});
test("tải thêm trang không trùng SKU", () => {
  const first = normalizeProduct(raw); const second = normalizeProduct({ ...raw, id: "B" });
  assert.deepEqual(mergeProducts([first], [first, second]).map(p => p.id), [raw.id, "B"]);
});
test("biến thể khác cập nhật giá, ảnh, thông số, tồn kho", () => {
  const p = normalizeProduct(raw);
  const variant = { id: "B", name: "Laptop 16 GB", price: 22990000, stock: 0, images: ["https://example.test/b.webp"], specs: ["RAM: 16 GB"] };
  const selected = resolveVariant(p, variant);
  assert.equal(selected.id, "B"); assert.equal(selected.price, 22990000); assert.equal(selected.stock, 0); assert.deepEqual(selected.specs, variant.specs); assert.deepEqual(selected.images, variant.images); assert.equal(canBuy(selected), false);
});
test("biến thể thiếu dữ liệu không mượn giá/tồn kho SKU khác", () => {
  const p = normalizeProduct(raw); const selected = resolveVariant(p, { id: "B" });
  assert.equal(selected.price, null); assert.equal(selected.stock, null); assert.deepEqual(selected.specs, []); assert.equal(canBuy(selected), false); assert.equal(variantId({ name: "invalid" }), null);
});
test("response chi tiết của Django có đúng biến thể cùng SKU", () => {
  const p = normalizeProduct({ ...raw, variants: [{id: raw.id, name: raw.name, price: raw.price, stock: raw.stock}] });
  const v = resolveVariant(p, p.variants[0]); assert.equal(v.id, raw.id); assert.equal(v.price, raw.price); assert.equal(v.stock, raw.stock); assert.equal(canBuy(v), true);
});
