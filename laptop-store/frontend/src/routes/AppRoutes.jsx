import { Navigate, Route, Routes } from "react-router-dom";
import CustomerLayout from "../layouts/CustomerLayout.jsx";
import Home from "../pages/customer/Home.jsx";
import LaptopList from "../pages/customer/LaptopList.jsx";
import SearchResult from "../pages/customer/SearchResult.jsx";
import ProductDetail from "../pages/customer/ProductDetail.jsx";
import NotFound from "../pages/customer/NotFound.jsx";
export default function AppRoutes() {
  return <Routes>
    <Route element={<CustomerLayout/>}>
      <Route index element={<Home/>}/>
      <Route path="index.html" element={<Navigate to="/" replace/>}/>
      <Route path="laptops" element={<LaptopList/>}/>
      <Route path="search" element={<SearchResult/>}/>
      <Route path="laptops/:id" element={<ProductDetail/>}/>
      <Route path="*" element={<NotFound/>}/>
    </Route>
  </Routes>;
}
