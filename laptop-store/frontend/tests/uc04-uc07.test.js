import test from "node:test";
import assert from "node:assert/strict";
import axios from "axios";
import { hasAdminScope, visibleAdminPages, assignedRoleNames, selectedScopes, isEmployeeRow } from "../src/utils/admin.js";
const memory=new Map();
Object.defineProperty(globalThis,"sessionStorage",{configurable:true,value:{getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)}});
let handler;
axios.defaults.adapter=config=>handler(config);
const service=await import("../src/services/adminService.js");
const {session}=await import("../src/services/session.js");
const {getProfile}=await import("../src/services/authService.js");
const base="/api/accounts/admin/";
const ok=(config,data)=>Promise.resolve({config,data,status:200,statusText:"OK",headers:{}});
const signIn=()=>session.replace({access:"access",refresh:"refresh"});

test("RBAC fails closed, custom read and write scopes are distinct",()=>{
  assert.equal(hasAdminScope({role:"Employee"},"catalog.read"),false);
  const reader={role:"Employee",permissions:["catalog.read"]};
  assert.equal(visibleAdminPages(reader).length,7);
  assert.equal(hasAdminScope(reader,"catalog.write"),false);
  const writer={role:"Employee",permissions:["catalog.write"]};
  assert.equal(hasAdminScope(writer,"catalog.read"),true);
  assert.equal(hasAdminScope(writer,"catalog.write"),true);
  assert.equal(hasAdminScope({role:"Customer",permissions:["catalog.write"]},"catalog.write"),false);
  assert.equal(hasAdminScope({role:"Employee",permissions:["roles.manage"]},"roles.manage"),false);
});
test("roles form collects multiple selected values without privilege flags",()=>{
  assert.deepEqual(assignedRoleNames({email:"x", "role:Staff: Review":"on","role:Employee":"on", "role:Customer":"off"}),["Staff: Review","Employee"]);
  assert.deepEqual(selectedScopes({name:"Read", "scope:catalog.read":"on", "scope:catalog.write":"off"}),["catalog.read"]);
  assert.equal(isEmployeeRow({roles:["Staff: Review"]}),true);
});
test("profile preserves permission list from backend",async()=>{
  signIn(); handler=config=>ok(config,{id:1,username:"worker",role:"Employee",permissions:["reviews.manage"]});
  assert.deepEqual((await getProfile()).permissions,["reviews.manage"]);
});
test("catalog and review routes use real admin URLs and PKs",async()=>{
  signIn();const calls=[]; handler=config=>{calls.push([config.method,config.url,config.data?JSON.parse(config.data):null]);assert.equal(config.headers.get("Authorization"),"Bearer access");return ok(config,[]);};
  await service.getAttributes();await service.getAttributeOptions();await service.getAttributeValues();await service.getReviews();
  await service.saveAdminResource("categories",{name:"Office",parent:null},undefined);await service.saveAdminResource("reviews",{status:"Approved"},2);await service.deleteAdminResource("brands",4);
  assert.deepEqual(calls.map(x=>x.slice(0,2)),[["get",base+"attributes/"],["get",base+"attribute-options/"],["get",base+"attribute-values/"],["get",base+"reviews/"],["post",base+"categories/"],["patch",base+"reviews/2/"],["delete",base+"brands/4/"]]);
  assert.deepEqual(calls[5][2],{status:"Approved"});
});
test("roles, permissions and account assignment preserve backend contract",async()=>{
  signIn();const calls=[];handler=config=>{calls.push([config.url,config.data?JSON.parse(config.data):null]);return ok(config,[]);};
  await service.getPermissions();await service.saveAdminResource("roles",{name:"Read",permissions:["catalog.read"]});await service.updateUser(2,{roles:["Staff: Read"]});
  assert.deepEqual(calls,[[base+"permissions/",null],[base+"roles/",{name:"Read",permissions:["catalog.read"]}],[base+"users/2/",{roles:["Staff: Read"]}]]);
});
test("image upload uses multipart FormData and validates result",async()=>{
  signIn();const file=new File(["abc"],"test.png",{type:"image/png"});
  handler=config=>{assert.equal(config.url,base+"images/upload/");assert.equal(config.method,"post");assert.ok(config.data instanceof FormData);assert.equal(config.data.get("image").name,"test.png");return ok(config,{secure_url:"https://res.cloudinary.com/demo/image/upload/test.png"});};
  assert.match(await service.uploadProductImage(file),/^https:\/\/res\.cloudinary\.com\//);
  handler=config=>ok(config,{secure_url:"http://bad.test"});await assert.rejects(service.uploadProductImage(file),/Cloudinary/);
  await assert.rejects(service.uploadProductImage(new File([new Uint8Array(5*1024*1024+1)],"big.png")),/5 MB/);
});
test("product edit sends optimistic version but create does not",async()=>{
  signIn();const calls=[];handler=config=>{calls.push(JSON.parse(config.data));return ok(config,{});};
  const fields={model:"1",sku:"P1",name:"P1",price:"100",stock:"4",is_active:"true",expected_updated_at:"2026-01-01T00:00:00Z"};
  await service.saveProduct(fields,1);await service.saveProduct(fields,undefined);
  assert.equal(calls[0].expected_updated_at,fields.expected_updated_at);assert.equal(calls[1].expected_updated_at,undefined);
});
