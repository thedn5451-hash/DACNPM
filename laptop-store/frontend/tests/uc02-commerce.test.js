import test from "node:test";
import assert from "node:assert/strict";
import axios from "axios";
const memory = new Map();
Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: { getItem: k => memory.get(k) ?? null, setItem: (k,v) => memory.set(k,v), removeItem: k => memory.delete(k) } });
let handler;
axios.defaults.adapter = config => handler(config);
const { session } = await import("../src/services/session.js");
const { getReviews, submitReview, reviewPayload } = await import("../src/services/reviewService.js");
const { createOrder } = await import("../src/services/orderService.js");
const { mergeGuestCart } = await import("../src/services/cartService.js");
const { createCartStore } = await import("../src/context/cartStore.js");
const { EMPTY_CART, normalizeCart } = await import("../src/utils/cart.js");
const response = (config, data) => Promise.resolve({ config, data, status: 200, statusText: "OK", headers: {} });
const fields = { receiver_name: "A", phone: "0912345678", address: "B", note: "" };

test("public reviews omit JWT and use approved aggregate from server", async () => {
  session.replace({access:"token", refresh:"refresh"});
  handler = config => {
    assert.equal(config.url, "/api/products/TUF-16/reviews");
    assert.equal(config.headers.get("Authorization"), undefined);
    assert.equal(config.params.page, 2);
    return response(config, {count: 11, average_rating: 4.5, next: false, results: [{id:"1", rating:4, comment:"Good"}]});
  };
  assert.deepEqual(await getReviews("TUF-16", {page:2}), {count:11, average:4.5, hasMore:false, items:[{id:"1", rating:4, comment:"Good"}]});
});

test("review validates rating and only sends rating/comment under JWT", async () => {
  const {epoch} = session.replace({access:"token", refresh:"refresh"});
  assert.throws(() => reviewPayload({rating:0}));
  assert.throws(() => reviewPayload({rating:2.5}));
  assert.throws(() => reviewPayload({rating:5, comment:"x".repeat(2001)}));
  handler = config => {
    assert.equal(config.method,"post"); assert.equal(config.headers.get("Authorization"),"Bearer token");
    assert.deepEqual(JSON.parse(config.data),{rating:5,comment:"Great"});
    return response(config,{id:"1",status:"Pending"});
  };
  assert.equal((await submitReview("TUF-16",{rating:"5",comment:" Great ",status:"Approved"},{authEpoch:epoch})).status,"Pending");
});

test("invalid review response is not shown as successful", async () => {
  handler = config => response(config,{message:"OK"});
  await assert.rejects(submitReview("TUF-16",{rating:5}));
  await assert.rejects(getReviews("TUF-16"));
});

test("order service sends expected_items only as a comparison", async () => {
  const expectedItems = [{productId:"SKU-A",quantity:2,unit_price:100}];
  handler = config => {
    assert.deepEqual(JSON.parse(config.data),{...fields,payment_method:"COD",expected_items:expectedItems});
    assert.equal(config.expectedItems,undefined);
    return response(config,{order_id:"42"});
  };
  assert.equal(await createOrder({...fields,total_amount:1},{expectedItems}),"42");
});

test("merge exposes stock-cap and skipped-SKU warnings", async () => {
  const warnings = [{productId:"SKU-A",message:"Chỉ giữ 2 sản phẩm."}];
  handler = config => response(config,{items:[],total_amount:0,warnings});
  assert.deepEqual((await mergeGuestCart([{productId:"SKU-A",quantity:4}])).warnings,warnings);
  const store = createCartStore({mode:"account",epoch:1,isCurrent:()=>true,autoMerge:true,
    storage:{getItem:()=>JSON.stringify([{productId:"SKU-A",quantity:4}]),setItem:()=>{}},
    service:{mergeGuestCart:async()=>({warnings}),getCart:async()=>EMPTY_CART},orders:{},errorMessage:e=>e.message});
  await store.start(); assert.match(store.getSnapshot().notice.text,/Chỉ giữ 2 sản phẩm/);
});

test("cart store passes verified price and quantity snapshot to checkout", async () => {
  const cart = normalizeCart({items:[{product_id:"SKU-A",name:"A",unit_price:100,quantity:2,stock:3,subtotal:200}],total_amount:200});
  let placed = false;
  const store = createCartStore({mode:"account",epoch:1,isCurrent:()=>true,
    storage:{getItem:()=>null,setItem:()=>{}},service:{getCart:async()=>placed?EMPTY_CART:cart},
    orders:{createOrder:async (data,options)=>{assert.equal(data.payment_method,"COD");assert.deepEqual(options.expectedItems,[{productId:"SKU-A",quantity:2,unit_price:100}]);placed=true;return "42";}},errorMessage:e=>e.message});
  await store.start(); assert.equal(await store.placeOrder(fields),"42"); assert.equal(store.getSnapshot().items.length,0);
});
