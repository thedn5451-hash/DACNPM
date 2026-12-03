import test from "node:test";
import assert from "node:assert/strict";
import axios from "axios";
const memory = new Map();
Object.defineProperty(globalThis,"sessionStorage",{configurable:true,value:{getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)}});
let handler;
axios.defaults.adapter = config => handler(config);
const carts = await import("../src/services/cartService.js");
const orders = await import("../src/services/orderService.js");
const {session} = await import("../src/services/session.js");
const response = (config,data) => Promise.resolve({config,data,status:200,statusText:"OK",headers:{}});
const setSession=()=>session.replace({access:"access",refresh:"refresh"});
const guest=[{productId:"SKU-A",quantity:2}];
test("preview is public; empty guest cart does not need API", async()=>{
  setSession();let calls=0;handler=config=>{calls++;assert.equal(config.url,"/api/cart/preview");assert.equal(config.method,"post");assert.equal(config.headers.get("Authorization"),undefined);assert.deepEqual(JSON.parse(config.data),{items:guest});return response(config,{items:[],total_amount:0});};
  await carts.previewGuestCart([]); assert.equal(calls,0);await carts.previewGuestCart(guest);assert.equal(calls,1);
});
test("cart service uses the DOCX routes and string SKU with auth",async()=>{
  const {epoch}=setSession();const calls=[];handler=config=>{assert.equal(config.headers.get("Authorization"),"Bearer access");calls.push([config.method,config.url,config.data?JSON.parse(config.data):null]);return response(config,{items:[],total_amount:0});};
  const opts={authEpoch:epoch};await carts.getCart(opts);await carts.mergeGuestCart(guest,opts);await carts.addCartItem("SKU-A",2,opts);await carts.updateCartItem("SKU/A",3,opts);await carts.updateCartItem("SKU/A",0,opts);await carts.clearCart(opts);
  assert.deepEqual(calls,[["get","/api/cart",null],["post","/api/cart/merge",{items:guest}],["post","/api/cart/items",{productId:"SKU-A",quantity:2}],["put","/api/cart/items/SKU%2FA",{quantity:3}],["delete","/api/cart/items/SKU%2FA",null],["delete","/api/cart",null]]);
});
test("orders POST sends COD and only permitted delivery fields, then reads history/detail", async()=>{
  const {epoch}=setSession();let step=0;handler=config=>{assert.equal(config.headers.get("Authorization"),"Bearer access");step++;if(step===1){assert.equal(config.url,"/api/orders");assert.equal(config.method,"post");assert.deepEqual(JSON.parse(config.data),{receiver_name:"A",phone:"0123456789",address:"B",note:"",payment_method:"COD"});return response(config,{order_id:"O1"});}if(step===2){assert.equal(config.url,"/api/orders");assert.equal(config.params.page,2);return response(config,{orders:[{id:"O1"}]});}assert.equal(config.url,"/api/orders/O1");return response(config,{id:"O1",items:[]});};
  const opts={authEpoch:epoch};assert.equal(await orders.createOrder({receiver_name:"A",phone:"0123456789",address:"B",total_amount:1},opts),"O1");assert.equal((await orders.getOrders({page:2,...opts})).items[0].id,"O1");assert.equal((await orders.getOrderDetail("O1",opts)).id,"O1");
});
test("missing backend or unauthorized order does not turn into empty/success",async()=>{
  setSession();handler=config=>Promise.reject(new axios.AxiosError("Not found","ERR_BAD_REQUEST",config,{}, {status:404,config,data:{message:"Not found"}}));
  await assert.rejects(carts.getCart());await assert.rejects(orders.getOrderDetail("O1"));await assert.rejects(orders.getOrders());
});
