import useAuth from "../../hooks/useAuth.js";
import { hasAdminScope } from "../../utils/admin.js";
import { useState } from "react";
import ImageUploadField from "./ImageUploadField.jsx";
import AdminForm from "./AdminForm.jsx";
import ActiveField from "./ActiveField.jsx";
export default function ProductForm({ item, models, ...props }) {
  const {user}=useAuth();
  const [uploading, setUploading] = useState(false);
  return <AdminForm {...props} busy={props.busy || uploading} title={item ? "Cập nhật biến thể" : "Thêm biến thể"} submitLabel="Lưu biến thể">
    {item?.updated_at && <input type="hidden" name="expected_updated_at" value={item.updated_at} readOnly/>}
    <label>Mẫu laptop<select name="model" required defaultValue={item?.model ?? ""}><option value="" disabled>Chọn mẫu laptop</option>{models.map(m => <option key={m.id} value={m.id}>{m.brand_name} {m.name}</option>)}</select></label>
    <label>SKU<input name="sku" required maxLength={100} defaultValue={item?.sku ?? ""}/></label>
    <label>Tên biến thể<input name="name" required maxLength={200} defaultValue={item?.name ?? ""}/></label>
    <label>Giá bán (₫)<input name="price" readOnly={!hasAdminScope(user,"pricing.write")} type="number" min="0" max="999999999999" step="1" required defaultValue={item?.price ?? 0}/></label>
    <label>Tồn kho<input name="stock" readOnly={!hasAdminScope(user,"inventory.write")} type="number" min="0" max="2147483647" step="1" required defaultValue={item?.stock ?? 0}/></label>
    <fieldset className="admin-spec-fields"><legend>Thông số tùy chọn – để trống nếu chưa xác minh</legend>
      {[["cpu", "CPU", 160], ["gpu", "GPU", 160], ["screen", "Màn hình (ví dụ: 15.6 inch FHD)", 120], ["os", "Hệ điều hành", 120]].map(([key, label, max]) => <label key={key}>{label}<input name={key} maxLength={max} defaultValue={item?.[key] ?? ""}/></label>)}
      {[["ram_gb", "RAM (GB)"], ["storage_gb", "Dung lượng lưu trữ (GB)"]].map(([key, label]) => <label key={key}>{label}<input name={key} type="number" min="1" max="2147483647" step="1" defaultValue={item?.[key] ?? ""}/></label>)}
      <ImageUploadField multiple initial={Array.isArray(item?.image_urls) ? item.image_urls.join("\n") : ""} busy={props.busy || uploading} onBusy={setUploading}/>
    </fieldset>
    <ActiveField item={item}/>
  </AdminForm>;
}
