import test from "node:test";
import assert from "node:assert/strict";
import { GUEST_CART_KEY, EMPTY_CART, normalizeCart, normalizeGuest, checkPreview, canCheckout, editGuest, readGuest } from "../src/utils/cart.js";
import { createCartStore } from "../src/context/cartStore.js";
import { checkoutPayload, normalizeOrders, normalizeOrder, orderId } from "../src/utils/orders.js";

const row = (id = "SKU-A", quantity = 1, stock = 5, price = 100) => ({ product_id: id, product_name: `Laptop ${id}`, unit_price: price, quantity, stock, subtotal: price === null ? null : price * quantity });
const cart = (rows = [row()], total = 100) => normalizeCart({ items: rows, total_amount: total });
const fields = { receiver_name: " Test ", phone: "+84 123456789", address: " Address ", note: "" };
function harness({ mode = "guest", items = [], account = cart(), service = {}, orders = {}, autoMerge = false } = {}) {
  const map = new Map([[GUEST_CART_KEY, JSON.stringify(items)]]);
  const storage = { getItem: key => map.get(key) ?? null, setItem: (key,value) => map.set(key,value) };
  let live = true;
  const store = createCartStore({ mode, epoch: 1, isCurrent: () => live, storage, autoMerge,
    service: { previewGuestCart: async items => items.length ? cart(items.map(i => row(i.productId,i.quantity)), items.reduce((n,i)=>n+i.quantity*100,0)) : EMPTY_CART, getCart: async () => account, mergeGuestCart: async () => {}, ...service },
    orders: { createOrder: async () => "ORDER-1", ...orders }, errorMessage: e => e.message });
  return { store, storage, invalidate: () => { live = false; }, guest: () => readGuest(storage) };
}
const guest = [{productId:"SKU-A",quantity:1}];
test("guest cart merges same string SKU and quantity zero removes", () => {
  assert.deepEqual(normalizeGuest([...guest,...guest]), [{productId:"SKU-A",quantity:2}]);
  assert.deepEqual(editGuest(guest,"SKU-A",1,true), [{productId:"SKU-A",quantity:2}]);
  assert.deepEqual(editGuest(guest,"SKU-A",0), []);
  assert.throws(()=>editGuest(guest,"SKU-A",1.5));
});
test("missing totals, price, or stock do not become fabricated zero", () => {
  const data = normalizeCart({items:[row("SKU-A",1,null,null)],total_amount:null});
  assert.equal(data.total,null); assert.equal(data.items[0].product.stock,null); assert.equal(data.items[0].product.price,null); assert.equal(data.items[0].lineTotal,null);
  assert.equal(canCheckout(data),false); assert.throws(()=>normalizeCart({message:"not a cart"}));
});
test("server total is authoritative; unavailable quantity blocks checkout", () => {
  const data = cart([row("SKU-A",2)],123); assert.equal(data.total,123); assert.equal(canCheckout(data),true);
  assert.equal(canCheckout(cart([row("SKU-A",2,1)],123)),false);
  assert.throws(()=>checkPreview(cart([row("SKU-A",1)],100),[{productId:"SKU-A",quantity:2}]));
});
test("guest add saves only after preview succeeds; repeated SKU accumulates", async () => {
  const {store,guest: read} = harness(); await store.start(); assert.equal(await store.addToCart("SKU-A"),true); assert.equal(await store.addToCart("SKU-A"),true);
  assert.deepEqual(read(),[{productId:"SKU-A",quantity:2}]); assert.equal(store.getSnapshot().total,200);
});
test("guest stock conflict and failed preview preserve local storage", async () => {
  const {store,guest: read} = harness({items:guest,service:{previewGuestCart:async items=>cart(items.map(i=>row(i.productId,i.quantity,1)),100)}}); await store.start(); assert.equal(await store.addToCart("SKU-A"),false); assert.deepEqual(read(),guest);
});
test("guest preview error does not fabricate success or lose saved items", async () => {
  const {store,guest: read} = harness({items:guest,service:{previewGuestCart:async()=>{throw new Error("404");}}}); await store.start(); assert.equal(store.getSnapshot().verified,false); assert.equal(store.getSnapshot().guestCount,1); assert.equal(await store.addToCart("SKU-B"),false); assert.deepEqual(read(),guest);
});
test("guest clear and zero quantity remove items", async () => {
  const {store,guest: read} = harness({items:guest}); await store.start(); await store.updateQuantity("SKU-A",0); assert.deepEqual(read(),[]); await store.addToCart("SKU-B"); await store.clearCart(); assert.deepEqual(read(),[]);
});
test("guest preview missing a line is not a verified cart", async () => {
  const {store} = harness({items:guest,service:{previewGuestCart:async()=>EMPTY_CART}}); await store.start(); assert.equal(store.getSnapshot().verified,false); assert.equal(store.getSnapshot().guestCount,1);
});
test("merge clears guest only after successful response and loads account cart", async () => {
  let calls=0; const {store,guest:read}=harness({mode:"account",items:guest,autoMerge:true,service:{mergeGuestCart:async(items,opts)=>{calls++;assert.deepEqual(items,guest);assert.equal(opts.authEpoch,1);}}});
  await store.start(); assert.equal(calls,1); assert.deepEqual(read(),[]); assert.equal(store.getSnapshot().total,100);
});
test("failed merge retains guest data; restore does not automatically retry", async () => {
  let calls=0; const fail=async()=>{calls++;throw new Error("timeout");}; const h=harness({mode:"account",items:guest,autoMerge:true,service:{mergeGuestCart:fail}}); await h.store.start(); assert.deepEqual(h.guest(),guest); assert.match(h.store.getSnapshot().mergeError,/timeout/);
  const restored=harness({mode:"account",items:guest,service:{mergeGuestCart:fail}}); await restored.store.start(); assert.equal(calls,1); assert.equal(restored.store.getSnapshot().guestCount,1);
});
test("late guest preview cannot modify storage after session change", async () => {
  let finish; const h=harness({service:{previewGuestCart:async items=>items.length?new Promise(r=>{finish=r;}):EMPTY_CART}}); await h.store.start(); const pending=h.store.addToCart("SKU-A"); h.invalidate(); finish(cart()); await pending; assert.deepEqual(h.guest(),[]);
});
test("concurrent mutations are blocked, and authenticated mutations reload server totals", async () => {
  let finish, count=0; const h=harness({mode:"account",service:{addCartItem:async()=>{count++;return new Promise(r=>{finish=r;});}}}); await h.store.start(); const pending=h.store.addToCart("SKU-A"); assert.equal(await h.store.addToCart("SKU-A"),false); finish(); assert.equal(await pending,true); assert.equal(count,1); assert.equal(h.store.getSnapshot().total,100);
});
test("COD payload validates phone, trims fields and excludes client prices", () => {
  assert.deepEqual(checkoutPayload({...fields,total:1,payment_method:"PAYOS"}),{receiver_name:"Test",phone:"+84123456789",address:"Address",note:"",payment_method:"PAYOS"});
  assert.throws(()=>checkoutPayload({...fields,phone:"123"})); assert.throws(()=>checkoutPayload({...fields,address:"  "}));
});
test("checkout refreshes cart and prevents submitting changed prices", async () => {
  let reads=0,writes=0; const h=harness({mode:"account",service:{getCart:async()=>++reads===1?cart():cart([row("SKU-A",1,5,150)],150)},orders:{createOrder:async()=>{writes++;return "O";}}}); await h.store.start(); assert.equal(await h.store.placeOrder(fields),false); assert.equal(writes,0); assert.equal(h.store.getSnapshot().total,150);
});
test("checkout sends one COD order and reloads empty server cart", async () => {
  let placed=false,writes=0; const h=harness({mode:"account",service:{getCart:async()=>placed?EMPTY_CART:cart()},orders:{createOrder:async data=>{writes++;assert.equal(data.payment_method,"COD");assert.equal(data.total,undefined);placed=true;return "ORDER-1";}}}); await h.store.start(); assert.equal(await h.store.placeOrder(fields),"ORDER-1"); assert.equal(writes,1); assert.equal(h.store.getSnapshot().items.length,0);
});
test("stock conflict refreshes cart, keeps the order unconfirmed", async () => {
  let conflict=false; const h=harness({mode:"account",service:{getCart:async()=>conflict?cart([row("SKU-A",1,0)],100):cart()},orders:{createOrder:async()=>{conflict=true;throw Object.assign(new Error("stock conflict"),{response:{status:409}});}}}); await h.store.start(); assert.equal(await h.store.placeOrder(fields),false); assert.equal(h.store.getSnapshot().items[0].product.stock,0); assert.equal(h.store.getSnapshot().checkoutUncertain,false);
});
test("ambiguous order failure blocks another write until explicit reconciliation", async () => {
  let writes=0; const h=harness({mode:"account",orders:{createOrder:async()=>{writes++;throw new Error("timeout");}}}); await h.store.start(); await h.store.placeOrder(fields); assert.equal(h.store.getSnapshot().checkoutUncertain,true); await h.store.placeOrder(fields); assert.equal(writes,1); await h.store.acknowledgeUncertain(); assert.equal(h.store.getSnapshot().checkoutUncertain,false);
});
test("order history newest first; detail uses purchase-time prices and requires real order ID", () => {
  const list=normalizeOrders({results:[{id:"a",created_at:"2025-01-01"},{id:"b",created_at:"2026-01-01"}],next:true}); assert.deepEqual(list.items.map(i=>i.id),["b","a"]); assert.equal(list.hasMore,true);
  const detail=normalizeOrder({id:"a",items:[{product_name:"Old name",unit_price:50,quantity:2,product:{price:999}}]},true); assert.equal(detail.items[0].unitPrice,50); assert.throws(()=>orderId({message:"ok"}));
});
