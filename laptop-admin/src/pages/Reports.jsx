
import { useState } from "react";

import {
  Wallet,
  ShoppingBag,
  CheckCircle,
  Percent,
  CalendarDays,
  Download,
  Filter,
  ChartLine,
  Trophy,
  CreditCard,
  FileText
} from "lucide-react";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from "recharts";

function getOrders() {
  try {
    const data = JSON.parse(
      localStorage.getItem("laptopOrders")
    );

    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function formatMoney(value) {
  return Number(value).toLocaleString("vi-VN") + " đ";
}

function toISODate(date) {
  const [day, month, year] = String(date).split("/");

  return `${year}-${month}-${day}`;
}

function getToday() {
  return new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh"
  });
}

const statusClasses = {
  "Chờ xác nhận": "order-pending",
  "Đã xác nhận": "order-confirmed",
  "Đang giao": "order-shipping",
  "Hoàn thành": "order-completed",
  "Đã hủy": "order-cancelled"
};

function ReportPanel({ title, icon: Icon, children }) {
  return (
    <section className="dashboard-panel">
      <div className="dashboard-panel-header">
        <Icon size={22} />
        <h3>{title}</h3>
      </div>

      {children}
    </section>
  );
}

function Reports() {
  const orders = getOrders();

  const today = getToday();
  const firstDay = today.slice(0, 7) + "-01";

  const [startDate, setStartDate] = useState(firstDay);
  const [endDate, setEndDate] = useState(today);

  const [range, setRange] = useState({
    start: firstDay,
    end: today
  });

  // Lọc đơn hàng theo thời gian

  const filteredOrders = orders.filter(order => {
    const date = toISODate(order.date);

    return date >= range.start && date <= range.end;
  });

  const completedOrders = filteredOrders.filter(
    order => order.status === "Hoàn thành"
  );

  const revenue = completedOrders.reduce(
    (sum, order) => sum + (Number(order.total) || 0),
    0
  );

  const completionRate = filteredOrders.length
    ? (
        completedOrders.length /
        filteredOrders.length * 100
      ).toFixed(1)
    : 0;

  const stats = [
    {
      title: "Tổng doanh thu",
      value: formatMoney(revenue),
      icon: Wallet,
      color: "#e57373"
    },
    {
      title: "Tổng đơn hàng",
      value: filteredOrders.length,
      icon: ShoppingBag,
      color: "#6495ed"
    },
    {
      title: "Đơn thành công",
      value: completedOrders.length,
      icon: CheckCircle,
      color: "#66bb8a"
    },
    {
      title: "Tỷ lệ hoàn thành",
      value: `${Number(completionRate)}%`,
      icon: Percent,
      color: "#e9ad55"
    }
  ];

  function handleFilter(e) {
    e.preventDefault();

    if (!startDate || !endDate) {
      alert("Vui lòng chọn đầy đủ thời gian!");
      return;
    }

    if (startDate > endDate) {
      alert("Ngày bắt đầu không được lớn hơn ngày kết thúc!");
      return;
    }

    const days =
      (new Date(endDate) - new Date(startDate)) / 86400000;

    if (days > 365) {
      alert("Vui lòng chọn khoảng thời gian tối đa 366 ngày!");
      return;
    }

    setRange({
      start: startDate,
      end: endDate
    });
  }

  // Biểu đồ doanh thu

  const revenueByDate = {};

  completedOrders.forEach(order => {
    const date = toISODate(order.date);

    revenueByDate[date] =
      (revenueByDate[date] || 0) +
      (Number(order.total) || 0);
  });

  const revenueData = [];

  const currentDate = new Date(
    range.start + "T00:00:00Z"
  );

  const lastDate = new Date(
    range.end + "T00:00:00Z"
  );

  while (currentDate <= lastDate) {
    const date = currentDate.toISOString().slice(0, 10);

    revenueData.push({
      date: date.split("-").reverse().join("/"),
      revenue: revenueByDate[date] || 0
    });

    currentDate.setUTCDate(
      currentDate.getUTCDate() + 1
    );
  }

  // Thống kê sản phẩm bán chạy

  const productMap = new Map();

  completedOrders.forEach(order => {
    const name = order.product || "Chưa xác định";

    if (!productMap.has(name)) {
      productMap.set(name, {
        name,
        quantity: 0,
        revenue: 0
      });
    }

    const product = productMap.get(name);

    product.quantity += Number(order.quantity) || 0;
    product.revenue += Number(order.total) || 0;
  });

  const topProducts = [...productMap.values()]
    .sort(
      (a, b) =>
        b.quantity - a.quantity ||
        b.revenue - a.revenue
    )
    .slice(0, 5);

  // Phương thức thanh toán

  const paymentMethods = [
    { name: "COD", color: "#66bb8a" },
    { name: "PayOS", color: "#6495ed" },
    { name: "Khác", color: "#94a3b8" }
  ];

  const paymentStats = paymentMethods.map(method => {
    const count = filteredOrders.filter(order => {
      if (method.name === "Khác") {
        return !["COD", "PayOS"].includes(order.payment);
      }

      return order.payment === method.name;
    }).length;

    return {
      ...method,
      count,
      percentage: filteredOrders.length
        ? count / filteredOrders.length * 100
        : 0
    };
  });

  // Xuất báo cáo CSV

  function handleExport() {
    if (filteredOrders.length === 0) {
      alert("Không có dữ liệu để xuất báo cáo!");
      return;
    }

    const headers = [
      "Mã đơn hàng",
      "Khách hàng",
      "Sản phẩm",
      "Số lượng",
      "Ngày đặt",
      "Phương thức thanh toán",
      "Tổng tiền (VNĐ)",
      "Trạng thái"
    ];

    const rows = filteredOrders.map(order => [
      order.id,
      order.customer,
      order.product,
      order.quantity,
      order.date,
      order.payment,
      order.total,
      order.status
    ]);

    function escapeCSV(value) {
      let text = String(value ?? "");

      if (/^[\s]*[=+\-@]/.test(text)) {
        text = "'" + text;
      }

      return '"' + text.replace(/"/g, '""') + '"';
    }

    const csv = [headers, ...rows]
      .map(row => row.map(escapeCSV).join(","))
      .join("\r\n");

    const blob = new Blob(
      ["\uFEFF", csv],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;

    link.download =
      `BaoCao_${range.start}_${range.end}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="dashboard-page reports-page">
      <h1>Thống kê & báo cáo</h1>

      <p className="page-description">
        Theo dõi và phân tích kết quả kinh doanh
        của LaptopStore.
      </p>

      <div className="dashboard-sections">

        {/* BỘ LỌC THỜI GIAN */}

        <ReportPanel
          title="Khoảng thời gian thống kê"
          icon={CalendarDays}
        >
          <form
            className="report-filter"
            onSubmit={handleFilter}
          >
            <div className="form-group">
              <label htmlFor="report-start">
                Từ ngày
              </label>

              <input
                id="report-start"
                type="date"
                value={startDate}
                onChange={e => setStartDate(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="report-end">
                Đến ngày
              </label>

              <input
                id="report-end"
                type="date"
                value={endDate}
                onChange={e => setEndDate(e.target.value)}
                required
              />
            </div>

            <div className="report-actions">
              <button
                type="submit"
                className="btn-primary"
              >
                <Filter size={18} />
                Lọc báo cáo
              </button>

              <button
                type="button"
                className="btn-export"
                onClick={handleExport}
              >
                <Download size={18} />
                Xuất CSV
              </button>
            </div>
          </form>

          <div className="report-period">
            Đang thống kê từ{" "}
            {range.start.split("-").reverse().join("/")}
            {" đến "}
            {range.end.split("-").reverse().join("/")}
          </div>
        </ReportPanel>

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

        {/* BIỂU ĐỒ DOANH THU */}

        <ReportPanel
          title="Biến động doanh thu"
          icon={ChartLine}
        >
          <div className="dashboard-revenue">
            <span>Doanh thu trong kỳ thống kê</span>
            <h2>{formatMoney(revenue)}</h2>
          </div>

          <div className="dashboard-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={revenueData}
                margin={{
                  top: 10,
                  right: 20,
                  left: 10,
                  bottom: 10
                }}
              >
                <defs>
                  <linearGradient
                    id="reportRevenue"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor="#dc2626"
                      stopOpacity={0.3}
                    />

                    <stop
                      offset="100%"
                      stopColor="#dc2626"
                      stopOpacity={0.02}
                    />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  stroke="#e2e8f0"
                  strokeDasharray="4 4"
                  vertical={false}
                />

                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={value => value.slice(0, 5)}
                  tick={{
                    fontSize: 12,
                    fill: "#64748b"
                  }}
                />

                <YAxis
                  width={65}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={value =>
                    value >= 1000000
                      ? `${value / 1000000}tr`
                      : value.toLocaleString("vi-VN")
                  }
                  tick={{
                    fontSize: 12,
                    fill: "#64748b"
                  }}
                />

                <Tooltip
                  formatter={value => [
                    formatMoney(value),
                    "Doanh thu"
                  ]}
                />

                <Area
                  type="linear"
                  dataKey="revenue"
                  stroke="#dc2626"
                  strokeWidth={3}
                  fill="url(#reportRevenue)"
                  dot={{ r: 3 }}
                  activeDot={{ r: 6 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ReportPanel>

        {/* SẢN PHẨM BÁN CHẠY */}

        <ReportPanel
          title="Top 5 sản phẩm bán chạy"
          icon={Trophy}
        >
          <div className="product-table-wrapper">
            <table className="product-table">
              <thead>
                <tr>
                  <th>Xếp hạng</th>
                  <th>Tên sản phẩm</th>
                  <th>Số lượng đã bán</th>
                  <th>Doanh thu</th>
                </tr>
              </thead>

              <tbody>
                {topProducts.map((product, index) => (
                  <tr key={product.name}>
                    <td>
                      <span
                        className={`report-rank rank-${index + 1}`}
                      >
                        {index + 1}
                      </span>
                    </td>

                    <td>{product.name}</td>
                    <td>{product.quantity}</td>
                    <td>{formatMoney(product.revenue)}</td>
                  </tr>
                ))}

                {topProducts.length === 0 && (
                  <tr>
                    <td colSpan={4} className="empty-table">
                      Chưa có sản phẩm được bán thành công.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </ReportPanel>

        {/* PHƯƠNG THỨC THANH TOÁN */}

        <ReportPanel
          title="Phương thức thanh toán"
          icon={CreditCard}
        >
          <div className="order-progress-list">
            {paymentStats.map(item => (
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
        </ReportPanel>

        {/* BÁO CÁO CHI TIẾT */}

        <ReportPanel
          title="Báo cáo đơn hàng chi tiết"
          icon={FileText}
        >
          <div className="product-table-wrapper">
            <table className="product-table">
              <thead>
                <tr>
                  <th>Mã đơn</th>
                  <th>Khách hàng</th>
                  <th>Sản phẩm</th>
                  <th>Ngày đặt</th>
                  <th>Thanh toán</th>
                  <th>Tổng tiền</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>

              <tbody>
                {filteredOrders.map(order => (
                  <tr key={order.id}>
                    <td className="order-id">
                      {order.id}
                    </td>

                    <td>{order.customer}</td>
                    <td>{order.product}</td>
                    <td>{order.date}</td>
                    <td>{order.payment}</td>
                    <td>{formatMoney(order.total)}</td>

                    <td>
                      <span
                        className={`order-status ${
                          statusClasses[order.status] || ""
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                  </tr>
                ))}

                {filteredOrders.length === 0 && (
                  <tr>
                    <td colSpan={7} className="empty-table">
                      Không có đơn hàng trong khoảng thời gian này.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="table-footer">
              Tổng cộng {filteredOrders.length} đơn hàng
            </div>
          </div>
        </ReportPanel>

      </div>
    </div>
  );
}

export default Reports;
