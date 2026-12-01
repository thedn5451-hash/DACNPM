
import { Link } from "react-router-dom";
import {
  Wallet,
  ShoppingBag,
  Laptop,
  Users,
  Package,
  TicketPercent,
  ChartColumn,
  ChartBar,
  ArrowRight
} from "lucide-react";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from "recharts";

function getData(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function formatMoney(value) {
  return Number(value).toLocaleString("vi-VN") + " đ";
}

function formatDate(date) {
  return date.toLocaleDateString("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh"
  });
}

function getPromotionStatus(promotion) {
  const now = new Date();

  const start = new Date(
    `${promotion.startDate}T00:00:00+07:00`
  );

  const end = new Date(
    `${promotion.endDate}T23:59:59.999+07:00`
  );

  if (!promotion.isActive) return "Ngừng hoạt động";
  if (now > end) return "Hết hạn";
  if (promotion.usedCount >= promotion.usageLimit)
    return "Hết lượt";
  if (now < start) return "Sắp diễn ra";

  return "Đang diễn ra";
}

const orderStatuses = [
  {
    name: "Chờ xác nhận",
    color: "#e9ad55",
    className: "order-pending"
  },
  {
    name: "Đã xác nhận",
    color: "#94a3b8",
    className: "order-confirmed"
  },
  {
    name: "Đang giao",
    color: "#6495ed",
    className: "order-shipping"
  },
  {
    name: "Hoàn thành",
    color: "#66bb8a",
    className: "order-completed"
  },
  {
    name: "Đã hủy",
    color: "#e57373",
    className: "order-cancelled"
  }
];

function DashboardPanel({
  title,
  icon: Icon,
  children,
  link,
  linkText
}) {
  return (
    <section className="dashboard-panel">
      <div className="dashboard-panel-header">
        <Icon size={22} />
        <h3>{title}</h3>
      </div>

      {children}

      {link && (
        <div className="dashboard-panel-footer">
          <Link to={link}>
            {linkText}
            <ArrowRight size={16} />
          </Link>
        </div>
      )}
    </section>
  );
}

function SummaryList({ items }) {
  return (
    <div className="dashboard-summary">
      {items.map(item => (
        <div className="summary-row" key={item.title}>
          <span>{item.title}</span>

          <strong style={{ color: item.color }}>
            {item.value}
          </strong>
        </div>
      ))}
    </div>
  );
}

function Dashboard() {
  const products = getData("laptopProducts");
  const orders = getData("laptopOrders");
  const users = getData("laptopUsers");
  const promotions = getData("laptopPromotions");

  const completedOrders = orders.filter(
    order => order.status === "Hoàn thành"
  );

  const totalRevenue = completedOrders.reduce(
    (sum, order) => sum + (Number(order.total) || 0),
    0
  );

  const totalCustomers = users.filter(
    user => user.role === "Khách hàng"
  ).length;

  const stats = [
    {
      title: "Tổng doanh thu",
      value: formatMoney(totalRevenue),
      icon: Wallet,
      color: "#e57373"
    },
    {
      title: "Tổng đơn hàng",
      value: orders.length,
      icon: ShoppingBag,
      color: "#6495ed"
    },
    {
      title: "Tổng sản phẩm",
      value: products.length,
      icon: Laptop,
      color: "#e9ad55"
    },
    {
      title: "Khách hàng",
      value: totalCustomers,
      icon: Users,
      color: "#66bb8a"
    }
  ];

  // Doanh thu 7 ngày gần nhất
  const revenueData = Array.from(
    { length: 7 },
    (_, index) => {
      const date = new Date(
        Date.now() - (6 - index) * 86400000
      );

      const fullDate = formatDate(date);

      const revenue = completedOrders
        .filter(order => order.date === fullDate)
        .reduce(
          (sum, order) =>
            sum + (Number(order.total) || 0),
          0
        );

      return {
        date: fullDate.slice(0, 5),
        revenue
      };
    }
  );

  const weeklyRevenue = revenueData.reduce(
    (sum, item) => sum + item.revenue,
    0
  );

  // Thống kê trạng thái đơn hàng
  const orderStatusData = orderStatuses.map(item => {
    const count = orders.filter(
      order => order.status === item.name
    ).length;

    return {
      ...item,
      count,
      percentage: orders.length
        ? (count / orders.length) * 100
        : 0
    };
  });

  // Đơn hàng gần đây
  function getOrderTime(date) {
    const [day, month, year] = String(date).split("/");

    return new Date(
      `${year}-${month}-${day}T00:00:00+07:00`
    ).getTime() || 0;
  }

  const recentOrders = [...orders]
    .reverse()
    .sort(
      (a, b) =>
        getOrderTime(b.date) - getOrderTime(a.date)
    )
    .slice(0, 5);

  // Thống kê kho hàng
  const inventoryStats = [
    {
      title: "Tổng số sản phẩm",
      value: products.length
    },
    {
      title: "Sản phẩm còn hàng",
      value: products.filter(
        p => Number(p.stock) > 0
      ).length,
      color: "#15803d"
    },
    {
      title: "Sản phẩm sắp hết hàng",
      value: products.filter(
        p => Number(p.stock) > 0 &&
             Number(p.stock) <= 5
      ).length,
      color: "#b45309"
    },
    {
      title: "Sản phẩm hết hàng",
      value: products.filter(
        p => Number(p.stock) === 0
      ).length,
      color: "#dc2626"
    },
    {
      title: "Tổng số laptop tồn kho",
      value: products.reduce(
        (sum, p) => sum + (Number(p.stock) || 0),
        0
      )
    }
  ];

  // Thống kê khuyến mãi
  const promotionStats = [
    {
      title: "Tổng khuyến mãi",
      value: promotions.length
    },
    ...[
      { title: "Đang diễn ra", color: "#15803d" },
      { title: "Sắp diễn ra", color: "#2563eb" },
      { title: "Hết hạn", color: "#b45309" },
      { title: "Hết lượt", color: "#b45309" },
      { title: "Ngừng hoạt động", color: "#dc2626" }
    ].map(item => ({
      ...item,
      value: promotions.filter(
        p => getPromotionStatus(p) === item.title
      ).length
    }))
  ];

  return (
    <div className="dashboard-page">
      <h1>Tổng quan hệ thống</h1>

      <p className="page-description">
        Theo dõi hoạt động kinh doanh của LaptopStore.
      </p>

      {/* THẺ THỐNG KÊ */}

      <div className="stats-grid colored-stats">
        {stats.map(item => (
          <div
            className="stat-card"
            key={item.title}
            style={{ "--stat-color": item.color }}
          >
            <item.icon size={28} />
            <p>{item.title}</p>
            <h2>{item.value}</h2>
          </div>
        ))}
      </div>

      <div className="dashboard-sections">

        {/* DOANH THU 7 NGÀY */}

        <DashboardPanel
          title="Doanh thu 7 ngày gần nhất"
          icon={ChartColumn}
        >
          <div className="dashboard-revenue">
            <span>Tổng doanh thu trong 7 ngày</span>
            <h2>{formatMoney(weeklyRevenue)}</h2>
          </div>

          <div className="dashboard-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={revenueData}
                margin={{
                  top: 10,
                  right: 15,
                  left: 10,
                  bottom: 10
                }}
              >
                <CartesianGrid
                  strokeDasharray="4 4"
                  vertical={false}
                  stroke="#e2e8f0"
                />

                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748b", fontSize: 13 }}
                />

                <YAxis
                  axisLine={false}
                  tickLine={false}
                  width={65}
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  tickFormatter={value =>
                    value >= 1000000
                      ? `${value / 1000000}tr`
                      : value.toLocaleString("vi-VN")
                  }
                />

                <Tooltip
                  formatter={value => [
                    formatMoney(value),
                    "Doanh thu"
                  ]}
                  cursor={{ fill: "#fef2f2" }}
                />

                <Bar
                  dataKey="revenue"
                  fill="#dc2626"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={55}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </DashboardPanel>

        {/* TRẠNG THÁI ĐƠN HÀNG */}

        <DashboardPanel
          title="Trạng thái đơn hàng"
          icon={ChartBar}
        >
          <div className="order-progress-list">
            {orderStatusData.map(item => (
              <div
                className="order-progress-item"
                key={item.name}
              >
                <div className="order-progress-label">
                  <span>{item.name}</span>

                  <strong>
                    {item.count} đơn
                    {" ("}
                    {Number(item.percentage.toFixed(1))}
                    {"%)"}
                  </strong>
                </div>

                <div className="order-progress-track">
                  <div
                    className="order-progress-fill"
                    style={{
                      width: `${item.percentage}%`,
                      background: item.color
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </DashboardPanel>

        {/* ĐƠN HÀNG GẦN ĐÂY */}

        <DashboardPanel
          title="Đơn hàng gần đây"
          icon={ShoppingBag}
          link="/orders"
          linkText="Xem tất cả đơn hàng"
        >
          <div className="product-table-wrapper">
            <table className="product-table">
              <thead>
                <tr>
                  <th>Mã đơn hàng</th>
                  <th>Khách hàng</th>
                  <th>Ngày đặt</th>
                  <th>Tổng tiền</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>

              <tbody>
                {recentOrders.map(order => (
                  <tr key={order.id}>
                    <td className="order-id">
                      {order.id}
                    </td>

                    <td>{order.customer}</td>
                    <td>{order.date}</td>
                    <td>{formatMoney(order.total)}</td>

                    <td>
                      <span
                        className={`order-status ${
                          orderStatuses.find(
                            item => item.name === order.status
                          )?.className || ""
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                  </tr>
                ))}

                {recentOrders.length === 0 && (
                  <tr>
                    <td colSpan={5} className="empty-table">
                      Chưa có dữ liệu đơn hàng.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </DashboardPanel>

        {/* KHO HÀNG VÀ KHUYẾN MÃI */}

        <div className="dashboard-bottom-grid">
          <DashboardPanel
            title="Tổng quan kho hàng"
            icon={Package}
            link="/products"
            linkText="Quản lý sản phẩm"
          >
            <SummaryList items={inventoryStats} />
          </DashboardPanel>

          <DashboardPanel
            title="Tổng quan khuyến mãi"
            icon={TicketPercent}
            link="/promotions"
            linkText="Quản lý khuyến mãi"
          >
            <SummaryList items={promotionStats} />
          </DashboardPanel>
        </div>

      </div>
    </div>
  );
}

export default Dashboard;
