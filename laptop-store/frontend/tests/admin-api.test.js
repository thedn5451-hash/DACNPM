import test from "node:test";
import assert from "node:assert/strict";
import axios from "axios";
const memory=new Map();
Object.defineProperty(globalThis,"sessionStorage",{configurable:true,value:{getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)}});
let handler;
axios.defaults.adapter=config=>handler(config);
const service=await import("../src/services/adminService.js");
const {session}=await import("../src/services/session.js");
const ok=(config,data)=>Promise.resolve({config,data,status:200,statusText:"OK",headers:{}});
const setSession=()=>session.replace({access:"access",refresh:"refresh"});
const model={name:"M",brand:"1",category:"2",is_active:"true"};
const product={model:"3",sku:"SKU-A",name:"P",price:"100",stock:"2",is_active:"true"};
const base="/api/accounts/admin/";
test("admin read services use existing Django paths, auth and related lists",async()=>{
  const {epoch}=setSession();const calls=[];
  handler=config=>{assert.equal(config.headers.get("Authorization"),"Bearer access");assert.equal(config.method,"get");calls.push(config.url);return ok(config,config.url===base+"dashboard/"?{products:1}:[]);};
  const options={authEpoch:epoch};assert.equal((await service.getDashboard(options)).products,1);
  assert.deepEqual(await service.getModelManagement(options),{brands:[],categories:[],rows:[]});assert.deepEqual(await service.getProductManagement(options),{models:[],rows:[]});await service.getUsers(options);await service.getRoles(options);
  assert.deepEqual(calls,["dashboard/","brands/","categories/","product-models/","product-models/","products/","users/","roles/"].map(p=>base+p));
});
test("create and update catalog: correct POST/PATCH, PK and payload",async()=>{
  const {epoch}=setSession();const calls=[];handler=config=>{calls.push([config.method,config.url,JSON.parse(config.data)]);return ok(config,{});};
  const opts={authEpoch:epoch};await service.saveModel(model,undefined,opts);await service.saveModel(model,4,opts);await service.saveProduct(product,undefined,opts);await service.saveProduct(product,9,opts);
  assert.deepEqual(calls.map(c=>c.slice(0,2)),[["post",base+"product-models/"],["patch",base+"product-models/4/"],["post",base+"products/"],["patch",base+"products/9/"]]);assert.equal(calls[0][2].brand,1);assert.equal(calls[3][2].sku,"SKU-A");assert.equal(calls[3][2].stock,2);
});
test("stop catalog and toggle account are PATCH, never DELETE",async()=>{
  setSession();const calls=[];handler=config=>{calls.push([config.method,config.url,JSON.parse(config.data)]);return ok(config,{});};
  await service.stopModel(2);await service.stopProduct(3);await service.setUserActive(7,false);await service.setUserActive(7,true);
  assert.deepEqual(calls,[["patch",base+"product-models/2/",{is_active:false}],["patch",base+"products/3/",{is_active:false}],["patch",base+"users/7/",{is_active:false}],["patch",base+"users/7/",{is_active:true}]]);
});
test("employee creation always sends Employee role",async()=>{setSession();handler=config=>{assert.equal(config.method,"post");assert.equal(config.url,base+"users/");assert.equal(JSON.parse(config.data).role,"Employee");return ok(config,{id:1});};assert.equal((await service.createEmployee({username:"nv1",password:"pass12345",role:"Admin"})).id,1);});
test("403 and malformed list are errors, not empty data",async()=>{setSession();handler=config=>Promise.reject(new axios.AxiosError("Forbidden","ERR_BAD_REQUEST",config,{}, {status:403,config,data:{detail:"Forbidden"}}));await assert.rejects(service.getUsers());handler=config=>ok(config,{results:[]});await assert.rejects(service.getModels(),/cấu trúc/);});
test("invalid admin IDs and payload do not send requests",async()=>{setSession();let calls=0;handler=config=>{calls++;return ok(config,{});};assert.throws(()=>service.stopProduct("SKU-A"));assert.throws(()=>service.saveProduct({...product,price:"-1"}));assert.throws(()=>service.setUserActive(1,"false"));assert.equal(calls,0);});
