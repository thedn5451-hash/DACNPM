import { Link, useNavigate } from "react-router-dom";
import useAuth from "../../hooks/useAuth.js";
import useAuthForm from "../../hooks/useAuthForm.js";
import ProfileForm from "../../components/customer/ProfileForm.jsx";
import ChangePasswordForm from "../../components/customer/ChangePasswordForm.jsx";
import AuthMessage from "../../components/customer/AuthMessage.jsx";
import { ROLE_LABELS } from "../../utils/permissions.js";
export default function Profile() {
  const auth = useAuth();
  const navigate = useNavigate();
  const form = useAuthForm();
  const user = auth.user;
  if (!user) return null;
  return <section className="auth-profile page-width">
    <div className="auth-profile-heading"><div><span className="section-kicker">TÀI KHOẢN LAPTOPSTORE</span><h1>Xin chào, {user.first_name || user.username}</h1><p>Vai trò: {ROLE_LABELS[user.role] || "Không xác định"}</p></div>
      <div className="auth-profile-actions">
        {auth.canAccessAdmin && <Link className="button button--primary" to="/admin">Mở trang quản trị</Link>}
        <Link className="button button--outline" to="/orders">Lịch sử đơn hàng</Link>
        <button className="button button--outline" disabled={form.busy} onClick={() => form.submit(async () => { await auth.logout(); navigate("/login", { replace: true }); })}>{form.busy ? "Đang đăng xuất…" : "Đăng xuất"}</button>
      </div>
    </div>
    <AuthMessage error={form.error}/>
    <div className="auth-profile-grid"><article><h2>Thông tin cá nhân</h2><ProfileForm key={user.id} user={user}/></article><article><h2>Đổi mật khẩu</h2><ChangePasswordForm/></article></div>
  </section>;
}
