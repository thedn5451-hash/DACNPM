
import { NavLink, useNavigate } from "react-router-dom";

import {
  Monitor,
  LayoutDashboard,
  Laptop,
  ShoppingCart,
  Users,
  TicketPercent,
  ChartNoAxesCombined,
  LogOut
} from "lucide-react";

function Sidebar() {
  const navigate = useNavigate();

  function handleLogout() {
    const confirmed = window.confirm(
      "Bạn có chắc chắn muốn đăng xuất không?"
    );

    if (confirmed) {
      sessionStorage.removeItem("adminLoggedIn");

      navigate("/login", { replace: true });
    }
  }

  return (
    <aside className="sidebar">

      <div className="sidebar-logo">
        <Monitor size={32} />

        <div>
          <h2>LaptopStore</h2>
          <span>QUẢN LÝ</span>
        </div>
      </div>

      <p className="menu-title">
        QUẢN LÝ HỆ THỐNG
      </p>

      <nav className="sidebar-menu">

        <NavLink to="/" end>
          <LayoutDashboard size={20} />
          Tổng quan
        </NavLink>

        <NavLink to="/products">
          <Laptop size={20} />
          Sản phẩm
        </NavLink>

        <NavLink to="/orders">
          <ShoppingCart size={20} />
          Đơn hàng
        </NavLink>

        <NavLink to="/users">
          <Users size={20} />
          Người dùng
        </NavLink>

        <NavLink to="/promotions">
          <TicketPercent size={20} />
          Khuyến mãi
        </NavLink>

        <NavLink to="/reports">
          <ChartNoAxesCombined size={20} />
          Thống kê & báo cáo
        </NavLink>

      </nav>

      <div className="sidebar-footer">
        <button
          type="button"
          className="logout-btn"
          onClick={handleLogout}
        >
          <LogOut size={20} />
          Đăng xuất
        </button>
      </div>

    </aside>
  );
}

export default Sidebar;
