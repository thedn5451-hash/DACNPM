import test from "node:test";
import assert from "node:assert/strict";
import axios from "axios";

const map = new Map();
Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: {
  getItem: key => map.get(key) ?? null, setItem: (key,value) => map.set(key,String(value)), removeItem: key => map.delete(key)
} });
let handler;
axios.defaults.adapter = config => handler(config);
const { default: api, getApiErrorMessage } = await import("../src/services/api.js");
const { session } = await import("../src/services/session.js");
const auth = await import("../src/services/authService.js");
const response = (config,data) => Promise.resolve({ config, data, status: 200, statusText: "OK", headers: {} });
const fail = (config,status,data = {}) => Promise.reject(new axios.AxiosError("HTTP error", "ERR_BAD_REQUEST", config, {}, { config, status, data }));
function reset() { session.clear(); session.replace({ access: "old", refresh: "r" }); }

test("401 concurrent reads refresh exactly once, then retry with new token", async () => {
  reset(); let refreshCalls = 0, reads = 0;
  handler = async config => {
    if (config.url.endsWith("token/refresh/")) { refreshCalls++; assert.equal(config.headers.get("Authorization"), undefined); return response(config,{access:"new"}); }
    reads++; if (config.headers.get("Authorization") === "Bearer old") return fail(config,401);
    assert.equal(config.headers.get("Authorization"),"Bearer new"); return response(config,{ok:true});
  };
  const results = await Promise.all([api.get("/api/a/"),api.get("/api/b/")]); assert.equal(results.length,2); assert.equal(refreshCalls,1); assert.equal(reads,4);
});
test("write on 401 refreshes session but does not repeat write", async () => {
  reset(); let writes = 0;
  handler = config => { if(config.url.endsWith("token/refresh/")) return response(config,{access:"new"}); writes++; return fail(config,401); };
  await assert.rejects(api.post("/api/orders",{x:1}),/thực hiện lại/); assert.equal(writes,1); assert.equal(session.read().access,"new");
});
test("second 401 after successful refresh clears credentials", async () => {
  reset(); handler = config => config.url.endsWith("token/refresh/") ? response(config,{access:"new"}) : fail(config,401);
  await assert.rejects(api.get("/api/accounts/profile/")); assert.equal(session.read().refresh,null);
});
test("public authentication errors do not trigger refresh or send JWT", async () => {
  reset(); let calls = 0; handler = config => { calls++; assert.equal(config.headers.get("Authorization"),undefined); return fail(config,401); };
  await assert.rejects(auth.loginUser({username:"x",password:"wrong"}),/Tên đăng nhập/); assert.equal(calls,1); assert.equal(session.read().access,"old");
});
test("403 does not refresh or destroy a session", async () => {
  reset(); let calls=0; handler = config => { calls++; return fail(config,403); }; await assert.rejects(api.get("/api/admin/")); assert.equal(calls,1); assert.equal(session.read().access,"old");
});
test("logout uses latest refresh token after access refresh", async () => {
  reset(); let revoked;
  handler = config => {
    if (config.url.endsWith("token/refresh/")) return response(config,{access:"new",refresh:"rotated"});
    if (config.headers.get("Authorization") === "Bearer old") return fail(config,401);
    if (config.url.endsWith("profile/")) return response(config,{id:1,username:"user",role:"Customer"});
    revoked=JSON.parse(config.data).refresh; return response(config,{message:"ok"});
  };
  await auth.revokeSession(); assert.equal(revoked,"rotated");
});
test("DRF field errors and password validation arrays are readable", () => {
  assert.equal(getApiErrorMessage({response:{data:{username:["Already exists"]}}}),"username: Already exists"); assert.equal(getApiErrorMessage({response:{data:{error:["Too short","Too common"]}}}),"Too short; Too common");
});
test("stale private response cannot cross login sessions", async () => {
  reset(); let resolve, started;
  const ready = new Promise(r=>{started=r;});
  handler = config => new Promise(r=>{resolve=()=>r({config,data:{secret:1},status:200,headers:{}});started();});
  const pending=api.get("/api/orders"); await ready; session.replace({access:"different",refresh:"different-r"}); resolve(); await assert.rejects(pending,/Phiên đăng nhập đã thay đổi/);
});


test("429 is displayed clearly and never retried automatically", async () => {
  reset(); let calls = 0;
  handler = config => { calls++; return fail(config,429,{detail:"Request was throttled."}); };
  await assert.rejects(auth.loginUser({username:"x",password:"wrong"}), error => {
    assert.match(getApiErrorMessage(error), /Quá nhiều yêu cầu/);
    return true;
  });
  assert.equal(calls,1);
  assert.equal(session.read().access,"old");
});
test("password-bound refresh rejection clears stale credentials", async () => {
  reset(); let calls = 0;
  handler = config => { calls++; return fail(config,401); };
  await assert.rejects(api.get("/api/accounts/profile/"));
  assert.equal(calls,2);
  assert.equal(session.read().access,null);
  assert.equal(session.read().refresh,null);
});
