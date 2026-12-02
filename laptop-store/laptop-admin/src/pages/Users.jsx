
import { useState, useEffect } from "react";
import {
  Users as UsersIcon,
  UserRound,
  UserCheck,
  Lock,
  LockOpen,
  Search,
  Eye,
  X
} from "lucide-react";

const initialUsers = [
  {
    id: "ND001",
    name: "Administrator",
    email: "admin@example.com",
    role: "Admin",
    status: "Hoạt động"
  },
  {
    id: "ND002",
    name: "Nguyễn Văn An",
    email: "an@example.com",
    role: "Khách hàng",
    status: "Hoạt động"
  },
  {
    id: "ND003",
    name: "Trần Minh Anh",
    email: "anh@example.com",
    role: "Khách hàng",
    status: "Hoạt động"
  },
  {
    id: "ND004",
    name: "Lê Hoàng Nam",
    email: "nam@example.com",
    role: "Khách hàng",
    status: "Hoạt động"
  },
  {
    id: "ND005",
    name: "Phạm Minh Tuấn",
    email: "tuan@example.com",
    role: "Khách hàng",
    status: "Đã khóa"
  }
];

function Users() {
  const [users, setUsers] = useState(() => {
    try {
      const data = JSON.parse(
        localStorage.getItem("laptopUsers")
      );

      return Array.isArray(data) ? data : initialUsers;
    } catch {
      return initialUsers;
    }
  });

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedUser, setSelectedUser] = useState(null);

  useEffect(() => {
    localStorage.setItem(
      "laptopUsers",
      JSON.stringify(users)
    );
  }, [users]);

  const stats = [
    {
      title: "Tổng tài khoản",
      value: users.length,
      icon: UsersIcon,
      color: "#e57373"
    },
    {
      title: "Khách hàng",
      value: users.filter(
        u => u.role === "Khách hàng"
      ).length,
      icon: UserRound,
      color: "#6495ed"
    },
    {
      title: "Đang hoạt động",
      value: users.filter(
        u => u.status === "Hoạt động"
      ).length,
      icon: UserCheck,
      color: "#66bb8a"
    },
    {
      title: "Đã khóa",
      value: users.filter(
        u => u.status === "Đã khóa"
      ).length,
      icon: Lock,
      color: "#e9ad55"
    }
  ];

  const keyword = search.trim().toLowerCase();

  const filteredUsers = users.filter(user =>
    (
      user.name.toLowerCase().includes(keyword) ||
      user.email.toLowerCase().includes(keyword) ||
      user.id.toLowerCase().includes(keyword)
    ) &&
    (!roleFilter || user.role === roleFilter) &&
    (!statusFilter || user.status === statusFilter)
  );

  function handleToggleStatus(user) {
    if (user.role === "Admin") return;

    const isActive = user.status === "Hoạt động";
    const action = isActive ? "khóa" : "mở khóa";

    if (
      !window.confirm(
        `Bạn có chắc muốn ${action} tài khoản ${user.name}?`
      )
    ) {
      return;
    }

    setUsers(old =>
      old.map(u =>
        u.id === user.id
          ? {
              ...u,
              status: isActive ? "Đã khóa" : "Hoạt động"
            }
          : u
      )
    );
  }

  return (
    <div>
      <h1>Quản lý người dùng</h1>

      <p className="page-description">
        Theo dõi và quản lý tài khoản trong hệ thống.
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
        <div className="product-filters">
          <div className="search-box">
            <Search size={20} />

            <input
              type="text"
              placeholder="Tìm tên, email, mã người dùng..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <select
            className="brand-filter"
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value)}
          >
            <option value="">Tất cả vai trò</option>
            <option value="Admin">Admin</option>
            <option value="Khách hàng">Khách hàng</option>
          </select>

          <select
            className="brand-filter"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="Hoạt động">Hoạt động</option>
            <option value="Đã khóa">Đã khóa</option>
          </select>
        </div>
      </div>

      <div className="product-table-wrapper">
        <table className="product-table">
          <thead>
            <tr>
              <th>Mã người dùng</th>
              <th>Họ tên</th>
              <th>Email</th>
              <th>Vai trò</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>

          <tbody>
            {filteredUsers.map(user => (
              <tr key={user.id}>
                <td className="order-id">{user.id}</td>
                <td>{user.name}</td>
                <td>{user.email}</td>

                <td>
                  <span
                    className={`order-status ${
                      user.role === "Admin"
                        ? "order-cancelled"
                        : "order-confirmed"
                    }`}
                  >
                    {user.role}
                  </span>
                </td>

                <td>
                  <span
                    className={
                      user.status === "Hoạt động"
                        ? "status-available"
                        : "status-unavailable"
                    }
                  >
                    {user.status}
                  </span>
                </td>

                <td>
                  <div className="action-buttons">
                    <button
                      className="btn-edit"
                      title="Xem chi tiết"
                      aria-label={`Xem ${user.name}`}
                      onClick={() => setSelectedUser(user)}
                    >
                      <Eye size={18} />
                    </button>

                    <button
                      className={
                        user.status === "Hoạt động"
                          ? "btn-delete"
                          : "btn-edit"
                      }
                      title={
                        user.role === "Admin"
                          ? "Không thể khóa Admin"
                          : user.status === "Hoạt động"
                            ? "Khóa tài khoản"
                            : "Mở khóa tài khoản"
                      }
                      disabled={user.role === "Admin"}
                      onClick={() => handleToggleStatus(user)}
                    >
                      {user.status === "Hoạt động"
                        ? <Lock size={18} />
                        : <LockOpen size={18} />}
                    </button>
                  </div>
                </td>
              </tr>
            ))}

            {filteredUsers.length === 0 && (
              <tr>
                <td colSpan={6} className="empty-table">
                  Không tìm thấy người dùng.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <div className="table-footer">
          Hiển thị {filteredUsers.length}/{users.length}
          {" "}tài khoản
        </div>
      </div>

      {selectedUser && (
        <div className="modal-overlay">
          <div
            className="product-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-title"
          >
            <div className="modal-header">
              <h2 id="user-title">
                Chi tiết người dùng
              </h2>

              <button
                className="btn-close"
                aria-label="Đóng"
                onClick={() => setSelectedUser(null)}
              >
                <X size={24} />
              </button>
            </div>

            <div className="order-detail">
              <p>
                <strong>Mã người dùng: </strong>
                {selectedUser.id}
              </p>

              <p>
                <strong>Họ tên: </strong>
                {selectedUser.name}
              </p>

              <p>
                <strong>Email: </strong>
                {selectedUser.email}
              </p>

              <p>
                <strong>Vai trò: </strong>
                {selectedUser.role}
              </p>

              <p>
                <strong>Trạng thái: </strong>
                {selectedUser.status}
              </p>
            </div>

            <div className="modal-footer">
              <button
                className="btn-cancel"
                onClick={() => setSelectedUser(null)}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Users;
