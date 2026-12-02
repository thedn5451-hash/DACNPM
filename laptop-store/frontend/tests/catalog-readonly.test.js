import test from "node:test";
import assert from "node:assert/strict";
import api from "../src/services/api.js";
import { getApiErrorMessage } from "../src/services/api.js";
test("catalog rejects writes before network", async () => {
  await assert.rejects(() => api.post("/api/cart/items", {}), /chỉ hỗ trợ đọc/);
});
test("public requests do not send credentials", async () => {
  const old = api.defaults.adapter;
  try {
    api.defaults.adapter = async config => {
      assert.equal(config.headers.get("Authorization"), undefined);
      return {config, status: 200, data: {}};
    };
    await api.get("/api/products/", {headers: {Authorization: "Bearer test"}});
  } finally { api.defaults.adapter = old; }
});
test("catalog errors preserve validation and timeout messages", () => {
  assert.match(getApiErrorMessage({response:{status:400,data:{min_price:["Sai giá"]}}}), /Sai giá/);
  assert.match(getApiErrorMessage({code:"ECONNABORTED"}), /thời gian/);
});
