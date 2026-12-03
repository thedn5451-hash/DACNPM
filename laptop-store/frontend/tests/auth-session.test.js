import test from "node:test";
import assert from "node:assert/strict";
import { createSession, ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from "../src/services/session.js";
import { hasRole, STAFF_ROLES, safeReturnTo } from "../src/utils/permissions.js";
function storage() {
  const values = new Map();
  return { getItem: k => values.get(k) ?? null, setItem: (k,v) => values.set(k,String(v)), removeItem: k => values.delete(k) };
}
function fixture() { const store = storage(); const session = createSession(store); session.replace({ access: "old", refresh: "refresh" }); return { store, session }; }
test("JWT uses the previous sessionStorage keys", () => {
  const { store, session } = fixture(); assert.equal(store.getItem(ACCESS_TOKEN_KEY), "old"); assert.equal(store.getItem(REFRESH_TOKEN_KEY), "refresh");
  session.clear(); assert.equal(store.getItem(ACCESS_TOKEN_KEY), null); assert.equal(store.getItem(REFRESH_TOKEN_KEY), null);
});
test("invalid token pair does not overwrite a valid session", () => {
  const { session } = fixture(); assert.throws(() => session.replace({ access: "x" })); assert.equal(session.read().access, "old");
});
test("concurrent refreshes share a single request and handle rotation", async () => {
  const { session } = fixture(); let count = 0;
  const send = async refresh => { count++; assert.equal(refresh, "refresh"); return { access: "new", refresh: "rotated" }; };
  assert.deepEqual(await Promise.all([session.refreshAccess(send), session.refreshAccess(send), session.refreshAccess(send)]), ["new", "new", "new"]);
  assert.equal(count, 1); assert.equal(session.read().refresh, "rotated");
});
test("refresh without rotation preserves refresh token", async () => {
  const { session } = fixture(); await session.refreshAccess(async () => ({ access: "new" })); assert.equal(session.read().refresh, "refresh");
});
test("logout while refresh is pending cannot resurrect session", async () => {
  const { session } = fixture(); let resolve; const pending = session.refreshAccess(() => new Promise(r => { resolve = r; })); await Promise.resolve(); session.clear(); resolve({ access: "late" }); await assert.rejects(pending); assert.equal(session.read().access, null);
});
test("a stale refresh failure does not erase a new login", async () => {
  const { session } = fixture(); let reject; const pending = session.refreshAccess(() => new Promise((_,r) => { reject = r; })); await Promise.resolve(); session.replace({ access: "second", refresh: "second-refresh" }); reject({ response: { status: 401 } }); await assert.rejects(pending); assert.equal(session.read().access, "second");
});
test("invalid refresh clears session and emits expiry event", async () => {
  const { session } = fixture(); const events = []; session.subscribe(reason => events.push(reason)); await assert.rejects(session.refreshAccess(async () => { throw { response: { status: 401 } }; })); assert.equal(session.read().access, null); assert.deepEqual(events,["expired"]);
});
test("network error preserves session for retry", async () => {
  const { session } = fixture(); await assert.rejects(session.refreshAccess(async () => { throw new Error("offline"); })); assert.equal(session.read().refresh, "refresh"); await session.refreshAccess(async () => ({access:"recovered"})); assert.equal(session.read().access,"recovered");
});
test("staff roles match backend and deny unknown/customer roles", () => {
  assert.equal(hasRole({role:"Admin"}, STAFF_ROLES),true); assert.equal(hasRole({role:"Employee"},STAFF_ROLES),true); for(const role of ["Customer","Unassigned","admin",undefined]) assert.equal(hasRole({role},STAFF_ROLES),false); assert.equal(hasRole(null,STAFF_ROLES),false); assert.equal(hasRole({role:"Employee"},["Admin"]),false);
});
test("return path rejects external URLs and login loops", () => {
  for(const url of ["https://outside.example", "//outside.example", "/\\outside.example", "/login", "/register?x=1", null]) assert.equal(safeReturnTo(url),"/profile"); assert.equal(safeReturnTo("/laptops/ABC?q=a#spec"),"/laptops/ABC?q=a#spec");
});
