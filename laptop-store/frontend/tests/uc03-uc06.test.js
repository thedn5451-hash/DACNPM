import test from "node:test";
import assert from "node:assert/strict";
import axios from "axios";
import { checkoutPayload, normalizeOrder } from "../src/utils/orders.js";
import { parsePosItems,posTotal,availableActions } from "../src/utils/sales.js";
const mem=new Map();Object.defineProperty(globalThis,"sessionStorage",{configurable:true,value:{getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)}});
let handler;axios.defaults.adapter=config=>handler(config);
const {session}=await import("../src/services/session.js");
const orders=await import("../src/services/orderService.js");
const sales=await import("../src/services/salesService.js");
const response=(config,data)=>Promise.resolve({config,data,status:200,statusText:"OK",headers:{}});
const fields={receiver_name:"A",phone:"0912345678",address:"B"};
test("checkout allows PayOS and coupon only after quote; explicit idempotency key",()=>{
  assert.deepEqual(checkoutPayload({...fields,payment_method:"PAYOS",coupon_code:" sale10 ",expected_total:900,checkout_key:"stable-key"}),{...fields,note:"",payment_method:"PAYOS",coupon_code:"SALE10",expected_total:900,checkout_key:"stable-key"});
  for(const patch of [{payment_method:"fake"},{coupon_code:"SALE"},{coupon_code:"!",expected_total:0},{expected_total:-1},{checkout_key:"bad key"}])assert.throws(()=>checkoutPayload({...fields,...patch}));
  assert.equal(normalizeOrder({id:"1",total_amount:900,subtotal:1000,discount:100,coupon_code:"SALE"}).discount,100);
});
test("POS parser rejects duplicate, fractional and invalid quantities; total checks stock",()=>{
  const rows=parsePosItems("A,2\nB,1");assert.deepEqual(rows,[{productId:"A",quantity:2},{productId:"B",quantity:1}]);
  for(const text of ["A,0","A,1.5","A,1e1","A,1\nA,2","A","A,-1",""])assert.throws(()=>parsePosItems(text));
  assert.equal(posTotal(rows,[{sku:"A",stock:2,price:"100"},{sku:"B",stock:1,price:"200"}]),400);
  assert.throws(()=>posTotal(rows,[{sku:"A",stock:1,price:"100"}]));
});
test("order action gates do not confirm PayOS manually or complete unpaid orders",()=>{
  assert.deepEqual(availableActions({status:"confirmed",payment_method:"PAYOS",payment_status:"unpaid"}),["reconcile","cancel"]);
  assert.deepEqual(availableActions({status:"shipping",payment_method:"COD",payment_status:"unpaid"}),["paid"]);
  assert.deepEqual(availableActions({status:"shipping",payment_method:"PAYOS",payment_status:"paid"}),["complete"]);
  assert.deepEqual(availableActions({status:"completed",payment_method:"COD",payment_status:"paid"}),[]);
});
test("quote and PayOS link use JWT and validate server result",async()=>{
  const {epoch}=session.replace({access:"token",refresh:"refresh"});
  handler=config=>{assert.equal(config.headers.get("Authorization"),"Bearer token");assert.equal(config.url,"/api/cart/quote");assert.deepEqual(JSON.parse(config.data),{coupon_code:"SALE"});return response(config,{subtotal:1000,discount:100,total_amount:900,coupon_code:"SALE"});};
  assert.equal((await orders.quoteOrder("SALE",{authEpoch:epoch})).total_amount,900);
  handler=config=>response(config,{subtotal:1000,discount:100,total_amount:1});await assert.rejects(orders.quoteOrder("SALE"));
  handler=config=>{assert.equal(config.url,"/api/orders/5/payment");return response(config,{order_id:"5",status:"unpaid",checkout_url:"https://pay.payos.vn/web/abc"});};assert.match((await orders.paymentAction(5,"link")).checkout_url,/pay\.payos\.vn/);
  handler=config=>response(config,{order_id:"5",status:"unpaid",checkout_url:"https://evil.example/pay"});await assert.rejects(orders.paymentAction(5,"link"));
});
test("sales endpoints send the expected route and never silently turn payment return into paid",async()=>{
  const {epoch}=session.replace({access:"token",refresh:"refresh"});let calls=[];
  handler=config=>{calls.push([config.method,config.url,config.data?JSON.parse(config.data):null]);return response(config,{id:5});};
  await sales.staffAction(5,"ship",{serials:["SN1"]},{authEpoch:epoch});await sales.staffAction(5,"reconcile",{},{});await sales.saveSalesResource("coupons",{code:"SALE"},undefined,{});
  assert.deepEqual(calls,[["post","/api/accounts/admin/orders/5/ship/",{serials:["SN1"]}],["post","/api/accounts/admin/orders/5/reconcile/",{}],["post","/api/accounts/admin/coupons/",{code:"SALE"}]]);
  await assert.rejects(sales.staffAction(5,"paid-online",{},{}));
});
