
import { useState, useEffect } from "react";
import {
  Search,
  Eye,
  X,
  ShoppingBag,
  Clock,
  Truck,
  CheckCircle
} from "lucide-react";

const initialOrders = [
  {
    id: "DH001",
    customer: "Nguyễn Văn An",
    phone: "0900000001",
    address: "TP. Hồ Chí Minh",
    product: "ASUS TUF Gaming F15",
    quantity: 1,
    total: 22990000,
    date: "01/12/2026",
    payment: "COD",
    status: "Chờ xác nhận"
  },
  {
    id: "DH002",
    customer: "Trần Minh Anh",
    phone: "0900000002",
    address: "TP. Hồ Chí Minh",
    product: "Lenovo LOQ 15",
    quantity: 1,
    total: 19990000,
    date: "01/12/2026",
    payment: "PayOS",
    status: "Đang giao"
  },
  {
    id: "DH003",
    customer: "Lê Hoàng Nam",
    phone: "0900000003",
    address: "TP. Hồ Chí Minh",
    product: "Dell Inspiron 15",
    quantity: 1,
    total: 15490000,
    date: "01/12/2026",
    payment: "COD",
    status: "Hoàn thành"
  },
  {
    id: "DH004",
    customer: "Phạm Minh Tuấn",
    phone: "0900000004",
    address: "TP. Hồ Chí Minh",
    product: "Acer Nitro V",
    quantity: 1,
    total: 20990000,
    date: "01/12/2026",
    payment: "COD",
    status: "Chờ xác nhận"
  }
];

const nextStatuses = {
  "Chờ xác nhận": ["Đã xác nhận", "Đã hủy"],
  "Đã xác nhận": ["Đang giao", "Đã hủy"],
  "Đang giao": ["Hoàn thành"],
  "Hoàn thành": [],
  "Đã hủy": []
};

const statusClasses = {
  "Chờ xác nhận": "order-pending",
  "Đã xác nhận": "order-confirmed",
  "Đang giao": "order-shipping",
  "Hoàn thành": "order-completed",
  "Đã hủy": "order-cancelled"
};

function Orders() {
  const [orders, setOrders] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("laptopOrders")
      );

      return Array.isArray(saved)
        ? saved
        : initialOrders;
    } catch {
      return initialOrders;
    }
  });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [newStatus, setNewStatus] = useState("");

  useEffect(() => {
    localStorage.setItem(
      "laptopOrders",
      JSON.stringify(orders)
    );
  }, [orders]);

  const stats = [
    {
      title: "Tổng đơn hàng",
      value: orders.length,
      icon: ShoppingBag,
      color: "#e57373"
    },
    {
      title: "Chờ xác nhận",
      value: orders.filter(
        o => o.status === "Chờ xác nhận"
      ).length,
      icon: Clock,
      color: "#e9ad55"
    },
    {
      title: "Đang giao",
      value: orders.filter(
        o => o.status === "Đang giao"
      ).length,
      icon: Truck,
      color: "#6495ed"
    },
    {
      title: "Hoàn thành",
      value: orders.filter(
        o => o.status === "Hoàn thành"
      ).length,
      icon: CheckCircle,
      color: "#66bb8a"
    }
  ];

  const keyword = search.trim().toLowerCase();

  const filteredOrders = orders.filter(order => {
    const matchesSearch =
      order.id.toLowerCase().includes(keyword) ||
      order.customer.toLowerCase().includes(keyword);

    const matchesStatus =
      !statusFilter || order.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  function handleView(order) {
    setSelectedOrder(order);
    setNewStatus(order.status);
  }

  function handleClose() {
    setSelectedOrder(null);
    setNewStatus("");
  }

  function handleUpdate() {
    if (!selectedOrder) return;

    const allowed =
      nextStatuses[selectedOrder.status] || [];

    if (!allowed.includes(newStatus)) {
      alert("Trạng thái không hợp lệ!");
      return;
    }

    if (
      newStatus === "Đã hủy" &&
      !window.confirm("Bạn có chắc muốn hủy đơn hàng?")
    ) {
      return;
    }

    setOrders(previous =>
      previous.map(order =>
        order.id === selectedOrder.id
          ? { ...order, status: newStatus }
          : order
      )
    );

    handleClose();
  }

  return (
    <div>
      <h1>Quản lý đơn hàng</h1>

      <p className="page-description">
        Theo dõi và xử lý đơn hàng của khách hàng.
      </p>

      <div className="stats-grid order-stats">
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

      <div className="product-toolbar">
        <div className="search-box">
          <Search size={20} />

          <input
            type="text"
            placeholder="Tìm mã đơn, khách hàng..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <select
          className="brand-filter"
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
        >
          <option value="">Tất cả trạng thái</option>

          {Object.keys(nextStatuses).map(status => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </div>

      <div className="product-table-wrapper">
        <table className="product-table">
          <thead>
            <tr>
              <th>Mã đơn hàng</th>
              <th>Khách hàng</th>
              <th>Ngày đặt</th>
              <th>Tổng tiền</th>
              <th>Thanh toán</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>

          <tbody>
            {filteredOrders.map(order => (
              <tr key={order.id}>
                <td className="order-id">
                  {order.id}
                </td>

                <td>{order.customer}</td>
                <td>{order.date}</td>

                <td>
                  {order.total.toLocaleString("vi-VN")} đ
                </td>

                <td>{order.payment}</td>

                <td>
                  <span
                    className={`order-status ${
                      statusClasses[order.status]
                    }`}
                  >
                    {order.status}
                  </span>
                </td>

                <td>
                  <button
                    className="btn-edit"
                    title="Xem chi tiết"
                    aria-label={`Xem đơn ${order.id}`}
                    onClick={() => handleView(order)}
                  >
                    <Eye size={18} />
                  </button>
                </td>
              </tr>
            ))}

            {filteredOrders.length === 0 && (
              <tr>
                <td colSpan={7} className="empty-table">
                  Không tìm thấy đơn hàng.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <div className="table-footer">
          Hiển thị {filteredOrders.length}/{orders.length}
          {" "}đơn hàng
        </div>
      </div>

      {selectedOrder && (
        <div className="modal-overlay">
          <div
            className="product-modal order-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-title"
          >
            <div className="modal-header">
              <h2 id="order-title">
                Chi tiết đơn {selectedOrder.id}
              </h2>

              <button
                className="btn-close"
                aria-label="Đóng"
                onClick={handleClose}
              >
                <X size={24} />
              </button>
            </div>

            <div className="order-detail">
              <h3>Thông tin khách hàng</h3>

              <p>
                <strong>Họ tên: </strong>
                {selectedOrder.customer}
              </p>

              <p>
                <strong>Số điện thoại: </strong>
                {selectedOrder.phone}
              </p>

              <p>
                <strong>Địa chỉ: </strong>
                {selectedOrder.address}
              </p>
            </div>

            <div className="order-detail">
              <h3>Thông tin đơn hàng</h3>

              <p>
                <strong>Sản phẩm: </strong>
                {selectedOrder.product}
              </p>

              <p>
                <strong>Số lượng: </strong>
                {selectedOrder.quantity}
              </p>

              <p>
                <strong>Ngày đặt: </strong>
                {selectedOrder.date}
              </p>

              <p>
                <strong>Thanh toán: </strong>
                {selectedOrder.payment}
              </p>

              <p>
                <strong>Tổng tiền: </strong>
                {selectedOrder.total.toLocaleString("vi-VN")} đ
              </p>
            </div>

            <div className="form-group">
              <label htmlFor="order-status">
                Trạng thái đơn hàng
              </label>

              <select
                id="order-status"
                value={newStatus}
                onChange={e => setNewStatus(e.target.value)}
                disabled={
                  !nextStatuses[selectedOrder.status]?.length
                }
              >
                {[
                  selectedOrder.status,
                  ...(nextStatuses[selectedOrder.status] || [])
                ].map(status => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            <div className="modal-footer">
              <button
                className="btn-cancel"
                onClick={handleClose}
              >
                Đóng
              </button>

              <button
                className="btn-primary"
                onClick={handleUpdate}
                disabled={
                  newStatus === selectedOrder.status
                }
              >
                Cập nhật
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Orders;
