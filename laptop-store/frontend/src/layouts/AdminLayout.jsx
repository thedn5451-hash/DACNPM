import { Outlet, useLocation } from "react-router-dom";
import useAuth from "../hooks/useAuth.js";
import Sidebar from "../components/admin/Sidebar.jsx";
import AdminHeader from "../components/admin/AdminHeader.jsx";
import { ADMIN_PAGES } from "../utils/admin.js";
export default function AdminLayout() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const title = ADMIN_PAGES.find(page => page.path === pathname.replace(/\/$/, ""))?.title || "Quản trị";
  return <div className="admin-app-root"><Sidebar user={user}/><main className="admin-main"><AdminHeader title={title}/><Outlet/></main></div>;
}
