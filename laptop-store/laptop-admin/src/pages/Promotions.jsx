
import { useState, useEffect } from "react";
import {
  Ticket,
  CheckCircle,
  CalendarClock,
  Clock,
  Search,
  Plus,
  Pencil,
  Trash2,
  X
} from "lucide-react";

const initialPromotions = [
  {
    id: 1,
    code: "LAPTOP10",
    name: "Giảm giá laptop",
    discountType: "percentage",
    discountValue: 10,
    minOrderValue: 5000000,
    startDate: "2026-12-01",
    endDate: "2026-12-31",
    usageLimit: 100,
    usedCount: 12,
    isActive: true
  },
  {
    id: 2,
    code: "WELCOME500",
    name: "Ưu đãi khách hàng mới",
    discountType: "fixed",
    discountValue: 500000,
    minOrderValue: 10000000,
    startDate: "2026-12-01",
    endDate: "2026-12-31",
    usageLimit: 50,
    usedCount: 5,
    isActive: true
  },
  {
    id: 3,
    code: "NOEL2026",
    name: "Ưu đãi Giáng sinh",
    discountType: "percentage",
    discountValue: 15,
    minOrderValue: 10000000,
    startDate: "2026-12-20",
    endDate: "2026-12-25",
    usageLimit: 100,
    usedCount: 0,
    isActive: true
  },
  {
    id: 4,
    code: "BLACKFRIDAY",
    name: "Black Friday",
    discountType: "percentage",
    discountValue: 20,
    minOrderValue: 5000000,
    startDate: "2026-11-25",
    endDate: "2026-11-30",
    usageLimit: 50,
    usedCount: 45,
    isActive: true
  }
];

const emptyForm = {
  code: "",
  name: "",
  discountType: "percentage",
  discountValue: "",
  minOrderValue: 0,
  startDate: "",
  endDate: "",
  usageLimit: "",
  isActive: true
};

const fields = [
  {
    name: "code",
    label: "Mã khuyến mãi",
    type: "text"
  },
  {
    name: "name",
    label: "Tên chương trình",
    type: "text"
  },
  {
    name: "discountValue",
    label: "Mức giảm",
    type: "number",
    min: 1
  },
  {
    name: "minOrderValue",
    label: "Đơn hàng tối thiểu (VNĐ)",
    type: "number",
    min: 0
  },
  {
    name: "startDate",
    label: "Ngày bắt đầu",
    type: "date"
  },
  {
    name: "endDate",
    label: "Ngày kết thúc",
    type: "date"
  },
  {
    name: "usageLimit",
    label: "Giới hạn lượt sử dụng",
    type: "number",
    min: 1
  }
];

const statusClasses = {
  "Đang diễn ra": "order-completed",
  "Sắp diễn ra": "order-confirmed",
  "Hết hạn": "order-pending",
  "Hết lượt": "order-pending",
  "Ngừng hoạt động": "order-cancelled"
};

function getStatus(promotion) {
  const now = new Date();

  const start = new Date(
    `${promotion.startDate}T00:00:00+07:00`
  );

  const end = new Date(
    `${promotion.endDate}T23:59:59.999+07:00`
  );

  if (!promotion.isActive)
    return "Ngừng hoạt động";

  if (now > end)
    return "Hết hạn";

  if (promotion.usedCount >= promotion.usageLimit)
    return "Hết lượt";

  if (now < start)
    return "Sắp diễn ra";

  return "Đang diễn ra";
}

function formatMoney(value) {
  return Number(value).toLocaleString("vi-VN") + " đ";
}

function Promotions() {
  const [promotions, setPromotions] = useState(() => {
    try {
      const data = JSON.parse(
        localStorage.getItem("laptopPromotions")
      );

      return Array.isArray(data)
        ? data
        : initialPromotions;
    } catch {
      return initialPromotions;
    }
  });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    localStorage.setItem(
      "laptopPromotions",
      JSON.stringify(promotions)
    );
  }, [promotions]);

  const stats = [
    {
      title: "Tổng khuyến mãi",
      value: promotions.length,
      icon: Ticket,
      color: "#e57373"
    },
    {
      title: "Đang diễn ra",
      value: promotions.filter(
        p => getStatus(p) === "Đang diễn ra"
      ).length,
      icon: CheckCircle,
      color: "#66bb8a"
    },
    {
      title: "Sắp diễn ra",
      value: promotions.filter(
        p => getStatus(p) === "Sắp diễn ra"
      ).length,
      icon: CalendarClock,
      color: "#6495ed"
    },
    {
      title: "Hết hạn",
      value: promotions.filter(
        p => getStatus(p) === "Hết hạn"
      ).length,
      icon: Clock,
      color: "#e9ad55"
    }
  ];

  const keyword = search.trim().toLowerCase();

  const filteredPromotions = promotions.filter(p =>
    (
      p.code.toLowerCase().includes(keyword) ||
      p.name.toLowerCase().includes(keyword)
    ) &&
    (!statusFilter || getStatus(p) === statusFilter)
  );

  function handleAdd() {
    setEditingId(null);
    setForm({ ...emptyForm });
    setShowModal(true);
  }

  function handleEdit(promotion) {
    setEditingId(promotion.id);

    setForm(
      Object.fromEntries(
        Object.keys(emptyForm).map(key => [
          key,
          promotion[key]
        ])
      )
    );

    setShowModal(true);
  }

  function handleChange(e) {
    const { name, value } = e.target;

    setForm(old => ({
      ...old,
      [name]: name === "isActive"
        ? value === "true"
        : value
    }));
  }

  function handleSave(e) {
    e.preventDefault();

    const data = {
      ...form,
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      discountValue: Number(form.discountValue),
      minOrderValue: Number(form.minOrderValue),
      usageLimit: Number(form.usageLimit)
    };

    if (
      !data.code ||
      !data.name ||
      !Number.isFinite(data.discountValue) ||
      data.discountValue <= 0 ||
      !Number.isFinite(data.minOrderValue) ||
      data.minOrderValue < 0 ||
      !Number.isInteger(data.usageLimit) ||
      data.usageLimit <= 0 ||
      !data.startDate ||
      !data.endDate ||
      data.startDate > data.endDate
    ) {
      alert("Vui lòng kiểm tra thông tin khuyến mãi!");
      return;
    }

    if (
      data.discountType === "percentage" &&
      data.discountValue > 100
    ) {
      alert("Mức giảm không được vượt quá 100%!");
      return;
    }

    const duplicate = promotions.some(p =>
      p.code.toUpperCase() === data.code &&
      p.id !== editingId
    );

    if (duplicate) {
      alert("Mã khuyến mãi đã tồn tại!");
      return;
    }

    const current = promotions.find(
      p => p.id === editingId
    );

    if (current && data.usageLimit < current.usedCount) {
      alert("Giới hạn không được nhỏ hơn số lượt đã dùng!");
      return;
    }

    if (editingId !== null) {
      setPromotions(old =>
        old.map(p =>
          p.id === editingId
            ? { ...p, ...data }
            : p
        )
      );
    } else {
      setPromotions(old => [
        ...old,
        {
          id: Date.now(),
          ...data,
          usedCount: 0
        }
      ]);
    }

    setSearch("");
    setStatusFilter("");
    setShowModal(false);
  }

  function handleDelete(promotion) {
    if (promotion.usedCount > 0) {
      alert("Không thể xóa mã đã được sử dụng!");
      return;
    }

    if (
      window.confirm(
        `Bạn có chắc muốn xóa ${promotion.code}?`
      )
    ) {
      setPromotions(old =>
        old.filter(p => p.id !== promotion.id)
      );
    }
  }

  return (
    <div>
      <h1>Quản lý khuyến mãi</h1>

      <p className="page-description">
        Quản lý mã giảm giá và chương trình ưu đãi.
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
              placeholder="Tìm kiếm khuyến mãi..."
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

            {Object.keys(statusClasses).map(status => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>

        <button
          className="btn-primary"
          onClick={handleAdd}
        >
          <Plus size={20} />
          Thêm khuyến mãi
        </button>
      </div>

      <div className="product-table-wrapper">
        <table className="product-table">
          <thead>
            <tr>
              <th>Mã giảm giá</th>
              <th>Tên chương trình</th>
              <th>Mức giảm</th>
              <th>Đã sử dụng</th>
              <th>Ngày kết thúc</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>

          <tbody>
            {filteredPromotions.map(p => {
              const status = getStatus(p);

              return (
                <tr key={p.id}>
                  <td className="order-id">{p.code}</td>
                  <td>{p.name}</td>

                  <td>
                    {p.discountType === "percentage"
                      ? `${p.discountValue}%`
                      : formatMoney(p.discountValue)}
                  </td>

                  <td>
                    {p.usedCount}/{p.usageLimit}
                  </td>

                  <td>
                    {p.endDate.split("-").reverse().join("/")}
                  </td>

                  <td>
                    <span
                      className={`order-status ${statusClasses[status]}`}
                    >
                      {status}
                    </span>
                  </td>

                  <td>
                    <div className="action-buttons">
                      <button
                        className="btn-edit"
                        title="Chỉnh sửa"
                        aria-label={`Sửa ${p.code}`}
                        onClick={() => handleEdit(p)}
                      >
                        <Pencil size={18} />
                      </button>

                      <button
                        className="btn-delete"
                        title={
                          p.usedCount > 0
                            ? "Mã đã được sử dụng"
                            : "Xóa khuyến mãi"
                        }
                        aria-label={`Xóa ${p.code}`}
                        disabled={p.usedCount > 0}
                        onClick={() => handleDelete(p)}
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}

            {filteredPromotions.length === 0 && (
              <tr>
                <td colSpan={7} className="empty-table">
                  Không tìm thấy khuyến mãi.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <div className="table-footer">
          Hiển thị {filteredPromotions.length}/
          {promotions.length} khuyến mãi
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay">
          <div
            className="product-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="promotion-title"
          >
            <div className="modal-header">
              <h2 id="promotion-title">
                {editingId !== null
                  ? "Chỉnh sửa khuyến mãi"
                  : "Thêm khuyến mãi"}
              </h2>

              <button
                className="btn-close"
                aria-label="Đóng"
                onClick={() => setShowModal(false)}
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className="form-group">
                <label htmlFor="discountType">
                  Loại giảm giá
                </label>

                <select
                  id="discountType"
                  name="discountType"
                  value={form.discountType}
                  onChange={handleChange}
                >
                  <option value="percentage">
                    Theo phần trăm (%)
                  </option>

                  <option value="fixed">
                    Theo số tiền (VNĐ)
                  </option>
                </select>
              </div>

              {fields.map(field => (
                <div className="form-group" key={field.name}>
                  <label htmlFor={field.name}>
                    {field.label}

                    {field.name === "discountValue"
                      ? form.discountType === "percentage"
                        ? " (%)"
                        : " (VNĐ)"
                      : ""}
                  </label>

                  <input
                    id={field.name}
                    name={field.name}
                    type={field.type}
                    min={field.min}
                    max={
                      field.name === "discountValue" &&
                      form.discountType === "percentage"
                        ? 100
                        : undefined
                    }
                    value={form[field.name]}
                    onChange={handleChange}
                    required
                  />
                </div>
              ))}

              <div className="form-group">
                <label htmlFor="isActive">Trạng thái</label>

                <select
                  id="isActive"
                  name="isActive"
                  value={String(form.isActive)}
                  onChange={handleChange}
                >
                  <option value="true">
                    Hoạt động
                  </option>

                  <option value="false">
                    Ngừng hoạt động
                  </option>
                </select>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => setShowModal(false)}
                >
                  Hủy bỏ
                </button>

                <button
                  type="submit"
                  className="btn-primary"
                >
                  Lưu khuyến mãi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Promotions;
