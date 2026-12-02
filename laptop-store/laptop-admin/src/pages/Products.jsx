
import { useState, useEffect } from "react";
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  X,
  Laptop,
  Layers
} from "lucide-react";

const initialCategories = [
  { id: 1, name: "Laptop Gaming" },
  { id: 2, name: "Laptop Văn phòng" },
  { id: 3, name: "Laptop Đồ họa" },
  { id: 4, name: "Laptop Mỏng nhẹ" },
  { id: 5, name: "Laptop Workstation" }
];

const initialProducts = [
  {
    id: 1,
    name: "ASUS TUF Gaming F15",
    brand: "ASUS",
    categoryId: 1,
    price: 22990000,
    stock: 15
  },
  {
    id: 2,
    name: "Lenovo LOQ 15",
    brand: "Lenovo",
    categoryId: 1,
    price: 19990000,
    stock: 20
  },
  {
    id: 3,
    name: "Dell Inspiron 15",
    brand: "Dell",
    categoryId: 2,
    price: 15490000,
    stock: 8
  },
  {
    id: 4,
    name: "Acer Nitro V",
    brand: "Acer",
    categoryId: 1,
    price: 20990000,
    stock: 12
  }
];

const emptyForm = {
  name: "",
  brand: "",
  categoryId: "",
  price: "",
  stock: ""
};

function loadData(key, defaultData) {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    return Array.isArray(data) ? data : defaultData;
  } catch {
    return defaultData;
  }
}

function Products() {
  const [activeTab, setActiveTab] = useState("products");

  const [categories, setCategories] = useState(() =>
    loadData("laptopCategories", initialCategories)
  );

  const [products, setProducts] = useState(() =>
    loadData("laptopProducts", initialProducts).map(p => ({
      ...p,
      categoryId: p.categoryId ??
        initialProducts.find(item => item.name === p.name)
          ?.categoryId ?? ""
    }))
  );

  const [search, setSearch] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [categorySearch, setCategorySearch] = useState("");
  const [showCategoryModal, setShowCategoryModal] =
    useState(false);
  const [editingCategoryId, setEditingCategoryId] =
    useState(null);
  const [categoryName, setCategoryName] = useState("");

  useEffect(() => {
    localStorage.setItem(
      "laptopProducts",
      JSON.stringify(products)
    );
  }, [products]);

  useEffect(() => {
    localStorage.setItem(
      "laptopCategories",
      JSON.stringify(categories)
    );
  }, [categories]);

  const brands = [...new Set(products.map(p => p.brand))];

  function getCategoryName(id) {
    return categories.find(
      c => String(c.id) === String(id)
    )?.name || "Chưa phân loại";
  }

  function countProducts(id) {
    return products.filter(
      p => String(p.categoryId) === String(id)
    ).length;
  }

  const keyword = search.trim().toLowerCase();

  const filteredProducts = products.filter(product =>
    (
      product.name.toLowerCase().includes(keyword) ||
      product.brand.toLowerCase().includes(keyword) ||
      getCategoryName(product.categoryId)
        .toLowerCase().includes(keyword)
    ) &&
    (!brandFilter || product.brand === brandFilter) &&
    (!categoryFilter ||
      String(product.categoryId) === categoryFilter)
  );

  const filteredCategories = categories.filter(category =>
    category.name.toLowerCase().includes(
      categorySearch.trim().toLowerCase()
    )
  );

  function handleAdd() {
    setEditingId(null);
    setForm({ ...emptyForm });
    setShowModal(true);
  }

  function handleEdit(product) {
    setEditingId(product.id);

    setForm({
      name: product.name,
      brand: product.brand,
      categoryId: product.categoryId || "",
      price: product.price,
      stock: product.stock
    });

    setShowModal(true);
  }

  function handleChange(e) {
    setForm(old => ({
      ...old,
      [e.target.name]: e.target.value
    }));
  }

  function handleSave(e) {
    e.preventDefault();

    const price = Number(form.price);
    const stock = Number(form.stock);

    const categoryExists = categories.some(
      c => String(c.id) === String(form.categoryId)
    );

    if (
      !form.name.trim() ||
      !form.brand.trim() ||
      !categoryExists ||
      form.price === "" ||
      form.stock === "" ||
      !Number.isFinite(price) ||
      price <= 0 ||
      !Number.isInteger(stock) ||
      stock < 0
    ) {
      alert("Vui lòng kiểm tra thông tin sản phẩm!");
      return;
    }

    const productData = {
      name: form.name.trim(),
      brand: form.brand.trim(),
      categoryId: form.categoryId,
      price,
      stock
    };

    if (editingId !== null) {
      setProducts(old =>
        old.map(product =>
          product.id === editingId
            ? { ...product, ...productData }
            : product
        )
      );
    } else {
      setProducts(old => [
        ...old,
        {
          id: Date.now(),
          ...productData
        }
      ]);
    }

    setSearch("");
    setBrandFilter("");
    setCategoryFilter("");
    setShowModal(false);
  }

  function handleDelete(product) {
    if (
      window.confirm(
        `Bạn có chắc muốn xóa ${product.name}?`
      )
    ) {
      setProducts(old =>
        old.filter(p => p.id !== product.id)
      );

      setBrandFilter("");
    }
  }

  function handleAddCategory() {
    setEditingCategoryId(null);
    setCategoryName("");
    setShowCategoryModal(true);
  }

  function handleEditCategory(category) {
    setEditingCategoryId(category.id);
    setCategoryName(category.name);
    setShowCategoryModal(true);
  }

  function handleSaveCategory(e) {
    e.preventDefault();

    const name = categoryName.trim();

    if (!name) {
      alert("Vui lòng nhập tên danh mục!");
      return;
    }

    const duplicate = categories.some(c =>
      c.name.toLowerCase() === name.toLowerCase() &&
      c.id !== editingCategoryId
    );

    if (duplicate) {
      alert("Danh mục đã tồn tại!");
      return;
    }

    if (editingCategoryId !== null) {
      setCategories(old =>
        old.map(c =>
          c.id === editingCategoryId
            ? { ...c, name }
            : c
        )
      );
    } else {
      setCategories(old => [
        ...old,
        {
          id: Date.now(),
          name
        }
      ]);
    }

    setCategorySearch("");
    setShowCategoryModal(false);
  }

  function handleDeleteCategory(category) {
    if (countProducts(category.id) > 0) {
      alert(
        "Không thể xóa danh mục đang chứa sản phẩm!"
      );
      return;
    }

    if (
      window.confirm(
        `Bạn có chắc muốn xóa ${category.name}?`
      )
    ) {
      setCategories(old =>
        old.filter(c => c.id !== category.id)
      );

      setCategoryFilter("");
    }
  }

  return (
    <div>
      <h1>Quản lý sản phẩm</h1>

      <p className="page-description">
        Quản lý sản phẩm và danh mục laptop trong hệ thống.
      </p>

      <div className="management-tabs">
        <button
          className={
            activeTab === "products" ? "active" : ""
          }
          onClick={() => setActiveTab("products")}
        >
          <Laptop size={20} />
          Sản phẩm
        </button>

        <button
          className={
            activeTab === "categories" ? "active" : ""
          }
          onClick={() => setActiveTab("categories")}
        >
          <Layers size={20} />
          Danh mục
        </button>
      </div>

      {activeTab === "products" && (
        <>
          <div className="product-toolbar">
            <div className="product-filters">
              <div className="search-box">
                <Search size={20} />

                <input
                  placeholder="Tìm kiếm sản phẩm..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>

              <select
                className="brand-filter"
                value={brandFilter}
                onChange={e =>
                  setBrandFilter(e.target.value)
                }
              >
                <option value="">
                  Tất cả thương hiệu
                </option>

                {brands.map(brand => (
                  <option key={brand} value={brand}>
                    {brand}
                  </option>
                ))}
              </select>

              <select
                className="brand-filter"
                value={categoryFilter}
                onChange={e =>
                  setCategoryFilter(e.target.value)
                }
              >
                <option value="">
                  Tất cả danh mục
                </option>

                {categories.map(category => (
                  <option
                    key={category.id}
                    value={category.id}
                  >
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              className="btn-primary"
              onClick={handleAdd}
            >
              <Plus size={20} />
              Thêm sản phẩm
            </button>
          </div>

          <div className="product-table-wrapper">
            <table className="product-table">
              <thead>
                <tr>
                  <th>STT</th>
                  <th>Tên sản phẩm</th>
                  <th>Thương hiệu</th>
                  <th>Danh mục</th>
                  <th>Giá bán</th>
                  <th>Tồn kho</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>

              <tbody>
                {filteredProducts.map((product, index) => (
                  <tr key={product.id}>
                    <td>{index + 1}</td>
                    <td>{product.name}</td>
                    <td>{product.brand}</td>

                    <td>
                      {getCategoryName(product.categoryId)}
                    </td>

                    <td>
                      {product.price.toLocaleString("vi-VN")} đ
                    </td>

                    <td>{product.stock}</td>

                    <td>
                      <span
                        className={
                          product.stock > 0
                            ? "status-available"
                            : "status-unavailable"
                        }
                      >
                        {product.stock > 0
                          ? "Còn hàng"
                          : "Hết hàng"}
                      </span>
                    </td>

                    <td>
                      <div className="action-buttons">
                        <button
                          className="btn-edit"
                          title="Chỉnh sửa"
                          onClick={() => handleEdit(product)}
                        >
                          <Pencil size={18} />
                        </button>

                        <button
                          className="btn-delete"
                          title="Xóa sản phẩm"
                          onClick={() => handleDelete(product)}
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {filteredProducts.length === 0 && (
                  <tr>
                    <td colSpan={8} className="empty-table">
                      Không tìm thấy sản phẩm.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="table-footer">
              Hiển thị {filteredProducts.length}/
              {products.length} sản phẩm
            </div>
          </div>
        </>
      )}

      {activeTab === "categories" && (
        <>
          <div className="product-toolbar">
            <div className="search-box">
              <Search size={20} />

              <input
                placeholder="Tìm kiếm danh mục..."
                value={categorySearch}
                onChange={e =>
                  setCategorySearch(e.target.value)
                }
              />
            </div>

            <button
              className="btn-primary"
              onClick={handleAddCategory}
            >
              <Plus size={20} />
              Thêm danh mục
            </button>
          </div>

          <div className="product-table-wrapper">
            <table className="product-table">
              <thead>
                <tr>
                  <th>STT</th>
                  <th>Tên danh mục</th>
                  <th>Số sản phẩm</th>
                  <th>Thao tác</th>
                </tr>
              </thead>

              <tbody>
                {filteredCategories.map((category, index) => (
                  <tr key={category.id}>
                    <td>{index + 1}</td>
                    <td>{category.name}</td>
                    <td>{countProducts(category.id)}</td>

                    <td>
                      <div className="action-buttons">
                        <button
                          className="btn-edit"
                          title="Chỉnh sửa danh mục"
                          onClick={() =>
                            handleEditCategory(category)
                          }
                        >
                          <Pencil size={18} />
                        </button>

                        <button
                          className="btn-delete"
                          title={
                            countProducts(category.id) > 0
                              ? "Danh mục đang chứa sản phẩm"
                              : "Xóa danh mục"
                          }
                          disabled={
                            countProducts(category.id) > 0
                          }
                          onClick={() =>
                            handleDeleteCategory(category)
                          }
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {filteredCategories.length === 0 && (
                  <tr>
                    <td colSpan={4} className="empty-table">
                      Không tìm thấy danh mục.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="table-footer">
              Hiển thị {filteredCategories.length}/
              {categories.length} danh mục
            </div>
          </div>
        </>
      )}

      {showModal && (
        <div className="modal-overlay">
          <div className="product-modal">
            <div className="modal-header">
              <h2>
                {editingId !== null
                  ? "Chỉnh sửa sản phẩm"
                  : "Thêm sản phẩm mới"}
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
                <label htmlFor="product-name">
                  Tên sản phẩm
                </label>

                <input
                  id="product-name"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="Nhập tên laptop"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="product-brand">
                  Thương hiệu
                </label>

                <input
                  id="product-brand"
                  name="brand"
                  value={form.brand}
                  onChange={handleChange}
                  placeholder="ASUS, Dell, Lenovo..."
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="product-category">
                  Danh mục
                </label>

                <select
                  id="product-category"
                  name="categoryId"
                  value={form.categoryId}
                  onChange={handleChange}
                  required
                >
                  <option value="">Chọn danh mục</option>

                  {categories.map(category => (
                    <option
                      key={category.id}
                      value={category.id}
                    >
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="product-price">
                  Giá bán (VNĐ)
                </label>

                <input
                  id="product-price"
                  type="number"
                  name="price"
                  min="1"
                  value={form.price}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="product-stock">
                  Số lượng tồn kho
                </label>

                <input
                  id="product-stock"
                  type="number"
                  name="stock"
                  min="0"
                  step="1"
                  value={form.stock}
                  onChange={handleChange}
                  required
                />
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
                  Lưu sản phẩm
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCategoryModal && (
        <div className="modal-overlay">
          <div className="product-modal">
            <div className="modal-header">
              <h2>
                {editingCategoryId !== null
                  ? "Chỉnh sửa danh mục"
                  : "Thêm danh mục"}
              </h2>

              <button
                className="btn-close"
                aria-label="Đóng"
                onClick={() => setShowCategoryModal(false)}
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSaveCategory}>
              <div className="form-group">
                <label htmlFor="category-name">
                  Tên danh mục
                </label>

                <input
                  id="category-name"
                  placeholder="Nhập tên danh mục"
                  value={categoryName}
                  onChange={e =>
                    setCategoryName(e.target.value)
                  }
                  required
                />
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => setShowCategoryModal(false)}
                >
                  Hủy bỏ
                </button>

                <button
                  type="submit"
                  className="btn-primary"
                >
                  Lưu danh mục
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Products;
