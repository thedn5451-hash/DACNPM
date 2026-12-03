import { useCallback, useEffect, useRef, useState } from "react";
import { AuthContext } from "./authContextValue.js";
import { session } from "../services/session.js";
import * as service from "../services/authService.js";
import { getApiErrorMessage } from "../services/api.js";
import { hasRole, STAFF_ROLES } from "../utils/permissions.js";

export default function AuthProvider({ children }) {
  const [state, setState] = useState({ status: "loading", user: null, error: "", notice: "", source: null });
  const operation = useRef(0);
  const busy = useRef(false);
  const restore = useCallback(async () => {
    const op = ++operation.current;
    const current = session.read();
    if (!current.access && !current.refresh) {
      setState(prev => ({ ...prev, status: "anonymous", user: null, error: "", source: null }));
      return;
    }
    setState(prev => ({ ...prev, status: "loading", user: null, error: "" }));
    try {
      const user = await service.getProfile();
      if (op === operation.current && current.epoch === session.read().epoch) setState({ status: "authenticated", user, error: "", notice: "", source: "restore" });
    } catch (error) {
      if (op === operation.current && current.epoch === session.read().epoch) setState({ status: "error", user: null, error: getApiErrorMessage(error), notice: "", source: null });
    }
  }, []);
  useEffect(() => {
    const unsubscribe = session.subscribe(reason => {
      if (reason === "login") return;
      operation.current += 1;
      setState({ status: "anonymous", user: null, error: "", notice: reason === "expired" ? "Phiên đã hết hạn. Vui lòng đăng nhập lại." : reason === "password-changed" ? "Đã đổi mật khẩu. Vui lòng đăng nhập lại." : "", source: null });
    });
    // Returning from the separate legacy admin document must not revive a
    // cached React tree after the administrator logged out there.
    const onPageShow = event => { if (event.persisted) window.location.reload(); };
    window.addEventListener("pageshow", onPageShow);
    restore();
    return () => { unsubscribe(); window.removeEventListener("pageshow", onPageShow); operation.current += 1; };
  }, [restore]);

  async function login(credentials) {
    if (busy.current) throw new Error("Đang xử lý tài khoản.");
    busy.current = true;
    const op = ++operation.current;
    let installed = null;
    try {
      const tokens = await service.loginUser(credentials);
      if (op !== operation.current) throw new Error("Thao tác đã hết hiệu lực.");
      installed = session.replace(tokens);
      const user = await service.getProfile();
      if (op !== operation.current || installed.epoch !== session.read().epoch) throw new Error("Phiên đã thay đổi.");
      setState({ status: "authenticated", user, error: "", notice: "", source: "login" });
      return user;
    } catch (error) {
      if (installed && installed.epoch === session.read().epoch) session.clear("login-failed");
      throw error;
    } finally { busy.current = false; }
  }
  async function logout() {
    if (busy.current) throw new Error("Đang xử lý tài khoản.");
    busy.current = true;
    let warning = "";
    try { await service.revokeSession(); }
    catch { warning = "Đã đăng xuất trên trình duyệt, nhưng chưa xác nhận thu hồi refresh token tại máy chủ."; }
    finally { session.clear("logout"); busy.current = false; }
    setState({ status: "anonymous", user: null, error: "", notice: warning || "Đã đăng xuất.", source: null });
    return warning;
  }
  async function updateProfile(fields) {
    const epoch = session.read().epoch;
    const response = await service.updateProfile(fields);
    if (epoch !== session.read().epoch) throw new Error("Phiên đã thay đổi.");
    const user = response.user;
    if (!user || user.id == null) throw new Error("Máy chủ không trả về hồ sơ đã cập nhật.");
    setState(prev => ({ ...prev, user }));
    return response;
  }
  async function changePassword(fields) {
    const epoch = session.read().epoch;
    const response = await service.changePassword(fields);
    if (epoch !== session.read().epoch) throw new Error("Phiên đã thay đổi.");
    session.clear("password-changed");
    return response;
  }
  const value = {
    ...state, isAuthenticated: state.status === "authenticated", isLoading: state.status === "loading",
    canAccessAdmin: state.status === "authenticated" && hasRole(state.user, STAFF_ROLES),
    hasRole: roles => state.status === "authenticated" && hasRole(state.user, roles),
    login, register: service.registerUser, logout, refreshSession: restore, updateProfile, changePassword
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
