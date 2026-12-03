import CatalogManagement from "../../components/admin/CatalogManagement.jsx";
import ProductForm from "../../components/admin/ProductForm.jsx";
import { getProductManagement, saveProduct, stopProduct } from "../../services/adminService.js";
import { adminPrice } from "../../utils/admin.js";
const columns = [
  { key: "sku", label: "SKU" }, { key: "name", label: "Tên", render: row => <strong>{row.name}</strong> },
  { key: "model_name", label: "Mẫu" }, { key: "price", label: "Giá", render: row => adminPrice(row.price) }, { key: "stock", label: "Tồn kho" }
];
export default function ProductManagement() {
  return <CatalogManagement title="Biến thể sản phẩm" unit="biến thể" addLabel="+ Thêm biến thể" loader={getProductManagement} save={saveProduct} stop={stopProduct} columns={columns} Form={ProductForm} formProps={data => ({ models: data.models })} canAdd={data => Boolean(data.models.length)}/>;
}
