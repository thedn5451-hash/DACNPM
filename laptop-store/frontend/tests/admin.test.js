import test from "node:test";
import assert from "node:assert/strict";
import { visibleAdminPages, adminId, modelPayload, productPayload, employeePayload, isEmployeeRow, canToggleUser, adminPrice } from "../src/utils/admin.js";
const model = { name:" Aspire 5 ", brand:"2", category:"3", description:" Info ", image_url:"https://example.com/a.jpg", is_active:"false" };
const product = { model:"1", sku:"SKU-A-001", name:"RAM 16GB", price:"19990000", stock:"5", is_active:"true" };
test("Admin sees all pages; legacy Employee keeps catalog and reviews; customers denied", () => {
  assert.equal(visibleAdminPages({role:"Admin"}).length,28);
  const employee={role:"Employee",permissions:["dashboard.read","catalog.read","catalog.write","reviews.manage","orders.manage"]};
  assert.equal(visibleAdminPages(employee).length,11);
  assert.equal(visibleAdminPages({role:"Employee"}).length,0);
  for(const role of ["Customer","Unassigned",undefined,"admin"]) assert.equal(visibleAdminPages({role,permissions:["catalog.write"]}).length,0);
});
test("admin IDs are numeric database IDs, not public string SKU",()=>{
  assert.equal(adminId("42"),42); for(const id of [0,"SKU-A",null,"1/2",1.5,"9007199254740993"]) assert.throws(()=>adminId(id));
});
test("model payload uses foreign keys and actual boolean",()=>{
  assert.deepEqual(modelPayload({...model,extra:1}),{name:"Aspire 5",brand:2,category:3,description:"Info",image_url:"https://example.com/a.jpg",is_active:false});
});
test("reject invalid model fields",()=>{
  for(const patch of [{name:" "},{brand:""},{image_url:"javascript:alert(1)"},{is_active:"bad"}]) assert.throws(()=>modelPayload({...model,...patch}));
});
test("product payload preserves SKU and validates price/stock",()=>{
  assert.deepEqual(productPayload(product),{model:1,sku:"SKU-A-001",name:"RAM 16GB",price:19990000,stock:5,is_active:true});
  for(const patch of [{price:"-1"},{price:"1.5"},{price:"1000000000000"},{stock:"-1"},{stock:"1.1"},{stock:"2147483648"},{sku:""}]) assert.throws(()=>productPayload({...product,...patch}));
  assert.equal(productPayload({...product,price:"0",stock:"0"}).price,0);
});
test("employee form forces Employee role and does not trim passwords",()=>{
  assert.deepEqual(employeePayload({username:" nv1 ",password:" pass1234 ",role:"Admin"}),{username:"nv1",email:"",first_name:"",last_name:"",password:" pass1234 ",role:"Employee"});
  assert.throws(()=>employeePayload({username:"nv",password:"12345678"}));assert.throws(()=>employeePayload({username:"nv1",password:"123"}));
});
test("employee list includes superusers and toggling excludes superusers",()=>{
  const admin={is_superuser:true,roles:[]}, employee={is_superuser:false,roles:["Employee"]}, customer={is_superuser:false,roles:["Customer"]};
  assert.equal(isEmployeeRow(admin),true);assert.equal(isEmployeeRow(employee),true);assert.equal(isEmployeeRow(customer),false);assert.equal(canToggleUser(admin),false);assert.equal(canToggleUser(employee),true);assert.equal(canToggleUser({}),false);
});
test("price formatting does not turn missing values into zero",()=>{assert.equal(adminPrice(null),"—");assert.equal(adminPrice(""),"—");assert.equal(adminPrice("0"),"0₫");});
