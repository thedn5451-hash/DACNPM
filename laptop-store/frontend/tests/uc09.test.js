import test from "node:test";
import assert from "node:assert/strict";
import { defaultReportFilters, reportParams, reportMoney, barPercent, reportType } from "../src/utils/reports.js";
import { hasAdminScope, visibleAdminPages } from "../src/utils/admin.js";
const mem = new Map();
Object.defineProperty(globalThis,"sessionStorage",{configurable:true,value:{getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)}});
const { getReport, exportReport } = await import("../src/services/reportService.js");
const { default:api } = await import("../src/services/api.js");

test("Vietnam dates use UTC+7 including new month",()=>{
  assert.deepEqual(defaultReportFilters(new Date("2026-11-30T17:00:00Z")),{start:"2026-12-01",end:"2026-12-01",group:"day",method:"",channel:""});
});
test("validated filters and stock snapshot",()=>{
  const f={start:"2026-01-01",end:"2026-12-31",group:"month",method:"COD",channel:"pos"};
  assert.deepEqual(reportParams("sales",f),f);
  assert.deepEqual(reportParams("purchases",f),{start:f.start,end:f.end,group:f.group});
  assert.deepEqual(reportParams("stock",f),{});
  for(const invalid of [{start:"2026-02-30"},{end:"2025-12-31"},{group:"week"},{method:"cash"}]) assert.throws(()=>reportParams("sales",{...f,...invalid}));
  assert.throws(()=>reportType("../users"));
  assert.throws(()=>reportParams("sales",{...f,start:"2024-01-01",group:"day"}));
});
test("VND exact and unknown cost not zero",()=>{
  assert.equal(reportMoney("9007199254740993"),new Intl.NumberFormat("vi-VN").format(9007199254740993n)+"₫");
  assert.equal(reportMoney(null),"—");assert.equal(reportMoney("0"),"0₫");assert.equal(barPercent("1","4"),25);assert.equal(barPercent("0","0"),0);
});
test("report scopes independent of dashboard and inventory",()=>{
  const reader={role:"Employee",permissions:["reports.read"]};
  assert.deepEqual(visibleAdminPages(reader).map(x=>x.path),["/admin/reports"]);
  assert.equal(hasAdminScope({role:"Employee",permissions:["dashboard.read"]},"reports.read"),false);
  assert.equal(hasAdminScope({role:"Customer",permissions:["reports.read"]},"reports.read"),false);
  assert.equal(hasAdminScope({role:"Admin"},"reports.read"),true);
});
test("get and CSV export use same server filters",async()=>{
  const original=api.defaults.adapter, calls=[];
  api.defaults.adapter=async config=>{calls.push(config);return {data:config.responseType==="blob"?"csv":{summary:{},rows:[]},status:200,statusText:"OK",headers:{"content-type":config.responseType==="blob"?"text/csv; charset=utf-8":"application/json"},config};};
  try{
    const fields={start:"2026-12-01",end:"2026-12-31",group:"day",method:"COD",channel:""};
    await getReport("sales",fields);await exportReport("sales",fields);
    assert.equal(calls[0].url,"/api/accounts/admin/reports/sales/");
    assert.deepEqual(calls[1].params,{...calls[0].params,export:"csv"});
    assert.equal(calls[1].responseType,"blob");
  }finally{api.defaults.adapter=original;}
});
