import CatalogManagement from "../../components/admin/CatalogManagement.jsx";
import ProductModelForm from "../../components/admin/ProductModelForm.jsx";
import { getModelManagement, saveModel, stopModel } from "../../services/adminService.js";
const columns = [
  { key: "name", label: "Mẫu", render: row => <strong>{row.name}</strong> },
  { key: "brand_name", label: "Thương hiệu" }, { key: "category_name", label: "Danh mục" }
];
export default function ProductModelManagement() {
  return <CatalogManagement title="Mẫu laptop" unit="mẫu" addLabel="+ Thêm mẫu" loader={getModelManagement} save={saveModel} stop={stopModel} columns={columns} Form={ProductModelForm} formProps={data => ({ brands: data.brands, categories: data.categories })} canAdd={data => Boolean(data.brands.length && data.categories.length)}/>;
}
