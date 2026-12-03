import { Link, Outlet } from "react-router-dom";
import useAuth from "../hooks/useAuth.js";
import ProtectedRoute from "./ProtectedRoute.jsx";
function RoleGate({ roles, children }) {
  const auth = useAuth();
  if (!auth.hasRole(roles)) return <section className="auth-status page-width"><h1>403 – Không có quyền truy cập</h1><p>Tài khoản của bạn không được cấp vai trò phù hợp.</p><Link to="/profile">Về hồ sơ</Link></section>;
  return children ?? <Outlet/>;
}
export default function PermissionRoute({ roles, children }) {
  return <ProtectedRoute><RoleGate roles={roles}>{children}</RoleGate></ProtectedRoute>;
}
