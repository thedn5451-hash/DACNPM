import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import CustomerLayout from "../layouts/CustomerLayout.jsx";
import Home from "../pages/customer/Home.jsx";
import LaptopList from "../pages/customer/LaptopList.jsx";
import SearchResult from "../pages/customer/SearchResult.jsx";
import ProductDetail from "../pages/customer/ProductDetail.jsx";
import NotFound from "../pages/customer/NotFound.jsx";
import Login from "../pages/customer/Login.jsx";
import Register from "../pages/customer/Register.jsx";
import Profile from "../pages/customer/Profile.jsx";
import Cart from "../pages/customer/Cart.jsx";
import Checkout from "../pages/customer/Checkout.jsx";
import OrderHistory from "../pages/customer/OrderHistory.jsx";
import OrderDetail from "../pages/customer/OrderDetail.jsx";
import ProtectedRoute from "./ProtectedRoute.jsx";
const AdminApp = lazy(() => import("../AdminApp.jsx"));
export default function AppRoutes() {
  return <Routes>
    <Route element={<CustomerLayout/>}>
      <Route index element={<Home/>}/>
      <Route path="index.html" element={<Navigate to="/" replace/>}/>
      <Route path="laptops" element={<LaptopList/>}/>
      <Route path="search" element={<SearchResult/>}/>
      <Route path="laptops/:id" element={<ProductDetail/>}/>
      <Route path="login" element={<Login/>}/>
      <Route path="register" element={<Register/>}/>
      <Route path="cart" element={<Cart/>}/>
      <Route element={<ProtectedRoute/>}>
        <Route path="profile" element={<Profile/>}/>
        <Route path="checkout" element={<Checkout/>}/>
        <Route path="orders" element={<OrderHistory/>}/>
        <Route path="orders/:id" element={<OrderDetail/>}/>
      </Route>
      <Route path="*" element={<NotFound/>}/>
    </Route>
    <Route path="/admin/*" element={<Suspense fallback={<p className="auth-status page-width" role="status">Đang tải khu vực quản trị…</p>}><AdminApp/></Suspense>}/>
    <Route path="/admin.html" element={<Navigate to="/admin" replace/>}/>
  </Routes>;
}
