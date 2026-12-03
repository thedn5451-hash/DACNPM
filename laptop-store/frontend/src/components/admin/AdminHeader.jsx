import { Link, useNavigate } from "react-router-dom";
import useAuth from "../../hooks/useAuth.js";
import { useRef, useState } from "react";
import { ROLE_LABELS } from "../../utils/permissions.js";
export default function AdminHeader({ title }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  async function logout() {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try { const warning = await auth.logout(); navigate("/login", { replace: true, state: warning ? { message: warning } : undefined }); }
    catch { setBusy(false); lock.current = false; }
  }
  return <header className="admin-header">
    <div><span className="section-kicker">KHU VỰC QUẢN TRỊ</span><h1>{title}</h1></div>
    <div className="admin-header__actions"><div className="admin-identity"><strong>{auth.user?.first_name || auth.user?.username}</strong><small>{ROLE_LABELS[auth.user?.role]}</small></div><Link className="button button--outline" to="/">Cửa hàng</Link><button type="button" className="button button--outline" disabled={busy} onClick={auth.refreshSession}>Tải lại quyền</button><button className="button button--outline" type="button" disabled={busy} onClick={logout}>{busy ? "Đang đăng xuất…" : "Đăng xuất"}</button></div>
  </header>;
}
