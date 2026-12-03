import test from "node:test";
import assert from "node:assert/strict";
import axios from "axios";
import { receiptPayload, serialList, policyPayload, money } from "../src/utils/warehouse.js";
import { hasAdminScope, visibleAdminPages } from "../src/utils/admin.js";
const memory=new Map();
Object.defineProperty(globalThis,"sessionStorage",{configurable:true,value:{getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)}});
let handler;
axios.defaults.adapter=config=>handler(config);
const service=await import("../src/services/warehouseService.js");
const {session}=await import("../src/services/session.js");
const base="/api/accounts/admin/";
const ok=(config,data)=>Promise.resolve({config,data,status:200,statusText:"OK",headers:{}});
const fields={receipt_code:" PN01 ",supplier:"4",note:" Demo "};
const line={product:"7",quantity:"2",unit_cost:"9000000",serials:"one\ntwo"};
test("receipt preserves numeric PK and integer unit cost, normalizes serials",()=>{
  assert.deepEqual(receiptPayload(fields,[line]),{receipt_code:"PN01",supplier:4,note:"Demo",details:[{product:7,quantity:2,unit_cost:9000000,serials:["ONE","TWO"]}]});
});
test("reject duplicate SKU and duplicate or excessive serials",()=>{
  assert.throws(()=>receiptPayload(fields,[line,line]));
  assert.throws(()=>receiptPayload(fields,[line,{...line,product:8}]));
  assert.throws(()=>receiptPayload(fields,[{...line,quantity:1}]));
  assert.throws(()=>serialList("ab\nAB"));assert.throws(()=>serialList("a b"));
});
test("reject invalid money and quantities without rounding",()=>{
  for(const value of ["",-1,1.5,"1e3",1000000000000])assert.throws(()=>money(value));
  assert.throws(()=>receiptPayload(fields,[{...line,quantity:0}]));
});
test("policy validates percentages, days, category and boolean",()=>{
  const f={name:"General",category:"",min_margin:"12.50",max_discount:"20",slow_moving_days:"90",auto_enabled:"false"};
  assert.deepEqual(policyPayload(f),{name:"General",category:null,min_margin:"12.50",max_discount:"20",slow_moving_days:90,auto_enabled:false});
  assert.throws(()=>policyPayload({...f,min_margin:"100"}));assert.throws(()=>policyPayload({...f,max_discount:"101"}));assert.throws(()=>policyPayload({...f,slow_moving_days:0}));
});
test("warehouse and pricing RBAC use distinct read/write scopes",()=>{
  const stock={role:"Employee",permissions:["inventory.read"]};
  const price={role:"Employee",permissions:["pricing.write"]};
  assert.equal(visibleAdminPages(stock).length,6);assert.equal(visibleAdminPages(price).length,4);
  assert.equal(hasAdminScope(stock,"inventory.write"),false);assert.equal(hasAdminScope(price,"pricing.read"),true);assert.equal(hasAdminScope(price,"inventory.read"),false);
  assert.equal(hasAdminScope({role:"Customer",permissions:["inventory.write"]},"inventory.read"),false);
});
test("warehouse routes send JWT and exact receipt/price payloads",async()=>{
  session.replace({access:"access",refresh:"refresh"});const calls=[];
  handler=config=>{assert.equal(config.headers.get("Authorization"),"Bearer access");calls.push([config.method,config.url,config.data?JSON.parse(config.data):null]);return ok(config,[]);};
  await service.warehouseList("stock",{},"products");
  await service.warehouseSave("purchase-receipts",receiptPayload(fields,[line]));
  await service.warehouseSave("purchase-receipts",{...receiptPayload(fields,[line]),expected_updated_at:"2026-01-01T00:00:00Z"},12);
  await service.warehouseAction("purchase-receipts",12,"confirm",{expected_updated_at:"2026-01-01T00:00:00Z"});
  await service.warehouseAction("price-alerts",4,"resolve",{resolution:"RestoreAuto",price:null});
  await service.warehouseDelete("suppliers",9);
  assert.deepEqual(calls.map(c=>c.slice(0,2)),[["get",base+"stock/products/"],["post",base+"purchase-receipts/"],["patch",base+"purchase-receipts/12/"],["post",base+"purchase-receipts/12/confirm/"],["post",base+"price-alerts/4/resolve/"],["delete",base+"suppliers/9/"]]);
  assert.deepEqual(calls[4][2],{resolution:"RestoreAuto",price:null});
});
test("invalid API list shape and invalid database ID fail closed",async()=>{
  handler=config=>ok(config,{results:[]});await assert.rejects(service.warehouseList("stock"),/định dạng/);
  await assert.rejects(service.warehouseAction("pricing","W-01","adjust",{}),/ID/);
});
