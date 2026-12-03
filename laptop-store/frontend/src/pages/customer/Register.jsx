import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import AuthShell from "../../components/customer/AuthShell.jsx";
import RegisterForm from "../../components/customer/RegisterForm.jsx";
import useAuth from "../../hooks/useAuth.js";
import { safeReturnTo } from "../../utils/permissions.js";
export default function Register() {
  const auth = useAuth();
  const { state } = useLocation();
  const navigate = useNavigate();
  const returnTo = safeReturnTo(state?.returnTo);
  if (auth.isAuthenticated) return <Navigate to="/profile" replace/>;
  return <AuthShell title="Tạo tài khoản" description="Đăng ký để quản lý đơn hàng và thông tin cá nhân.">
    {auth.isLoading ? <p role="status">Đang xác minh phiên…</p> : auth.status === "error" ? <p>Không xác minh được phiên. <Link to="/login">Quay lại đăng nhập để thử lại</Link>.</p> : <RegisterForm onSuccess={username => navigate("/login", { replace: true, state: { username, registered: true, returnTo } })}/>}
    <p>Đã có tài khoản? <Link to="/login" state={{ returnTo }}>Đăng nhập</Link></p>
  </AuthShell>;
}
