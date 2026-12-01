
import { BrowserRouter, Routes, Route } from "react-router-dom";

import AdminLayout from "./layouts/AdminLayout";
import ProtectedRoute from "./components/ProtectedRoute";

import Dashboard from "./pages/Dashboard";
import Products from "./pages/Products";
import Orders from "./pages/Orders";
import Users from "./pages/Users";
import Promotions from "./pages/Promotions";
import Reports from "./pages/Reports";
import Login from "./pages/Login";

import "./styles/admin.css";

function App() {
  return (
    <BrowserRouter>
      <Routes>

        <Route path="/login" element={<Login />} />

        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Dashboard />} />

          <Route path="products" element={<Products />} />

          <Route path="orders" element={<Orders />} />

          <Route path="users" element={<Users />} />

          <Route path="promotions" element={<Promotions />} />

          <Route path="reports" element={<Reports />} />

        </Route>

      </Routes>
    </BrowserRouter>
  );
}

export default App;
