export const ACCESS_TOKEN_KEY = "laptopstore-access";
export const REFRESH_TOKEN_KEY = "laptopstore-refresh";

// Epoch changes on login/logout, not on refresh. Old requests must not
// update the credentials of another login session.
export function createSession(storage) {
  let epoch = 0;
  let flight = null;
  const listeners = new Set();
  const read = () => ({ access: storage.getItem(ACCESS_TOKEN_KEY), refresh: storage.getItem(REFRESH_TOKEN_KEY), epoch });
  const publish = reason => listeners.forEach(fn => fn(reason));
  function clear(reason = "logout") {
    epoch += 1;
    flight = null;
    storage.removeItem(ACCESS_TOKEN_KEY);
    storage.removeItem(REFRESH_TOKEN_KEY);
    publish(reason);
  }
  function replace(tokens) {
    if (typeof tokens?.access !== "string" || !tokens.access || typeof tokens?.refresh !== "string" || !tokens.refresh) {
      throw new Error("Máy chủ không trả về phiên JWT hợp lệ.");
    }
    epoch += 1;
    flight = null;
    storage.setItem(ACCESS_TOKEN_KEY, tokens.access);
    storage.setItem(REFRESH_TOKEN_KEY, tokens.refresh);
    publish("login");
    return read();
  }
  function refreshAccess(send, expectedEpoch = epoch) {
    if (expectedEpoch !== epoch) return Promise.reject(new Error("Phiên đăng nhập đã thay đổi."));
    if (flight) return flight;
    const current = read();
    if (!current.refresh) {
      clear("expired");
      return Promise.reject(new Error("Phiên đã hết hạn. Vui lòng đăng nhập lại."));
    }
    const pending = Promise.resolve().then(() => send(current.refresh)).then(tokens => {
      if (epoch !== current.epoch) throw new Error("Phiên đăng nhập đã thay đổi.");
      if (typeof tokens?.access !== "string" || !tokens.access) {
        clear("expired");
        throw new Error("Máy chủ không trả về access token hợp lệ.");
      }
      storage.setItem(ACCESS_TOKEN_KEY, tokens.access);
      if (typeof tokens.refresh === "string" && tokens.refresh) storage.setItem(REFRESH_TOKEN_KEY, tokens.refresh);
      return tokens.access;
    }).catch(error => {
      // Network/5xx errors are recoverable; do not erase the refresh token.
      if (epoch === current.epoch && [400, 401, 403].includes(error?.response?.status)) clear("expired");
      throw error;
    }).finally(() => { if (flight === pending) flight = null; });
    flight = pending;
    return pending;
  }
  return { read, replace, clear, refreshAccess, subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); } };
}

export const session = createSession(globalThis.sessionStorage);
