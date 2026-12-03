import { Navigate, Outlet, useLocation, useOutletContext } from "react-router-dom";
import useAuth from "../hooks/useAuth.js";
import ErrorMessage from "../components/common/ErrorMessage.jsx";
export default function ProtectedRoute({ children }) {
  const auth = useAuth();
  const location = useLocation();
  const outletContext = useOutletContext();
  if (auth.isLoading) return <p className="auth-status page-width" role="status">Đang xác minh phiên đăng nhập…</p>;
  if (auth.status === "error") return <div className="auth-status page-width"><ErrorMessage title="Không thể xác minh phiên" message={auth.error} onRetry={auth.refreshSession}/><button className="button button--outline" onClick={() => auth.logout()}>Xóa phiên và đăng nhập lại</button></div>;
  if (!auth.isAuthenticated) return <Navigate to="/login" replace state={{ returnTo: location.pathname + location.search + location.hash }}/>;
  return children ?? <Outlet context={outletContext}/>;
}
