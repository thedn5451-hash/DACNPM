import { Link, Navigate, Route, Routes } from "react-router-dom";
import AdminLayout from "./layouts/AdminLayout.jsx";
import PermissionRoute from "./routes/PermissionRoute.jsx";
import { STAFF_ROLES } from "./utils/permissions.js";
import Dashboard from "./pages/admin/Dashboard.jsx";
import ProductModelManagement from "./pages/admin/ProductModelManagement.jsx";
import ProductManagement from "./pages/admin/ProductManagement.jsx";
import EmployeeManagement from "./pages/admin/EmployeeManagement.jsx";
import UserManagement from "./pages/admin/UserManagement.jsx";
import RoleManagement from "./pages/admin/RoleManagement.jsx";
import "../admin.css";
import useAuth from "./hooks/useAuth.js";
import { hasAdminScope, visibleAdminPages } from "./utils/admin.js";
import { BrandManagement, CategoryManagement, AttributeManagement, AttributeOptionManagement, AttributeValueManagement, ReviewManagement } from "./pages/admin/ExtendedCatalog.jsx";
import UserManagementTable from "./components/admin/UserManagementTable.jsx";

import { SupplierManagement, ReceiptManagement, StockManagement, BatchManagement, SerialManagement, InventoryHistory, PricingManagement, PolicyManagement, PriceHistory, PriceAlerts } from "./pages/admin/Warehouse.jsx";

import Reports from "./pages/admin/Reports.jsx";
import { StaffOrders, POS, Promotions, Coupons } from "./pages/admin/Sales.jsx";

function ScopeGate({ scope, children }) {
  const { user, refreshSession } = useAuth();
  if (hasAdminScope(user, scope)) return children;
  return <section className="admin-feedback"><h2>403 – Không có quyền truy cập</h2><p>Vai trò hiện tại không có quyền này.</p><button type="button" onClick={refreshSession}>Tải lại quyền</button> <Link to="/profile">Về hồ sơ</Link></section>;
}
function Landing() {
  const { user } = useAuth();
  if (hasAdminScope(user, "dashboard.read")) return <Dashboard/>;
  const page = visibleAdminPages(user)[0];
  return page ? <Navigate to={page.path} replace/> : <ScopeGate scope="dashboard.read"><Dashboard/></ScopeGate>;
}


// Nested Routes are scoped to /admin/* in AppRoutes. Both direct access and
// Sidebar navigation go through the same guards.
export default function AdminApp() {
  return <Routes><Route element={<PermissionRoute roles={STAFF_ROLES}><AdminLayout/></PermissionRoute>}>
    <Route index element={<Landing/>}/>
    <Route path="reports" element={<ScopeGate scope="reports.read"><Reports/></ScopeGate>}/>
    <Route path="models" element={<ScopeGate scope="catalog.read"><ProductModelManagement/></ScopeGate>}/>
    <Route path="products" element={<ScopeGate scope="catalog.read"><ProductManagement/></ScopeGate>}/>
    <Route path="brands" element={<ScopeGate scope="catalog.read"><BrandManagement/></ScopeGate>}/>
    <Route path="categories" element={<ScopeGate scope="catalog.read"><CategoryManagement/></ScopeGate>}/>
    <Route path="attributes" element={<ScopeGate scope="catalog.read"><AttributeManagement/></ScopeGate>}/>
    <Route path="attribute-options" element={<ScopeGate scope="catalog.read"><AttributeOptionManagement/></ScopeGate>}/>
    <Route path="attribute-values" element={<ScopeGate scope="catalog.read"><AttributeValueManagement/></ScopeGate>}/>
    <Route path="reviews" element={<ScopeGate scope="reviews.manage"><ReviewManagement/></ScopeGate>}/>
    <Route path="suppliers" element={<ScopeGate scope="inventory.read"><SupplierManagement/></ScopeGate>}/>
    <Route path="purchase-receipts" element={<ScopeGate scope="inventory.read"><ReceiptManagement/></ScopeGate>}/>
    <Route path="stock" element={<ScopeGate scope="inventory.read"><StockManagement/></ScopeGate>}/>
    <Route path="batches" element={<ScopeGate scope="inventory.read"><BatchManagement/></ScopeGate>}/>
    <Route path="serials" element={<ScopeGate scope="inventory.read"><SerialManagement/></ScopeGate>}/>
    <Route path="inventory-transactions" element={<ScopeGate scope="inventory.read"><InventoryHistory/></ScopeGate>}/>
    <Route path="pricing" element={<ScopeGate scope="pricing.read"><PricingManagement/></ScopeGate>}/>
    <Route path="price-policies" element={<ScopeGate scope="pricing.read"><PolicyManagement/></ScopeGate>}/>
    <Route path="price-history" element={<ScopeGate scope="pricing.read"><PriceHistory/></ScopeGate>}/>
    <Route path="price-alerts" element={<ScopeGate scope="pricing.read"><PriceAlerts/></ScopeGate>}/>
    <Route path="orders" element={<ScopeGate scope="orders.manage"><StaffOrders/></ScopeGate>}/>
    <Route path="pos" element={<ScopeGate scope="orders.manage"><POS/></ScopeGate>}/>
    <Route path="promotions" element={<ScopeGate scope="promotions.manage"><Promotions/></ScopeGate>}/>
    <Route path="coupons" element={<ScopeGate scope="promotions.manage"><Coupons/></ScopeGate>}/>
    <Route path="employees" element={<ScopeGate scope="roles.manage"><EmployeeManagement/></ScopeGate>}/>
    <Route path="users" element={<ScopeGate scope="roles.manage"><UserManagement/></ScopeGate>}/>
    <Route path="customers" element={<ScopeGate scope="accounts.read"><UserManagementTable customersOnly/></ScopeGate>}/>
    <Route path="roles" element={<ScopeGate scope="roles.manage"><RoleManagement/></ScopeGate>}/>
    <Route path="*" element={<section className="admin-feedback"><h2>404 – Không tìm thấy trang quản trị</h2><Link to="/admin">Về Dashboard</Link></section>}/>
  </Route></Routes>;
}
