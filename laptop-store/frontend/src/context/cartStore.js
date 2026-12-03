import { EMPTY_CART, readGuest, writeGuest, editGuest, checkPreview, canCheckout, cartFingerprint, quantityOf, sku } from "../utils/cart.js";
import { checkoutPayload } from "../utils/orders.js";

// A store belongs to exactly one verified auth identity. All writes are serialized.
// Dependencies are injected so the real state machine can be unit-tested without a DOM.
export function createCartStore({ mode, epoch, isCurrent, storage, service, orders, errorMessage, autoMerge = false }) {
  const listeners = new Set();
  let active = false, generation = 0, running = false;
  let guest = [];
  let state = { ...EMPTY_CART, loading: true, busy: false, verified: false, error: "", notice: null, guestCount: 0, guestItems: [], mergeError: "", checkoutUncertain: false };
  const current = g => active && generation === g && isCurrent();
  const ensure = g => { if (!current(g)) throw new Error("Phiên đăng nhập đã thay đổi."); };
  const set = (g, patch) => { if (current(g)) { state = { ...state, ...patch }; listeners.forEach(fn => fn()); } };
  const options = { authEpoch: epoch };
  const message = e => errorMessage(e);
  const guestPatch = () => ({ guestItems: guest, guestCount: guest.reduce((n,i) => n + i.quantity, 0) });
  function read(g) {
    ensure(g);
    guest = readGuest(storage);
    set(g, guestPatch());
  }
  function save(g, next) {
    ensure(g);
    writeGuest(storage, next);
    guest = next;
    set(g, guestPatch());
  }
  async function load(g) {
    try {
      read(g);
      const cart = mode === "account" ? await service.getCart(options) : await service.previewGuestCart(guest);
      ensure(g);
      const matches = mode !== "guest" || (cart.items.length === guest.length && guest.every(row => cart.items.some(i => i.product.id === row.productId && i.quantity === row.quantity)));
      set(g, { ...cart, verified: matches, error: matches ? "" : "Một số sản phẩm trong giỏ tạm chưa được máy chủ xác nhận. Hãy kiểm tra hoặc xóa sản phẩm không còn hợp lệ." });
      return matches;
    } catch (e) {
      set(g, { error: message(e), verified: false });
      return false;
    }
  }
  async function merge(g) {
    try {
      read(g);
      if (!guest.length) { set(g, { mergeError: "" }); return true; }
      const snapshot = JSON.stringify(guest);
      const merged = await service.mergeGuestCart(guest, options);
      ensure(g);
      // Do not delete another tab's edits. Never automatically repeat an ambiguous merge.
      if (JSON.stringify(readGuest(storage)) !== snapshot) throw new Error("Giỏ tạm đã thay đổi trong lúc gộp. Kiểm tra giỏ tài khoản trước khi thử lại.");
      save(g, []);
      const warnings = Array.isArray(merged?.warnings) ? merged.warnings.map(w => w?.message).filter(t => typeof t === "string") : [];
      set(g, { mergeError: "", notice: { type: "success", text: ["Đã xử lý gộp giỏ tạm.", ...warnings].join(" ") } });
      return true;
    } catch (e) {
      set(g, { mergeError: `${message(e)} Giỏ tạm chưa được xóa. Hãy kiểm tra giỏ tài khoản trước khi gộp lại.` });
      return false;
    }
  }
  async function run(fn, { loading = false } = {}) {
    const g = generation;
    if (!current(g) || running) return false;
    running = true;
    set(g, { busy: true, loading, notice: null });
    try { return await fn(g); }
    catch (e) { set(g, { notice: { type: "error", text: message(e) } }); return false; }
    finally { if (current(g)) { running = false; set(g, { busy: false, loading: false }); } }
  }
  async function start() {
    active = true;
    generation += 1;
    running = false;
    return run(async g => {
      if (mode === "account" && autoMerge) await merge(g);
      return load(g);
    }, { loading: true });
  }
  function stop() { active = false; generation += 1; running = false; }
  const refresh = () => run(load, { loading: true });
  const retryMerge = () => run(async g => {
    if (mode !== "account") throw new Error("Vui lòng đăng nhập trước khi gộp giỏ.");
    const ok = await merge(g);
    await load(g);
    return ok;
  });
  // Guest changes are persisted only after a successful, exact server preview.
  async function guestChange(g, next) {
    const snapshot = JSON.stringify(guest);
    const cart = checkPreview(await service.previewGuestCart(next), next);
    ensure(g);
    if (JSON.stringify(readGuest(storage)) !== snapshot) throw new Error("Giỏ tạm đã thay đổi ở tab khác. Vui lòng tải lại giỏ.");
    save(g, next);
    set(g, { ...cart, verified: true, error: "" });
  }
  async function edit(g, action, id, amount) {
    if (action !== "clear") { id = sku(id); amount = quantityOf(amount, action !== "add"); }
    if (mode === "guest") {
      read(g);
      const next = action === "clear" ? [] : editGuest(guest, id, amount, action === "add");
      await guestChange(g, next);
    } else {
      try {
        if (action === "clear") await service.clearCart(options);
        else if (action === "add") await service.addCartItem(id, amount, options);
        else await service.updateCartItem(id, amount, options);
        ensure(g);
      } catch (e) {
        // Never replay writes; reconcile server state, including on conflict.
        if (current(g)) await load(g);
        throw e;
      }
      if (!(await load(g))) {
        set(g, { notice: { type: "error", text: "Máy chủ đã nhận thao tác nhưng chưa tải lại được giỏ. Hãy tải lại giỏ trước khi thao tác tiếp." } });
        return false;
      }
    }
    set(g, { notice: { type: "success", text: action === "add" ? "Đã thêm sản phẩm vào giỏ." : "Đã cập nhật giỏ hàng." } });
    return true;
  }
  const addToCart = (id, quantity = 1) => run(g => edit(g, "add", id, quantity));
  const updateQuantity = (id, quantity) => run(g => edit(g, "update", id, quantity));
  const removeItem = id => updateQuantity(id, 0);
  const clearCart = () => run(g => edit(g, "clear"));
  const placeOrder = fields => run(async g => {
    if (mode !== "account") throw new Error("Vui lòng đăng nhập để đặt hàng.");
    if (!state.verified || state.guestCount || state.checkoutUncertain || !canCheckout(state)) throw new Error("Giỏ hàng chưa đủ điều kiện đặt hàng. Hãy kiểm tra lại.");
    const payload = checkoutPayload(fields);
    const before = cartFingerprint(state);
    if (!(await load(g))) throw new Error("Không xác minh được giỏ trước khi đặt hàng.");
    ensure(g);
    if (state.guestCount || !canCheckout(state) || before !== cartFingerprint(state)) throw new Error("Giá hoặc sản phẩm trong giỏ đã thay đổi. Hãy kiểm tra lại rồi xác nhận.");
    let id;
    try {
      const expectedItems = state.items.map(i => ({ productId: i.product.id, quantity: i.quantity, unit_price: i.product.price }));
      id = await orders.createOrder(payload, { ...options, expectedItems });
    }
    catch (e) {
      if (current(g)) {
        // A timeout/5xx/malformed success may hide a committed order. Never replay automatically.
        const status = e?.response?.status;
        if (!status || status >= 500) set(g, { checkoutUncertain: true });
        await load(g);
      }
      throw e;
    }
    ensure(g);
    set(g, { ...EMPTY_CART, verified: false, checkoutUncertain: false });
    await load(g); // server clears the account cart as part of the order transaction
    ensure(g);
    set(g, { notice: { type: "success", text: `Đã đặt đơn #${id}.` } });
    return id;
  });
  const acknowledgeUncertain = () => run(async g => {
    if (await load(g)) { set(g, { checkoutUncertain: false }); return true; }
    return false;
  });
  return {
    start, stop, refresh, retryMerge, addToCart, updateQuantity, removeItem, clearCart, placeOrder, acknowledgeUncertain,
    dismissNotice() { set(generation, { notice: null }); },
    getSnapshot: () => state,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  };
}
