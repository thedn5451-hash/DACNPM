import test from "node:test";
import assert from "node:assert/strict";
import { buildProductParams, readCatalogFilters, patchCatalogParams, filterSelection, initialVariantIndex, resolveVariant, canBuy, validatePrice } from "../src/utils/catalog.js";
import { normalizeProduct } from "../src/utils/normalizeProduct.js";
import { productPayload } from "../src/utils/admin.js";
import api from "../src/services/api.js";
import { getProducts, getProductDetail } from "../src/services/productService.js";

const sample = { id: "SKU-16", name: "Laptop", stock: 0, price: 200, images: ["https://example.com/b.png"], specs: { RAM: "16 GB" }, variants: [{ id: "SKU-8", name: "Laptop 8", price: 100, stock: 5, specs: { RAM: "8 GB" } }, { id: "SKU-16", name: "Laptop 16", price: 200, stock: 0, specs: { RAM: "16 GB" } }] };
const form = { model: "1", sku: "SKU-16", name: "Laptop", price: "200", stock: "0", is_active: "true" };

test("repeated filter values, deduplication and allowlist", () => {
  const p = buildProductParams({ query: " ASUS TUF ", filters: { brand: ["ASUS", "Lenovo", "ASUS"], ram_gb: ["8", "16"], min_price: "0", unsupported: "1" }, sort: "newest" });
  assert.deepEqual(p.getAll("brand"), ["ASUS", "Lenovo"]);
  assert.deepEqual(p.getAll("ram_gb"), ["8", "16"]);
  assert.equal(p.get("q"), "ASUS TUF"); assert.equal(p.get("min_price"), "0"); assert.equal(p.has("unsupported"), false);
});
test("URL keeps search and sort and removing one chip does not clear other filters", () => {
  const p = new URLSearchParams("q=TUF&sort=price_desc&brand=ASUS&brand=Lenovo&page=2&ram_gb=16");
  assert.deepEqual(readCatalogFilters(p), { brand: ["ASUS", "Lenovo"], ram_gb: ["16"] });
  const next = patchCatalogParams(p, { brand: ["Lenovo"] });
  assert.equal(next.get("q"), "TUF"); assert.equal(next.get("sort"), "price_desc"); assert.equal(next.get("ram_gb"), "16"); assert.deepEqual(next.getAll("brand"), ["Lenovo"]); assert.equal(next.has("page"), false);
  assert.equal(patchCatalogParams(next, { brand: [] }).has("brand"), false);
});
test("multi-selection and old single-selection metadata", () => {
  assert.deepEqual(filterSelection(["ASUS"], "Lenovo", true, true), ["ASUS", "Lenovo"]);
  assert.deepEqual(filterSelection(["ASUS", "Lenovo"], "ASUS", false, true), ["Lenovo"]);
  assert.deepEqual(filterSelection(["ASUS"], "Lenovo", true, false), ["Lenovo"]);
});
test("detail initializes requested SKU, not cheapest sibling", () => {
  const product = normalizeProduct(sample);
  assert.equal(initialVariantIndex(product), 1);
  assert.equal(initialVariantIndex({ ...product, variants: [product.variants[0]] }), -1);
  assert.equal(canBuy(resolveVariant(product, product.variants[1])), false);
  assert.equal(canBuy(resolveVariant(product, product.variants[0])), true);
});
test("do not borrow images or reviews from another SKU", () => {
  const product = normalizeProduct({ ...sample, rating: 5, review_count: 2 });
  const other = resolveVariant(product, { id: "SKU-8", name: "Other", stock: 2, price: 100 });
  assert.deepEqual(other.images, []); assert.equal(other.rating, null); assert.equal(other.reviewCount, null);
});
test("structured specs omit missing values and images deduplicate", () => {
  const p = normalizeProduct({ ...sample, specs: { RAM: "16 GB", CPU: null, GPU: "", SSD: 512 }, images: ["a", "a"], image_url: "a" });
  assert.deepEqual(p.specs, ["RAM: 16 GB", "SSD: 512"]); assert.deepEqual(p.images, ["a"]);
});
test("price cap follows Django decimal field", () => {
  assert.equal(validatePrice("0", "999999999999"), ""); assert.ok(validatePrice("0", "1000000000000"));
});
test("admin optional technical fields, clear values and validate images", () => {
  const p = productPayload({ ...form, cpu: " Intel i5 ", ram_gb: "16", storage_gb: "", image_urls: "https://example.com/a.png\nhttps://example.com/a.png" });
  assert.equal(p.cpu, "Intel i5"); assert.equal(p.ram_gb, 16); assert.equal(p.storage_gb, null); assert.deepEqual(p.image_urls, ["https://example.com/a.png"]);
  for (const patch of [{ ram_gb: "0" }, { storage_gb: "1.5" }, { image_urls: "ftp://example.com/x" }, { cpu: "a".repeat(161) }]) assert.throws(() => productPayload({ ...form, ...patch }));
});
test("Axios catalog uses repeated params and validates SKU returned by server", async () => {
  const old = api.defaults.adapter;
  try {
    api.defaults.adapter = async config => {
      assert.equal(config.skipAuth, true);
      if (config.url === "/api/products/") {
        assert.deepEqual(config.params.getAll("brand"), ["ASUS", "Lenovo"]);
        return { config, status: 200, data: { results: [sample], count: 1, next: false } };
      }
      return { config, status: 200, data: sample };
    };
    assert.equal((await getProducts({ filters: { brand: ["ASUS", "Lenovo"] } })).items[0].id, sample.id);
    assert.equal((await getProductDetail(sample.id)).id, sample.id);
    await assert.rejects(() => getProductDetail("wrong"), /khớp/);
  } finally { api.defaults.adapter = old; }
});
